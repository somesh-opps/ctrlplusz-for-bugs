from fastapi import APIRouter
from ..storage import Storage

router = APIRouter(prefix="/api/demo/reset", tags=["reset"])


@router.post("")
def reset():
    Storage.reset_orders()
    return {"success": True}
