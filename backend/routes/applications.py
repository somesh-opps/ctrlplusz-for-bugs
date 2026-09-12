import time
import secrets
from typing import List
from fastapi import APIRouter, HTTPException, Depends
from models import Application, ApplicationCreate, ApplicationUpdate, ApplicationListResponse, ApplicationDetailResponse, ApplicationStatus
import database
from routes.billing import get_current_workspace_id
import pymongo

def mask_api_key(app_doc):
    key = app_doc.get("apiKey", "")
    if key.startswith("brk_"):
        app_doc["apiKey"] = "brk_" + "*" * 16 + key[-4:]
    return app_doc


router = APIRouter()

def get_applications_collection():
    db = database.get_database()
    return db["applications"]

def get_capsules_collection():
    db = database.get_database()
    return db["capsules"]

@router.get("/", response_model=ApplicationListResponse)
def list_applications(workspace_id: str = Depends(get_current_workspace_id)):
    col = get_applications_collection()
    cursor = col.find({"workspaceId": workspace_id}).sort("createdAt", -1)
    
    # Optional: recalculate status based on capsules
    capsules_col = get_capsules_collection()
    
    apps = []
    for doc in cursor:
        app_id = doc["id"]
        # Fast count to check if connected
        has_capsules = capsules_col.find_one({"applicationId": app_id, "workspaceId": workspace_id})
        
        if has_capsules and doc.get("status") != ApplicationStatus.CONNECTED:
            doc["status"] = ApplicationStatus.CONNECTED
            col.update_one({"id": app_id}, {"$set": {"status": ApplicationStatus.CONNECTED}})
        
        doc = mask_api_key(doc)
        apps.append(Application(**doc))
    
    return ApplicationListResponse(count=len(apps), applications=apps)

@router.post("/", response_model=ApplicationDetailResponse)
def create_application(app_create: ApplicationCreate, workspace_id: str = Depends(get_current_workspace_id)):
    col = get_applications_collection()
    
    # Entitlement check (e.g. Free vs Pro count)
    subs_col = database.get_subscriptions_collection()
    sub = subs_col.find_one({"workspaceId": workspace_id, "status": "active"})
    plan_id = sub["planId"] if sub else "free"
    
    # Example logic: if free plan, limit to 1 app
    if plan_id == "free":
        app_count = col.count_documents({"workspaceId": workspace_id})
        if app_count >= 1:
            raise HTTPException(status_code=403, detail="Free plan is limited to 1 application. Please upgrade to Pro.")

    api_key = f"brk_{secrets.token_urlsafe(32)}"
    
    app_doc = Application(
        workspaceId=workspace_id,
        name=app_create.name,
        url=app_create.url,
        environment=app_create.environment,
        description=app_create.description,
        apiKey=api_key,
        status=ApplicationStatus.SETUP_REQUIRED
    )
    
    col.insert_one(app_doc.model_dump())
    
    return ApplicationDetailResponse(application=app_doc)

@router.get("/{application_id}", response_model=ApplicationDetailResponse)
def get_application(application_id: str, workspace_id: str = Depends(get_current_workspace_id)):
    col = get_applications_collection()
    doc = col.find_one({"id": application_id, "workspaceId": workspace_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Application not found")
        
    doc = mask_api_key(doc)
    return ApplicationDetailResponse(application=Application(**doc))

@router.patch("/{application_id}", response_model=ApplicationDetailResponse)
def update_application(application_id: str, updates: ApplicationUpdate, workspace_id: str = Depends(get_current_workspace_id)):
    col = get_applications_collection()
    doc = col.find_one({"id": application_id, "workspaceId": workspace_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Application not found")
        
    update_data = {k: v for k, v in updates.model_dump(exclude_unset=True).items() if v is not None}
    if update_data:
        update_data["updatedAt"] = int(time.time() * 1000)
        col.update_one({"id": application_id}, {"$set": update_data})
        
    updated_doc = col.find_one({"id": application_id, "workspaceId": workspace_id})
    updated_doc = mask_api_key(updated_doc)
    return ApplicationDetailResponse(application=Application(**updated_doc))

@router.delete("/{application_id}")
def delete_application(application_id: str, workspace_id: str = Depends(get_current_workspace_id)):
    col = get_applications_collection()
    doc = col.find_one({"id": application_id, "workspaceId": workspace_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Application not found")
        
    col.delete_one({"id": application_id, "workspaceId": workspace_id})
    
    # Safely detach capsules so they aren't destroyed, or delete them. We will detach them.
    capsules_col = get_capsules_collection()
    capsules_col.update_many({"applicationId": application_id, "workspaceId": workspace_id}, {"$unset": {"applicationId": ""}})
    
    return {"success": True, "message": "Application deleted"}
