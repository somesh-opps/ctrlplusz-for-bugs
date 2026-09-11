/**
 * Basic validation for incoming BugCapsule objects.
 * Supports both the standard shared BugCapsule contract (@ctrlplus/shared)
 * and legacy development capsules.
 */
function validateBugCapsule(data) {
  if (!data || typeof data !== 'object') {
    return { valid: false, error: 'Request body must be a JSON object' };
  }

  const missing = [];
  if (!data.id || typeof data.id !== 'string') missing.push('id');
  if (typeof data.timestamp !== 'number') missing.push('timestamp');
  if (!data.source || typeof data.source !== 'string') missing.push('source');
  if (!data.error || typeof data.error !== 'object') missing.push('error');

  // Shared contract format or production capsules
  if (Array.isArray(data.events) || data.source === 'production') {
    if (data.sessionId && typeof data.sessionId !== 'string') missing.push('sessionId');
    if (!data.environment || typeof data.environment !== 'object') missing.push('environment');
  } else {
    // Legacy format requirements
    if (!data.terminal || typeof data.terminal !== 'object') missing.push('terminal');
    if (!data.lifecycle || typeof data.lifecycle !== 'object') missing.push('lifecycle');
  }

  if (missing.length > 0) {
    return {
      valid: false,
      error: `Missing or invalid required fields: ${missing.join(', ')}`
    };
  }

  return { valid: true };
}

module.exports = { validateBugCapsule };
