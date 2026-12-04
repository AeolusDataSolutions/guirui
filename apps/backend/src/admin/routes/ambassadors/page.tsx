import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Users } from "@medusajs/icons"
import { Container, Tabs } from "@medusajs/ui"
import { AmbassadorsTab } from "./components/ambassadors-tab"
import { ApplicationsTab } from "./components/applications-tab"
import { ReportTab } from "./components/report-tab"

const AmbassadorsPage = () => (
  <Container className="overflow-hidden p-0">
    <Tabs defaultValue="ambassadors">
      <Tabs.List className="px-6 pt-4">
        <Tabs.Trigger value="ambassadors">Ambassadors</Tabs.Trigger>
        <Tabs.Trigger value="applications">Applications</Tabs.Trigger>
        <Tabs.Trigger value="report">Monthly report</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="ambassadors">
        <AmbassadorsTab />
      </Tabs.Content>
      <Tabs.Content value="applications">
        <ApplicationsTab />
      </Tabs.Content>
      <Tabs.Content value="report">
        <ReportTab />
      </Tabs.Content>
    </Tabs>
  </Container>
)

export const config = defineRouteConfig({
  label: "Ambassadors",
  icon: Users,
})

export default AmbassadorsPage
