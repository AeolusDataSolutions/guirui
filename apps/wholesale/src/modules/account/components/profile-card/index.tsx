"use client"

import { updateCustomer } from "@/lib/data/customer"
import Button from "@/modules/common/components/button"
import Input from "@/modules/common/components/input"
import Container from "@/modules/common/components/panel"
import { B2BCustomer } from "@/types/global"
import { Text, toast } from "@medusajs/ui"
import { useRouter } from "next/navigation"
import { type FormEvent, useState } from "react"

const initialFields = (customer: B2BCustomer) => ({
  first_name: customer.first_name ?? "",
  last_name: customer.last_name ?? "",
  phone: customer.phone ?? "",
})

const ProfileCard = ({ customer }: { customer: B2BCustomer }) => {
  const router = useRouter()
  const [isEditing, setIsEditing] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [savedNotice, setSavedNotice] = useState(false)
  const [customerData, setCustomerData] = useState(() => initialFields(customer))

  const handleEdit = () => {
    setCustomerData(initialFields(customer))
    setError(null)
    setSavedNotice(false)
    setIsEditing(true)
  }

  const handleCancel = () => {
    setCustomerData(initialFields(customer))
    setError(null)
    setIsEditing(false)
  }

  const handleSave = async (event?: FormEvent<HTMLFormElement>) => {
    event?.preventDefault()
    setIsSaving(true)
    setError(null)

    try {
      await updateCustomer({
        first_name: customerData.first_name.trim(),
        last_name: customerData.last_name.trim(),
        phone: customerData.phone.trim(),
      })
      setIsEditing(false)
      setSavedNotice(true)
      toast.success("Profile updated")
      router.refresh()
    } catch {
      const message = "Could not update your profile. Please try again."
      setError(message)
      toast.error(message)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <div className="h-fit">
      <Container className="p-0 overflow-hidden">
        {isEditing ? (
          <form onSubmit={handleSave} data-testid="wholesale-profile-form">
            <div className="grid grid-cols-1 gap-4 border-b border-mist p-4 sm:grid-cols-2">
              <Input
                label="First name"
                name="first_name"
                value={customerData.first_name}
                onChange={(e) =>
                  setCustomerData((prev) => ({
                    ...prev,
                    first_name: e.target.value,
                  }))
                }
                disabled={isSaving}
                data-testid="first-name-input"
              />
              <Input
                label="Last name"
                name="last_name"
                value={customerData.last_name}
                onChange={(e) =>
                  setCustomerData((prev) => ({
                    ...prev,
                    last_name: e.target.value,
                  }))
                }
                disabled={isSaving}
                data-testid="last-name-input"
              />
              <div className="flex flex-col justify-center gap-y-1">
                <Text className="text-xs font-medium text-ink">Email</Text>
                <Text className="text-ink-muted">{customer.email}</Text>
              </div>
              <Input
                label="Phone"
                name="phone"
                type="tel"
                value={customerData.phone}
                onChange={(e) =>
                  setCustomerData((prev) => ({
                    ...prev,
                    phone: e.target.value,
                  }))
                }
                disabled={isSaving}
                data-testid="phone-input"
              />
              {error && (
                <p role="alert" className="text-sm text-ember sm:col-span-2">
                  {error}
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 bg-paper-deep p-4">
              <Button
                type="button"
                variant="secondary"
                onClick={handleCancel}
                disabled={isSaving}
                data-testid="profile-cancel-button"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                variant="primary"
                isLoading={isSaving}
                disabled={isSaving}
                data-testid="profile-save-button"
              >
                Save
              </Button>
            </div>
          </form>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 border-b border-mist p-4 sm:grid-cols-2">
              <div className="flex flex-col gap-y-1">
                <Text className="font-medium text-ink">First Name</Text>
                <Text className="text-ink-muted">
                  {customer.first_name?.trim() || "—"}
                </Text>
              </div>
              <div className="flex flex-col gap-y-1">
                <Text className="font-medium text-ink">Last Name</Text>
                <Text className="text-ink-muted">
                  {customer.last_name?.trim() || "—"}
                </Text>
              </div>
              <div className="flex flex-col gap-y-1">
                <Text className="font-medium text-ink">Email</Text>
                <Text className="text-ink-muted">{customer.email}</Text>
              </div>
              <div className="flex flex-col gap-y-1">
                <Text className="font-medium text-ink">Phone</Text>
                <Text className="text-ink-muted">
                  {customer.phone?.trim() || "—"}
                </Text>
              </div>
              {savedNotice && (
                <p role="status" className="text-sm text-ink sm:col-span-2">
                  Profile updated.
                </p>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 bg-paper-deep p-4">
              <Button
                type="button"
                variant="secondary"
                onClick={handleEdit}
                data-testid="profile-edit-button"
              >
                Edit
              </Button>
            </div>
          </>
        )}
      </Container>
    </div>
  )
}

export default ProfileCard
