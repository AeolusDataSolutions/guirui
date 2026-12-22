import {
  acquireLockStep,
  createCustomerAccountWorkflow,
  createCustomerAddressesWorkflow,
  emitEventStep,
  releaseLockStep,
} from "@medusajs/medusa/core-flows"
import {
  createWorkflow,
  transform,
  when,
  WorkflowResponse,
} from "@medusajs/framework/workflows-sdk"
import type { ModuleCompany, ModuleCreateCompany } from "../../types"
import { ModuleCompanySpendingLimitResetFrequency } from "../../types/company/module"
import type { ResaleCertificateInput } from "../../utils/resale-certificate-input"
import {
  currencyForCountry,
  WholesaleEvents,
  type BusinessType,
  type InquiryType,
} from "../../utils/wholesale"
import { buildCompanyShippingAddress } from "../../utils/company-shipping-address"
import { registerCompanyWorkflow } from "../company/workflows/register-company"
import { approveCompanyWorkflow } from "./approve-company"
import { assertInvitedApplicationStep } from "./steps/assert-invited-application"
import { checkInviteUnusedStep } from "./steps/check-invite-unused"
import {
  checkCafeOfferOpenStep,
  claimCafeOfferStep,
} from "./steps/claim-cafe-offer"
import { resolveApplicantStep } from "./steps/resolve-applicant"
import { uploadResaleCertificateStep } from "./steps/upload-resale-certificate"

export type WholesaleApplicationInput = {
  auth_identity_id: string
  customer_id?: string
  customer: {
    email: string
    first_name: string
    last_name?: string | null
    phone?: string | null
  }
  company: {
    name?: string | null
    business_type?: BusinessType | null
    inquiry_types?: InquiryType[] | null
    country?: "us" | "ca"
    address?: string | null
    city?: string | null
    state?: string | null
    zip?: string | null
    phone?: string | null
    website_or_social?: string | null
    expected_monthly_volume?: string | null
    us_ein?: string | null
    ca_gst_hst_number?: string | null
  }
  resale_certificate?: ResaleCertificateInput
  /** The email of a verified invitation, which pre-approves that address. */
  invited_email?: string
  /** An open café outreach offer the applicant came through (LEON-557). */
  cafe_offer_id?: string
}

export type WholesaleApplicationResult = {
  company: ModuleCompany
  customer_id: string
  created_customer: boolean
  already_applied: boolean
}

/**
 * Turns a wholesale application into a pending company with the applicant as
 * its admin employee. A customer who already has a company gets that company
 * back unchanged. A signed-in retail customer keeps their account. A new
 * applicant gets a customer tagged signup_channel "wholesale". A new company
 * is approved at once when its applicant holds an invitation for their email,
 * or came through an open café offer link (any email), if no company exists
 * for that address yet. A café offer approves one company at most.
 */
export const submitWholesaleApplicationWorkflow = createWorkflow(
  "submit-wholesale-application",
  function (input: WholesaleApplicationInput) {
    // Serialize submits per auth identity (stable across stale tokens), so a
    // double click finds the first application instead of racing it. Submits
    // through one café offer link also lock the offer, and pre-approvable ones
    // lock the address, which spans all of its casings. Each key is its own
    // step: a retried multi-key acquire blocks on the keys it already took.
    // The default locking provider is in-process; with several backend
    // instances a shared provider (Redis) is needed.
    const identityLockKey = transform(
      { input },
      ({ input }) => `wholesale-application:${input.auth_identity_id}`,
    )
    acquireLockStep({ key: identityLockKey, timeout: 30, ttl: 60 })

    const offerLockKey = transform({ input }, ({ input }) =>
      input.cafe_offer_id ? [`wholesale-cafe-offer:${input.cafe_offer_id}`] : [],
    )
    acquireLockStep({ key: offerLockKey, timeout: 30, ttl: 60 }).config({
      name: "lock-cafe-offer",
    })

    const applicant = resolveApplicantStep(
      transform({ input }, ({ input }) => ({
        auth_identity_id: input.auth_identity_id,
        customer_id: input.customer_id,
        submitted_email: input.customer.email,
      })),
    )

    const emailLockKey = transform(
      { input, applicant },
      ({ input, applicant }) =>
        input.invited_email || input.cafe_offer_id
          ? [`wholesale-invite:${applicant.customer_email?.trim().toLowerCase()}`]
          : [],
    )
    acquireLockStep({ key: emailLockKey, timeout: 30, ttl: 60 }).config({
      name: "lock-applicant-email",
    })

    const offerIsOpen = checkCafeOfferOpenStep(
      transform({ input, applicant }, ({ input, applicant }) => ({
        offer_id: applicant.company ? null : (input.cafe_offer_id ?? null),
      })),
    )

    const emailIsInvited = transform(
      { input, applicant },
      ({ input, applicant }) =>
        !applicant.company &&
        Boolean(input.invited_email) &&
        applicant.customer_email?.trim().toLowerCase() ===
          input.invited_email?.trim().toLowerCase(),
    )

    const inviteUnused = checkInviteUnusedStep(
      transform(
        { applicant, emailIsInvited, offerIsOpen },
        ({ applicant, emailIsInvited, offerIsOpen }) => ({
          email:
            emailIsInvited || offerIsOpen ? applicant.customer_email : null,
        }),
      ),
    )
    const invited = transform(
      { inviteUnused },
      ({ inviteUnused }) => inviteUnused,
    )

    // Before anything is created, so an incomplete invitation leaves no trace.
    assertInvitedApplicationStep(
      transform({ input, invited }, ({ input, invited }) => ({
        invited,
        company: {
          ...input.company,
          phone: input.company.phone ?? input.customer.phone,
        },
      })),
    )

    // Sequential `when` blocks: Medusa does not support nesting them.
    // Validate and store the certificate first, so a bad file creates nothing.
    const certificateFileId = when(
      "applicant-needs-certificate-upload",
      { applicant },
      ({ applicant }) => !applicant.company,
    ).then(() =>
      uploadResaleCertificateStep(
        transform({ input }, ({ input }) => ({
          certificate: input.resale_certificate ?? null,
        })),
      ),
    )

    const newCustomer = when(
      "applicant-has-no-customer",
      { applicant },
      ({ applicant }) => !applicant.customer_id,
    ).then(() =>
      createCustomerAccountWorkflow.runAsStep({
        input: transform({ input, applicant }, ({ input, applicant }) => ({
          authIdentityId: input.auth_identity_id,
          customerData: {
            email: applicant.customer_email!,
            first_name: input.customer.first_name,
            last_name: input.customer.last_name || undefined,
            phone: input.customer.phone ?? undefined,
            metadata: {
              signup_channel: "wholesale",
              ...(input.company.address?.trim()
                ? { company_address_seeded: true }
                : {}),
            },
          },
        })),
      }),
    )

    const created = when(
      "applicant-has-no-company",
      { applicant },
      ({ applicant }) => !applicant.company,
    ).then(() => {
      const registration = transform(
        { input, applicant, newCustomer, certificateFileId },
        (data) => {
          const company = data.input.company
          const customerId = (data.applicant.customer_id ??
            data.newCustomer?.id) as string
          const email = (data.applicant.customer_email ??
            data.newCustomer?.email) as string
          return {
            customerId,
            company: {
              name: company.name || data.input.customer.first_name || email,
              email,
              phone: company.phone ?? data.input.customer.phone ?? null,
              address: company.address ?? null,
              city: company.city ?? null,
              state: company.state ?? null,
              zip: company.zip ?? null,
              country: company.country ?? "us",
              logo_url: null,
              currency_code: currencyForCountry(company.country ?? "us"),
              spending_limit_reset_frequency:
                ModuleCompanySpendingLimitResetFrequency.NEVER,
              business_type: company.business_type ?? null,
              inquiry_types: company.inquiry_types?.length
                ? company.inquiry_types
                : null,
              website_or_social: company.website_or_social ?? null,
              expected_monthly_volume: company.expected_monthly_volume ?? null,
              us_ein: company.us_ein ?? null,
              ca_gst_hst_number: company.ca_gst_hst_number ?? null,
              resale_certificate_file_id: data.certificateFileId,
            } as ModuleCreateCompany,
          }
        },
      )

      const registered = registerCompanyWorkflow.runAsStep({
        input: registration,
      })

      return transform(
        { registered, registration },
        ({ registered, registration }) => ({
          company: registered.companies[0] as ModuleCompany,
          customer_id: registration.customerId,
        }),
      )
    })

    when(
      "applicant-has-company-address",
      { applicant, input },
      ({ applicant, input }) =>
        !applicant.company && Boolean(input.company.address?.trim()),
    ).then(() =>
      createCustomerAddressesWorkflow.runAsStep({
        input: transform(
          { input, applicant, newCustomer, created },
          (data) => {
            const customerId = (data.created?.customer_id ??
              data.applicant.customer_id ??
              data.newCustomer?.id) as string
            const addr = buildCompanyShippingAddress({
              customerId,
              customer: data.input.customer,
              company: {
                ...data.input.company,
                name: data.created?.company.name ?? data.input.company.name,
              },
            })
            return { addresses: addr ? [addr] : [] }
          },
        ),
      }),
    )

    // Before approval, so the approved event finds the offer's company.
    const claim = when(
      "applicant-has-cafe-offer",
      { offerIsOpen },
      ({ offerIsOpen }) => offerIsOpen,
    ).then(() =>
      claimCafeOfferStep(
        transform({ input, created }, ({ input, created }) => ({
          offer_id: input.cafe_offer_id!,
          company_id: created!.company.id,
        })),
      ),
    )

    // A café offer approves only the company that actually claimed it.
    const approved = transform(
      { invited, emailIsInvited, claim },
      ({ invited, emailIsInvited, claim }) =>
        invited && (emailIsInvited || Boolean(claim?.claimed)),
    )

    when(
      "new-application-submitted",
      { applicant },
      ({ applicant }) => !applicant.company,
    ).then(() =>
      emitEventStep({
        eventName: WholesaleEvents.ApplicationSubmitted,
        data: transform({ created, approved }, ({ created, approved }) => ({
          id: created!.company.id,
          ...(approved && { invited: true as const }),
        })),
      }),
    )

    when("applicant-is-invited", { approved }, ({ approved }) => approved).then(
      () =>
        approveCompanyWorkflow.runAsStep({
          input: transform({ created }, ({ created }) => ({
            company_id: created!.company.id,
            approved_by: "invite",
          })),
        }),
    )

    releaseLockStep({
      key: transform(
        { identityLockKey, offerLockKey, emailLockKey },
        ({ identityLockKey, offerLockKey, emailLockKey }) => [
          identityLockKey,
          ...offerLockKey,
          ...emailLockKey,
        ],
      ),
    })

    const result = transform(
      { applicant, created },
      ({ applicant, created }): WholesaleApplicationResult => {
        if (applicant.company) {
          return {
            company: applicant.company,
            customer_id: applicant.customer_id as string,
            created_customer: false,
            already_applied: true,
          }
        }
        return {
          company: created!.company,
          customer_id: created!.customer_id,
          created_customer: !applicant.customer_id,
          already_applied: false,
        }
      },
    )

    return new WorkflowResponse(result)
  },
)
