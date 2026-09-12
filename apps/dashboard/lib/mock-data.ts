import type { BugCapsule } from "@ctrlplus/shared"
import type { ActivityItem, BugSeverity, RelatedBug } from "./types"

export const bugCapsules: BugCapsule[] = [
  {
    id: "BUG-204",
    source: "production",
    status: "investigating",
    createdAt: Date.now() - 2 * 60 * 1000,
    sessionId: "#82931",
    error: {
      name: "Payment crashes after clicking Pay",
      message: "Cannot read properties of undefined (reading 'toFixed')",
      stack: `at processPayment (payment.js:42:18)\nat handlePayment (payment.js:67:12)\nat onClick (Payment.tsx:31:9)\nat HTMLUnknownElement.callCallback (react-dom.development.js:4164:14)\nat Object.invokeGuardedCallbackDev (react-dom.development.js:4213:16)`,
    },
    events: [
      ({ id: "e1", type: "navigation", timestamp: 1694434891000, label: "Page Open", detail: "/payment" } as any),
      ({ id: "e2", type: "custom", timestamp: 1694434895000, label: "User Input", detail: "Amount entered: ₹500" } as any),
      ({ id: "e3", type: "click", timestamp: 1694434898000, label: "Click", detail: "Pay Now" } as any),
      ({ id: "e4", type: "network", timestamp: 1694434899000, label: "Network Request", detail: "POST /payment" } as any),
      ({ id: "e5", type: "error", timestamp: 1694434900000, label: "Network Error", detail: "HTTP 500" } as any),
      ({ id: "e6", type: "error", timestamp: 1694434900000, label: "JavaScript Error", detail: "TypeError: paymentAmount is undefined" } as any),
    ],
    network: [
      {
        method: "POST",
        url: "/payment",
        status: 500,
        duration: 842,
        timestamp: 1694434899000,
        sessionId: "#82931"
      }
    ],
    state: { amount: 500, paymentAmount: null, balance: 2000 },
    environment: {
      userAgent: "Chrome 129",
      platform: "Windows 11",
      appVersion: "1.0.0",
      url: "https://payflow.com/payment",
      referrer: "https://payflow.com/cart",
      screenWidth: 1920,
      screenHeight: 1080,
      language: "en-US",
      timezone: "UTC"
    },
    codeContext: {
      file: "payment.js",
      line: 42,
      language: "javascript",
      highlightLine: 1,
      code: `function processPayment() {\n  const formattedAmount = paymentAmount.toFixed(2)\n\n  return fetch("/payment", {\n    method: "POST",\n    body: JSON.stringify({\n      amount: formattedAmount\n    })\n  })\n}`,
    },
    gitContext: {
      commit: "a82f31c",
      message: "Refactor payment flow",
      author: "s.reddy",
      branch: "main",
      changedFiles: ["payment.js", "checkout/form.tsx", "api/payment/route.ts"],
      linesAdded: 12,
      linesRemoved: 7,
    },
    ai: {
      summary: "User clicked the Pay Now button after entering ₹500. The payment request returned HTTP 500 and the application subsequently threw a TypeError.",
      rootCause: "paymentAmount is undefined when the payment processing function executes.",
      confidence: "High",
      evidence: [
        { id: "ev1", label: "paymentAmount = undefined" },
        { id: "ev2", label: "Error originated in payment.js" },
        { id: "ev3", label: "Failure occurred immediately after Pay Now" },
        { id: "ev4", label: "/payment returned HTTP 500" },
      ],
      suggestedFix: `const paymentAmount = Number(amount)\nprocessPayment(paymentAmount)`,
      suggestedFixLanguage: "javascript",
    },
  },
  {
    id: "BUG-203",
    source: "production",
    status: "fix_proposed",
    createdAt: Date.now() - 18 * 60 * 1000,
    sessionId: "#82918",
    error: {
      name: "Login request timeout",
      message: "Request to /auth/login timed out after 30000ms",
    },
    events: [
      ({ id: "e1", type: "navigation", timestamp: 1694434911000, label: "Page Open", detail: "/login" } as any),
    ],
    network: [
      { method: "POST", url: "/auth/login", status: 504, duration: 30000, timestamp: 1694434911000, sessionId: "#82918" }
    ],
    state: { retryCount: 0, sessionActive: 0 },
    environment: {
      userAgent: "Safari 17",
      platform: "macOS 14",
      appVersion: "1.0.0",
      url: "https://payflow.com/login",
      referrer: "https://payflow.com",
      screenWidth: 1440,
      screenHeight: 900,
      language: "en-US",
      timezone: "UTC"
    },
    codeContext: {
      file: "auth-client.ts",
      line: 18,
      language: "typescript",
      highlightLine: 1,
      code: `export async function login(payload: LoginPayload) {\n  const res = await fetch("/auth/login", { method: "POST", body: JSON.stringify(payload) })\n  return res.json()\n}`,
    },
    gitContext: {
      commit: "f19e02b",
      message: "Increase auth session timeout",
      author: "a.chen",
      branch: "main",
      changedFiles: ["auth-client.ts", "middleware.ts"],
    },
    ai: {
      summary: "The login request stalled and exceeded the client timeout, likely due to a downstream auth service delay.",
      rootCause: "The /auth/login endpoint is not responding within the expected time window under load.",
      confidence: "Medium",
      evidence: [{ id: "ev1", label: "Request duration: 30000ms" }],
      suggestedFix: `const res = await fetch("/auth/login", {\n  method: "POST",\n  body: JSON.stringify(payload),\n  signal: AbortSignal.timeout(8000),\n})`,
      suggestedFixLanguage: "typescript",
    },
  },
  {
    id: "BUG-202",
    source: "development",
    status: "detected",
    createdAt: Date.now() - 60 * 60 * 1000,
    sessionId: "#82887",
    error: {
      name: "Undefined user object",
      message: "Cannot read properties of undefined (reading 'name')",
    },
    events: [
      ({ id: "e1", type: "navigation", timestamp: 1694434921000, label: "Page Open", detail: "/dashboard" } as any),
    ],
    network: [],
    state: {},
    environment: {
      userAgent: "Chrome 129",
      platform: "macOS 14",
      appVersion: "1.0.0",
      url: "http://localhost:3000/dashboard",
      referrer: "",
      screenWidth: 1440,
      screenHeight: 900,
      language: "en-US",
      timezone: "UTC"
    },
    codeContext: {
      file: "dashboard.tsx",
      line: 12,
      language: "typescript",
      highlightLine: 1,
      code: `export function Dashboard() {\n  const { user } = useAuth()\n  return <div>Welcome, {user.name}</div>\n}`,
    },
    ai: {
      summary: "Component rendered before user object was fully loaded.",
      rootCause: "Missing null check for user.",
      confidence: "High",
      evidence: [],
      suggestedFix: `export function Dashboard() {\n  const { user } = useAuth()\n  if (!user) return null\n  return <div>Welcome, {user.name}</div>\n}`,
      suggestedFixLanguage: "typescript",
    }
  }
]

export const getBugById = (id: string) => bugCapsules.find((b) => b.id === id)

// Mock helper functions to provide UI metadata not present in the canonical BugCapsule
export const getMockSeverity = (id: string): BugSeverity => {
  if (id === "BUG-204") return "critical"
  if (id === "BUG-203") return "high"
  return "low"
}

export const getMockAssignee = (id: string): string => {
  if (id === "BUG-203") return "a.chen"
  return "Unassigned"
}

export const getMockVscodeAvailable = (id: string): boolean => {
  return id === "BUG-202"
}

export const getMockRelatedBugs = (id: string): RelatedBug[] => {
  if (id === "BUG-204") return [{ id: "BUG-101", source: "development", title: "paymentAmount undefined" }]
  return []
}

export const recentActivity: ActivityItem[] = [
  { id: "a1", label: "BUG-204 detected", timestamp: "2 min ago" },
  { id: "a2", label: "AI analysis completed for BUG-204", timestamp: "1 min ago" },
  { id: "a3", label: "BUG-198 marked Verified", timestamp: "14 min ago" },
  { id: "a4", label: "New development error captured", timestamp: "1 hour ago" },
  { id: "a5", label: "Production capsule linked to BUG-192", timestamp: "3 hours ago" },
]

export const kpiStats = {
  totalBugs: { value: 24, delta: "+12% from previous period" },
  critical: { value: 4, delta: "+2 today" },
  fixProposed: { value: 7, delta: "Awaiting verification" },
  verified: { value: 13, delta: "+5 this week" },
}
