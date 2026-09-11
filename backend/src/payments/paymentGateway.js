const crypto = require('crypto');
const { AlgorandService } = require('./algorandService');
const { PaymentStorage } = require('./paymentStorage');

class PaymentGateway {
  constructor(options = {}) {
    this.storage = options.storage || new PaymentStorage();
    this.algorand = options.algorand || new AlgorandService();
    this.planService = options.planService;
    this.proPriceMicroAlgo = Number(process.env.ALGORAND_PRO_PRICE_MICROALGO || 1000000);
    this.proDurationDays = Number(process.env.ALGORAND_PRO_DURATION_DAYS || 30);
    this.expirationMinutes = Number(options.expirationMinutes || 30);
  }

  /**
   * Creates a payment intent for purchasing a plan with Algorand.
   * Server determines price, receiver, reference, and expiration.
   */
  createPayment({ plan, walletAddress }) {
    const normalizedPlan = String(plan || '').toLowerCase().trim();
    if (normalizedPlan !== 'pro') {
      throw new Error('Invalid plan. Only "pro" is currently supported for Algorand payments.');
    }

    if (!walletAddress || typeof walletAddress !== 'string') {
      throw new Error('Missing walletAddress');
    }

    const cleanWallet = walletAddress.trim();
    if (!this.algorand.isValidAddress(cleanWallet)) {
      throw new Error(`Invalid Algorand wallet address: '${cleanWallet}'`);
    }

    const paymentId = `pay_${crypto.randomUUID ? crypto.randomUUID() : crypto.randomBytes(16).toString('hex')}`;
    const reference = `ctrlz:pro:${paymentId}`;
    const createdAt = new Date().toISOString();
    const expiresAt = new Date(Date.now() + this.expirationMinutes * 60 * 1000).toISOString();
    const receiver = this.algorand.getReceiverAddress();

    const payment = {
      paymentId,
      plan: 'pro',
      network: this.algorand.network,
      asset: 'ALGO',
      amount: this.proPriceMicroAlgo,
      receiver,
      reference,
      walletAddress: cleanWallet,
      status: 'pending',
      createdAt,
      expiresAt,
      txId: null,
      confirmedAt: null
    };

    this.storage.savePayment(payment);

    return {
      paymentId: payment.paymentId,
      plan: payment.plan,
      network: payment.network,
      asset: payment.asset,
      amount: payment.amount,
      receiver: payment.receiver,
      reference: payment.reference,
      expiresAt: payment.expiresAt
    };
  }

  /**
   * Verifies an on-chain Algorand payment transaction and activates entitlement.
   * Enforces strict idempotency and 10-point verification.
   */
  async verifyPayment({ paymentId, txId }) {
    if (!paymentId || typeof paymentId !== 'string') {
      throw new Error('Missing or invalid paymentId');
    }
    if (!txId || typeof txId !== 'string') {
      throw new Error('Missing or invalid txId');
    }

    const cleanPaymentId = paymentId.trim();
    const cleanTxId = txId.trim();

    const payment = this.storage.getPayment(cleanPaymentId);
    if (!payment) {
      const err = new Error(`Payment intent '${cleanPaymentId}' not found`);
      err.statusCode = 404;
      throw err;
    }

    // 1. Idempotency check: Same payment already confirmed with this txId
    if (payment.status === 'confirmed' && payment.txId === cleanTxId) {
      let activeEntitlement = null;
      if (this.planService && typeof this.planService.getCurrentPlan === 'function') {
        activeEntitlement = this.planService.getCurrentPlan().activeEntitlement;
      }
      return {
        success: true,
        paymentId: payment.paymentId,
        status: 'confirmed',
        plan: payment.plan,
        txId: payment.txId,
        alreadyConfirmed: true,
        entitlement: activeEntitlement || {
          plan: 'pro',
          activatedAt: payment.confirmedAt,
          expiresAt: payment.expiresAt
        }
      };
    }

    // 2. Check if txId was already consumed by another payment
    if (this.storage.isTxIdConsumed(cleanTxId)) {
      const err = new Error(`Transaction '${cleanTxId}' has already been consumed for another payment`);
      err.statusCode = 400;
      throw err;
    }

    // 3. Check expiration
    if (Date.now() > new Date(payment.expiresAt).getTime()) {
      payment.status = 'expired';
      this.storage.savePayment(payment);
      const err = new Error(`Payment intent '${cleanPaymentId}' has expired at ${payment.expiresAt}`);
      err.statusCode = 400;
      throw err;
    }

    // 4. Fetch transaction details from Algorand TestNet
    const txInfo = await this.algorand.fetchTransaction(cleanTxId);

    // 5. Independently verify all 10 criteria
    const verification = this.algorand.verifyTransaction(txInfo, payment, false);
    if (!verification.valid) {
      const err = new Error(`Algorand verification failed: ${verification.error}`);
      err.statusCode = 400;
      throw err;
    }

    // 6. Verification succeeded — update payment state and record consumed txId
    const confirmedAt = new Date().toISOString();
    payment.status = 'confirmed';
    payment.txId = cleanTxId;
    payment.confirmedAt = confirmedAt;
    this.storage.savePayment(payment);
    this.storage.markTxIdConsumed(cleanTxId, payment.paymentId);

    // 7. Grant Pro entitlement
    let entitlement = null;
    if (this.planService && typeof this.planService.grantEntitlement === 'function') {
      entitlement = this.planService.grantEntitlement({
        plan: 'pro',
        durationDays: this.proDurationDays,
        paymentId: payment.paymentId,
        walletAddress: payment.walletAddress,
        txId: cleanTxId
      });
    }

    return {
      success: true,
      paymentId: payment.paymentId,
      status: 'confirmed',
      plan: 'pro',
      txId: cleanTxId,
      confirmedAt,
      verificationDetails: verification.details,
      entitlement: entitlement || {
        plan: 'pro',
        activatedAt: confirmedAt,
        expiresAt: new Date(Date.now() + this.proDurationDays * 86400000).toISOString()
      }
    };
  }

  /**
   * Retrieves the current status of a payment intent.
   */
  getPaymentStatus(paymentId) {
    if (!paymentId) return null;
    const payment = this.storage.getPayment(String(paymentId).trim());
    if (!payment) return null;

    // Check if pending has expired
    if (payment.status === 'pending' && Date.now() > new Date(payment.expiresAt).getTime()) {
      payment.status = 'expired';
      this.storage.savePayment(payment);
    }

    return {
      paymentId: payment.paymentId,
      status: payment.status,
      plan: payment.plan,
      walletAddress: payment.walletAddress,
      txId: payment.txId || null,
      expiresAt: payment.expiresAt
    };
  }
}

module.exports = { PaymentGateway };
