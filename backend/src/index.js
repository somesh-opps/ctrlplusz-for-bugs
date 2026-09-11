const path = require('path');
const fs = require('fs');

// Attempt to load .env from backend/.env or workspace root .env
for (const envPath of [path.join(__dirname, '..', '.env'), path.join(__dirname, '..', '..', '.env')]) {
  if (fs.existsSync(envPath) && typeof process.loadEnvFile === 'function') {
    try {
      process.loadEnvFile(envPath);
    } catch {
      // ignore
    }
    break;
  }
}

const { createApp } = require('./app');

const PORT = process.env.PORT || 3000;
const { app } = createApp();

app.listen(PORT, () => {
  console.log(`[Ctrl+Z for Bugs Backend] Server running on http://localhost:${PORT}`);
  console.log(`[Ctrl+Z for Bugs Backend] Health check: http://localhost:${PORT}/health`);
  console.log(`[Ctrl+Z for Bugs Backend] Endpoints:`);
  console.log(`  POST http://localhost:${PORT}/api/bug-capsules`);
  console.log(`  GET  http://localhost:${PORT}/api/bug-capsules`);
  console.log(`  POST http://localhost:${PORT}/api/bug-capsules/:id/analyze`);
  console.log(`  POST http://localhost:${PORT}/api/payments/create`);
  console.log(`  POST http://localhost:${PORT}/api/payments/verify`);
  console.log(`  GET  http://localhost:${PORT}/api/payments/status/:paymentId`);
});

