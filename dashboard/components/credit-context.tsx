"use client"

import React, { createContext, useContext, useState, useEffect, ReactNode } from "react"
import { authFetch, API_BASE } from "@/lib/api"

interface AICosts {
  root_cause: number
  suggested_fix: number
  code_diff: number
  full_analysis: number
}

interface CreditContextType {
  credits: number | null
  costs: AICosts | null
  refreshCredits: () => Promise<void>
  loading: boolean
}

const CreditContext = createContext<CreditContextType | undefined>(undefined)

export function CreditProvider({ children }: { children: ReactNode }) {
  const [credits, setCredits] = useState<number | null>(null)
  const [costs, setCosts] = useState<AICosts | null>(null)
  const [loading, setLoading] = useState(true)

  const refreshCredits = async () => {
    try {
      const res = await authFetch(`${API_BASE}/api/credits/balance`)
      if (res.ok) {
        const data = await res.json()
        setCredits(data.credits ?? 0)
        if (data.costs) {
          setCosts(data.costs)
        }
      }
    } catch (err) {
      console.error("Failed to fetch credits:", err)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    refreshCredits()
  }, [])

  return (
    <CreditContext.Provider value={{ credits, costs, refreshCredits, loading }}>
      {children}
    </CreditContext.Provider>
  )
}

export function useCredits() {
  const context = useContext(CreditContext)
  if (context === undefined) {
    throw new Error("useCredits must be used within a CreditProvider")
  }
  return context
}
