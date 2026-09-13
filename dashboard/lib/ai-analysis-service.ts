import type { BugCapsule } from "./types"
import { authFetch, API_BASE } from "./api"

export interface AIEvidenceItem {
  id: string
  label: string
  detail: string
}

export interface AIAnalysisResult {
  summary: string
  rootCause: string
  confidence: "High" | "Medium" | "Low"
  evidence: AIEvidenceItem[]
  suggestedFix: string
  suggestedFixLanguage: string
  relatedBugIds: string[]
  analyzedAt: string
  affectedFile?: string
  affectedFunction?: string
  isDemoAnalysis?: boolean
}

export const EVIDENCE_SOURCES = [
  { id: "error", label: "Error information" },
  { id: "timeline", label: "Failure timeline" },
  { id: "network", label: "Network activity" },
  { id: "state", label: "Application state" },
  { id: "code", label: "Source context" },
  { id: "git", label: "Git context" },
] as const

export async function runAnalysis(bug: BugCapsule): Promise<AIAnalysisResult> {
  const res = await authFetch(`${API_BASE}/api/capsules/${bug.id}/analyze`, { method: "POST" })
  
  if (res.status === 402) {
      const data = await res.json()
      throw new Error(`Insufficient credits.`)
  }
  
  if (!res.ok) {
      if (res.status === 401) {
          throw new Error("Please sign in again.")
      }
      throw new Error("Failed to run AI analysis.")
  }
  
  const data = await res.json()
  return data as AIAnalysisResult
}
