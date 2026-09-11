import time
import uuid
from enum import Enum
from typing import Any, Dict, List, Optional, Union
from pydantic import BaseModel, Field


class SourceType(str, Enum):
    DEVELOPMENT = "development"
    PRODUCTION = "production"


class CapsuleStatus(str, Enum):
    DETECTED = "Detected"
    INVESTIGATING = "Investigating"
    FIX_PROPOSED = "Fix Proposed"
    FIXED = "Fixed"
    VERIFIED = "Verified"


class ErrorInfo(BaseModel):
    name: Optional[str] = None
    message: str
    stack: Optional[str] = None
    code: Optional[Union[str, int]] = None
    file: Optional[str] = None
    line: Optional[int] = None
    column: Optional[int] = None


class Event(BaseModel):
    timestamp: int = Field(default_factory=lambda: int(time.time() * 1000))
    type: str
    source: str
    data: Dict[str, Any] = Field(default_factory=dict)


class NetworkEvent(BaseModel):
    timestamp: int = Field(default_factory=lambda: int(time.time() * 1000))
    method: str
    url: str
    status: Optional[int] = None
    duration: Optional[float] = None
    requestMetadata: Dict[str, Any] = Field(default_factory=dict)
    responseMetadata: Dict[str, Any] = Field(default_factory=dict)


class GitContext(BaseModel):
    repository: Optional[str] = None
    branch: Optional[str] = None
    commit: Optional[str] = None
    changedFiles: List[str] = Field(default_factory=list)
    author: Optional[str] = None


class EnvironmentInfo(BaseModel):
    os: Optional[str] = None
    osVersion: Optional[str] = None
    runtime: Optional[str] = None
    runtimeVersion: Optional[str] = None
    browser: Optional[str] = None
    browserVersion: Optional[str] = None
    appVersion: Optional[str] = None
    device: Optional[str] = None
    envVars: Dict[str, Any] = Field(default_factory=dict)


class ApplicationState(BaseModel):
    route: Optional[str] = None
    page: Optional[str] = None
    component: Optional[str] = None
    stateData: Dict[str, Any] = Field(default_factory=dict)
    userMetadata: Dict[str, Any] = Field(default_factory=dict)


class AIAnalysis(BaseModel):
    summary: Optional[str] = None
    rootCause: Optional[str] = None
    evidence: List[str] = Field(default_factory=list)
    suggestedFix: Optional[str] = None
    confidence: Optional[float] = None


class BugCapsuleCreate(BaseModel):
    id: Optional[str] = None
    timestamp: Optional[int] = None
    source: SourceType
    status: CapsuleStatus = CapsuleStatus.DETECTED
    error: Optional[ErrorInfo] = None
    events: List[Event] = Field(default_factory=list)
    state: Optional[ApplicationState] = None
    network: List[NetworkEvent] = Field(default_factory=list)
    environment: Optional[EnvironmentInfo] = None
    gitContext: Optional[GitContext] = None
    aiAnalysis: Optional[AIAnalysis] = None


class BugCapsuleUpdate(BaseModel):
    status: Optional[CapsuleStatus] = None
    aiAnalysis: Optional[AIAnalysis] = None
    error: Optional[ErrorInfo] = None
    events: Optional[List[Event]] = None
    state: Optional[ApplicationState] = None
    network: Optional[List[NetworkEvent]] = None
    environment: Optional[EnvironmentInfo] = None
    gitContext: Optional[GitContext] = None


class BugCapsule(BaseModel):
    id: str
    timestamp: int
    source: SourceType
    status: CapsuleStatus
    error: Optional[ErrorInfo] = None
    events: List[Event] = Field(default_factory=list)
    state: Optional[ApplicationState] = None
    network: List[NetworkEvent] = Field(default_factory=list)
    environment: Optional[EnvironmentInfo] = None
    gitContext: Optional[GitContext] = None
    aiAnalysis: Optional[AIAnalysis] = None


class CapsuleDetailResponse(BaseModel):
    success: bool = True
    capsule: BugCapsule


class CapsuleListResponse(BaseModel):
    success: bool = True
    count: int
    capsules: List[BugCapsule]


class ReplayRepresentation(BaseModel):
    events: List[Event] = Field(default_factory=list)
    state: Optional[ApplicationState] = None
    environment: Optional[EnvironmentInfo] = None


class ReplayResponse(BaseModel):
    success: bool = True
    capsuleId: str
    replay: ReplayRepresentation


class CapsuleComparison(BaseModel):
    capsuleAId: str
    capsuleBId: str
    sourceMatch: bool
    sourceA: str
    sourceB: str
    timestampDiffMs: int
    timestampA: int
    timestampB: int
    errorMatch: bool
    errorA: Optional[ErrorInfo] = None
    errorB: Optional[ErrorInfo] = None
    statusA: str
    statusB: str
    eventCountA: int
    eventCountB: int
    networkCountA: int
    networkCountB: int
    environmentA: Optional[EnvironmentInfo] = None
    environmentB: Optional[EnvironmentInfo] = None
    gitContextA: Optional[GitContext] = None
    gitContextB: Optional[GitContext] = None
    aiAnalysisA: Optional[AIAnalysis] = None
    aiAnalysisB: Optional[AIAnalysis] = None


class CompareResponse(BaseModel):
    success: bool = True
    comparison: CapsuleComparison


class GenericResponse(BaseModel):
    success: bool = True
    message: str
