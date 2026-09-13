"use client"

import { useEffect, useState } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { ChevronsUpDown } from "lucide-react"

export function UserChip() {
  const [email, setEmail] = useState<string | null>(null)
  const supabase = createClient()
  const router = useRouter()

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setEmail(user.email ?? null)
    })
    
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setEmail(session.user.email ?? null)
      } else {
        setEmail(null)
      }
    })
    
    return () => { subscription.unsubscribe() }
  }, [supabase.auth])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <button 
      onClick={email ? handleSignOut : () => router.push('/login')}
      className="flex w-full items-center gap-2.5 rounded-md px-2 py-2 text-left hover:bg-sidebar-accent/60 group"
      title={email ? "Sign out" : "Sign in"}
    >
      <Avatar className="size-7">
        <AvatarFallback className="bg-secondary text-xs">
          {email ? email.substring(0, 2).toUpperCase() : "G"}
        </AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-xs font-medium text-sidebar-foreground">
          {email ? email : "Guest"}
        </span>
        <span className="truncate text-[11px] text-muted-foreground group-hover:text-destructive transition-colors">
          {email ? "Sign Out" : "Sign In"}
        </span>
      </div>
      <ChevronsUpDown className="size-3.5 text-muted-foreground" />
    </button>
  )
}
