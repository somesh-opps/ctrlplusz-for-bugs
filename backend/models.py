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
    DETECTED     = "detected"
    INVESTIGATING = "investigating"
    FIX_PROPOSED = "fix_proposed"
    FIXED        = "fixed"
    VERIFIED     = "verified"


# ---------------------------------------------------------------------------
# BugError — packages/shared/src/capsule.ts BugError
#
# Canonical fields: name (required), message (required), stack (optional).
# Legacy fields code / file / line / column kept as Optional so that VS Code
# extension payloads still pass validation without conflict.
# ---------------------------------------------------------------------------

class BugError(BaseModel):
    name:    str
    message: str
    stack:   Optional[str]          = None
    # Legacy / VS Code extension fields — not in the canonical SDK contract
    code:    Optional[Union[str, int]] = None
    file:    Optional[str]          = None
    line:    Optional[int]          = None
    column:  Optional[int]          = None


# ---------------------------------------------------------------------------
# BugEvent — packages/shared/src/events.ts BugEvent
#
# Canonical fields: id, sessionId, timestamp, type, data.
# The old "source" field is intentionally absent.
# ---------------------------------------------------------------------------

class BugEvent(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id:         str
    session_id: str              = Field(alias="sessionId")
    timestamp:  int
    type:       str              # BugEventType: click|navigation|error|custom|state|network|init
    data:       Dict[str, Any]   = Field(default_factory=dict)


# ---------------------------------------------------------------------------
# NetworkEntry — packages/shared/src/capsule.ts NetworkEntry
#
# Canonical fields: method, url, status, duration, timestamp, sessionId.
# The old requestMetadata / responseMetadata fields are intentionally absent.
# ---------------------------------------------------------------------------

class NetworkEntry(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    method:     str
    url:        str
    status:     Optional[int]   = None   # null when network request itself fails
    duration:   float                    # milliseconds elapsed
    timestamp:  int                      # Unix ms — request start
    session_id: str              = Field(alias="sessionId")


# ---------------------------------------------------------------------------
# EnvironmentInfo — packages/shared/src/capsule.ts EnvironmentInfo
#
# Canonical nine-field shape produced by sdk/src/environment.ts.
# The old os/browser/runtime/device/envVars shape is replaced entirely.
# ---------------------------------------------------------------------------

class EnvironmentInfo(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    user_agent:    str   = Field(alias="userAgent")
    platform:      str
    app_version:   str   = Field(alias="appVersion")
    url:           str
    referrer:      str
    screen_width:  int   = Field(alias="screenWidth")
    screen_height: int   = Field(alias="screenHeight")
    language:      str
    timezone:      str


# ---------------------------------------------------------------------------
# BugCapsuleCreate — inbound payload for POST /api/capsules
#
# Accepts the full canonical BugCapsule JSON that the SDK sends.
# All canonical fields are present; id and createdAt are optional so the
# backend can supply them when omitted.
# ---------------------------------------------------------------------------

class BugCapsuleCreate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id:           Optional[str]              = None
    source:       SourceType
    created_at:   Optional[int]              = Field(None, alias="createdAt")
    session_id:   Optional[str]              = Field(None, alias="sessionId")
    error:        Optional[BugError]         = None
    events:       List[BugEvent]             = Field(default_factory=list)
    state:        Optional[Dict[str, Any]]   = None   # flat dict or null
    network:      List[NetworkEntry]         = Field(default_factory=list)
    environment:  Optional[EnvironmentInfo]  = None
    code_context: Optional[Any]              = Field(None, alias="codeContext")
    git_context:  Optional[Any]              = Field(None, alias="gitContext")
    ai:           Optional[Any]              = None
    status:       CapsuleStatus              = CapsuleStatus.DETECTED


# ---------------------------------------------------------------------------
# BugCapsuleUpdate — PATCH /api/capsules/{id}
#
# Allows callers to update status, ai analysis, and optional extension slots.
# ---------------------------------------------------------------------------

class BugCapsuleUpdate(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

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
    model_config = ConfigDict(populate_by_name=True)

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
    model_config = ConfigDict(populate_by_name=True)

    events:      List[BugEvent]             = Field(default_factory=list)
    state:       Optional[Dict[str, Any]]   = None
    environment: Optional[EnvironmentInfo]  = None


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
