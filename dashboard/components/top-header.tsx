import Link from "next/link"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Bell, ChevronRight, Search } from "lucide-react"

interface Crumb {
  label: string
  href?: string
}

export function TopHeader({
  crumbs,
  actions,
}: {
  crumbs: Crumb[]
  actions?: React.ReactNode
}) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between border-b border-border px-6">
      <div className="flex items-center gap-1.5 text-sm">
        {crumbs.map((crumb, i) => (
          <span key={crumb.label} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className="size-3.5 text-muted-foreground/50" />}
            {crumb.href ? (
              <Link href={crumb.href} className="text-muted-foreground hover:text-foreground">
                {crumb.label}
              </Link>
            ) : (
              <span className="font-mono font-medium text-foreground">{crumb.label}</span>
            )}
          </span>
        ))}
      </div>

      <div className="flex items-center gap-3">
        {actions}
        <Button variant="ghost" size="icon" aria-label="Search">
          <Search />
        </Button>
        <Button variant="ghost" size="icon" aria-label="Notifications">
          <Bell />
        </Button>
        <span className="hidden items-center gap-1.5 rounded-md border border-status-info/30 bg-status-info/10 px-2 py-1 text-xs font-medium text-status-info sm:flex">
          <span className="status-dot bg-status-info" />
          Demo Mode
        </span>
        <Avatar className="size-7">
          <AvatarFallback className="bg-secondary text-xs">DV</AvatarFallback>
        </Avatar>
      </div>
    </header>
  )
}
