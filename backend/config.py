import os
from pathlib import Path
from dotenv import load_dotenv

# Locate and load .env file from the current directory or backend directory
env_path = Path(__file__).resolve().parent / ".env"
load_dotenv(dotenv_path=env_path, override=True)


def reload_config():
    """Reload environment variables from .env file."""
    load_dotenv(dotenv_path=env_path, override=True)
    global MONGODB_URI, DATABASE_NAME, PORT, HOST, CORS_ORIGINS, API_KEY
    MONGODB_URI = os.getenv("MONGODB_URI", "")
    API_KEY = os.getenv("API_KEY", "")
    DATABASE_NAME = os.getenv("DATABASE_NAME", "bug_replay")
    PORT = int(os.getenv("PORT", "8000"))
    HOST = os.getenv("HOST", "0.0.0.0")
    _cors_env = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:3001,http://localhost:5173")
    CORS_ORIGINS = [origin.strip() for origin in _cors_env.split(",") if origin.strip()]


MONGODB_URI = os.getenv("MONGODB_URI", "")
API_KEY = os.getenv("API_KEY", "")
DATABASE_NAME = os.getenv("DATABASE_NAME", "bug_replay")
PORT = int(os.getenv("PORT", "8000"))
HOST = os.getenv("HOST", "0.0.0.0")

# CORS Configuration
_cors_env = os.getenv("CORS_ORIGINS", "http://localhost:3000,http://localhost:3001,http://localhost:5173")
CORS_ORIGINS = [origin.strip() for origin in _cors_env.split(",") if origin.strip()]
