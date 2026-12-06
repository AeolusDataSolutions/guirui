/**
 * Fallback for parallel-route navigations that have no dashboard page. It
 * stays local and renders nothing; the account layout still picks the login
 * slot for signed-out visitors.
 */
export default function DefaultDashboard() {
  return null
}
