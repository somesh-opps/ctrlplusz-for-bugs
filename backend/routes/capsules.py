import database
from auth import verify_supabase_token
from typing import Optional
from fastapi import APIRouter, HTTPException, Query, status, Depends, Header
from routes.billing import get_current_workspace_id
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

router = APIRouter(prefix="/api/capsules", tags=["Bug Capsules"])


@router.post(
    "",
    response_model=CapsuleDetailResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a Bug Capsule",
    description="Ingest a new Bug Capsule from development (VS Code) or production (SDK). Redacts sensitive keys automatically.",
)
def create_new_capsule(capsule_in: BugCapsuleCreate, x_api_key: Optional[str] = Header(None)):
    try:
        db = __import__("database").get_database()
        if x_api_key:
            app = db["applications"].find_one({"apiKey": x_api_key})
            if not app:
                raise HTTPException(status_code=401, detail="Invalid API key")
            workspace_id = app["workspaceId"]
            capsule_in.workspaceId = workspace_id
            capsule_in.applicationId = app["id"]
        elif not capsule_in.workspaceId:
            capsule_in.workspaceId = "default-workspace"
        
        capsule = create_capsule(capsule_in)
        return CapsuleDetailResponse(success=True, capsule=capsule)
    except HTTPException:
        raise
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
    workspace_id: str = Depends(get_current_workspace_id),
    source: Optional[SourceType] = Query(None, description="Filter by source: development or production"),
    status_filter: Optional[CapsuleStatus] = Query(None, alias="status", description="Filter by capsule lifecycle status"),
    limit: int = Query(50, ge=1, le=100, description="Max number of capsules to return (1-100)"),
    skip: int = Query(0, ge=0, description="Number of capsules to skip"),
):
    try:
        source_val = source.value if source else None
        status_val = status_filter.value if status_filter else None
        count, items = list_capsules(workspace_id=workspace_id, source=source_val, status=status_val, limit=limit, skip=skip)
        return CapsuleListResponse(success=True, count=count, capsules=items)
    except DatabaseNotConnectedError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e),
        )
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to list capsules: {type(e).__name__}",
        )


@router.get(
    "/compare/{capsule_a_id}/{capsule_b_id}",
    response_model=CompareResponse,
    summary="Compare Two Bug Capsules",
    description="Compare development and production capsules to identify correlation, drift, and root causes.",
)
def compare_two_capsules(capsule_a_id: str, capsule_b_id: str, workspace_id: str = Depends(get_current_workspace_id)):
    try:
        comparison = compare_capsules(capsule_a_id, capsule_b_id, workspace_id)
        return CompareResponse(success=True, comparison=comparison)
    except CapsuleNotFoundError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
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
            detail=f"Failed to compare capsules: {type(e).__name__}",
        )


@router.get(
    "/{capsule_id}",
    response_model=CapsuleDetailResponse,
    summary="Get Bug Capsule by ID",
    description="Fetch a single Bug Capsule by its unique identifier.",
)
def get_capsule(capsule_id: str, workspace_id: str = Depends(get_current_workspace_id)):
    try:
        capsule = get_capsule_by_id(capsule_id, workspace_id)
        if not capsule:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Capsule with ID '{capsule_id}' not found.",
            )
        return CapsuleDetailResponse(success=True, capsule=capsule)
    except HTTPException:
        raise
    except CapsuleNotFoundError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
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
            detail=f"Failed to retrieve capsule: {type(e).__name__}",
        )


@router.patch(
    "/{capsule_id}",
    response_model=CapsuleDetailResponse,
    summary="Update Bug Capsule Status",
    description="Update mutable fields of a Bug Capsule, primarily its lifecycle status.",
)
def patch_capsule(capsule_id: str, update_in: BugCapsuleUpdate, workspace_id: str = Depends(get_current_workspace_id)):
    try:
        capsule = update_capsule(capsule_id, update_in, workspace_id)
        return CapsuleDetailResponse(success=True, capsule=capsule)
    except CapsuleNotFoundError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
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
            detail=f"Failed to update capsule: {type(e).__name__}",
        )


@router.delete(
    "/{capsule_id}",
    response_model=GenericResponse,
    summary="Delete Bug Capsule",
    description="Remove a Bug Capsule by its ID.",
)
def remove_capsule(capsule_id: str, workspace_id: str = Depends(get_current_workspace_id)):
    try:
        delete_capsule(capsule_id, workspace_id)
        return GenericResponse(
            success=True,
            message=f"Capsule '{capsule_id}' deleted successfully.",
        )
    except CapsuleNotFoundError as e:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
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
            detail=f"Failed to delete capsule: {type(e).__name__}",
        )


@router.post(
    "/{capsule_id}/replay",
    response_model=ReplayResponse,
    summary="Get Replay Data",
    description="Retrieve structured event timeline, application state, and environment details for replay reconstruction.",
)
def get_capsule_replay(capsule_id: str, workspace_id: str = Depends(get_current_workspace_id)):
    # require_pro_plan removed
    try:
        replay_data = get_replay_data(capsule_id, workspace_id)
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


@router.post(
    "/{capsule_id}/analyze",
    response_model=GenericResponse,
    summary="Run AI Analysis",
    description="Run AI Analysis on a capsule and deduct credits."
)
async def run_ai_analysis(capsule_id: str, user_id: str = Depends(verify_supabase_token)):
    from services.billing_service import deduct_credits, InsufficientCreditsException, AI_COSTS
    
    cost = AI_COSTS["root_cause"]
    
    try:
        deduct_credits(
            user_id=user_id,
            amount=cost,
            reference_id=capsule_id,
            description=f"AI Analysis for {capsule_id}"
        )
    except InsufficientCreditsException as e:
        from fastapi.responses import JSONResponse
        return JSONResponse(
            status_code=402,
            content={
                "success": False,
                "error": "Insufficient credits",
                "code": "INSUFFICIENT_CREDITS",
                "required": e.required,
                "available": e.available
            }
        )
        
    try:
        collection = database.get_capsules_collection()
        capsule_doc = collection.find_one({"id": capsule_id})
        if not capsule_doc:
            raise HTTPException(status_code=404, detail="Capsule not found")
        
        from services.ai_service import BugAnalyzer
        analyzer = BugAnalyzer()
        
        # Diagnostic printing
        provider_name = getattr(analyzer.provider, "provider_name", "unknown")
        provider_display = "Ollama" if provider_name.lower() == "ollama" else provider_name.capitalize()
        model_name = getattr(analyzer.provider, "model", "unknown")
        print(f"[AI] Provider: {provider_display}")
        print(f"[AI] Model: {model_name}")

        ai_result = await analyzer.analyze(capsule_doc)
        
        # Merge additional properties
        ai_result["summary"] = "The failure was analyzed using AI based on captured events and application state."
        ai_result["suggestedFixLanguage"] = "typescript"
        ai_result["relatedBugIds"] = []
        ai_result["analyzedAt"] = __import__('datetime').datetime.utcnow().isoformat() + "Z"
        ai_result["evidence"] = []
        ai_result["success"] = True
        ai_result["analysis"] = dict(ai_result)
            
        collection.update_one({"id": capsule_id}, {"$set": {"aiAnalysis": ai_result, "ai": ai_result}})

        from fastapi.responses import JSONResponse
        return JSONResponse(content=ai_result)
        
    except Exception as e:
        from services.billing_service import add_credits, CreditTransactionType
        add_credits(
            user_id=user_id,
            amount=cost,
            reference_id=capsule_id,
            description=f"Refund for failed AI Analysis of {capsule_id}",
            tx_type=CreditTransactionType.REFUND
        )
        raise HTTPException(status_code=500, detail=str(e))
