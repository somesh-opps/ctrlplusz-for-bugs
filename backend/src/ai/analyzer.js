const { createAIProvider } = require('./provider');

/**
 * Strips HTML tags to prevent XSS / arbitrary frontend HTML from LLM output.
 */
function sanitizeText(str) {
  if (typeof str !== 'string') return '';
  return str.replace(/<[^>]*>?/gm, '');
}

/**
 * Builds the AI prompt from the Bug Capsule without leaking environment variables or unrelated files.
 */
function buildPrompt(capsule) {
  let prompt = `Analyze this software failure captured by Ctrl+Z for Bugs:\n\n`;

  prompt += `ERROR DETAILS:\n`;
  prompt += `- Name: ${capsule.error?.name || 'Unknown Error'}\n`;
  prompt += `- Message: ${capsule.error?.message || 'No message'}\n\n`;

  if (capsule.terminal?.command) {
    prompt += `TERMINAL COMMAND:\n${capsule.terminal.command}\n\n`;
  }

  if (capsule.error?.stack) {
    prompt += `STACK TRACE:\n${capsule.error.stack}\n\n`;
  }

  if (capsule.sourceContext && Array.isArray(capsule.sourceContext) && capsule.sourceContext.length > 0) {
    prompt += `FAILING SOURCE CODE CONTEXT:\n`;
    for (const ctx of capsule.sourceContext) {
      prompt += `File: ${ctx.file}:${ctx.line}${ctx.column ? `:${ctx.column}` : ''}\n`;
      prompt += `Snippet:\n${ctx.code}\n\n`;
    }
  }

  if (capsule.git) {
    prompt += `GIT CONTEXT:\n`;
    if (capsule.git.branch) prompt += `- Branch: ${capsule.git.branch}\n`;
    if (capsule.git.commit) prompt += `- Commit: ${capsule.git.commit}\n`;
    if (capsule.git.changedFiles && capsule.git.changedFiles.length > 0) {
      prompt += `- Changed Files: ${capsule.git.changedFiles.join(', ')}\n`;
    }
    prompt += `\n`;
  }

  return prompt;
}

const SYSTEM_PROMPT = `You are Ctrl+Z for Bugs, a software debugging assistant.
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
}`;

class BugAnalyzer {
  constructor(provider) {
    this.provider = provider || createAIProvider();
  }

  /**
   * Validates and normalizes the parsed AI response.
   */
  validateAnalysis(rawJson) {
    let parsed;
    if (typeof rawJson === 'object' && rawJson !== null) {
      parsed = rawJson;
    } else if (typeof rawJson === 'string') {
      // Clean possible markdown code fence wrapper
      const cleaned = rawJson
        .replace(/^\s*```(?:json)?\s*/i, '')
        .replace(/\s*```\s*$/i, '')
        .trim();
      parsed = JSON.parse(cleaned);
    } else {
      throw new Error('AI response is not an object or JSON string');
    }

    if (!parsed.rootCause || typeof parsed.rootCause !== 'string') {
      throw new Error('Invalid AI response: missing or invalid "rootCause" field');
    }
    if (!parsed.explanation || typeof parsed.explanation !== 'string') {
      throw new Error('Invalid AI response: missing or invalid "explanation" field');
    }
    if (!parsed.suggestedFix || typeof parsed.suggestedFix !== 'string') {
      throw new Error('Invalid AI response: missing or invalid "suggestedFix" field');
    }

    // Normalize confidence
    const validConfidences = ['high', 'medium', 'low'];
    let confidence = 'medium';
    if (typeof parsed.confidence === 'string') {
      const lower = parsed.confidence.toLowerCase().trim();
      if (validConfidences.includes(lower)) {
        confidence = lower;
      }
    }

    return {
      rootCause: sanitizeText(parsed.rootCause.trim()),
      explanation: sanitizeText(parsed.explanation.trim()),
      suggestedFix: sanitizeText(parsed.suggestedFix.trim()),
      confidence,
      codeChange: parsed.codeChange ? String(parsed.codeChange).trim() : undefined
    };
  }

  /**
   * Analyzes a Bug Capsule and returns the validated AI analysis.
   * @param {object} capsule
   * @returns {Promise<object>}
   */
  async analyze(capsule) {
    if (!capsule || typeof capsule !== 'object') {
      throw new Error('Capsule is required for analysis');
    }

    const prompt = buildPrompt(capsule);
    const rawResult = await this.provider.generateCompletion(prompt, SYSTEM_PROMPT);
    return this.validateAnalysis(rawResult);
  }
}

module.exports = {
  BugAnalyzer,
  buildPrompt,
  SYSTEM_PROMPT
};
