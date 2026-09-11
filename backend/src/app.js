const express = require('express');
const cors = require('cors');
const path = require('path');
const { validateBugCapsule } = require('./validator');
const { CapsuleStorage } = require('./storage');
const { BugAnalyzer } = require('./ai/analyzer');
const { findCorrelations } = require('./correlation/correlator');
const { PLANS, defaultPlanService, PlanService } = require('./billing/planService');
const { PaymentGateway } = require('./payments/paymentGateway');

function createApp(storage, aiAnalyzer, billingPlanService, paymentGatewayInstance) {
  const app = express();
  const store = (storage && typeof storage.saveCapsule === 'function')
    ? storage
    : (storage?.store || new CapsuleStorage());
  const analyzer = aiAnalyzer || storage?.analyzer || new BugAnalyzer();
  const planService = billingPlanService || defaultPlanService;
  const gateway = paymentGatewayInstance || new PaymentGateway({ planService });

  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  // Serve static dashboard if public directory exists
  const publicDir = path.join(__dirname, '..', 'public');
  app.use(express.static(publicDir));

  // Health check endpoint
  app.get('/health', (req, res) => {
    res.json({
      status: 'ok',
      service: 'fusionix-backend',
      storedCapsulesCount: store.getAllCapsules().length
    });
  });

  // POST /api/capsules & POST /api/bug-capsules: Store incoming Bug Capsule
  const handleSaveCapsule = (req, res) => {
    const apiKey = req.headers['x-api-key'];
    if (apiKey) {
      console.log(`[Ctrl+Z for Bugs Backend] Received capsule submission with API key auth`);
    }

    const validation = validateBugCapsule(req.body);
    if (!validation.valid) {
      return res.status(400).json({
        success: false,
        error: validation.error
      });
    }

    const saved = store.saveCapsule(req.body);
    console.log(`[Ctrl+Z for Bugs Backend] Stored capsule: ${saved.id}`);

    return res.status(201).json({
      success: true,
      id: saved.id
    });
  };

  app.post('/api/capsules', handleSaveCapsule);
  app.post('/api/bug-capsules', handleSaveCapsule);

  // GET /api/capsules & GET /api/bug-capsules: List all captured capsules
  const handleGetCapsules = (req, res) => {
    const capsules = store.getAllCapsules();
    res.json(capsules);
  };

  app.get('/api/capsules', handleGetCapsules);
  app.get('/api/bug-capsules', handleGetCapsules);

  // GET /api/capsules/:id & GET /api/bug-capsules/:id: Retrieve a single capsule
  const handleGetCapsuleById = (req, res) => {
    const capsule = store.getCapsuleById(req.params.id);
    if (!capsule) {
      return res.status(404).json({
        success: false,
        error: `Bug Capsule with ID '${req.params.id}' not found`
      });
    }
    res.json(capsule);
  };

  app.get('/api/capsules/:id', handleGetCapsuleById);
  app.get('/api/bug-capsules/:id', handleGetCapsuleById);

  // GET /api/capsules/:id/correlations & GET /api/bug-capsules/:id/correlations: Retrieve correlated bug capsules
  const handleGetCorrelations = (req, res) => {
    const capsule = store.getCapsuleById(req.params.id);
    if (!capsule) {
      return res.status(404).json({
        success: false,
        error: `Bug Capsule with ID '${req.params.id}' not found`
      });
    }

    const allCapsules = store.getAllCapsules();
    const result = findCorrelations(capsule, allCapsules);
    return res.json(result);
  };

  app.get('/api/capsules/:id/correlations', handleGetCorrelations);
  app.get('/api/bug-capsules/:id/correlations', handleGetCorrelations);

  // POST /api/capsules/:id/analyze & POST /api/bug-capsules/:id/analyze: Analyze bug capsule with AI
  const handleAnalyzeCapsule = async (req, res) => {
    const capsule = store.getCapsuleById(req.params.id);
    if (!capsule) {
      return res.status(404).json({
        success: false,
        error: `Bug Capsule with ID '${req.params.id}' not found`
      });
    }

    try {
      console.log(`[Ctrl+Z for Bugs Backend] Analyzing capsule: ${capsule.id}`);
      const analysis = await analyzer.analyze(capsule);

      // Store analysis on capsule and persist
      capsule.aiAnalysis = analysis;
      capsule.ai = analysis;
      store.saveCapsule(capsule);

      console.log(`[Ctrl+Z for Bugs Backend] Successfully analyzed capsule: ${capsule.id}`);
      return res.json({
        success: true,
        id: capsule.id,
        analysis,
        capsule
      });
    } catch (err) {
      console.error(`[Ctrl+Z for Bugs Backend] AI analysis failed for capsule ${capsule.id}:`, err.message);
      const isConfigError = err.message && (err.message.includes('not configured') || err.message.includes('API key'));
      const statusCode = isConfigError ? 503 : 502;
      return res.status(statusCode).json({
        success: false,
        error: err.message || 'AI analysis failed'
      });
    }
  };

  app.post('/api/capsules/:id/analyze', handleAnalyzeCapsule);
  app.post('/api/bug-capsules/:id/analyze', handleAnalyzeCapsule);

  // --- SaaS Billing & Plan Endpoints ---
  // GET /api/billing/plan: Get current plan and all plan definitions
  app.get('/api/billing/plan', (req, res) => {
    return res.json({
      success: true,
      currentPlan: planService.getCurrentPlan(),
      plans: PLANS
    });
  });

  // GET /api/billing/usage: Get current monthly usage metrics and progress
  app.get('/api/billing/usage', (req, res) => {
    return res.json({
      success: true,
      usage: planService.getUsage(store)
    });
  });

  // POST /api/billing/demo-upgrade: Switch plan in demo mode (e.g. 'pro', 'team', 'free')
  app.post('/api/billing/demo-upgrade', (req, res) => {
    try {
      const targetPlan = req.body?.plan || 'pro';
      const updatedPlan = planService.setPlan(targetPlan);
      return res.json({
        success: true,
        message: `Plan switched to ${updatedPlan.name} (Demo Mode). No actual financial transaction was processed.`,
        plan: updatedPlan,
        usage: planService.getUsage(store)
      });
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: err.message
      });
    }
  });

  // POST /api/billing/demo-reset: Reset plan back to Free for paywall demonstration
  app.post('/api/billing/demo-reset', (req, res) => {
    const freePlan = planService.setPlan('free');
    return res.json({
      success: true,
      message: 'Plan reset to Free tier for demo paywall testing.',
      plan: freePlan,
      usage: planService.getUsage(store)
    });
  });

  // --- Algorand Payment Gateway Endpoints ---
  // POST /api/payments/create: Create a payment intent for Pro upgrade (server determines price & reference)
  app.post('/api/payments/create', (req, res) => {
    try {
      const { plan, walletAddress } = req.body || {};
      const intent = gateway.createPayment({ plan, walletAddress });
      return res.status(201).json(intent);
    } catch (err) {
      return res.status(400).json({
        success: false,
        error: err.message
      });
    }
  });

  // POST /api/payments/verify: Verify on-chain Algorand TestNet transaction and grant 30-day Pro entitlement
  app.post('/api/payments/verify', async (req, res) => {
    try {
      const { paymentId, txId } = req.body || {};
      const result = await gateway.verifyPayment({ paymentId, txId });
      return res.status(200).json(result);
    } catch (err) {
      const statusCode = err.statusCode || 400;
      return res.status(statusCode).json({
        success: false,
        error: err.message
      });
    }
  });

  // GET /api/payments/status/:paymentId: Query current status of a payment intent
  app.get('/api/payments/status/:paymentId', (req, res) => {
    const status = gateway.getPaymentStatus(req.params.paymentId);
    if (!status) {
      return res.status(404).json({
        success: false,
        error: `Payment intent '${req.params.paymentId}' not found`
      });
    }
    return res.status(200).json(status);
  });

  return { app, store, analyzer, planService, gateway };
}

module.exports = { createApp };

