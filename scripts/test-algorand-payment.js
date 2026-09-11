#!/usr/bin/env node

/**
 * Ctrl+Z for Bugs — Algorand TestNet Payment Gateway Verification Script
 *
 * This script demonstrates and tests the Algorand TestNet payment verification flow
 * without handling or storing any private keys.
 *
 * Usage:
 *   # 1. Create a payment intent:
 *   node scripts/test-algorand-payment.js --create --wallet <your_testnet_address>
 *
 *   # 2. Check payment intent status:
 *   node scripts/test-algorand-payment.js --status --payment-id <paymentId>
 *
 *   # 3. Verify a confirmed Algorand TestNet transaction:
 *   node scripts/test-algorand-payment.js --verify --payment-id <paymentId> --tx-id <txId>
 */

const BASE_URL = process.env.API_BASE_URL || 'http://localhost:3000';

function printHelp() {
  console.log(`
Ctrl+Z for Bugs — Algorand Payment Verification CLI
=====================================================

Options:
  --create                  Create a new payment intent for Pro upgrade (1 ALGO)
  --wallet <address>        Your 58-character Algorand TestNet wallet address
  --verify                  Verify an on-chain Algorand TestNet transaction
  --payment-id <id>         Payment intent ID (pay_...)
  --tx-id <txId>            Algorand TestNet Transaction ID (52 characters)
  --status                  Query payment status
  --help                    Show this help message

Step-by-step TestNet Workflow:
  1. Configure TestNet:
     Use an Algorand TestNet wallet such as Pera Wallet (TestNet mode), Defly, or Lute.
  2. Fund your test wallet:
     Get free TestNet ALGO from the dispenser: https://bank.testnet.algorand.network/
  3. Create payment intent:
     node scripts/test-algorand-payment.js --create --wallet <YOUR_TESTNET_ADDRESS>
  4. Sign and submit transaction:
     In your wallet, send exactly 1.0 ALGO (1,000,000 microALGO) to the receiver address.
     IMPORTANT: Paste the exact reference into the Note field of the transaction.
  5. Verify transaction:
     node scripts/test-algorand-payment.js --verify --payment-id <PAYMENT_ID> --tx-id <TX_ID>
  6. Confirm Pro entitlement:
     Check the dashboard at ${BASE_URL} — PRO features (AI Root Cause & Correlation) will be unlocked.
`);
}

async function createPayment(walletAddress) {
  if (!walletAddress) {
    console.error('Error: --wallet <address> is required to create a payment intent.');
    process.exit(1);
  }

  console.log(`\nConnecting to payment gateway at: ${BASE_URL}`);
  console.log(`Initiating Pro payment for wallet: ${walletAddress}...`);

  try {
    const res = await fetch(`${BASE_URL}/api/payments/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plan: 'pro',
        walletAddress
      })
    });

    const data = await res.json();
    if (!res.ok) {
      console.error(`\n❌ Failed to create payment intent (${res.status}):`, data.error || data);
      process.exit(1);
    }

    console.log('\n=============================================');
    console.log('✅ PAYMENT INTENT CREATED');
    console.log('=============================================');
    console.log(`Payment ID:     ${data.paymentId}`);
    console.log(`Plan:           ${data.plan.toUpperCase()}`);
    console.log(`Network:        ${data.network.toUpperCase()}`);
    console.log(`Amount:         ${data.amount / 1000000} ALGO (${data.amount} microALGO)`);
    console.log(`Receiver:       ${data.receiver}`);
    console.log(`Note Reference: ${data.reference}`);
    console.log(`Expires At:     ${data.expiresAt}`);
    console.log('=============================================');

    console.log('\nNext Steps:');
    console.log(`1. Send exactly 1 ALGO to: ${data.receiver}`);
    console.log(`2. In the transaction note field, include: ${data.reference}`);
    console.log(`3. Once submitted, run:`);
    console.log(`   node scripts/test-algorand-payment.js --verify --payment-id ${data.paymentId} --tx-id <YOUR_TX_ID>\n`);
  } catch (err) {
    console.error('\n❌ Connection error:', err.message);
    process.exit(1);
  }
}

async function verifyPayment(paymentId, txId) {
  if (!paymentId || !txId) {
    console.error('Error: Both --payment-id and --tx-id are required for verification.');
    process.exit(1);
  }

  console.log(`\nVerifying transaction on Algorand TestNet...`);
  console.log(`Payment ID: ${paymentId}`);
  console.log(`TX ID:      ${txId}`);

  try {
    const res = await fetch(`${BASE_URL}/api/payments/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ paymentId, txId })
    });

    const data = await res.json();
    if (!res.ok) {
      console.error(`\n❌ Verification failed (${res.status}):`, data.error || data);
      process.exit(1);
    }

    console.log('\n=============================================');
    console.log('🎉 ON-CHAIN PAYMENT VERIFIED & PRO ACTIVATED');
    console.log('=============================================');
    console.log(`Status:         ${data.status.toUpperCase()}`);
    console.log(`Payment ID:     ${data.paymentId}`);
    console.log(`Transaction ID: ${data.txId}`);
    if (data.alreadyConfirmed) {
      console.log(`Note:           (Idempotent check: already confirmed)`);
    }
    if (data.verificationDetails) {
      console.log(`Confirmed Round: ${data.verificationDetails.confirmedRound}`);
      console.log(`Sender Wallet:   ${data.verificationDetails.sender}`);
      console.log(`Receiver Wallet: ${data.verificationDetails.receiver}`);
      console.log(`Amount Verified: ${data.verificationDetails.amount} microALGO`);
    }
    if (data.entitlement) {
      console.log(`Plan:           ${data.entitlement.plan.toUpperCase()}`);
      console.log(`Activated At:   ${data.entitlement.activatedAt}`);
      console.log(`Expires At:     ${data.entitlement.expiresAt}`);
    }
    console.log('=============================================\n');
    console.log('Your teammate dashboard has unlocked all PRO features (AI Root Cause & Dev ↔ Prod Correlation).');
  } catch (err) {
    console.error('\n❌ Connection error:', err.message);
    process.exit(1);
  }
}

async function checkStatus(paymentId) {
  if (!paymentId) {
    console.error('Error: --payment-id is required to check status.');
    process.exit(1);
  }

  try {
    const res = await fetch(`${BASE_URL}/api/payments/status/${paymentId}`);
    const data = await res.json();

    if (!res.ok) {
      console.error(`\n❌ Error fetching status (${res.status}):`, data.error || data);
      process.exit(1);
    }

    console.log('\nPayment Status:');
    console.log(JSON.stringify(data, null, 2));
  } catch (err) {
    console.error('\n❌ Connection error:', err.message);
    process.exit(1);
  }
}

async function main() {
  const args = process.argv.slice(2);
  if (args.length === 0 || args.includes('--help') || args.includes('-h')) {
    printHelp();
    return;
  }

  const getArg = (name) => {
    const idx = args.indexOf(name);
    return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
  };

  if (args.includes('--create')) {
    const wallet = getArg('--wallet');
    await createPayment(wallet);
  } else if (args.includes('--verify')) {
    const paymentId = getArg('--payment-id');
    const txId = getArg('--tx-id');
    await verifyPayment(paymentId, txId);
  } else if (args.includes('--status')) {
    const paymentId = getArg('--payment-id');
    await checkStatus(paymentId);
  } else {
    printHelp();
  }
}

main();
