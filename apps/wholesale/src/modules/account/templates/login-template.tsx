import Login from "@/modules/account/components/login"

export default function LoginTemplate({
  countryCode,
}: {
  countryCode: string
}) {
  return (
    <div className="content-container flex justify-center py-12 small:py-24">
      <Login countryCode={countryCode} />
    </div>
  )
}
