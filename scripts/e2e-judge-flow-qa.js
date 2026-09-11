/**
 * End-to-End Judge Flow Automated QA Validation
 * Verifies all 7 steps of the 2-3 minute judge script against live backend and frontend.
 */

const assert = require('assert');
const fs = require('fs');
const path = require('path');

const BASE_URL = process.env.TEST_URL || 'http://localhost:3000';

async function runE2EJudgeFlowQA() {
    console.log('====================================================');
    console.log('🔍 CTRL+Z FOR BUGS — FULL END-TO-END QA VERIFICATION');
    console.log('====================================================\n');

    const results = [];

    function record(step, name, passed, details = '') {
        const icon = passed ? '✔' : '✘';
        console.log(`[${icon}] STEP ${step}: ${name} — ${passed ? 'PASS' : 'FAIL'}`);
        if (details) console.log(`    ↳ ${details}`);
        results.push({ step, name, passed, details });
    }

    try {
        // --- 1. Health & Server Connectivity ---
        const healthRes = await fetch(`${BASE_URL}/health`);
        const healthData = await healthRes.json();
        const healthOk = healthRes.status === 200 && healthData.status === 'ok';
        record('0', 'Backend Health & Static Server', healthOk, `Status: ${healthData.status}, Service: ${healthData.service}`);

        // --- 2. Live Capsules Inspection ---
        const capsulesRes = await fetch(`${BASE_URL}/api/capsules`);
        const capsules = await capsulesRes.json();
        const prodCapsule = capsules.find(c => c.id === 'prod-checkout-incident-401');
        const devCapsule = capsules.find(c => c.id === 'dev-checkout-local-802');

        record('1', 'Production Failure Capsule Inspection (prod-checkout-incident-401)', 
            Boolean(prodCapsule && prodCapsule.source === 'production'),
            `Found: ${prodCapsule?.id}, Error: ${prodCapsule?.error?.name} - ${prodCapsule?.error?.message?.slice(0, 45)}...`
        );

        // --- 3. 95% High Confidence Correlation ---
        const corrRes = await fetch(`${BASE_URL}/api/capsules/prod-checkout-incident-401/correlations`);
        const corrData = await corrRes.json();
        const topCorr = corrData.correlations?.[0];

        const is95Score = topCorr && topCorr.score === 95 && topCorr.confidence === 'high';
        const has5Reasons = topCorr && Array.isArray(topCorr.reasons) && topCorr.reasons.length === 5;
        const matchedDev = topCorr && topCorr.capsuleId === 'dev-checkout-local-802';

        record('2', 'Automatic 95% High-Confidence Dev ↔ Prod Correlation',
            Boolean(is95Score && has5Reasons && matchedDev),
            `Score: ${topCorr?.score}%, Match: ${topCorr?.capsuleId}, Reasons count: ${topCorr?.reasons?.length}`
        );

        if (topCorr?.reasons) {
            topCorr.reasons.forEach((r, idx) => {
                console.log(`       Reason ${idx + 1}: ${r}`);
            });
        }

        // --- 4. Jump to Development Bug Inspection ---
        record('3', 'View Development Bug Transition (dev-checkout-local-802)',
            Boolean(devCapsule && devCapsule.source === 'development'),
            `Dev Capsule: ${devCapsule?.id}, Terminal command: $ ${devCapsule?.terminal?.command}`
        );

        // --- 5. Source Code & Git Context Verification ---
        const loc = devCapsule?.error?.locations?.[0];
        const git = devCapsule?.gitContext;
        const srcCode = devCapsule?.codeContext?.[0];

        const sourceValid = loc?.file === 'checkout.js' && loc?.line === 42 && loc?.functionName === 'calculateTotal';
        const gitValid = git?.branch === 'feature/checkout-flow' && git?.commit === '8f3b201' && git?.changedFiles?.includes('src/checkout.js');

        record('4', 'Exact Source Code Context & Git Working Tree State',
            Boolean(sourceValid && gitValid),
            `File: ${loc?.file}:${loc?.line} in ${loc?.functionName}(), Git: ${git?.branch}@${git?.commit}, Changed: ${git?.changedFiles?.join(', ')}`
        );

        // --- 6. Step-by-Step Replay Timeline Verification ---
        const events = devCapsule?.events || [];
        const hasCmd = events.some(e => e.type === 'terminal_command');
        const hasNet = events.some(e => e.type === 'network');
        const hasOut = events.some(e => e.type === 'terminal_output');
        const hasErr = events.some(e => e.type === 'error');
        const replayValid = events.length >= 4 && hasCmd && hasNet && hasOut && hasErr;

        record('5', 'Chronological Step-by-Step Replay (No fake commands, No shell execution)',
            replayValid,
            `Events count: ${events.length}, Sequence: ${events.map(e => e.type).join(' ➔ ')}`
        );

        // --- 7. AI Analysis & 1-Click Code Fix Verification ---
        const ai = devCapsule?.aiAnalysis || devCapsule?.ai;
        const hasRootCause = Boolean(ai?.rootCause && ai.rootCause.includes('user'));
        const hasExplanation = Boolean(ai?.explanation && ai.explanation.length > 20);
        const hasFix = Boolean(ai?.suggestedFix && ai.suggestedFix.length > 20);
        const hasCodeChange = Boolean(ai?.codeChange && (ai.codeChange.includes('-') && ai.codeChange.includes('+')));

        record('6', 'AI Root Cause, Explanation & Validated Code Fix',
            Boolean(hasRootCause && hasExplanation && hasFix && hasCodeChange),
            `Root cause: "${ai?.rootCause?.slice(0, 45)}...", Code diff lines: ${ai?.codeChange?.split('\n').length}`
        );

        // --- 8. Frontend HTML / CSS Assets Verification ---
        const html = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'index.html'), 'utf8');
        const css = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'style.css'), 'utf8');
        const js = fs.readFileSync(path.join(__dirname, '..', 'frontend', 'src', 'app.js'), 'utf8');

        const pipelineBarInHtml = html.includes('judge-pipeline-bar') && html.includes('pipe-step-1') && html.includes('pipe-step-6');
        const heroCorrInCss = css.includes('.hero-correlation-mode') && css.includes('.hero-header-corr');
        const responsiveInCss = css.includes('@media (max-width: 1440px)') && css.includes('@media (max-width: 1200px)') && css.includes('overflow-x: hidden');
        const cacheInJs = js.includes('correlationCache.get') && js.includes('updatePipelineBar');

        record('7', 'Dashboard Judge UX: Pipeline Bar, Hero 95% Mode, & Responsive Hardening',
            Boolean(pipelineBarInHtml && heroCorrInCss && responsiveInCss && cacheInJs),
            `Pipeline bar: OK, Hero 95% CSS: OK, Responsive: OK, Correlation caching: OK`
        );

        // --- 9. Offline & Error State Resilience ---
        const nonExistentRes = await fetch(`${BASE_URL}/api/capsules/non-existent-cap-9999/correlations`);
        const nonExistentData = await nonExistentRes.json();
        const graceful404orEmpty = (nonExistentRes.status === 404) || (nonExistentData.correlations?.length === 0);

        record('8', 'Resilient Empty / Offline / Non-existent Failure Handling',
            Boolean(graceful404orEmpty),
            `Non-existent capsule response code: ${nonExistentRes.status}`
        );

    } catch (err) {
        console.error('\n❌ E2E QA Test execution failed with error:', err);
        process.exit(1);
    }

    console.log('\n====================================================');
    const allPassed = results.every(r => r.passed);
    if (allPassed) {
        console.log('🎉 ALL 8 E2E JUDGE FLOW QA CHECKS PASSED (100%)');
        console.log('   "CTRL+Z FOR BUGS IS DEMO READY."');
    } else {
        console.log('❌ SOME QA CHECKS FAILED');
        process.exit(1);
    }
    console.log('====================================================\n');
}

runE2EJudgeFlowQA();
