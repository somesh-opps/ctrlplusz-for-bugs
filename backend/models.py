"""
backend/models.py

Pydantic v2 models that mirror the canonical BugCapsule contract defined in:
  packages/shared/src/capsule.ts
  packages/shared/src/events.ts

Every canonical JSON field name is preserved exactly. Python snake_case fields
use Field(alias="camelCase") so the backend accepts the SDK JSON payload
without renaming or discarding any canonical field.

populate_by_name=True is set on every model with aliases so that internal code
(services, tests) can address fields by Python name while the HTTP layer
accepts and emits the camelCase JSON form.
"""

import time
import uuid
from enum import Enum
from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel, Field, Extra

from pydantic import BaseModel, ConfigDict, Field


# ---------------------------------------------------------------------------
# SourceType — BugSource from packages/shared/src/capsule.ts
# ---------------------------------------------------------------------------

class SourceType(str, Enum):
    DEVELOPMENT = "development"
    PRODUCTION  = "production"


# ---------------------------------------------------------------------------
# CapsuleStatus — BugStatus from packages/shared/src/capsule.ts
#
# IMPORTANT: values are exact lowercase / snake_case strings from the
# canonical TypeScript union.  Previous "Detected", "Fix Proposed" etc.
# are replaced.
# ---------------------------------------------------------------------------

class CapsuleStatus(str, Enum):
    DETECTED = "detected"
    INVESTIGATING = "investigating"
    FIX_PROPOSED = "fix_proposed"
    FIXED = "fixed"
    VERIFIED = "verified"


class ErrorInfo(BaseModel):
    name: str
    message: str
    stack: Optional[str] = None
    # Keep existing optional fields for backward compatibility with backend
    code: Optional[Union[str, int]] = None
    file: Optional[str] = None
    line: Optional[int] = None
    column: Optional[int] = None


class Event(BaseModel):
    # BugEvent from TS might have different fields, but let's allow arbitrary for now or match TS
    timestamp: int = Field(default_factory=lambda: int(time.time() * 1000))
    type: str
    sessionId: Optional[str] = None
    payload: Optional[Dict[str, Any]] = None
    source: Optional[str] = None
    data: Optional[Dict[str, Any]] = None
    class Config:
        extra = "allow"


class NetworkEvent(BaseModel):
    timestamp: int = Field(default_factory=lambda: int(time.time() * 1000))
    method: str
    url: str
    status: Optional[int] = None
    duration: float
    sessionId: str
    # Keep old fields optional
    requestMetadata: Dict[str, Any] = Field(default_factory=dict)
    responseMetadata: Dict[str, Any] = Field(default_factory=dict)


class GitContext(BaseModel):
    repository: Optional[str] = None
    branch: Optional[str] = None
    commit: Optional[str] = None
    changedFiles: List[str] = Field(default_factory=list)
    author: Optional[str] = None
    class Config:
        extra = "allow"


class EnvironmentInfo(BaseModel):
    userAgent: str
    platform: str
    appVersion: str
    url: str
    referrer: str
    screenWidth: int
    screenHeight: int
    language: str
    timezone: str
    # Keep old fields optional
    os: Optional[str] = None
    osVersion: Optional[str] = None
    runtime: Optional[str] = None
    runtimeVersion: Optional[str] = None
    browser: Optional[str] = None
    browserVersion: Optional[str] = None
    device: Optional[str] = None
    envVars: Dict[str, Any] = Field(default_factory=dict)


class AIAnalysis(BaseModel):
    summary: Optional[str] = None
    rootCause: Optional[str] = None
    evidence: List[str] = Field(default_factory=list)
    suggestedFix: Optional[str] = None
    confidence: Optional[float] = None


class BugCapsuleCreate(BaseModel):
    id: str
    createdAt: int
    sessionId: str
    source: SourceType
    status: CapsuleStatus = CapsuleStatus.DETECTED
    error: ErrorInfo
    events: List[Event] = Field(default_factory=list)
    state: Optional[Dict[str, Any]] = None
    network: List[NetworkEvent] = Field(default_factory=list)
    environment: EnvironmentInfo
    workspaceId: Optional[str] = None
    applicationId: Optional[str] = None
    
    codeContext: Optional[Any] = None
    gitContext: Optional[Any] = None
    ai: Optional[Any] = None
    
    # old fields for compatibility
    timestamp: Optional[int] = None
    aiAnalysis: Optional[Any] = None

class BugCapsuleUpdate(BaseModel):
    status: Optional[CapsuleStatus] = None
    ai: Optional[Any] = None
    error: Optional[ErrorInfo] = None
    events: Optional[List[Event]] = None
    state: Optional[Dict[str, Any]] = None
    network: Optional[List[NetworkEvent]] = None
    environment: Optional[EnvironmentInfo] = None
    codeContext: Optional[Any] = None
    gitContext: Optional[Any] = None
    
    # old fields
    aiAnalysis: Optional[Any] = None

    status:       Optional[CapsuleStatus]       = None
    ai:           Optional[Any]                 = None
    error:        Optional[BugError]            = None
    events:       Optional[List[BugEvent]]      = None
    state:        Optional[Dict[str, Any]]      = None
    network:      Optional[List[NetworkEntry]]  = None
    environment:  Optional[EnvironmentInfo]     = None
    code_context: Optional[Any]                 = Field(None, alias="codeContext")
    git_context:  Optional[Any]                 = Field(None, alias="gitContext")


# ---------------------------------------------------------------------------
# BugCapsule — canonical stored / returned capsule document
# ---------------------------------------------------------------------------

class BugCapsule(BaseModel):
    id: str
    createdAt: int
    sessionId: str
    source: SourceType
    status: CapsuleStatus
    error: ErrorInfo
    events: List[Event] = Field(default_factory=list)
    state: Optional[Dict[str, Any]] = None
    network: List[NetworkEvent] = Field(default_factory=list)
    environment: EnvironmentInfo
    workspaceId: Optional[str] = None
    applicationId: Optional[str] = None
    
    codeContext: Optional[Any] = None
    gitContext: Optional[Any] = None
    ai: Optional[Any] = None

    # old fields for compatibility
    timestamp: Optional[int] = None
    aiAnalysis: Optional[Any] = None

    id:           str
    source:       SourceType
    created_at:   int                        = Field(alias="createdAt")
    session_id:   Optional[str]              = Field(None, alias="sessionId")
    error:        Optional[BugError]         = None
    events:       List[BugEvent]             = Field(default_factory=list)
    state:        Optional[Dict[str, Any]]   = None
    network:      List[NetworkEntry]         = Field(default_factory=list)
    environment:  Optional[EnvironmentInfo]  = None
    code_context: Optional[Any]              = Field(None, alias="codeContext")
    git_context:  Optional[Any]              = Field(None, alias="gitContext")
    ai:           Optional[Any]              = None
    status:       CapsuleStatus


# ---------------------------------------------------------------------------
# Response wrappers — unchanged structure; referenced by routes/capsules.py
# ---------------------------------------------------------------------------

class CapsuleDetailResponse(BaseModel):
    success: bool = True
    capsule: BugCapsule


class CapsuleListResponse(BaseModel):
    success: bool = True
    count:   int
    capsules: List[BugCapsule]


class ReplayRepresentation(BaseModel):
    events: List[Event] = Field(default_factory=list)
    state: Optional[Dict[str, Any]] = None
    environment: Optional[EnvironmentInfo] = None


class ReplayResponse(BaseModel):
    success:   bool = True
    capsuleId: str
    replay:    ReplayRepresentation


# ---------------------------------------------------------------------------
# CapsuleComparison — GET /api/capsules/compare/{a}/{b}
#
# Internal comparison model — not part of the canonical inbound contract.
# "ai" replaces the former "aiAnalysis" naming.  gitContext kept open (Any)
# to match the relaxed canonical slot type.
# ---------------------------------------------------------------------------

class CapsuleComparison(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    capsuleAId:      str
    capsuleBId:      str
    sourceMatch:     bool
    sourceA:         str
    sourceB:         str
    timestampDiffMs: int   # difference between createdAt values
    timestampA:      int   # createdAt of capsule A
    timestampB:      int   # createdAt of capsule B
    errorMatch:      bool
    errorA:          Optional[BugError]         = None
    errorB:          Optional[BugError]         = None
    statusA:         str
    statusB:         str
    eventCountA:     int
    eventCountB:     int
    networkCountA:   int
    networkCountB:   int
    environmentA:    Optional[EnvironmentInfo]  = None
    environmentB:    Optional[EnvironmentInfo]  = None
    gitContextA:     Optional[Any]              = None
    gitContextB:     Optional[Any]              = None
    aiA:             Optional[Any]              = None   # was aiAnalysisA
    aiB:             Optional[Any]              = None   # was aiAnalysisB


class CompareResponse(BaseModel):
    success:    bool = True
    comparison: CapsuleComparison


class GenericResponse(BaseModel):
    success: bool = True
    message: str

# --- Subscription & Identity Models (Phase 1) ---

class User(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: Optional[str] = None
    name: Optional[str] = None
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))
    updatedAt: int = Field(default_factory=lambda: int(time.time() * 1000))

class Workspace(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    ownerId: str
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))
    updatedAt: int = Field(default_factory=lambda: int(time.time() * 1000))

class Entitlements(BaseModel):
    sessions: int
    capsules: int
    aiAnalyses: int
    retentionDays: int
    fullReplay: bool = False
    aiAnalysis: bool = False
    apiAccess: bool = False
    teamCollaboration: bool = False

class Plan(BaseModel):
    id: str
    name: str
    description: str
    price: int
    currencyOrAsset: str
    durationDays: int
    features: List[str] = Field(default_factory=list)
    entitlements: Entitlements
    active: bool = True
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))
    updatedAt: int = Field(default_factory=lambda: int(time.time() * 1000))

class SubscriptionStatus(str, Enum):
    PENDING = "pending"
    ACTIVE = "active"
    EXPIRED = "expired"
    CANCELLED = "cancelled"

class Subscription(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    workspaceId: str
    planId: str
    status: SubscriptionStatus
    startedAt: Optional[int] = None
    expiresAt: Optional[int] = None
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))
    updatedAt: int = Field(default_factory=lambda: int(time.time() * 1000))

class SubscriptionResponse(BaseModel):
    success: bool = True
    subscription: Optional[Subscription]
    plan: Optional[Plan]
    entitlements: Optional[Entitlements]

class PlanListResponse(BaseModel):
    success: bool = True
    plans: List[Plan]

class PaymentStatus(str, Enum):
    PENDING = "pending"
    VERIFIED = "verified"
    FAILED = "failed"
    DUPLICATE = "duplicate"

class PaymentRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    paymentId: str
    workspaceId: str
    packId: str
    transactionId: str
    walletAddress: str
    receiverAddress: str
    network: str
    assetId: str
    amount: int
    status: PaymentStatus
    verifiedAt: Optional[int] = None
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))
    
class CreditWallet(BaseModel):
    userId: str
    balance: int = 0
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))
    updatedAt: int = Field(default_factory=lambda: int(time.time() * 1000))

class CreditTransactionType(str, Enum):
    PURCHASE = "purchase"
    AI_USAGE = "ai_usage"
    REFUND = "refund"
    ADMIN_GRANT = "admin_grant"

class CreditTransaction(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    userId: str
    type: CreditTransactionType
    amount: int
    balanceAfter: int
    referenceId: str
    description: str
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))

class CreditPack(BaseModel):
    id: str
    credits: int
    price: int

class PaymentVerifyRequest(BaseModel):
    transactionId: str
    packId: str
    walletAddress: str



class ApplicationEnvironment(str, Enum):
    DEVELOPMENT = "development"
    STAGING = "staging"
    PRODUCTION = "production"

class ApplicationStatus(str, Enum):
    SETUP_REQUIRED = "setup_required"
    CONNECTED = "connected"

class Application(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    workspaceId: str
    name: str
    url: str
    environment: ApplicationEnvironment
    description: Optional[str] = None
    apiKey: str
    status: ApplicationStatus = ApplicationStatus.SETUP_REQUIRED
    lastEventAt: Optional[int] = None
    createdAt: int = Field(default_factory=lambda: int(time.time() * 1000))
    updatedAt: int = Field(default_factory=lambda: int(time.time() * 1000))

class ApplicationCreate(BaseModel):
    name: str
    url: str
    environment: ApplicationEnvironment
    description: Optional[str] = None

class ApplicationUpdate(BaseModel):
    name: Optional[str] = None
    url: Optional[str] = None
    environment: Optional[ApplicationEnvironment] = None
    description: Optional[str] = None

class ApplicationListResponse(BaseModel):
    success: bool = True
    count: int
    applications: List[Application]

class ApplicationDetailResponse(BaseModel):
    success: bool = True
    application: Application
