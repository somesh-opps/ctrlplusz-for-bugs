import requests
# Since we need an auth token, we can just send a missing body or no content-type to any endpoint that requires a body and check the 422.
res = requests.post("http://localhost:8000/api/credits/purchase", data='{"pack": "starter"}')
print("Status:", res.status_code)
print("Response:", res.text)
