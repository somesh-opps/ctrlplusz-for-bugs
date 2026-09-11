/**
 * AI Analysis Service
 *
 * Provides a mock implementation of bug analysis.
 * Replace `runAnalysis` with a real API call when the backend is ready.
 *
 * Future integration:
 *   const res = await fetch(`/api/bugs/${bugId}/analyze`, { method: "POST" })
 *   return res.json() as AIAnalysisResult
 */

import type { BugCapsule } from "./types"
import { getMockRelatedBugs } from "./mock-data"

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
}

/** Evidence sources shown during the loading checklist */
export const EVIDENCE_SOURCES = [
  { id: "error", label: "Error information" },
  { id: "timeline", label: "Failure timeline" },
  { id: "network", label: "Network activity" },
  { id: "state", label: "Application state" },
  { id: "code", label: "Source context" },
  { id: "git", label: "Git context" },
] as const

/**
 * Mock AI analysis. Accepts a BugCapsule so the architecture is
 * ready to serialize it into a real API request body later.
 */
export async function runAnalysis(bug: BugCapsule): Promise<AIAnalysisResult> {
  // Simulate network latency (replace with: return fetchAnalysis(bug))
  await new Promise((resolve) => setTimeout(resolve, 2800))

  // Mock response — mirrors what the backend would eventually return
  const mockResponses: Record<string, AIAnalysisResult> = {
    "BUG-204": {
      summary:
        "The user entered ₹500 and clicked Pay Now. The payment request to /payment returned HTTP 500, followed immediately by a TypeError in payment.js.",
      rootCause:
        "`paymentAmount` appears to be undefined when `processPayment()` executes. The value was likely never assigned from the form input before the function was called.",
      confidence: "High",
      evidence: [
        {
          id: "ev1",
          label: "Application state shows paymentAmount = undefined",
          detail: "Captured state: amount=500, paymentAmount=null, balance=2000",
        },
        {
          id: "ev2",
          label: "Failure originates at payment.js:42",
          detail: "paymentAmount.toFixed(2) throws when paymentAmount is undefined",
        },
        {
          id: "ev3",
          label: "Error occurs immediately after clicking Pay Now",
          detail: "Timeline gap between click (10:21:38) and error (10:21:40) is 2s",
        },
        {
          id: "ev4",
          label: "POST /payment returned HTTP 500",
          detail: "Request duration: 842ms — server received the malformed payload",
        },
        {
          id: "ev5",
          label: "Git commit 'Refactor payment flow' modified payment.js",
          detail: "Commit a82f31c — +12 -7 lines in payment.js",
        },
      ],
      suggestedFix: `const paymentAmount = Number(amount)\nprocessPayment(paymentAmount)`,
      suggestedFixLanguage: "javascript",
      relatedBugIds: ["BUG-101"],
      analyzedAt: new Date().toISOString(),
    },
  }

  const aiData = bug.ai as any || {}
  const related = getMockRelatedBugs(bug.id)

  return (
    mockResponses[bug.id] ?? {
      summary: aiData.summary || `The failure in ${bug.id} was reconstructed from captured events and application state.`,
      rootCause: aiData.rootCause || "Unknown root cause",
      confidence: aiData.confidence || "Low",
      evidence: (aiData.evidence || []).map((e: any) => ({ id: e.id, label: e.label, detail: "" })),
      suggestedFix: aiData.suggestedFix || "",
      suggestedFixLanguage: aiData.suggestedFixLanguage || "typescript",
      relatedBugIds: related.map((r: any) => r.id),
      analyzedAt: new Date().toISOString(),
    }
  )
}
