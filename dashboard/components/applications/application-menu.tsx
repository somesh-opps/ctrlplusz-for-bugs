"use client"

import { Application } from "@/lib/types"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator
} from "@/components/ui/dropdown-menu"
import { MoreHorizontal, ExternalLink, Bug, Wrench, Edit, Trash2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { EditApplicationModal } from "./edit-application-modal"
import { RemoveApplicationDialog } from "./remove-application-dialog"
import { SDKIntegrationModal } from "./sdk-integration-modal"

export function ApplicationMenu({ application }: { application: Application }) {
  const router = useRouter()
  const [editOpen, setEditOpen] = useState(false)
  const [removeOpen, setRemoveOpen] = useState(false)
  const [sdkOpen, setSdkOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground">
          <MoreHorizontal className="size-4" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-48">
          <DropdownMenuItem onClick={() => router.push(`/applications/${application.id}`)}>
            <ExternalLink className="mr-2 size-4" /> View Application
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => router.push(`/applications/${application.id}`)}>
            <Bug className="mr-2 size-4" /> View Bug Capsules
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setSdkOpen(true)}>
            <Wrench className="mr-2 size-4" /> SDK Integration
          </DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={() => setEditOpen(true)}>
            <Edit className="mr-2 size-4" /> Edit Application
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setRemoveOpen(true)} className="text-status-critical focus:text-status-critical">
            <Trash2 className="mr-2 size-4" /> Remove Application
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <EditApplicationModal open={editOpen} onOpenChange={setEditOpen} application={application} />
      <RemoveApplicationDialog open={removeOpen} onOpenChange={setRemoveOpen} application={application} />
      <SDKIntegrationModal open={sdkOpen} onOpenChange={setSdkOpen} application={application} />
    </>
  )
}
