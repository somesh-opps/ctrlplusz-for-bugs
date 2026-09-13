import logging
from typing import Optional, Tuple
from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.server_api import ServerApi
from pymongo.errors import ConnectionFailure, ServerSelectionTimeoutError, ConfigurationError

import config

logger = logging.getLogger("bug_replay.database")

_client: Optional[MongoClient] = None

PLACEHOLDER_TOKENS = [
    "USERNAME",
    "PASSWORD",
    "CLUSTER",
    "<username>",
    "<password>",
    "<cluster>",
    "your_mongodb_atlas",
]


class DatabaseNotConnectedError(Exception):
    """Raised when an operation requires an active MongoDB connection but none exists."""
    pass


def mask_uri(uri: str) -> str:
    """
    Safely masks sensitive credentials in a MongoDB URI string.
    Example: mongodb+srv://us***:***@mycluster.mongodb.net/?...
    """
    if not uri:
        return "<empty>"
    try:
        if "://" in uri:
            scheme, rest = uri.split("://", 1)
            if "@" in rest:
                auth, host_part = rest.split("@", 1)
                if ":" in auth:
                    user, _ = auth.split(":", 1)
                    masked_user = (user[:2] + "***") if len(user) > 2 else "***"
                    return f"{scheme}://{masked_user}:***@{host_part}"
                else:
                    return f"{scheme}://***@{host_part}"
            return f"{scheme}://{rest}"
        return "***"
    except Exception:
        return "***"


def validate_mongodb_uri(uri: str) -> Tuple[bool, str]:
    """
    Validates the format and readiness of the MongoDB URI without revealing credentials.
    Returns (is_valid, reason_or_status).
    """
    if not uri or not uri.strip():
        return False, "MONGODB_URI is empty or unset in .env"

    for token in PLACEHOLDER_TOKENS:
        if token in uri:
            return (
                False,
                f"MONGODB_URI contains unconfigured placeholder '{token}'. Please update backend/.env.",
            )

    if not (
        uri.startswith("mongodb://")
        or uri.startswith("mongodb+srv://")
        or uri.startswith("mongomock://")
    ):
        return (
            False,
            "MONGODB_URI must begin with 'mongodb+srv://', 'mongodb://', or 'mongomock://'.",
        )

    return True, "URI format is valid"


def get_client() -> Optional[MongoClient]:
    """
    Returns the MongoClient instance or None if not connected / unconfigured.
    Safely validates URI before attempting network or DNS operations.
    """
    global _client
    if _client is not None:
        return _client

    uri = config.MONGODB_URI
    is_valid, message = validate_mongodb_uri(uri)
    if not is_valid:
        logger.warning("MongoDB URI validation warning: %s", message)
        return None

    if uri.startswith("mongomock://"):
        try:
            import mongomock
            _client = mongomock.MongoClient()
            logger.info("Initialized in-memory mongomock client for testing.")
            return _client
        except Exception as e:
            logger.error("Failed to initialize mongomock client: %s", type(e).__name__)
            return None

    try:
        # Standard PyMongo client with Stable API version 1 and reasonable timeouts
        _client = MongoClient(
            uri,
            server_api=ServerApi("1"),
            serverSelectionTimeoutMS=4000,
            connectTimeoutMS=4000,
            socketTimeoutMS=4000,
        )
        return _client
    except ConfigurationError as e:
        logger.error(
            "MongoDB configuration error for %s: %s",
            mask_uri(uri),
            str(e),
        )
        _client = None
        return None
    except Exception as e:
        logger.error(
            "Failed to initialize MongoClient for %s: %s",
            mask_uri(uri),
            type(e).__name__,
        )
        _client = None
        return None


def set_client(custom_client: MongoClient) -> None:
    """Sets a custom MongoClient (useful for testing)."""
    global _client
    _client = custom_client


def reset_client() -> None:
    """Resets the cached MongoClient singleton to allow reconnection."""
    global _client
    _client = None


def get_database():
    """Returns the MongoDB database instance."""
    client = get_client()
    if client is None:
        raise DatabaseNotConnectedError(
            "MongoDB is not connected. Please configure a valid MONGODB_URI in backend/.env."
        )
    return client[config.DATABASE_NAME]


def get_capsules_collection():
    """Returns the 'capsules' collection."""
    db = get_database()
    return db["capsules"]



def get_users_collection():
    db = get_database()
    return db["users"]

def get_workspaces_collection():
    db = get_database()
    return db["workspaces"]

def get_plans_collection():
    db = get_database()
    return db["plans"]

def get_subscriptions_collection():
    db = get_database()
    return db["subscriptions"]

def get_payments_collection():
    db = get_database()
    return db["payments"]


def get_credit_wallets_collection():
    db = get_database()
    return db["credit_wallets"]

def get_credit_transactions_collection():
    db = get_database()
    return db["credit_transactions"]

def check_connection() -> bool:
    """
    Pings the MongoDB server to verify active connectivity.
    Returns True if successfully pinged, False otherwise.
    Never raises an unhandled exception or leaks secrets.
    """
    try:
        client = get_client()
        if client is None:
            return False

        if config.MONGODB_URI.startswith("mongomock://"):
            return True

        # Perform ping command against admin database
        client.admin.command("ping")
        return True
    except (ConnectionFailure, ServerSelectionTimeoutError, ConfigurationError, Exception) as e:
        logger.warning("MongoDB ping failed: %s", type(e).__name__)
        return False


def init_indexes() -> bool:
    """
    Initializes required indexes on all collections if MongoDB is connected.
    """
    try:
        if not check_connection():
            logger.info("MongoDB is not connected. Skipping index creation.")
            return False

        collection = get_capsules_collection()
        collection.create_index([("id", ASCENDING)], unique=True, name="idx_capsule_id")
        collection.create_index([("createdAt", DESCENDING)], name="idx_capsule_createdAt")
        collection.create_index([("source", ASCENDING)], name="idx_capsule_source")
        collection.create_index([("status", ASCENDING)], name="idx_capsule_status")
        
        users_col = get_users_collection()
        users_col.create_index([("id", ASCENDING)], unique=True, name="idx_user_id")
        
        workspaces_col = get_workspaces_collection()
        workspaces_col.create_index([("id", ASCENDING)], unique=True, name="idx_workspace_id")
        
        plans_col = get_plans_collection()
        plans_col.create_index([("id", ASCENDING)], unique=True, name="idx_plan_id")
        
        subs_col = get_subscriptions_collection()
        subs_col.create_index([("id", ASCENDING)], unique=True, name="idx_subscription_id")
        subs_col.create_index([("workspaceId", ASCENDING)], name="idx_subscription_workspace")
        
        payments_col = get_payments_collection()
        payments_col.create_index([("id", ASCENDING)], unique=True, name="idx_payment_id")
        payments_col.create_index([("transactionId", ASCENDING)], unique=True, name="idx_payment_txid")

        credit_wallets_col = get_credit_wallets_collection()
        credit_wallets_col.create_index([("userId", ASCENDING)], unique=True, name="idx_credit_wallet_user")
        
        credit_transactions_col = get_credit_transactions_collection()
        credit_transactions_col.create_index([("id", ASCENDING)], unique=True, name="idx_credit_transaction_id")
        credit_transactions_col.create_index([("userId", ASCENDING), ("createdAt", DESCENDING)], name="idx_credit_transaction_user_date")
        credit_transactions_col.create_index([("referenceId", ASCENDING), ("type", ASCENDING)], unique=True, name="idx_credit_transaction_reference", partialFilterExpression={"referenceId": {"$exists": True, "$ne": None}})

        
        logger.info("MongoDB indexes verified/created successfully.")
        return True
    except Exception as e:
        logger.warning("Could not initialize MongoDB indexes: %s", type(e).__name__)
        return False


