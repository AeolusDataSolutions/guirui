import Login from "@/modules/account/components/login"

export default function LoginTemplate({
  countryCode,
  returnTo,
}: {
  countryCode: string
  returnTo: string | null
}) {
  return (
    <div className="content-container flex justify-center py-12 small:py-24">
      <Login countryCode={countryCode} returnTo={returnTo} />
    </div>
  )
}
