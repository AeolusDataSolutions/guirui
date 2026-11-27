import { Container, Heading } from "@medusajs/ui"
import { ApprovalsTable } from "./components/approvals-table"

// Order approvals are disabled in Phase 1b. Keep this screen outside Medusa's route discovery.
export const Approvals = () => (
  <Container className="flex flex-col overflow-hidden p-0">
    <Heading className="px-6 pt-6">Approvals</Heading>
    <ApprovalsTable />
  </Container>
)
