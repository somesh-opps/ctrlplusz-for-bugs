from fastapi.testclient import TestClient
from main import app
import mongomock
import database
mock_client = mongomock.MongoClient()
database.set_client(mock_client)
client = TestClient(app)
res = client.post("/api/capsules/", json={
    "createdAt": 1000, "sessionId": "s", "environment": {"userAgent": "x", "platform": "x", "appVersion": "1", "url": "x", "referrer": "x", "screenWidth": 1, "screenHeight": 1, "language": "en", "timezone": "UTC"}, 
    "id": "custom-cap-001",
    "source": "development",
    "error": {
        "name": "ReferenceError",
        "message": "window is not defined",
        "file": "server.ts",
        "line": 10,
    },
    "events": [],
    "state": {},
})
print(res.status_code)
print(res.json())
