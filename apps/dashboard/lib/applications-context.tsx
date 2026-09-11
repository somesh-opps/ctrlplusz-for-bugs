"use client"

import React, { createContext, useContext, useState, ReactNode } from "react"
import { Application } from "./types"

interface ApplicationsContextType {
  applications: Application[]
  addApplication: (app: Omit<Application, "id" | "bugCount" | "criticalCount" | "status" | "applicationId" | "sdkVersion">) => void
  editApplication: (id: string, updates: Partial<Application>) => void
  removeApplication: (id: string) => void
}

const mockApplications: Application[] = [
  {
    id: "payflow",
    name: "PayFlow",
    description: "Payment and checkout application",
    url: "https://payflow-demo.vercel.app",
    environment: "production",
    status: "connected",
    bugCount: 8,
    criticalCount: 2,
    lastEvent: "2 minutes ago",
    applicationId: "app_payflow_8f32",
    sdkVersion: "0.1.0"
  },
  {
    id: "taskboard",
    name: "TaskBoard",
    description: "Team task management application",
    url: "https://taskboard-demo.vercel.app",
    environment: "staging",
    status: "connected",
    bugCount: 4,
    criticalCount: 1,
    lastEvent: "18 minutes ago",
    applicationId: "app_taskboard_21ac",
    sdkVersion: "0.1.0"
  },
  {
    id: "devcart",
    name: "DevCart",
    description: "Development e-commerce application",
    url: "http://localhost:3000",
    environment: "development",
    status: "setup_required",
    bugCount: 2,
    criticalCount: 1,
    lastEvent: "1 hour ago",
    applicationId: "app_devcart_93bd",
    sdkVersion: "Not connected"
  }
]

const ApplicationsContext = createContext<ApplicationsContextType | undefined>(undefined)

export function ApplicationsProvider({ children }: { children: ReactNode }) {
  const [applications, setApplications] = useState<Application[]>(mockApplications)

  const addApplication = (appInfo: Omit<Application, "id" | "bugCount" | "criticalCount" | "status" | "applicationId" | "sdkVersion">) => {
    const newApp: Application = {
      ...appInfo,
      id: appInfo.name.toLowerCase().replace(/[^a-z0-9]/g, "-"),
      status: "setup_required",
      bugCount: 0,
      criticalCount: 0,
      applicationId: `app_${appInfo.name.toLowerCase().replace(/[^a-z0-9]/g, "")}_${Math.random().toString(36).substring(2, 6)}`,
      sdkVersion: "Not connected",
      lastEvent: "Just now"
    }
    setApplications(prev => [newApp, ...prev])
  }

  const editApplication = (id: string, updates: Partial<Application>) => {
    setApplications(prev => prev.map(app => (app.id === id ? { ...app, ...updates } : app)))
  }

  const removeApplication = (id: string) => {
    setApplications(prev => prev.filter(app => app.id !== id))
  }

  return (
    <ApplicationsContext.Provider value={{ applications, addApplication, editApplication, removeApplication }}>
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
