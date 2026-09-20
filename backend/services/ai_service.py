import os
import re
import json
import httpx
from typing import Dict, Any

class AIProvider:
    async def generate_completion(self, prompt: str, system_prompt: str) -> str:
        raise NotImplementedError("generate_completion() must be implemented by subclass")

class OllamaProvider(AIProvider):
    def __init__(self, options: Dict[str, Any] = None):
        options = options or {}
        self.provider_name = "ollama"
        base_url = (
            options.get("baseUrl") or
            options.get("base_url") or
            os.getenv("OLLAMA_BASE_URL") or
            "http://localhost:11434"
        )
        self.base_url = base_url.rstrip("/")
        self.model = (
            options.get("model") or
            os.getenv("OLLAMA_MODEL") or
            "qwen3:8b"
        )
        self.timeout = float(options.get("timeout") or os.getenv("OLLAMA_TIMEOUT", "120.0"))

    def is_configured(self) -> bool:
        return True

    async def generate_completion(self, prompt: str, system_prompt: str) -> str:
        print(f"[AI] Provider: Ollama")
        print(f"[AI] Model: {self.model}")
        endpoint = f"{self.base_url}/api/chat"
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt}
            ],
            "format": "json",
            "stream": False,
            "options": {
                "temperature": 0.1
            }
        }

        async with httpx.AsyncClient(timeout=self.timeout) as client:
            try:
                response = await client.post(endpoint, json=payload)
            except httpx.ConnectError as e:
                raise Exception(f"Failed to connect to Ollama at {self.base_url}. Is Ollama running? Error: {str(e)}")
            except Exception as e:
                raise Exception(f"Ollama request error: {str(e)}")

            if not response.is_success:
                raise Exception(f"Ollama HTTP {response.status_code}: {response.text}")

            data = response.json()
            message = data.get("message", {})
            content = message.get("content")
            if not content:
                raise Exception("Ollama returned an empty message content.")

            return content

class OpenAICompatibleProvider(AIProvider):
    def __init__(self, options: Dict[str, Any] = None, force_provider: str = None):
        options = options or {}
        
        self.provider_name = force_provider or "unknown"
        
        self.api_key = (
            options.get("apiKey") or
            os.getenv("CTRLPLUSZ_AI_API_KEY") or
            os.getenv("CTRLZ_AI_API_KEY") or
            os.getenv("GROQ_API_KEY") or
            os.getenv("OPENAI_API_KEY") or
            os.getenv("GEMINI_API_KEY")
        )

        default_base_url = "https://api.openai.com/v1"
        default_model = "gpt-4o-mini"

        if force_provider == "groq" or (not force_provider and os.getenv("GROQ_API_KEY")):
            self.provider_name = "groq"
            default_base_url = "https://api.groq.com/openai/v1"
            default_model = "llama3-8b-8192"
        elif force_provider == "ctrlplusz" or (not force_provider and (os.getenv("CTRLPLUSZ_AI_API_KEY") or os.getenv("CTRLZ_AI_API_KEY"))):
            self.provider_name = "ctrlplusz"
        elif force_provider == "openai" or (not force_provider and os.getenv("OPENAI_API_KEY")):
            self.provider_name = "openai"
        elif force_provider == "gemini" or (not force_provider and os.getenv("GEMINI_API_KEY")):
            self.provider_name = "gemini"
            default_base_url = "https://generativelanguage.googleapis.com/v1beta/openai"
            default_model = "gemini-1.5-flash"

        base_url = (
            options.get("baseUrl") or
            (os.getenv("GROQ_BASE_URL") if self.provider_name == "groq" else None) or
            os.getenv("CTRLPLUSZ_AI_BASE_URL") or
            os.getenv("OPENAI_BASE_URL") or
            default_base_url
        )
        self.base_url = base_url.rstrip("/")

        self.model = (
            options.get("model") or
            (os.getenv("GROQ_MODEL") if self.provider_name == "groq" else None) or
            os.getenv("CTRLPLUSZ_AI_MODEL") or
            os.getenv("OPENAI_MODEL") or
            default_model
        )

    def is_configured(self) -> bool:
        return bool(self.api_key and self.api_key.strip())

    async def generate_completion(self, prompt: str, system_prompt: str) -> str:
        if not self.is_configured():
            raise Exception("Ctrl+Z for Bugs: AI provider is not configured. Set GROQ_API_KEY or CTRLPLUSZ_AI_API_KEY in your environment.")

        endpoint = f"{self.base_url}/chat/completions"
        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}"
        }
        payload = {
            "model": self.model,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": prompt}
            ],
            "temperature": 0.1,
            "response_format": {"type": "json_object"}
        }

        async with httpx.AsyncClient(timeout=30.0) as client:
            response = await client.post(endpoint, json=payload, headers=headers)
            
            if not response.is_success:
                err_text = response.text
                raise Exception(f"AI Provider HTTP {response.status_code}: {err_text}")
                
            data = response.json()
            choices = data.get("choices", [])
            if not choices:
                raise Exception("AI Provider returned an empty response.")
                
            content = choices[0].get("message", {}).get("content")
            if not content:
                raise Exception("AI Provider returned an empty message content.")
                
            return content

class MockAIProvider(AIProvider):
    def __init__(self, custom_response=None):
        self.provider_name = "mock"
        self.model = "mock-model"
        self.base_url = "http://mock"
        self.custom_response = custom_response

    def is_configured(self) -> bool:
        return True

    async def generate_completion(self, prompt: str, system_prompt: str) -> str:
        if isinstance(self.custom_response, Exception):
            raise self.custom_response
            
        if self.custom_response and isinstance(self.custom_response, dict):
            return json.dumps(self.custom_response)
            
        if isinstance(self.custom_response, str):
            return self.custom_response

        # Default mock fallback
        return json.dumps({
            "rootCause": "`users` is undefined when `.length` property is accessed.",
            "explanation": "The variable `users` was initialized as undefined, causing a runtime TypeError when trying to read `.length`.",
            "suggestedFix": "Initialize `users` as an empty array `[]` or add an optional chaining check `users?.length`.",
            "confidence": "high",
            "codeChange": "- const users = undefined;\n+ const users = [];"
        })

def create_ai_provider(options: Dict[str, Any] = None) -> AIProvider:
    options = options or {}
    if options.get("provider"):
        return options["provider"]
    if os.getenv("CTRLPLUSZ_AI_MOCK") == "true" or os.getenv("CTRLZ_AI_MOCK") == "true":
        return MockAIProvider(options.get("mockResponse"))

    provider_type = (
        options.get("provider_type") or
        options.get("providerType") or
        options.get("providerName") or
        options.get("provider_name") or
        os.getenv("AI_PROVIDER") or
        ""
    ).lower().strip()

    if provider_type == "ollama":
        return OllamaProvider(options)
    elif provider_type == "groq":
        return OpenAICompatibleProvider(options, force_provider="groq")
    elif provider_type in ("openai", "ctrlplusz", "gemini"):
        return OpenAICompatibleProvider(options, force_provider=provider_type)

    # Default behavior when AI_PROVIDER is not explicitly set:
    # If GROQ_API_KEY is configured and no OLLAMA environment is specified, fall back to Groq
    if os.getenv("GROQ_API_KEY") and not os.getenv("OLLAMA_MODEL") and not os.getenv("OLLAMA_BASE_URL"):
        return OpenAICompatibleProvider(options)
    
    # Default to Ollama as the primary local AI inference provider
    return OllamaProvider(options)

def sanitize_text(text: str) -> str:
    if not isinstance(text, str):
        return ""
    # Basic HTML tag stripping
    return re.sub(r'<[^>]*>?', '', text)

def build_prompt(capsule: dict) -> str:
    prompt = "Analyze this software failure captured by Ctrl+Z for Bugs:\n\n"
    
    error = capsule.get("error", {})
    prompt += "ERROR DETAILS:\n"
    prompt += f"- Name: {error.get('name', 'Unknown Error')}\n"
    prompt += f"- Message: {error.get('message', 'No message')}\n\n"
    
    terminal = capsule.get("terminal", {})
    if terminal.get("command"):
        prompt += f"TERMINAL COMMAND:\n{terminal.get('command')}\n\n"
        
    if error.get("stack"):
        prompt += f"STACK TRACE:\n{error.get('stack')}\n\n"
        
    source_context = capsule.get("sourceContext", [])
    if isinstance(source_context, list) and len(source_context) > 0:
        prompt += "FAILING SOURCE CODE CONTEXT:\n"
        for ctx in source_context:
            column = f":{ctx.get('column')}" if ctx.get("column") else ""
            prompt += f"File: {ctx.get('file')}:{ctx.get('line')}{column}\n"
            prompt += f"Snippet:\n{ctx.get('code')}\n\n"
            
    git = capsule.get("git", {})
    if git:
        prompt += "GIT CONTEXT:\n"
        if git.get("branch"):
            prompt += f"- Branch: {git.get('branch')}\n"
        if git.get("commit"):
            prompt += f"- Commit: {git.get('commit')}\n"
        changed_files = git.get("changedFiles", [])
        if isinstance(changed_files, list) and len(changed_files) > 0:
            prompt += f"- Changed Files: {', '.join(changed_files)}\n"
        prompt += "\n"
        
    return prompt

SYSTEM_PROMPT = """You are Ctrl+Z for Bugs, a software debugging assistant.
Analyze the provided development failure.
Use ONLY the provided error, stack trace, source context and Git context.
Identify the most likely root cause.
Explain why it happened.
Provide an actionable fix.
Provide a concise proposed code change.
Do not invent files, APIs, or runtime behavior that is not supported by the provided context.

Return ONLY a valid raw JSON object (no markdown formatting, no HTML tags, no introductory text) matching this schema:
{
  "rootCause": "<Concise 1-2 sentence description of what specifically failed>",
  "explanation": "<Clear explanation of why this error occurred given the source and command context>",
  "suggestedFix": "<Actionable instructions for the developer on how to fix this bug>",
  "confidence": "high" | "medium" | "low",
  "codeChange": "<Exact code replacement snippet or diff showing the fix, if applicable>"
}"""

class BugAnalyzer:
    def __init__(self, provider: AIProvider = None):
        self.provider = provider or create_ai_provider()

    def validate_analysis(self, raw_json: Any) -> dict:
        parsed = None
        if isinstance(raw_json, dict):
            parsed = raw_json
        elif isinstance(raw_json, str):
            cleaned = re.sub(r'^\s*```(?:json)?\s*', '', raw_json, flags=re.IGNORECASE)
            cleaned = re.sub(r'\s*```\s*$', '', cleaned, flags=re.IGNORECASE)
            cleaned = cleaned.strip()
            parsed = json.loads(cleaned)
        else:
            raise Exception("AI response is not an object or JSON string")

        if not parsed.get("rootCause") or not isinstance(parsed.get("rootCause"), str):
            raise Exception("Invalid AI response: missing or invalid 'rootCause' field")
        if not parsed.get("explanation") or not isinstance(parsed.get("explanation"), str):
            raise Exception("Invalid AI response: missing or invalid 'explanation' field")
        if not parsed.get("suggestedFix") or not isinstance(parsed.get("suggestedFix"), str):
            raise Exception("Invalid AI response: missing or invalid 'suggestedFix' field")

        valid_confidences = ['high', 'medium', 'low']
        confidence = 'medium'
        if isinstance(parsed.get("confidence"), str):
            lower = parsed.get("confidence").lower().strip()
            if lower in valid_confidences:
                confidence = lower
        elif isinstance(parsed.get("confidence"), (int, float)):
            val = float(parsed.get("confidence"))
            if val >= 0.8:
                confidence = 'high'
            elif val >= 0.5:
                confidence = 'medium'
            else:
                confidence = 'low'

        code_change = parsed.get("codeChange")
        if isinstance(code_change, dict):
            code_change_str = json.dumps(code_change)
        elif code_change is not None:
            code_change_str = str(code_change).strip()
        else:
            code_change_str = None

        return {
            "rootCause": sanitize_text(parsed.get("rootCause", "").strip()),
            "explanation": sanitize_text(parsed.get("explanation", "").strip()),
            "suggestedFix": sanitize_text(parsed.get("suggestedFix", "").strip()),
            "confidence": confidence,
            "codeChange": code_change_str
        }

    async def analyze(self, capsule: dict) -> dict:
        if not capsule or not isinstance(capsule, dict):
            raise Exception("Capsule is required for analysis")

        prompt = build_prompt(capsule)
        raw_result = await self.provider.generate_completion(prompt, SYSTEM_PROMPT)
        return self.validate_analysis(raw_result)
