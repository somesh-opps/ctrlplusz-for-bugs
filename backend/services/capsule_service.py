import time
import uuid
from typing import Any, Dict, List, Optional, Tuple
from pymongo.errors import DuplicateKeyError

from database import get_capsules_collection
from models import (
    BugCapsuleCreate,
    BugCapsuleUpdate,
    CapsuleComparison,
    ReplayRepresentation,
    SourceType,
    CapsuleStatus,
)
from services.sanitizer import sanitize_data


class DuplicateCapsuleError(Exception):
    """Raised when a capsule with the given ID already exists."""
    pass


class CapsuleNotFoundError(Exception):
    """Raised when the requested capsule is not found."""
    pass


def create_capsule(data: BugCapsuleCreate) -> Dict[str, Any]:
    """
    Validates, sanitizes, and inserts a new Bug Capsule into MongoDB.
    Generates UUID4 id and current Unix timestamp (ms) if not provided.
    """
    capsule_dict = data.model_dump(mode="json")

    # Generate ID if missing
    if not capsule_dict.get("id"):
        capsule_dict["id"] = str(uuid.uuid4())

    # Generate timestamp if missing
    if not capsule_dict.get("timestamp"):
        capsule_dict["timestamp"] = int(time.time() * 1000)

    # Ensure status default
    if not capsule_dict.get("status"):
        capsule_dict["status"] = CapsuleStatus.DETECTED.value
        
    if not capsule_dict.get("workspaceId"):
        capsule_dict["workspaceId"] = "default-workspace-1"

    # Sanitize incoming payload
    sanitized = sanitize_data(capsule_dict)

    collection = get_capsules_collection()

    # Check for existing duplicate ID
    existing = collection.find_one({"id": sanitized["id"]}, {"_id": 1})
    if existing:
        raise DuplicateCapsuleError(f"Capsule with ID '{sanitized['id']}' already exists.")

    try:
        collection.insert_one(sanitized)
    except DuplicateKeyError:
        raise DuplicateCapsuleError(f"Capsule with ID '{sanitized['id']}' already exists.")

    # Remove internal MongoDB _id before returning
    sanitized.pop("_id", None)
    return sanitized


def list_capsules(
    workspace_id: str,
    source: Optional[str] = None,
    status: Optional[str] = None,
    limit: int = 50,
    skip: int = 0,
) -> Tuple[int, List[Dict[str, Any]]]:
    """
    Lists capsules sorted newest first with optional source/status filtering and pagination.
    """
    collection = get_capsules_collection()
    query: Dict[str, Any] = {}

    query["workspaceId"] = workspace_id
    if source:
        query["source"] = source
    if status:
        query["status"] = status

    # Enforce limit boundaries (1 to 100)
    clamped_limit = min(max(1, limit), 100)
    clamped_skip = max(0, skip)

    # Query total matching count and documents
    total_count = collection.count_documents(query)
    cursor = (
        collection.find(query, {"_id": 0})
        .sort("timestamp", -1)
        .skip(clamped_skip)
        .limit(clamped_limit)
    )

    capsules = list(cursor)
    return total_count, capsules


def get_capsule_by_id(capsule_id: str, workspace_id: str) -> Optional[Dict[str, Any]]:
    """Retrieves a single capsule by its public unique ID, excluding _id."""
    collection = get_capsules_collection()
    return collection.find_one({"id": capsule_id, "workspaceId": workspace_id}, {"_id": 0})


def update_capsule(capsule_id: str, update_data: BugCapsuleUpdate, workspace_id: str) -> Dict[str, Any]:
    """
    Updates allowed fields of a capsule (such as status, aiAnalysis, safe metadata).
    """
    collection = get_capsules_collection()
    existing = collection.find_one({"id": capsule_id, "workspaceId": workspace_id}, {"_id": 0})
    if not existing:
        raise CapsuleNotFoundError(f"Capsule with ID '{capsule_id}' not found.")

    updates = update_data.model_dump(mode="json", exclude_unset=True)
    if not updates:
        return existing

    sanitized_updates = sanitize_data(updates)

    collection.update_one({"id": capsule_id, "workspaceId": workspace_id}, {"$set": sanitized_updates})
    updated = collection.find_one({"id": capsule_id, "workspaceId": workspace_id}, {"_id": 0})
    return updated or {}


def delete_capsule(capsule_id: str, workspace_id: str) -> bool:
    """Deletes a capsule by ID. Returns True if deleted, False if not found."""
    collection = get_capsules_collection()
    result = collection.delete_one({"id": capsule_id, "workspaceId": workspace_id})
    return result.deleted_count > 0


def get_replay_data(capsule_id: str, workspace_id: str) -> ReplayRepresentation:
    """Extracts structured timeline and state representation for replay."""
    capsule = get_capsule_by_id(capsule_id, workspace_id)
    if not capsule:
        raise CapsuleNotFoundError(f"Capsule with ID '{capsule_id}' not found.")

    return ReplayRepresentation(
        events=capsule.get("events", []),
        state=capsule.get("state"),
        environment=capsule.get("environment"),
    )


def compare_capsules(capsule_a_id: str, capsule_b_id: str, workspace_id: str) -> CapsuleComparison:
    """Generates structured comparison data between two capsules."""
    capsule_a = get_capsule_by_id(capsule_a_id, workspace_id)
    if not capsule_a:
        raise CapsuleNotFoundError(f"Capsule '{capsule_a_id}' not found.")

    capsule_b = get_capsule_by_id(capsule_b_id, workspace_id)
    if not capsule_b:
        raise CapsuleNotFoundError(f"Capsule '{capsule_b_id}' not found.")

    error_a = capsule_a.get("error")
    error_b = capsule_b.get("error")

    error_match = False
    if error_a and error_b:
        error_match = (
            error_a.get("name") == error_b.get("name")
            and error_a.get("message") == error_b.get("message")
        )

    def _val(x):
        return x.value if hasattr(x, "value") else str(x)

    source_a_str = _val(capsule_a.get("source"))
    source_b_str = _val(capsule_b.get("source"))
    status_a_str = _val(capsule_a.get("status"))
    status_b_str = _val(capsule_b.get("status"))

    return CapsuleComparison(
        capsuleAId=capsule_a_id,
        capsuleBId=capsule_b_id,
        sourceMatch=(source_a_str == source_b_str),
        sourceA=source_a_str,
        sourceB=source_b_str,
        timestampDiffMs=abs(capsule_a.get("timestamp", 0) - capsule_b.get("timestamp", 0)),
        timestampA=capsule_a.get("timestamp", 0),
        timestampB=capsule_b.get("timestamp", 0),
        errorMatch=error_match,
        errorA=error_a,
        errorB=error_b,
        statusA=status_a_str,
        statusB=status_b_str,
        eventCountA=len(capsule_a.get("events", [])),
        eventCountB=len(capsule_b.get("events", [])),
        networkCountA=len(capsule_a.get("network", [])),
        networkCountB=len(capsule_b.get("network", [])),
        environmentA=capsule_a.get("environment"),
        environmentB=capsule_b.get("environment"),
        gitContextA=capsule_a.get("gitContext"),
        gitContextB=capsule_b.get("gitContext"),
        aiAnalysisA=capsule_a.get("aiAnalysis"),
        aiAnalysisB=capsule_b.get("aiAnalysis"),
    )
