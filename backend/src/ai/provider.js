/**
 * AI Provider Abstraction for Fusionix Backend.
 * Supports OpenAI-compatible providers (OpenAI, Gemini, OpenRouter, Groq, Ollama)
 * as well as a Mock Provider for automated tests and offline demonstrations.
 */

class AIProvider {
  /**
   * @param {string} prompt
   * @param {string} systemPrompt
   * @returns {Promise<string>}
   */
  async generateCompletion(prompt, systemPrompt) {
    throw new Error('generateCompletion() must be implemented by subclass');
  }
}

class OpenAICompatibleProvider extends AIProvider {
  constructor(options = {}) {
    super();
    this.apiKey =
      options.apiKey ||
      process.env.FUSIONIX_AI_API_KEY ||
      process.env.OPENAI_API_KEY ||
      process.env.GEMINI_API_KEY;

    let defaultBaseUrl = 'https://api.openai.com/v1';
    let defaultModel = 'gpt-4o-mini';

    if (!process.env.FUSIONIX_AI_API_KEY && !process.env.OPENAI_API_KEY && process.env.GEMINI_API_KEY) {
      defaultBaseUrl = 'https://generativelanguage.googleapis.com/v1beta/openai';
      defaultModel = 'gemini-1.5-flash';
    }

    this.baseUrl = (
      options.baseUrl ||
      process.env.FUSIONIX_AI_BASE_URL ||
      process.env.OPENAI_BASE_URL ||
      defaultBaseUrl
    ).replace(/\/+$/, '');

    this.model =
      options.model ||
      process.env.FUSIONIX_AI_MODEL ||
      process.env.OPENAI_MODEL ||
      defaultModel;
  }

  isConfigured() {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async generateCompletion(prompt, systemPrompt) {
    if (!this.isConfigured()) {
      throw new Error(
        'Ctrl+Z for Bugs: AI provider is not configured. Set FUSIONIX_AI_API_KEY in your environment or backend/.env'
      );
    }

    const endpoint = `${this.baseUrl}/chat/completions`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${this.apiKey}`
      },
      body: JSON.stringify({
        model: this.model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: prompt }
        ],
        temperature: 0.1,
        response_format: { type: 'json_object' }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`AI Provider HTTP ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) {
      throw new Error('AI Provider returned an empty response.');
    }

    return content;
  }
}

class MockAIProvider extends AIProvider {
  constructor(customResponse) {
    super();
    this.customResponse = customResponse;
  }

  isConfigured() {
    return true;
  }

  setResponse(response) {
    this.customResponse = response;
  }

  async generateCompletion(prompt, systemPrompt) {
    if (this.customResponse instanceof Error) {
      throw this.customResponse;
    }
    if (typeof this.customResponse === 'function') {
      return this.customResponse(prompt, systemPrompt);
    }
    if (this.customResponse && typeof this.customResponse === 'object') {
      return JSON.stringify(this.customResponse);
    }
    if (typeof this.customResponse === 'string') {
      return this.customResponse;
    }

    // Check if the prompt is for the calculateTotal demo bug
    if (prompt && (prompt.includes('calculateTotal') || prompt.includes('cart'))) {
      return JSON.stringify({
        rootCause: "The `user` object is undefined when `calculateTotal()` attempts to access `user.cart`.",
        explanation: "In calculateTotal(user), the `user` argument is undefined at runtime. Accessing property 'cart' on an undefined object raises a TypeError: Cannot read properties of undefined (reading 'cart').",
        suggestedFix: "Validate that `user` is defined before accessing `user.cart.total`, or use optional chaining with a default value.",
        confidence: "high",
        codeChange: "function calculateTotal(user) {\n-    return user.cart.total;\n+    return user?.cart?.total ?? 0;\n}"
      });
    }

    // Default mock response for other tests
    return JSON.stringify({
      rootCause: "`users` is undefined when `.length` property is accessed.",
      explanation: "The variable `users` was initialized as undefined, causing a runtime TypeError when trying to read `.length`.",
      suggestedFix: "Initialize `users` as an empty array `[]` or add an optional chaining check `users?.length`.",
      confidence: "high",
      codeChange: "- const users = undefined;\n+ const users = [];"
    });
  }
}

function createAIProvider(options = {}) {
  if (options.provider) {
    return options.provider;
  }
  if (process.env.FUSIONIX_AI_MOCK === 'true') {
    return new MockAIProvider(options.mockResponse);
  }
  return new OpenAICompatibleProvider(options);
}

module.exports = {
  AIProvider,
  OpenAICompatibleProvider,
  MockAIProvider,
  createAIProvider
};
