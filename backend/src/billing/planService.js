/**
 * Ctrl+Z for Bugs — Plan & Billing Service
 * Centralized abstraction for SaaS plans, usage tracking, and feature gating.
 * "Production Bug Intelligence"
 */

const PLANS = {
  free: {
    id: 'free',
    name: 'FREE',
    price: 0,
    currency: 'INR',
    priceDisplay: '₹0',
    billingPeriod: 'month',
    tagline: 'Capture your production bugs.',
    limits: {
      sessions: 1000,
      capsules: 100,
      aiAnalyses: 5,
      retentionDays: 7
    },
    features: [
      '1,000 production sessions/month',
      '100 Bug Capsules',
      '5 AI analyses/month',
      '7-day retention',
      'Basic replay',
      'Production error capture',
      'Application state capture',
      'Network metadata capture'
    ],
    entitlements: {
      production_capture: true,
      state_capture: true,
      network_metadata: true,
      basic_replay: true,
      full_replay: false,
      ai_analysis: false,
      correlation: false,
      api_access: false,
      team_collaboration: false
    }
  },
  pro: {
    id: 'pro',
    name: 'PRO',
    price: 999,
    currency: 'INR',
    priceDisplay: '₹999',
    billingPeriod: 'month',
    tagline: 'Understand why they happened.',
    recommended: true,
    limits: {
      sessions: 25000,
      capsules: 5000,
      aiAnalyses: 500,
      retentionDays: 30
    },
    features: [
      '25,000 production sessions/month',
      '5,000 Bug Capsules',
      '500 AI analyses/month',
      '30-day retention',
      'Full replay',
      'AI root cause analysis',
      'Dev ↔ Production correlation',
      'API access'
    ],
    entitlements: {
      production_capture: true,
      state_capture: true,
      network_metadata: true,
      basic_replay: true,
      full_replay: true,
      ai_analysis: true,
      correlation: true,
      api_access: true,
      team_collaboration: false
    }
  },
  team: {
    id: 'team',
    name: 'TEAM',
    price: 4999,
    currency: 'INR',
    priceDisplay: '₹4,999',
    billingPeriod: 'month',
    tagline: 'Understand and fix production failures across your engineering team.',
    limits: {
      sessions: 100000,
      capsules: -1, // Unlimited
      aiAnalyses: -1, // Unlimited
      retentionDays: 90
    },
    features: [
      '100,000 production sessions/month',
      'Unlimited Bug Capsules',
      'Unlimited AI analysis',
      '90-day retention',
      'Full replay',
      'AI root cause analysis',
      'Dev ↔ Production correlation',
      'API access',
      'Team collaboration'
    ],
    entitlements: {
      production_capture: true,
      state_capture: true,
      network_metadata: true,
      basic_replay: true,
      full_replay: true,
      ai_analysis: true,
      correlation: true,
      api_access: true,
      team_collaboration: true
    }
  }
};

class PlanService {
  constructor(initialPlanId = 'pro') {
    this.currentPlanId = PLANS[initialPlanId] ? initialPlanId : 'pro';
    // Baseline demo sessions counter to provide realistic numbers
    this.demoSessionsOffset = 8421;
    this.activeEntitlement = null;
  }

  getCurrentPlan() {
    // Check if active entitlement has expired
    if (this.activeEntitlement && this.activeEntitlement.expiresAt) {
      if (Date.now() > new Date(this.activeEntitlement.expiresAt).getTime()) {
        this.currentPlanId = 'free';
        this.activeEntitlement = null;
      }
    }
    const basePlan = PLANS[this.currentPlanId] || PLANS.pro;
    if (this.activeEntitlement) {
      return {
        ...basePlan,
        activeEntitlement: this.activeEntitlement
      };
    }
    return basePlan;
  }

  grantEntitlement({ plan = 'pro', durationDays = 30, paymentId, walletAddress, txId } = {}) {
    const normalized = String(plan || 'pro').toLowerCase().trim();
    if (!PLANS[normalized]) {
      throw new Error(`Unknown plan '${plan}'`);
    }
    this.currentPlanId = normalized;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + (durationDays || 30) * 86400000).toISOString();
    this.activeEntitlement = {
      plan: normalized,
      type: 'algorand_testnet',
      walletAddress: walletAddress || null,
      paymentId: paymentId || null,
      txId: txId || null,
      activatedAt: now.toISOString(),
      expiresAt
    };
    return this.activeEntitlement;
  }

  setPlan(planId) {
    const normalized = String(planId || '').toLowerCase().trim();
    if (PLANS[normalized]) {
      this.currentPlanId = normalized;
      if (normalized === 'free') {
        this.activeEntitlement = null;
      }
      return this.getCurrentPlan();
    }
    throw new Error(`Unknown plan '${planId}'. Supported plans: free, pro, team.`);
  }

  canUse(feature) {
    const plan = this.getCurrentPlan();
    return Boolean(plan.entitlements && plan.entitlements[feature]);
  }

  /**
   * Calculates monthly usage based on real backend storage data combined with demo sessions baseline.
   * @param {object} storage - CapsuleStorage instance
   */
  getUsage(storage) {
    const plan = this.getCurrentPlan();
    let totalCapsules = 842;
    let aiAnalysesCount = 142;

    if (storage && typeof storage.getAllCapsules === 'function') {
      const all = storage.getAllCapsules();
      if (all && all.length > 0) {
        // Base count on actual capsules + offset so metrics feel authentic
        totalCapsules = Math.max(all.length, totalCapsules);
        const analyzed = all.filter(c => c.aiAnalysis || c.ai).length;
        aiAnalysesCount = Math.max(analyzed, aiAnalysesCount);
      }
    }

    const sessionsCount = this.demoSessionsOffset;

    return {
      planId: plan.id,
      planName: plan.name,
      priceDisplay: plan.priceDisplay,
      isDemo: true,
      sessions: {
        current: sessionsCount,
        limit: plan.limits.sessions,
        unlimited: false,
        percentage: Math.min(100, Math.round((sessionsCount / plan.limits.sessions) * 100))
      },
      capsules: {
        current: totalCapsules,
        limit: plan.limits.capsules,
        unlimited: plan.limits.capsules === -1,
        percentage: plan.limits.capsules === -1 ? 15 : Math.min(100, Math.round((totalCapsules / plan.limits.capsules) * 100))
      },
      aiAnalyses: {
        current: aiAnalysesCount,
        limit: plan.limits.aiAnalyses,
        unlimited: plan.limits.aiAnalyses === -1,
        percentage: plan.limits.aiAnalyses === -1 ? 18 : Math.min(100, Math.round((aiAnalysesCount / plan.limits.aiAnalyses) * 100))
      },
      retentionDays: plan.limits.retentionDays,
      entitlements: plan.entitlements
    };
  }
}

const defaultPlanService = new PlanService(process.env.DEFAULT_PLAN || 'pro');

module.exports = {
  PLANS,
  PlanService,
  defaultPlanService
};
