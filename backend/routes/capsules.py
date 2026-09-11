from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status, Depends
from dependencies.deps import verify_api_key
from models import (
    BugCapsuleCreate,
    BugCapsuleUpdate,
    CapsuleDetailResponse,
    CapsuleListResponse,
    CompareResponse,
    GenericResponse,
    ReplayResponse,
    SourceType,
    CapsuleStatus,
)
from database import DatabaseNotConnectedError
from services.capsule_service import (
    CapsuleNotFoundError,
    DuplicateCapsuleError,
    compare_capsules,
    create_capsule,
    delete_capsule,
    get_capsule_by_id,
    get_replay_data,
    list_capsules,
    update_capsule,
)

router = APIRouter(prefix="/api/capsules", tags=["Bug Capsules"], dependencies=[Depends(verify_api_key)])


@router.post(
    "",
    response_model=CapsuleDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a Bug Capsule",
    description="Ingest a new Bug Capsule from development (VS Code) or production (SDK). Redacts sensitive keys automatically.",
)
def create_new_capsule(capsule_in: BugCapsuleCreate):
    try:
        capsule = create_capsule(capsule_in)
        return CapsuleDetailResponse(success=True, capsule=capsule)
    except DuplicateCapsuleError as e:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(e),
        )
    except DatabaseNotConnectedError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create capsule: {type(e).__name__}",
        )


@router.get(
    "",
    response_model=CapsuleListResponse,
    summary="List Bug Capsules",
    description="List capsules sorted newest first with optional filters (source, status) and pagination.",
)
def get_capsules(
    source: Optional[SourceType] = Query(None, description="Filter by source: development or production"),
    status_filter: Optional[CapsuleStatus] = Query(None, alias="status", description="Filter by capsule lifecycle status"),
    limit: int = Query(50, ge=1, le=100, description="Max number of capsules to return (1-100)"),
    skip: int = Query(0, ge=0, description="Number of capsules to skip"),
):
    try:
        source_val = source.value if source else None
        status_val = status_filter.value if status_filter else None
        count, items = list_capsules(source=source_val, status=status_val, limit=limit, skip=skip)
        return CapsuleListResponse(success=True, count=count, capsules=items)
    except DatabaseNotConnectedError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e),
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list capsules: {type(e).__name__}",
        )


@router.get(
    "/compare/{capsule_a}/{capsule_b}",
    response_model=CompareResponse,
    summary="Compare Two Bug Capsules",
    description="Compare source, timestamp, error, environment, Git context, event count, and status between two capsules.",
)
def compare_two_capsules(capsule_a: str, capsule_b: str):
    try:
        comparison = compare_capsules(capsule_a, capsule_b)
        return CompareResponse(success=True, comparison=comparison)
    except CapsuleNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except DatabaseNotConnectedError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to compare capsules: {type(e).__name__}",
        )


@router.get(
    "/{capsule_id}",
    response_model=CapsuleDetailResponse,
    summary="Retrieve a Bug Capsule",
    description="Get complete details of a specific Bug Capsule by ID.",
)
def get_single_capsule(capsule_id: str):
    try:
        capsule = get_capsule_by_id(capsule_id)
        if not capsule:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Capsule with ID '{capsule_id}' not found.",
            )
        return CapsuleDetailResponse(success=True, capsule=capsule)
    except HTTPException:
        raise
    except DatabaseNotConnectedError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve capsule: {type(e).__name__}",
        )


@router.patch(
    "/{capsule_id}",
    response_model=CapsuleDetailResponse,
    summary="Update a Bug Capsule",
    description="Update fields such as status, aiAnalysis, or metadata on an existing capsule.",
)
def update_existing_capsule(capsule_id: str, update_in: BugCapsuleUpdate):
    try:
        updated = update_capsule(capsule_id, update_in)
        return CapsuleDetailResponse(success=True, capsule=updated)
    except CapsuleNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except DatabaseNotConnectedError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update capsule: {type(e).__name__}",
        )


@router.delete(
    "/{capsule_id}",
    response_model=GenericResponse,
    summary="Delete a Bug Capsule",
    description="Permanently remove a Bug Capsule from the system.",
)
def delete_existing_capsule(capsule_id: str):
    try:
        deleted = delete_capsule(capsule_id)
        if not deleted:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Capsule with ID '{capsule_id}' not found.",
            )
        return GenericResponse(
            success=True,
            message=f"Capsule '{capsule_id}' successfully deleted.",
        )
    except HTTPException:
        raise
    except DatabaseNotConnectedError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to delete capsule: {type(e).__name__}",
        )


@router.post(
    "/{capsule_id}/replay",
    response_model=ReplayResponse,
    summary="Get Replay Data",
    description="Retrieve structured event timeline, application state, and environment details for replay reconstruction.",
)
def get_capsule_replay(capsule_id: str):
    try:
        replay_data = get_replay_data(capsule_id)
        return ReplayResponse(
            success=True,
            capsuleId=capsule_id,
            replay=replay_data,
        )
    except CapsuleNotFoundError as e:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(e))
    except DatabaseNotConnectedError as e:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(e))
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to retrieve replay data: {type(e).__name__}",
        )
