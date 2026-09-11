import os
from fastapi import Header, HTTPException, status
import config

def verify_api_key(x_api_key: str = Header(None)):
    """
    Validate the x-api-key header.
    If the API_KEY environment variable is set, require it on all requests.
    If not set, bypass authentication (useful for local development).
    """
    if not config.API_KEY:
        return None
    if not x_api_key or x_api_key != config.API_KEY:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or missing API Key",
        )
    return x_api_key
