"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "@/lib/utils"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import {
  Bug,
  ChevronsUpDown,
  Cog,
  Gauge,
  LayoutGrid,
  Link2,
  PlaySquare,
  Sparkles,
} from "lucide-react"

const workspaceNav = [
  { href: "/", label: "Overview", icon: Gauge },
  { href: "/bugs", label: "Bug Capsules", icon: Bug },
  { href: "/replay-sessions", label: "Replay Sessions", icon: PlaySquare },
]

const analysisNav = [
  { href: "/ai-insights", label: "AI Insights", icon: Sparkles },
  { href: "/related-bugs", label: "Related Bugs", icon: Link2 },
]

const projectNav = [
  { href: "/applications", label: "Applications", icon: LayoutGrid },
  { href: "/settings", label: "Settings", icon: Cog },
]

function NavSection({
  title,
  items,
  pathname,
}: {
  title: string
  items: { href: string; label: string; icon: typeof Gauge }[]
  pathname: string
}) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="px-2 pb-1 text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
        {title}
      </span>
      {items.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href)
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "flex items-center gap-2.5 rounded-md px-2 py-1.5 text-sm transition-colors",
              active
                ? "bg-sidebar-accent text-sidebar-accent-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
            )}
          >
            <Icon className="size-4 shrink-0" />
            <span className="truncate">{item.label}</span>
          </Link>
        )
      })}
    </div>
  )
}

export function AppSidebar() {
  const pathname = usePathname()

  return (
    <aside className="flex h-screen w-60 shrink-0 flex-col border-r border-sidebar-border bg-sidebar">
      <div className="flex items-center gap-2 border-b border-sidebar-border px-4 py-4">
        <div className="flex size-7 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <Bug className="size-4" />
        </div>
        <span className="text-sm font-semibold tracking-tight text-sidebar-foreground">BUG REPLAY</span>
      </div>

      <nav className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
        <NavSection title="Workspace" items={workspaceNav} pathname={pathname} />
        <NavSection title="Analysis" items={analysisNav} pathname={pathname} />
        <NavSection title="Project" items={projectNav} pathname={pathname} />
      </nav>

      <div className="border-t border-sidebar-border p-3">
        <button className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left hover:bg-sidebar-accent/60">
          <Avatar className="size-7">
            <AvatarFallback className="bg-secondary text-xs">DV</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-xs font-medium text-sidebar-foreground">Developer</span>
            <span className="truncate text-[11px] text-muted-foreground">Demo Workspace</span>
          </div>
          <ChevronsUpDown className="size-3.5 text-muted-foreground" />
        </button>
        <div className="mt-3 px-2">
          <p className="text-[11px] font-medium text-sidebar-foreground/60">BUG REPLAY</p>
          <p className="text-[11px] text-muted-foreground/60">Developer Intelligence</p>
        </div>
      </div>
    </aside>
  )
}
