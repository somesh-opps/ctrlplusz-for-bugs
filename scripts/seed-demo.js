#!/usr/bin/env node
/**
 * Ctrl+Z for Bugs — Standalone Demo Seeding Script
 * "If you can't reproduce it, replay it."
 *
 * Usage:
 *   node scripts/seed-demo.js
 *   or: npm run demo:seed
 */

const path = require('path');
const { DEMO_PROD_CAPSULE, DEMO_DEV_CAPSULE } = require('../backend/src/demo/seedDemo');

async function seedViaHttp(baseUrl) {
  const post = async (capsule) => {
    const res = await fetch(`${baseUrl}/api/capsules`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(capsule)
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  };

  await post(DEMO_PROD_CAPSULE);
  await post(DEMO_DEV_CAPSULE);
}



async function main() {
  console.log('--------------------------------------------------');
  console.log('⌨️  CTRL+Z FOR BUGS — DEMO DATA SEEDING');
  console.log('--------------------------------------------------');

  const port = process.env.PORT || 8000;
  const baseUrl = `http://localhost:${port}`;

  try {
    const health = await fetch(`${baseUrl}/health`, { signal: AbortSignal.timeout(1500) });
    if (health.ok) {
      console.log(`[Ctrl+Z for Bugs] Live backend detected at ${baseUrl}. Seeding via API...`);
      await seedViaHttp(baseUrl);
      console.log('✔ Successfully seeded demo capsules via HTTP API:');
      console.log('   • prod-checkout-incident-401 (Production failure)');
      console.log('   • dev-checkout-local-802 (Development failure)');
      console.log('   • Correlation: 95% High Confidence Match');
      console.log('--------------------------------------------------');
      return;
    }
  } catch (err) {
    console.error(`[Ctrl+Z for Bugs] Backend server offline at ${baseUrl}. Please start the FastAPI server on port ${port} first.`);
    process.exit(1);
  }
}

main().catch(err => {
  console.error('[Ctrl+Z for Bugs] Error seeding demo capsules:', err.message);
  process.exit(1);
});
