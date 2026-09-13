from fastapi import Request
import json
import logging

async def log_request(request: Request):
    body = await request.body()
    try:
        data = json.loads(body)
        print(f"Payload received: {json.dumps(data, indent=2)}")
    except:
        pass
