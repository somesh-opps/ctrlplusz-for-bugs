"use client"

import { useState } from "react"
import { TopHeader } from "@/components/top-header"
import { ApplicationStats } from "@/components/applications/application-stats"
import { ApplicationCard } from "@/components/applications/application-card"
import { AddApplicationModal } from "@/components/applications/add-application-modal"
import { EmptyApplicationsState } from "@/components/applications/empty-applications-state"
import { HowItWorks } from "@/components/applications/how-it-works"
import { useApplications } from "@/lib/applications-context"
import { Button } from "@/components/ui/button"
import { Plus } from "lucide-react"

export default function ApplicationsPage() {
  const { applications } = useApplications()
  const [addModalOpen, setAddModalOpen] = useState(false)

  return (
    <>
      <TopHeader crumbs={[{ label: "Applications" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl font-semibold tracking-tight text-foreground">Applications</h1>
              <p className="mt-1 text-sm text-muted-foreground">Manage the applications connected to BUG REPLAY.</p>
            </div>
            <Button onClick={() => setAddModalOpen(true)}>
              <Plus className="mr-2 size-4" />
              Add Application
            </Button>
          </div>

          <ApplicationStats />

          <div className="mt-2">
            {applications.length === 0 ? (
              <EmptyApplicationsState onAdd={() => setAddModalOpen(true)} />
            ) : (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {applications.map(app => (
                  <ApplicationCard key={app.id} application={app} />
                ))}
              </div>
            )}
          </div>

          <HowItWorks />
        </div>
      </div>
      
      <AddApplicationModal open={addModalOpen} onOpenChange={setAddModalOpen} />
    </>
  )
}
