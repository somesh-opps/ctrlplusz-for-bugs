import os
import pytest
import asyncio
from services.ai_service import (
    AIProvider,
    OllamaProvider,
    OpenAICompatibleProvider,
    MockAIProvider,
    BugAnalyzer,
    create_ai_provider,
    SYSTEM_PROMPT,
)

def test_create_ai_provider_selection(monkeypatch):
    # Test explicit ollama provider
    monkeypatch.setenv("AI_PROVIDER", "ollama")
    monkeypatch.delenv("CTRLPLUSZ_AI_MOCK", raising=False)
    monkeypatch.delenv("CTRLZ_AI_MOCK", raising=False)
    provider = create_ai_provider()
    assert isinstance(provider, OllamaProvider)
    assert provider.provider_name == "ollama"
    assert provider.model == "qwen3:8b"
    assert provider.base_url == "http://localhost:11434"

    # Test explicit groq provider
    monkeypatch.setenv("AI_PROVIDER", "groq")
    monkeypatch.setenv("GROQ_API_KEY", "gsk_test123")
    monkeypatch.setenv("GROQ_MODEL", "llama-3.3-70b-versatile")
    provider_groq = create_ai_provider()
    assert isinstance(provider_groq, OpenAICompatibleProvider)
    assert provider_groq.provider_name == "groq"
    assert provider_groq.model == "llama-3.3-70b-versatile"
    assert provider_groq.base_url == "https://api.groq.com/openai/v1"

    # Test mock provider override
    monkeypatch.setenv("CTRLPLUSZ_AI_MOCK", "true")
    provider_mock = create_ai_provider()
    assert isinstance(provider_mock, MockAIProvider)

def test_validate_analysis_formats():
    analyzer = BugAnalyzer(provider=MockAIProvider())
    
    # 1. Standard valid string confidence
    raw_json_str = """{
        "rootCause": "Null pointer dereference",
        "explanation": "Object was not instantiated before use.",
        "suggestedFix": "Check for null before calling methods.",
        "confidence": "high",
        "codeChange": "if (obj != null) obj.run();"
    }"""
    result = analyzer.validate_analysis(raw_json_str)
    assert result["confidence"] == "high"
    assert result["rootCause"] == "Null pointer dereference"
    assert result["codeChange"] == "if (obj != null) obj.run();"

    # 2. Numeric confidence from LLM
    raw_json_num = {
        "rootCause": "Undefined variable",
        "explanation": "Variable was undefined.",
        "suggestedFix": "Define variable.",
        "confidence": 0.95,
        "codeChange": {"file": "app.js", "diff": "+ let x = 1;"}
    }
    result_num = analyzer.validate_analysis(raw_json_num)
    assert result_num["confidence"] == "high"
    assert "app.js" in result_num["codeChange"]

@pytest.mark.asyncio
async def test_ollama_qwen3_live_analysis():
    # Test real local inference with Qwen3 8B
    provider = OllamaProvider({
        "baseUrl": "http://localhost:11434",
        "model": "qwen3:8b",
        "timeout": 60.0
    })
    
    analyzer = BugAnalyzer(provider=provider)
    
    capsule = {
        "id": "test-capsule-001",
        "error": {
            "name": "TypeError",
            "message": "Cannot read properties of undefined (reading 'map')",
            "stack": "TypeError: Cannot read properties of undefined (reading 'map')\n    at renderList (/app/src/List.tsx:14:19)"
        },
        "terminal": {
            "command": "npm run dev"
        },
        "sourceContext": [
            {
                "file": "/app/src/List.tsx",
                "line": 14,
                "column": 19,
                "code": "13:   return (\n14:     items.map(item => <div key={item.id}>{item.name}</div>)\n15:   );"
            }
        ],
        "git": {
            "branch": "main",
            "commit": "abc1234",
            "changedFiles": ["src/List.tsx"]
        }
    }

    result = await analyzer.analyze(capsule)
    
    assert "rootCause" in result and len(result["rootCause"]) > 0
    assert "explanation" in result and len(result["explanation"]) > 0
    assert "suggestedFix" in result and len(result["suggestedFix"]) > 0
    assert result["confidence"] in ["high", "medium", "low"]
    print("\n--- Live Qwen3 8B Bug Analysis Result ---")
    print("Root Cause: ", result["rootCause"])
    print("Explanation: ", result["explanation"])
    print("Suggested Fix: ", result["suggestedFix"])
    print("Confidence: ", result["confidence"])
    print("Code Change: ", result["codeChange"])
