from typing import Any

SENSITIVE_KEY_PATTERNS = {
    "password",
    "passwd",
    "secret",
    "token",
    "api_key",
    "apikey",
    "authorization",
    "cookie",
    "private_key",
    "access_token",
    "refresh_token",
}

REDACTED_STRING = "[REDACTED]"


def is_sensitive_key(key: str) -> bool:
    """Check whether a key name contains any of the sensitive terms."""
    normalized = key.lower().replace("-", "_")
    return any(pattern in normalized for pattern in SENSITIVE_KEY_PATTERNS)


def sanitize_data(data: Any) -> Any:
    """
    Recursively inspects dictionaries and lists to redact sensitive keys.
    Values for keys matching sensitive patterns are replaced with '[REDACTED]'.
    """
    if isinstance(data, dict):
        sanitized = {}
        for key, value in data.items():
            if isinstance(key, str) and is_sensitive_key(key):
                sanitized[key] = REDACTED_STRING
            elif isinstance(value, (dict, list)):
                sanitized[key] = sanitize_data(value)
            else:
                sanitized[key] = value
        return sanitized
    elif isinstance(data, list):
        return [sanitize_data(item) for item in data]
    else:
        return data
