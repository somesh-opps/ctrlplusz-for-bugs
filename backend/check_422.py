from fastapi.testclient import TestClient
from main import app
client = TestClient(app)
res = client.post("/api/capsules", json={
    "source": "development",
    "error": {"name": "TestError", "message": "hello"},
})
print(res.json())
