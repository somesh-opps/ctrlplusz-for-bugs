export type { BugCapsule, BugSource, BugStatus, BugError, NetworkEntry, EnvironmentInfo } from '@ctrlplus/shared'
export type { BugEvent, BugEventType } from '@ctrlplus/shared'

export type BugSeverity = "critical" | "high" | "medium" | "low"

export interface ApplicationState {
  [key: string]: string | number | boolean | null | any[]
}

export interface CodeContext {
  file: string
  line: number
  language: string
  code: string
  highlightLine: number
}

export interface GitContext {
  commit: string
  message: string
  author: string
  branch: string
  changedFiles: string[]
  linesAdded?: number
  linesRemoved?: number
}

export interface AIEvidence {
  id: string
  label: string
}

export interface AIAnalysis {
  summary: string
  rootCause: string
  confidence: "High" | "Medium" | "Low"
  evidence: AIEvidence[]
  suggestedFix: string
  suggestedFixLanguage: string
}

export interface RelatedBug {
  id: string
  source: "production" | "development"
  title: string
}

export interface ActivityItem {
  id: string
  label: string
  timestamp: string
}

export type ApplicationStatus = "connected" | "setup_required" | "not_connected"
export type ApplicationEnvironment = "development" | "staging" | "production"
export type Framework = "React" | "Next.js" | "Vue" | "Angular" | "Vanilla JavaScript" | "Other"

export interface Application {
  id: string
  name: string
  description?: string
  url: string
  environment: ApplicationEnvironment
  framework?: Framework | string
  status: ApplicationStatus
  bugCount: number
  criticalCount: number
  lastEventAt?: string
  lastEvent?: string
  apiKey?: string
  applicationId: string
  sdkVersion: string
}
