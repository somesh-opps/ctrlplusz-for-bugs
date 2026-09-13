import type { BugError } from "@/lib/types"

export function ErrorSummary({ error }: { error: BugError | undefined | null }) {
  if (!error) return <span className="text-sm text-muted-foreground">Unknown Error</span>

  const primary = error.name || "Error"
  let secondary = error.message || "Unknown error occurred"

  return (
    <div className="flex flex-col">
      <span className="text-sm font-semibold text-foreground truncate max-w-[300px]" title={primary}>
        {primary}
      </span>
      <span className="text-xs text-muted-foreground truncate max-w-[300px]" title={secondary}>
        {secondary}
      </span>
    </div>
  )
}
