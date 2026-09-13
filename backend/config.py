import os
from pathlib import Path
from dotenv import load_dotenv

env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path, override=True)

def reload_config():
    load_dotenv(dotenv_path=env_path, override=True)
    global MONGODB_URI, DATABASE_NAME, PORT, HOST, CORS_ORIGINS
    global ALGORAND_NETWORK, ALGORAND_ALGOD_URL, ALGORAND_ALGOD_TOKEN, ALGORAND_RECEIVER_ADDRESS
    MONGODB_URI = os.getenv("MONGODB_URI", "")
    API_KEY = os.getenv("API_KEY", "")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "bug_replay")
    PORT = int(os.getenv("PORT", "8000"))
    HOST = os.getenv("HOST", "0.0.0.0")
    _cors_env = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:3001,http://localhost:5173")
    CORS_ORIGINS = [origin.strip() for origin in _cors_env.split(",") if origin.strip()]
    
    ALGORAND_NETWORK = os.getenv("ALGORAND_NETWORK", "testnet")
    ALGORAND_ALGOD_URL = os.getenv("ALGORAND_ALGOD_URL", "https://testnet-api.algonode.cloud")
    ALGORAND_ALGOD_TOKEN = os.getenv("ALGORAND_ALGOD_TOKEN", "")
    ALGORAND_RECEIVER_ADDRESS = os.getenv("ALGORAND_RECEIVER_ADDRESS", "")

MONGODB_URI = os.getenv("MONGODB_URI", "")
API_KEY = os.getenv("API_KEY", "")
DATABASE_NAME = os.getenv("DATABASE_NAME", "bug_replay")
PORT = int(os.getenv("PORT", "8000"))
HOST = os.getenv("HOST", "0.0.0.0")

_cors_env = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:3001,http://localhost:5173")
CORS_ORIGINS = [origin.strip() for origin in _cors_env.split(",") if origin.strip()]

ALGORAND_NETWORK = os.getenv("ALGORAND_NETWORK", "testnet")
ALGORAND_ALGOD_URL = os.getenv("ALGORAND_ALGOD_URL", "https://testnet-api.algonode.cloud")
ALGORAND_ALGOD_TOKEN = os.getenv("ALGORAND_ALGOD_TOKEN", "")
ALGORAND_RECEIVER_ADDRESS = os.getenv("ALGORAND_RECEIVER_ADDRESS", "")
