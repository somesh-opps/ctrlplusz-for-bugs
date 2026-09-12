"use client"

import React, { createContext, useContext, useState, ReactNode, useEffect } from "react"
import { Application, ApplicationEnvironment } from "./types"
import { authFetch } from "./api"
const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000"
import { toast } from "sonner"

interface ApplicationsContextType {
  applications: Application[]
  loading: boolean
  addApplication: (app: { name: string; url: string; environment: ApplicationEnvironment; description?: string }) => Promise<Application | null>
  editApplication: (id: string, updates: Partial<Application>) => Promise<void>
  removeApplication: (id: string) => Promise<void>
  refreshApplications: () => Promise<void>
}

const ApplicationsContext = createContext<ApplicationsContextType | undefined>(undefined)

export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const [applications, setApplications] = useState<Application[]>([])
  const [loading, setLoading] = useState(true)

  const fetchApplications = async () => {
    try {
      setLoading(true)
      const res = await authFetch(`${API_BASE}/api/applications/`)
      if (res.ok) {
        const data = await res.json()
        setApplications(data.applications || [])
      }
    } catch (e) {
      console.error("Failed to fetch applications", e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchApplications()
  }, [])

  const addApplication = async (appInfo: { name: string; url: string; environment: ApplicationEnvironment; description?: string }) => {
    try {
      const res = await authFetch(`${API_BASE}/api/applications/`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(appInfo)
      })
      if (!res.ok) {
        const err = await res.json()
                let errMsg = "Failed to create application"
        if (err.detail && Array.isArray(err.detail)) {
          errMsg = err.detail.map((e: any) => `${e.loc.join('.')}: ${e.msg}`).join(', ')
        } else if (err.detail && typeof err.detail === 'string') {
          errMsg = err.detail
        } else if (err.error) {
          errMsg = err.error
        }
        toast.error(errMsg)
        return null
      }
      const data = await res.json()
      setApplications(prev => [data.application, ...prev])
      return data.application
    } catch (e) {
      toast.error("Network error creating application")
      return null
    }
  }

  const editApplication = async (id: string, updates: Partial<Application>) => {
    try {
      const res = await authFetch(`${API_BASE}/api/applications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(updates)
      })
      if (res.ok) {
        const data = await res.json()
        setApplications(prev => prev.map(app => (app.id === id ? data.application : app)))
        toast.success("Application updated")
      } else {
        toast.error("Failed to update application")
      }
    } catch (e) {
      toast.error("Network error updating application")
    }
  }

  const removeApplication = async (id: string) => {
    try {
      const res = await authFetch(`${API_BASE}/api/applications/${id}`, {
        method: "DELETE"
      })
      if (res.ok) {
        setApplications(prev => prev.filter(app => app.id !== id))
        toast.success("Application deleted")
      } else {
        toast.error("Failed to delete application")
      }
    } catch (e) {
      toast.error("Network error deleting application")
    }
  }

  return (
    <ApplicationsContext.Provider value={{ applications, loading, addApplication, editApplication, removeApplication, refreshApplications: fetchApplications }}>
      {children}
    </ApplicationsContext.Provider>
  )
}

export function useApplications() {
  const context = useContext(ApplicationsContext)
  if (context === undefined) {
    throw new Error("useApplications must be used within an ApplicationsProvider")
  }
  return context
}
