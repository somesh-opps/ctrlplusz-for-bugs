import { Button } from "@/components/ui/button"
import { Globe } from "lucide-react"

export function EmptyApplicationsState({ onAdd }: { onAdd: () => void }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-lg border border-dashed border-border py-16 text-center">
      <div className="mb-4 flex size-12 items-center justify-center rounded-full bg-secondary text-muted-foreground">
        <Globe className="size-6" />
      </div>
      <h3 className="mb-1 text-lg font-semibold text-foreground">No applications yet</h3>
      <p className="mb-6 max-w-md text-sm text-muted-foreground">
        Add your first application to start capturing and investigating software failures.
      </p>
      <Button onClick={onAdd}>
        + Add Application
      </Button>
    </div>
  )
}
