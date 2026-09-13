import type { BugCapsule } from "@ctrlplus/shared"
import { createClient } from "./supabase/client"

export const API_BASE = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000").replace(/\/+$/, "")

export async function authFetch(url: string, options: RequestInit = {}) {
  const supabase = createClient()
  const { data: { session } } = await supabase.auth.getSession()
  
  const headers = new Headers(options.headers || {})
  if (session?.access_token) {
    headers.set("Authorization", `Bearer ${session.access_token}`)
  }

  if (options.body && typeof options.body === "string" && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }
  
  const targetUrl = url.startsWith("http://") || url.startsWith("https://")
    ? url
    : `${API_BASE}${url.startsWith("/") ? "" : "/"}${url}`

  return fetch(targetUrl, { ...options, headers })
}

export function getApiErrorMessage(errData: any): string {
  if (!errData) return "An unknown error occurred"
  
  if (typeof errData === "string") return errData
  
  if (errData.detail) {
    if (typeof errData.detail === "string") return errData.detail
    if (Array.isArray(errData.detail)) {
      const firstError = errData.detail[0]
      if (firstError?.msg) return firstError.msg
      return "Validation error"
    }
    if (typeof errData.detail === "object") {
      if (errData.detail.message) return errData.detail.message
      if (errData.detail.code) return errData.detail.code
      return "An error occurred"
    }
  }
  
  if (errData.error) return errData.error
  if (errData.message) return errData.message
  
  return "An unknown error occurred"
}

export async function healthCheck(): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/health`, { method: "GET" })
    return res.ok
  } catch (error) {
    return false
  }
}

export async function getCapsules(): Promise<BugCapsule[]> {
  const res = await authFetch(`${API_BASE}/api/capsules`, { cache: "no-store" })
  if (!res.ok) throw new Error("Failed to fetch capsules")
  const data = await res.json()
  return data.success ? data.capsules : []
}

export async function getCapsule(id: string): Promise<BugCapsule | null> {
  const res = await authFetch(`${API_BASE}/api/capsules/${id}`, { cache: "no-store" })
  if (res.status === 401) throw new Error("401")
  if (!res.ok) return null
  const data = await res.json()
  return data.success ? data.capsule : null
}

export async function getReplay(id: string): Promise<any> {
  const res = await authFetch(`${API_BASE}/api/capsules/${id}/replay`, {
    method: "POST",
    cache: "no-store"
  })
  if (res.status === 401) throw new Error("401")
  if (!res.ok) return null
  const data = await res.json()
  return data.success ? data.replay : null
}
