const requiredEnvs = [
  "NEXT_PUBLIC_MEDUSA_BACKEND_URL",
  "NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY",
]

function checkEnvVariables() {
  const missingEnvs = requiredEnvs.filter((key) => !process.env[key])

  if (missingEnvs.length) {
    console.error(
      `Missing required environment variables: ${missingEnvs.join(", ")}`
    )
    process.exit(1)
  }
}

module.exports = checkEnvVariables
