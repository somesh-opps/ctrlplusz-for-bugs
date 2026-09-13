from fastapi.testclient import TestClient
from main import app
client = TestClient(app)
try:
    print(client.get("/api/billing/plans").json())
except Exception as e:
    print(e)
