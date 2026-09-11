const path = require('path');

const STOP_WORDS = new Set([
  'the', 'is', 'at', 'in', 'of', 'and', 'a', 'to', 'for', 'with', 'from',
  'by', 'on', 'an', 'this', 'that', 'cannot', 'read', 'properties', 'undefined',
  'null', 'object', 'error'
]);

/**
 * Normalizes text into a set of significant keyword tokens.
 */
function extractTokens(text) {
  if (!text || typeof text !== 'string') return new Set();
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
  return new Set(words);
}

/**
 * Extracts endpoints (method, path) from a capsule's network events, network array, or metadata.
 */
function extractEndpoints(capsule) {
  const endpoints = [];

  // 1. Direct network array
  if (Array.isArray(capsule.network)) {
    for (const req of capsule.network) {
      if (req && (req.url || req.path || req.route)) {
        const urlStr = req.url || req.path || req.route;
        const method = (req.method || 'GET').toUpperCase();
        try {
          const parsed = new URL(urlStr, 'http://localhost');
          endpoints.push({ method, path: parsed.pathname.toLowerCase() });
        } catch {
          endpoints.push({ method, path: String(urlStr).toLowerCase() });
        }
      }
    }
  }

  // 2. Events of type 'network'
  if (Array.isArray(capsule.events)) {
    for (const evt of capsule.events) {
      if (evt && (evt.type === 'network' || evt.type === 'http_request') && evt.data) {
        const d = evt.data;
        const urlStr = d.url || d.path || d.route;
        if (urlStr) {
          const method = (d.method || 'GET').toUpperCase();
          try {
            const parsed = new URL(urlStr, 'http://localhost');
            endpoints.push({ method, path: parsed.pathname.toLowerCase() });
          } catch {
            endpoints.push({ method, path: String(urlStr).toLowerCase() });
          }
        }
      }
    }
  }

  // 3. Metadata fields
  if (capsule.metadata && typeof capsule.metadata === 'object') {
    const m = capsule.metadata;
    const urlStr = m.route || m.path || m.endpoint || m.url;
    if (urlStr) {
      const method = (m.method || 'GET').toUpperCase();
      endpoints.push({ method, path: String(urlStr).toLowerCase() });
    }
  }

  // 4. Extract from terminal command or output if it contains an API route (e.g. curl /api/checkout)
  const cmd = capsule.terminal?.command
    || (Array.isArray(capsule.events) ? capsule.events.find(e => e.type === 'terminal_command')?.data?.command : '');
  if (typeof cmd === 'string' && cmd) {
    const routeMatch = cmd.match(/\/(api\/[a-zA-Z0-9_\-\/]+)/i);
    if (routeMatch) {
      const methodMatch = cmd.match(/-X\s+(GET|POST|PUT|DELETE|PATCH)/i);
      const method = methodMatch ? methodMatch[1].toUpperCase() : 'POST';
      endpoints.push({ method, path: `/${routeMatch[1].toLowerCase()}` });
    }
  }

  return endpoints;
}

/**
 * Extracts source file names and relative paths from error and code context.
 */
function extractSourceFiles(capsule) {
  const files = new Set();

  if (capsule.error) {
    if (capsule.error.file) {
      files.add(capsule.error.file);
    }
    if (Array.isArray(capsule.error.locations)) {
      for (const loc of capsule.error.locations) {
        if (loc && loc.file) files.add(loc.file);
      }
    }
    if (capsule.error.stack && typeof capsule.error.stack === 'string') {
      const stackMatches = capsule.error.stack.matchAll(/(?:at\s+.*?\s+\()?([a-zA-Z0-9_\-./\\]+\.[a-z]+):\d+(?::\d+)?\)?/g);
      for (const match of stackMatches) {
        if (match[1] && !match[1].includes('node_modules')) {
          files.add(match[1]);
        }
      }
    }
  }

  const codeContextList = Array.isArray(capsule.codeContext)
    ? capsule.codeContext
    : (capsule.codeContext ? [capsule.codeContext] : (capsule.sourceContext || []));

  for (const ctx of codeContextList) {
    if (ctx && ctx.file) {
      files.add(ctx.file);
    }
  }

  return Array.from(files);
}

/**
 * Extracts function names from error locations or stack traces.
 */
function extractFunctions(capsule) {
  const funcs = new Set();

  if (capsule.error?.locations && Array.isArray(capsule.error.locations)) {
    for (const loc of capsule.error.locations) {
      if (loc && loc.functionName) funcs.add(loc.functionName);
    }
  }

  if (capsule.error?.stack && typeof capsule.error.stack === 'string') {
    const funcMatches = capsule.error.stack.matchAll(/at\s+([a-zA-Z0-9_$]+)\s+\(/g);
    for (const m of funcMatches) {
      if (m[1] && m[1] !== 'Object' && m[1] !== 'anonymous') {
        funcs.add(m[1]);
      }
    }
  }

  return Array.from(funcs);
}

/**
 * Calculates a deterministic correlation score (0-100) and explainable reasons
 * between two Bug Capsules.
 */
function calculateCorrelation(target, candidate) {
  if (!target || !candidate || target.id === candidate.id) {
    return { score: 0, confidence: 'none', reasons: [] };
  }

  let score = 0;
  const reasons = [];

  // 1. Error Type Matching (+15)
  const targetErrName = target.error?.name?.trim();
  const candErrName = candidate.error?.name?.trim();
  if (targetErrName && candErrName && targetErrName.toLowerCase() === candErrName.toLowerCase()) {
    score += 15;
    reasons.push(`Same error type: ${targetErrName}`);
  }

  // 2. Error Message Overlap (+10 to +25)
  const targetMsg = target.error?.message?.trim() || '';
  const candMsg = candidate.error?.message?.trim() || '';

  if (targetMsg && candMsg) {
    if (targetMsg.toLowerCase() === candMsg.toLowerCase()) {
      score += 25;
      const snippet = targetMsg.length > 50 ? `${targetMsg.substring(0, 47)}...` : targetMsg;
      reasons.push(`Identical error message: "${snippet}"`);
    } else {
      const targetTokens = extractTokens(targetMsg);
      const candTokens = extractTokens(candMsg);
      const overlap = [];
      for (const t of targetTokens) {
        if (candTokens.has(t)) overlap.push(t);
      }

      if (overlap.length >= 2) {
        const overlapScore = Math.min(20, overlap.length * 7);
        score += overlapScore;
        reasons.push(`Overlapping error keywords: ${overlap.slice(0, 3).join(', ')}`);
      } else if (overlap.length === 1 && targetTokens.size <= 2) {
        score += 10;
        reasons.push(`Matching error keyword: ${overlap[0]}`);
      }
    }
  }

  // 3. Network Endpoint / Route Matching (+15 to +25)
  const targetEndpoints = extractEndpoints(target);
  const candEndpoints = extractEndpoints(candidate);

  let endpointMatched = false;
  for (const tEp of targetEndpoints) {
    for (const cEp of candEndpoints) {
      if (tEp.path === cEp.path) {
        if (tEp.method === cEp.method) {
          score += 25;
          reasons.push(`Same API endpoint: ${tEp.method} ${tEp.path}`);
          endpointMatched = true;
          break;
        } else if (!endpointMatched) {
          score += 15;
          reasons.push(`Matching route path: ${tEp.path}`);
          endpointMatched = true;
        }
      }
    }
    if (endpointMatched) break;
  }

  // 4. Source File Matching (+20 to +25)
  const targetFiles = extractSourceFiles(target);
  const candFiles = extractSourceFiles(candidate);

  let fileMatched = false;
  for (const tFile of targetFiles) {
    const tBase = path.basename(tFile).toLowerCase();
    for (const cFile of candFiles) {
      const cBase = path.basename(cFile).toLowerCase();
      if (tBase && cBase && tBase === cBase) {
        if (tFile.toLowerCase() === cFile.toLowerCase()) {
          score += 25;
          reasons.push(`Exact source file match: ${path.basename(tFile)}`);
        } else {
          score += 20;
          reasons.push(`Matching source file: ${path.basename(tFile)}`);
        }
        fileMatched = true;
        break;
      }
    }
    if (fileMatched) break;
  }

  // 5. Function / Symbol Name Matching (+10)
  const targetFuncs = extractFunctions(target);
  const candFuncs = extractFunctions(candidate);
  for (const tFunc of targetFuncs) {
    if (candFuncs.includes(tFunc)) {
      score += 10;
      reasons.push(`Matching function: ${tFunc}()`);
      break;
    }
  }

  // 6. Git Context Overlap (+5 to +15)
  const targetGit = target.gitContext || target.git;
  const candGit = candidate.gitContext || candidate.git;
  if (targetGit && candGit) {
    if (targetGit.branch && candGit.branch && targetGit.branch === candGit.branch && targetGit.branch !== 'HEAD') {
      score += 5;
      reasons.push(`Same git branch: ${targetGit.branch}`);
    }
    if (targetGit.commit && candGit.commit && targetGit.commit === candGit.commit) {
      score += 10;
      reasons.push(`Same commit: ${targetGit.commit.substring(0, 7)}`);
    }
    if (Array.isArray(targetGit.changedFiles) && Array.isArray(candGit.changedFiles)) {
      const changedOverlap = targetGit.changedFiles.filter(f => candGit.changedFiles.includes(f));
      if (changedOverlap.length > 0) {
        score += 10;
        reasons.push(`Git changed file overlap: ${path.basename(changedOverlap[0])}`);
      }
    }
  }

  // 7. AI Root Cause Similarity (+10)
  const targetAi = target.ai || target.aiAnalysis;
  const candAi = candidate.ai || candidate.aiAnalysis;
  if (targetAi?.rootCause && candAi?.rootCause) {
    const tAiTokens = extractTokens(targetAi.rootCause);
    const cAiTokens = extractTokens(candAi.rootCause);
    let commonAiTokens = 0;
    for (const tok of tAiTokens) {
      if (cAiTokens.has(tok)) commonAiTokens++;
    }
    if (commonAiTokens >= 2) {
      score += 10;
      const snippet = targetAi.rootCause.length > 40
        ? `${targetAi.rootCause.substring(0, 37)}...`
        : targetAi.rootCause;
      reasons.push(`Consistent AI root cause: "${snippet}"`);
    }
  }

  // Cap normalized score at 100
  const finalScore = Math.min(100, Math.round(score));

  // Determine confidence tier
  let confidence = 'none';
  if (finalScore >= 80) {
    confidence = 'high';
  } else if (finalScore >= 60) {
    confidence = 'medium';
  } else if (finalScore >= 40) {
    confidence = 'low';
  }

  return {
    score: finalScore,
    confidence,
    reasons
  };
}

/**
 * Finds all correlated capsules for a target capsule from a collection.
 * Filters out low-confidence (<40) correlations and sorts descending by score.
 */
function findCorrelations(targetCapsule, allCapsules, options = {}) {
  if (!targetCapsule || !Array.isArray(allCapsules)) {
    return { capsuleId: targetCapsule?.id || '', correlations: [] };
  }

  const minScore = options.minScore ?? 40;
  const limit = options.limit ?? 10;

  const results = [];

  for (const candidate of allCapsules) {
    if (!candidate || candidate.id === targetCapsule.id) {
      continue;
    }

    const { score, confidence, reasons } = calculateCorrelation(targetCapsule, candidate);

    if (score >= minScore) {
      results.push({
        capsuleId: candidate.id,
        source: candidate.source || 'development',
        score,
        confidence,
        reasons,
        capsule: candidate
      });
    }
  }

  // Sort: prioritize cross-source (dev <-> prod) correlation, then descending by score, then timestamp
  results.sort((a, b) => {
    const aCross = (targetCapsule.source && a.source && a.source !== targetCapsule.source) ? 1 : 0;
    const bCross = (targetCapsule.source && b.source && b.source !== targetCapsule.source) ? 1 : 0;
    if (bCross !== aCross) return bCross - aCross;
    if (b.score !== a.score) return b.score - a.score;
    return (b.capsule?.timestamp || 0) - (a.capsule?.timestamp || 0);
  });

  return {
    capsuleId: targetCapsule.id,
    correlations: results.slice(0, limit)
  };
}

module.exports = {
  calculateCorrelation,
  findCorrelations,
  extractEndpoints,
  extractSourceFiles,
  extractFunctions,
  extractTokens
};
