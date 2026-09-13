import { AppSidebar } from "@/components/app-sidebar"
import { ApplicationsProvider } from "@/lib/applications-context"

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <ApplicationsProvider>
      <div className="flex h-screen overflow-hidden bg-background">
        <AppSidebar />
        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">{children}</div>
      </div>
    </ApplicationsProvider>
  )
}
