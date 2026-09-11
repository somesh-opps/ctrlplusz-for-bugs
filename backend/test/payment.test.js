const { test, describe, before, after, beforeEach } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const fs = require('node:fs');
const http = require('node:http');
const algosdk = require('algosdk');

const { createApp } = require('../src/app');
const { CapsuleStorage } = require('../src/storage');
const { PlanService } = require('../src/billing/planService');
const { PaymentStorage } = require('../src/payments/paymentStorage');
const { AlgorandService, TESTNET_GENESIS_ID, TESTNET_GENESIS_HASH_BASE64 } = require('../src/payments/algorandService');
const { PaymentGateway } = require('../src/payments/paymentGateway');

// Generate realistic test addresses using algosdk
const receiverAccount = algosdk.generateAccount();
const senderAccount = algosdk.generateAccount();
const otherAccount = algosdk.generateAccount();

const TEST_RECEIVER = receiverAccount.addr.toString();
const TEST_SENDER = senderAccount.addr.toString();
const OTHER_ADDRESS = otherAccount.addr.toString();

/**
 * Mock Algod Client to simulate blockchain responses without network or ALGO expenditure
 */
class MockAlgodClient {
  constructor() {
    this.txMap = new Map();
  }

  setTransaction(txId, txInfo) {
    this.txMap.set(txId, txInfo);
  }

  clear() {
    this.txMap.clear();
  }

  pendingTransactionInformation(txId) {
    return {
      do: async () => {
        if (this.txMap.has(txId)) {
          return this.txMap.get(txId);
        }
        const err = new Error(`Transaction '${txId}' not found (404)`);
        err.status = 404;
        throw err;
      }
    };
  }
}

function buildMockTx({
  confirmedRound = 45000000n,
  poolError = '',
  genesisID = TESTNET_GENESIS_ID,
  genesisHash = TESTNET_GENESIS_HASH_BASE64,
  type = 'pay',
  sender = TEST_SENDER,
  receiver = TEST_RECEIVER,
  amount = 1000000n,
  note = 'ctrlz:pro:mock'
} = {}) {
  return {
    confirmedRound,
    poolError,
    txn: {
      txn: {
        genesisID,
        genesisHash: Buffer.from(genesisHash, 'base64'),
        type,
        sender,
        note: Buffer.from(note, 'utf8'),
        payment: {
          receiver,
          amount
        }
      }
    }
  };
}

describe('Algorand Payment Gateway & Entitlement API', () => {
  const testDataDir = path.join(__dirname, 'test-data-payments');
  let server;
  let baseUrl;
  let capsuleStorage;
  let paymentStorage;
  let planService;
  let mockAlgod;
  let algorandService;
  let paymentGateway;

  before(async () => {
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
    capsuleStorage = new CapsuleStorage(testDataDir);
    paymentStorage = new PaymentStorage(testDataDir);
    planService = new PlanService('free'); // start on Free tier
    mockAlgod = new MockAlgodClient();

    algorandService = new AlgorandService({
      algodClient: mockAlgod,
      receiverAddress: TEST_RECEIVER,
      network: 'testnet'
    });

    paymentGateway = new PaymentGateway({
      storage: paymentStorage,
      algorand: algorandService,
      planService,
      expirationMinutes: 30
    });

    const { app } = createApp(capsuleStorage, null, planService, paymentGateway);
    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, resolve));
    baseUrl = `http://localhost:${server.address().port}`;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });

  beforeEach(() => {
    mockAlgod.clear();
    paymentStorage.clear();
    planService.setPlan('free');
  });

  // 1. Create Payment
  test('1. POST /api/payments/create - creates payment intent with server-determined price and reference', async () => {
    const res = await fetch(`${baseUrl}/api/payments/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plan: 'pro',
        walletAddress: TEST_SENDER
      })
    });

    assert.strictEqual(res.status, 201);
    const intent = await res.json();
    assert.ok(intent.paymentId.startsWith('pay_'));
    assert.strictEqual(intent.plan, 'pro');
    assert.strictEqual(intent.network, 'testnet');
    assert.strictEqual(intent.asset, 'ALGO');
    assert.strictEqual(intent.amount, 1000000); // 1 ALGO
    assert.strictEqual(intent.receiver, TEST_RECEIVER);
    assert.strictEqual(intent.reference, `ctrlz:pro:${intent.paymentId}`);
    assert.ok(intent.expiresAt);

    // Verify stored intent
    const stored = paymentStorage.getPayment(intent.paymentId);
    assert.strictEqual(stored.status, 'pending');
    assert.strictEqual(stored.walletAddress, TEST_SENDER);
  });

  // 2. Invalid Plan
  test('2. POST /api/payments/create - rejects invalid plan', async () => {
    for (const invalidPlan of ['enterprise', 'free', 'unlimited', '']) {
      const res = await fetch(`${baseUrl}/api/payments/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: invalidPlan,
          walletAddress: TEST_SENDER
        })
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.success, false);
      assert.ok(data.error.includes('Only "pro" is currently supported'));
    }
  });

  // 3. Invalid Wallet Address
  test('3. POST /api/payments/create - rejects invalid or malformed wallet address', async () => {
    for (const badWallet of ['not-an-algorand-address', '12345', '2UBDNI', '']) {
      const res = await fetch(`${baseUrl}/api/payments/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          plan: 'pro',
          walletAddress: badWallet
        })
      });

      assert.strictEqual(res.status, 400);
      const data = await res.json();
      assert.strictEqual(data.success, false);
    }
  });

  // 4. Successful Payment & Entitlement Creation
  test('4. POST /api/payments/verify - successfully verifies on-chain transaction and grants Pro entitlement', async () => {
    // 1. Create intent
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_SUCCESS_001';

    // 2. Mock valid on-chain transaction
    mockAlgod.setTransaction(txId, buildMockTx({
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: intent.reference,
      confirmedRound: 50123456n
    }));

    // 3. Verify via API
    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentId: intent.paymentId,
        txId
      })
    });

    assert.strictEqual(res.status, 200);
    const data = await res.json();
    assert.strictEqual(data.success, true);
    assert.strictEqual(data.status, 'confirmed');
    assert.strictEqual(data.txId, txId);
    assert.ok(data.entitlement);
    assert.strictEqual(data.entitlement.plan, 'pro');

    // 4. Verify PlanService is now PRO and features are unlocked
    assert.strictEqual(planService.getCurrentPlan().id, 'pro');
    assert.strictEqual(planService.canUse('ai_analysis'), true);
    assert.strictEqual(planService.canUse('correlation'), true);
    assert.strictEqual(planService.canUse('full_replay'), true);

    // 5. Verify payment status is confirmed in storage
    const status = paymentGateway.getPaymentStatus(intent.paymentId);
    assert.strictEqual(status.status, 'confirmed');
    assert.strictEqual(status.txId, txId);
  });

  // 5. Wrong Amount
  test('5. POST /api/payments/verify - rejects transaction with wrong amount (underpayment or overpayment)', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_WRONG_AMOUNT';

    mockAlgod.setTransaction(txId, buildMockTx({
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 500000n, // Underpayment: 0.5 ALGO
      note: intent.reference
    }));

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('Amount mismatch'));
    assert.strictEqual(planService.getCurrentPlan().id, 'free');
  });

  // 6. Wrong Receiver
  test('6. POST /api/payments/verify - rejects transaction sent to wrong receiver address', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_WRONG_RECEIVER';

    mockAlgod.setTransaction(txId, buildMockTx({
      sender: TEST_SENDER,
      receiver: OTHER_ADDRESS, // Sent to wrong wallet
      amount: 1000000n,
      note: intent.reference
    }));

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('Receiver address mismatch'));
  });

  // 7. Wrong Sender
  test('7. POST /api/payments/verify - rejects transaction from different sender wallet', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_WRONG_SENDER';

    mockAlgod.setTransaction(txId, buildMockTx({
      sender: OTHER_ADDRESS, // Not the wallet from payment intent
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: intent.reference
    }));

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('Sender address mismatch'));
  });

  // 8. Wrong Network
  test('8. POST /api/payments/verify - rejects transaction on wrong network (MainNet)', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_WRONG_NETWORK';

    mockAlgod.setTransaction(txId, buildMockTx({
      genesisID: 'mainnet-v1.0',
      genesisHash: 'wGHE2Pwdvd7S12BL5Fa+zJV67vZsppXLPwcBGPiKX/8=',
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: intent.reference
    }));

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('not on Algorand TestNet'));
  });

  // 9. Missing Transaction
  test('9. POST /api/payments/verify - rejects non-existent transaction', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        paymentId: intent.paymentId,
        txId: 'TX_NON_EXISTENT_999'
      })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('Transaction not found on Algorand TestNet'));
  });

  // 10. Unconfirmed Transaction
  test('10. POST /api/payments/verify - rejects unconfirmed transaction (confirmedRound = 0)', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_UNCONFIRMED';

    mockAlgod.setTransaction(txId, buildMockTx({
      confirmedRound: 0n, // Still in mempool, not confirmed
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: intent.reference
    }));

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('not confirmed'));
  });

  // 11. Wrong Reference
  test('11. POST /api/payments/verify - rejects transaction with mismatching or missing payment reference', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_WRONG_REFERENCE';

    mockAlgod.setTransaction(txId, buildMockTx({
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: 'arbitrary-note-without-payment-reference'
    }));

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('Payment reference mismatch'));
  });

  // 12. Expired Payment Intent
  test('12. POST /api/payments/verify - rejects expired payment intent', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_EXPIRED_INTENT';

    // Simulate expiration
    const stored = paymentStorage.getPayment(intent.paymentId);
    stored.expiresAt = new Date(Date.now() - 5000).toISOString(); // 5 seconds ago
    paymentStorage.savePayment(stored);

    mockAlgod.setTransaction(txId, buildMockTx({
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: intent.reference
    }));

    const res = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });

    assert.strictEqual(res.status, 400);
    const data = await res.json();
    assert.ok(data.error.includes('expired'));
  });

  // 13. Duplicate Transaction (Consumed by another payment)
  test('13. POST /api/payments/verify - rejects reusing an already consumed transaction for another payment', async () => {
    const txId = 'TX_TEST_REPLAY_ATTACK';

    // Intent 1 consumes the tx
    const intent1 = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    mockAlgod.setTransaction(txId, buildMockTx({
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: intent1.reference
    }));

    const res1 = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent1.paymentId, txId })
    });
    assert.strictEqual(res1.status, 200);

    // Intent 2 attempts to use the SAME txId
    const intent2 = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const res2 = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent2.paymentId, txId })
    });

    assert.strictEqual(res2.status, 400);
    const data2 = await res2.json();
    assert.ok(data2.error.includes('already been consumed'));
  });

  // 14. Idempotency: Repeated verification with same txId
  test('14. POST /api/payments/verify - repeated verification returns existing successful result without double-extending', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });
    const txId = 'TX_TEST_IDEMPOTENT_001';

    mockAlgod.setTransaction(txId, buildMockTx({
      sender: TEST_SENDER,
      receiver: TEST_RECEIVER,
      amount: 1000000n,
      note: intent.reference
    }));

    // First call
    const res1 = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });
    assert.strictEqual(res1.status, 200);
    const data1 = await res1.json();
    assert.strictEqual(data1.alreadyConfirmed, undefined);

    // Second call with same paymentId and txId
    const res2 = await fetch(`${baseUrl}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId: intent.paymentId, txId })
    });
    assert.strictEqual(res2.status, 200);
    const data2 = await res2.json();
    assert.strictEqual(data2.success, true);
    assert.strictEqual(data2.status, 'confirmed');
    assert.strictEqual(data2.alreadyConfirmed, true);
    assert.strictEqual(data2.txId, txId);
  });

  // 15. Entitlement Expiry
  test('15. Entitlement lifecycle - automatically reverts to Free after 30-day expiration', () => {
    planService.grantEntitlement({
      plan: 'pro',
      durationDays: 30,
      paymentId: 'pay_test_lifecycle',
      walletAddress: TEST_SENDER,
      txId: 'TX_LIFECYCLE_001'
    });

    // Currently PRO
    assert.strictEqual(planService.getCurrentPlan().id, 'pro');
    assert.strictEqual(planService.canUse('ai_analysis'), true);

    // Fast-forward entitlement expiry into the past
    planService.activeEntitlement.expiresAt = new Date(Date.now() - 1000).toISOString();

    // Next inspection detects expiry and downgrades to FREE
    const current = planService.getCurrentPlan();
    assert.strictEqual(current.id, 'free');
    assert.strictEqual(planService.canUse('ai_analysis'), false);
    assert.strictEqual(planService.canUse('correlation'), false);
  });

  // 16. GET /api/payments/status/:paymentId
  test('16. GET /api/payments/status/:paymentId - returns payment status and handles 404', async () => {
    const intent = paymentGateway.createPayment({ plan: 'pro', walletAddress: TEST_SENDER });

    const res = await fetch(`${baseUrl}/api/payments/status/${intent.paymentId}`);
    assert.strictEqual(res.status, 200);
    const status = await res.json();
    assert.strictEqual(status.paymentId, intent.paymentId);
    assert.strictEqual(status.status, 'pending');
    assert.strictEqual(status.plan, 'pro');
    assert.strictEqual(status.walletAddress, TEST_SENDER);

    // Non-existent ID returns 404
    const notFoundRes = await fetch(`${baseUrl}/api/payments/status/pay_non_existent`);
    assert.strictEqual(notFoundRes.status, 404);
  });
});
