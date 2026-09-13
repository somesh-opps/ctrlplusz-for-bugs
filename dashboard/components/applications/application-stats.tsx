import { StatCard } from "@/components/stat-card"
import { AppWindow, Link2, Wrench, Bug } from "lucide-react"
import { useApplications } from "@/lib/applications-context"

export function ApplicationStats() {
  const { applications } = useApplications()
  
  const total = applications.length
  const connected = applications.filter(a => a.status === "connected").length
  const setupRequired = applications.filter(a => a.status === "setup_required").length
  const totalBugs = applications.reduce((sum, app) => sum + (app.bugCount || 0), 0)

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatCard label="Total Applications" value={total.toString()} delta="" icon={AppWindow} />
      <StatCard label="Connected" value={connected.toString()} delta="" icon={Link2} tone="success" />
      <StatCard label="Setup Required" value={setupRequired.toString()} delta="" icon={Wrench} tone="info" />
      <StatCard label="Bug Capsules" value={totalBugs.toString()} delta="" icon={Bug} tone="critical" />
    </div>
  )
}
