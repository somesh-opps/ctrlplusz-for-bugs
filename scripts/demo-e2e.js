#!/usr/bin/env node
/**
 * Ctrl+Z for Bugs — End-to-End Real Bug Demonstration
 * 
 * Pipeline:
 * 1. Executes real broken program (examples/demo-bug.js)
 * 2. Captures the runtime crash (TypeError: Cannot read properties of undefined)
 * 3. Constructs a real Bug Capsule contract
 * 4. Ingests capsule into Ctrl+Z backend (http://localhost:8000)
 * 5. Triggers AI analysis via Local Ollama + Qwen3 8B
 * 6. Displays the structured AI analysis
 */

const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const BACKEND_URL = process.env.BACKEND_URL || 'http://localhost:8000';
const DEMO_BUG_FILE = path.resolve(__dirname, '../examples/demo-bug.js');

async function main() {
  console.log('================================================================');
  console.log('⌨️  CTRL+Z FOR BUGS — END-TO-END LOCAL AI DEMONSTRATION');
  console.log('    Provider: Ollama | Model: qwen3:8b (Local Apple Silicon)');
  console.log('================================================================\n');

  // STEP 1 & 2: Run the real broken program and capture failure
  console.log('▶ [Step 1] Running broken program: examples/demo-bug.js ...');
  const runResult = spawnSync('node', [DEMO_BUG_FILE], { encoding: 'utf8' });

  if (runResult.status === 0) {
    console.error('Expected program to fail, but it succeeded.');
    process.exit(1);
  }

  const stderr = runResult.stderr || '';
  console.log('💥 [Step 2] Bug occurred! Captured runtime failure:');
  console.log('----------------------------------------------------------------');
  console.log(stderr.trim());
  console.log('----------------------------------------------------------------\n');

  // Parse error details
  const errorLines = stderr.trim().split('\n');
  const firstLine = errorLines[0] || 'Error: Unknown';
  const colonIndex = firstLine.indexOf(':');
  const errorName = colonIndex > -1 ? firstLine.substring(0, colonIndex).trim() : 'Error';
  const errorMessage = colonIndex > -1 ? firstLine.substring(colonIndex + 1).trim() : firstLine;

  const sourceCode = fs.readFileSync(DEMO_BUG_FILE, 'utf8');
  const capsuleId = `demo-capsule-${Date.now()}`;

  // STEP 3: Construct Bug Capsule
  console.log(`📦 [Step 3] Constructing Bug Capsule [${capsuleId}] ...`);
  const capsule = {
    id: capsuleId,
    source: 'development',
    createdAt: Date.now(),
    sessionId: `session-${Date.now()}`,
    error: {
      name: errorName,
      message: errorMessage,
      file: 'examples/demo-bug.js',
      line: 7,
      column: 16,
      stack: stderr
    },
    terminal: {
      command: 'node examples/demo-bug.js',
      output: stderr,
      exitCode: runResult.status
    },
    sourceContext: [
      {
        file: 'examples/demo-bug.js',
        line: 7,
        column: 16,
        code: sourceCode
      }
    ],
    git: {
      branch: 'main',
      changedFiles: ['examples/demo-bug.js']
    },
    environment: {
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      userAgent: `Node.js ${process.version} (${process.platform})`,
      appVersion: '1.0.0',
      url: 'http://localhost/demo-bug',
      referrer: 'direct',
      screenWidth: 1920,
      screenHeight: 1080,
      language: 'en-US',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    },
    status: 'detected'
  };

  // STEP 4: Send to Backend
  console.log(`🚀 [Step 4] Ingesting Bug Capsule into backend (${BACKEND_URL}) ...`);
  try {
    const healthRes = await fetch(`${BACKEND_URL}/health`, { signal: AbortSignal.timeout(2000) }).catch(() => null);
    if (!healthRes) {
      console.error(`\n❌ Could not connect to backend at ${BACKEND_URL}.`);
      console.error('Please ensure the backend is running: `npm run dev` or `cd backend && uvicorn main:app`');
      process.exit(1);
    }

    // Ingest capsule
    const ingestRes = await fetch(`${BACKEND_URL}/api/capsules`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(capsule)
    });

    if (!ingestRes.ok && ingestRes.status !== 409) {
      const errText = await ingestRes.text();
      console.log(`Note: Direct ingest returned ${ingestRes.status} (${errText}). Proceeding to analysis...`);
    } else {
      console.log('✔ Bug Capsule successfully received by backend.');
    }

    // STEP 5: Trigger AI Analysis
    console.log('\n🤖 [Step 5] Triggering BugAnalyzer with Local Ollama (qwen3:8b) ...');
    console.log('    Sending request to POST /api/capsules/' + capsuleId + '/analyze ...');

    const startTime = Date.now();
    const analyzeRes = await fetch(`${BACKEND_URL}/api/capsules/${capsuleId}/analyze`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer demo-developer-user'
      }
    });

    const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);

    if (!analyzeRes.ok) {
      const errData = await analyzeRes.text();
      console.error(`❌ Analysis request failed with HTTP ${analyzeRes.status}: ${errData}`);
      process.exit(1);
    }

    const result = await analyzeRes.json();
    const analysis = result.analysis || result;

    // STEP 6: Display AI Analysis
    console.log(`\n✨ [Step 6] Structured AI Analysis Received (${elapsed}s):\n`);
    console.log('================================================================');
    console.log('🎯 ROOT CAUSE:');
    console.log(`   ${analysis.rootCause}`);
    console.log('\n🧠 WHY IT HAPPENED:');
    console.log(`   ${analysis.explanation}`);
    console.log('\n💡 SUGGESTED FIX:');
    console.log(`   ${analysis.suggestedFix}`);
    console.log(`\n📊 CONFIDENCE: ${String(analysis.confidence).toUpperCase()}`);
    if (analysis.codeChange) {
      console.log('\n🛠 PROPOSED CODE CHANGE:');
      const cc = typeof analysis.codeChange === 'string' ? analysis.codeChange : JSON.stringify(analysis.codeChange, null, 2);
      console.log(cc.split('\n').map(l => '   ' + l).join('\n'));
    }
    console.log('================================================================\n');
    console.log('✔ End-to-end integration verified successfully!');
  } catch (err) {
    console.error('Error during demonstration:', err);
    process.exit(1);
  }
}

main();
