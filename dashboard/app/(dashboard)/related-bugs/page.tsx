"use client"
import { useEffect, useState } from "react"

import { getCapsules } from "@/lib/api"
import { TopHeader } from "@/components/top-header"
import { RelatedBugs } from "@/components/related-bugs"
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "@/components/ui/empty"
import { Link2 } from "lucide-react"

export default function RelatedBugsPage() {
  const [bugCapsules, setBugCapsules] = useState<any[]>([])
  
  useEffect(() => {
    getCapsules().then(setBugCapsules).catch(console.error)
  }, [])
  const withRelations = bugCapsules.filter((b) => false)

  return (
    <>
      <TopHeader crumbs={[{ label: "Related Bugs" }]} />
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-5 p-6">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-foreground">Related Bugs</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Cross-environment intelligence linking failures that likely share a root cause.
            </p>
          </div>

          {withRelations.length === 0 ? (
            <Empty className="border border-dashed border-border py-16">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Link2 />
                </EmptyMedia>
                <EmptyTitle>No related bugs yet</EmptyTitle>
                <EmptyDescription>Bug Capsules with shared evidence will appear here.</EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {withRelations.map((bug) => (
                <RelatedBugs
                  key={bug.id}
                  currentId={bug.id}
                  currentTitle={bug.error.name || bug.error.message}
                  currentSource={bug.source}
                  related={[]}
                  sharedCause={((bug as any).ai as any)?.rootCause}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  )
}
