"use client"


"use client"
import { useState, useEffect } from "react"
import Link from "next/link"
import { BugStatusBadge } from "@/components/bug-badges"

export default function BugsPage() {
  const [bugs, setBugs] = useState<any[]>([])
  
  useEffect(() => {
    import("@/lib/api").then(({ getCapsules }) => {
      getCapsules().then(setBugs).catch(console.error)
    })
  }, [])

  return (
    <div className="flex-1 space-y-4 p-8 pt-6">
      <h2 className="text-3xl font-bold tracking-tight">Bug Capsules</h2>
      <div className="border rounded-lg">
        <table className="w-full text-left">
          <thead>
            <tr className="border-b"><th className="p-4">ID</th><th className="p-4">Source</th><th className="p-4">Error</th><th className="p-4">Status</th></tr>
          </thead>
          <tbody>
            {bugs.map((bug: any) => (
              <tr key={bug.id} className="border-b">
                <td className="p-4"><Link href={`/bugs/${bug.id}`} className="text-blue-500 hover:underline">{bug.id.substring(0, 8)}</Link></td>
                <td className="p-4">{bug.source}</td>
                <td className="p-4">{bug.error?.message}</td>
                <td className="p-4"><BugStatusBadge status={bug.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}
