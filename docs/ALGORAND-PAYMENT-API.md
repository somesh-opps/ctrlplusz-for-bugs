# Ctrl+Z for Bugs — Algorand Payment Gateway API Contract

This document provides the integration specification for the **Algorand Payment Gateway**. It is designed for frontend developers integrating the Next.js/React dashboard and `PaywallDialog` with the backend Algorand payment service.

---

## 1. Product Overview & Pricing

| Plan | Price | Network | Duration | Entitlements |
| :--- | :--- | :--- | :--- | :--- |
| **FREE** | 0 ALGO | N/A | Lifetime | 1,000 sessions/mo, 100 Bug Capsules, 7d retention, basic replay |
| **PRO** | **1 ALGO** (`1,000,000 microALGO`) | **Algorand TestNet** | **30 Days** | 25,000 sessions/mo, 5,000 Bug Capsules, 30d retention, Full Replay, **AI Root Cause Analysis**, **Dev ↔ Prod Correlation** |
| **ENTERPRISE** | Contact Sales | N/A | Custom | Not implemented yet |

> [!IMPORTANT]
> - **TestNet Only**: Native ALGO on Algorand TestNet is used (`1 ALGO = 1,000,000 microALGO`). MainNet is not used.
> - **Security & Trustless Model**: The gateway **never** accepts or stores private keys, seed phrases, or mnemonics. The user's external wallet (Pera, Defly, Lute, or WalletConnect) signs and broadcasts the transaction. The gateway independently verifies the transaction on the Algorand blockchain.
> - **Server-Controlled Pricing**: The server strictly dictates the price, receiver address, reference, and expiration. Client amounts or receivers are ignored.

---

## 2. Payment Flow Architecture

```
User (PaywallDialog)             Teammate Frontend                 Backend Gateway                  Algorand TestNet
       │                                 │                                │                                │
       │ 1. Click "Upgrade to PRO"      │                                │                                │
       │────────────────────────────────>│ 2. POST /api/payments/create   │                                │
       │                                 │    { plan: "pro", wallet }     │                                │
       │                                 │───────────────────────────────>│                                │
       │                                 │                                │ (Generates payment intent)     │
       │                                 │ 3. Returns payment intent      │                                │
       │                                 │<───────────────────────────────│                                │
       │ 4. Prompts wallet to sign       │                                │                                │
       │    Amount: 1 ALGO               │                                │                                │
       │    Receiver: ALGORAND_RECEIVER  │                                │                                │
       │    Note: "ctrlz:pro:<paymentId>"│                                │                                │
       │────────────────────────────────>│ (Wallet signs & broadcasts)    │                                │
       │                                 │────────────────────────────────────────────────────────────────>│
       │                                 │                                │                                │ 5. Transaction
       │                                 │ 6. Receives txId               │                                │    confirmed
       │                                 │<────────────────────────────────────────────────────────────────│
       │                                 │ 7. POST /api/payments/verify   │                                │
       │                                 │    { paymentId, txId }         │                                │
       │                                 │───────────────────────────────>│                                │
       │                                 │                                │ 8. Queries node for txId       │
       │                                 │                                │───────────────────────────────>│
       │                                 │                                │ 9. Confirms 10-point check     │
       │                                 │                                │<───────────────────────────────│
       │                                 │                                │ (Activates 30-day PRO)         │
       │                                 │ 10. Returns 200 OK confirmed   │                                │
       │                                 │<───────────────────────────────│                                │
       │ 11. Unlocks PRO Features        │                                │                                │
       │<────────────────────────────────│                                │                                │
```

---

## 3. Endpoints Specification

### 3.1 Create Payment Intent
Initiates a new payment request for the Pro plan.

- **Method**: `POST`
- **Path**: `/api/payments/create`
- **Headers**: `Content-Type: application/json`

#### Request Body
```json
{
  "plan": "pro",
  "walletAddress": "2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM"
}
```

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `plan` | string | Yes | Must be `"pro"`. (`"free"` does not require payment; `"enterprise"` is not yet implemented). |
| `walletAddress` | string | Yes | Valid 58-character Algorand TestNet address that will send the payment. |

#### Response (201 Created)
```json
{
  "paymentId": "pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
  "plan": "pro",
  "network": "testnet",
  "asset": "ALGO",
  "amount": 1000000,
  "receiver": "2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM",
  "reference": "ctrlz:pro:pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
  "expiresAt": "2026-09-12T03:15:00.000Z"
}
```

#### Error Responses
- **400 Bad Request** (Invalid Plan):
  ```json
  {
    "success": false,
    "error": "Invalid plan. Only \"pro\" is currently supported for Algorand payments."
  }
  ```
- **400 Bad Request** (Invalid Wallet Address):
  ```json
  {
    "success": false,
    "error": "Invalid Algorand wallet address: 'not-a-valid-address'"
  }
  ```

---

### 3.2 Verify Payment & Activate Entitlement
Verifies the on-chain transaction on Algorand TestNet and unlocks 30-day Pro features.

- **Method**: `POST`
- **Path**: `/api/payments/verify`
- **Headers**: `Content-Type: application/json`

#### Request Body
```json
{
  "paymentId": "pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
  "txId": "C7XQ64V6B3HRLG2Z4GXZP77TUMODRND2EGB37P2PZWW7YHQZZNHA"
}
```

| Field | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| `paymentId` | string | Yes | The payment ID returned by `/api/payments/create`. |
| `txId` | string | Yes | The 52-character Algorand transaction ID broadcasted to TestNet. |

#### Response (200 OK)
```json
{
  "success": true,
  "paymentId": "pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
  "status": "confirmed",
  "plan": "pro",
  "txId": "C7XQ64V6B3HRLG2Z4GXZP77TUMODRND2EGB37P2PZWW7YHQZZNHA",
  "confirmedAt": "2026-09-12T02:45:10.123Z",
  "verificationDetails": {
    "confirmedRound": "50123456",
    "sender": "2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM",
    "receiver": "2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM",
    "amount": 1000000,
    "reference": "ctrlz:pro:pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
    "genesisId": "testnet-v1.0"
  },
  "entitlement": {
    "plan": "pro",
    "type": "algorand_testnet",
    "walletAddress": "2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM",
    "paymentId": "pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
    "txId": "C7XQ64V6B3HRLG2Z4GXZP77TUMODRND2EGB37P2PZWW7YHQZZNHA",
    "activatedAt": "2026-09-12T02:45:10.123Z",
    "expiresAt": "2026-10-12T02:45:10.123Z"
  }
}
```

#### Idempotency Handling
If `/api/payments/verify` is invoked multiple times with the same `paymentId` and `txId`, the server returns the existing confirmed result with `"alreadyConfirmed": true` without creating duplicate charges or extending duration:
```json
{
  "success": true,
  "paymentId": "pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
  "status": "confirmed",
  "plan": "pro",
  "txId": "C7XQ64V6B3HRLG2Z4GXZP77TUMODRND2EGB37P2PZWW7YHQZZNHA",
  "alreadyConfirmed": true,
  "entitlement": { ... }
}
```

#### Error Responses
- **400 Bad Request** (Verification Criteria Failed):
  ```json
  {
    "success": false,
    "error": "Algorand verification failed: Amount mismatch: received 500000 microALGO, expected exactly 1000000 microALGO"
  }
  ```
- **400 Bad Request** (Transaction Replay / Already Consumed):
  ```json
  {
    "success": false,
    "error": "Transaction '...' has already been consumed for another payment"
  }
  ```
- **400 Bad Request** (Payment Intent Expired):
  ```json
  {
    "success": false,
    "error": "Payment intent 'pay_...' has expired at 2026-09-12T02:50:00.000Z"
  }
  ```
- **404 Not Found** (Unknown Payment ID):
  ```json
  {
    "success": false,
    "error": "Payment intent 'pay_...' not found"
  }
  ```

---

### 3.3 Get Payment Status
Queries the current status of a payment intent.

- **Method**: `GET`
- **Path**: `/api/payments/status/:paymentId`

#### Response (200 OK)
```json
{
  "paymentId": "pay_f7d29bc3-85b4-4b51-b3b4-e498c8c772b1",
  "status": "pending",
  "plan": "pro",
  "walletAddress": "2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM",
  "txId": null,
  "expiresAt": "2026-09-12T03:15:00.000Z"
}
```

Possible `status` values:
- `"pending"`: Payment intent created, awaiting on-chain transaction.
- `"confirmed"`: Transaction verified on-chain, 30-day Pro entitlement active.
- `"expired"`: Intent expired before verification was completed.
- `"failed"`: Verification permanently failed.

#### Error Responses
- **404 Not Found**:
  ```json
  {
    "success": false,
    "error": "Payment intent 'pay_...' not found"
  }
  ```

---

## 4. Algorand Transaction Note Encoding

The unique reference generated by the server MUST be attached to the transaction's `note` field.

- Format: `ctrlz:pro:<paymentId>`
- Byte Encoding: UTF-8 encoded `Uint8Array` (max 1024 bytes).

### Example using `algosdk` in JavaScript/TypeScript
```typescript
import algosdk from 'algosdk';

const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
  sender: userWalletAddress,
  receiver: paymentIntent.receiver,
  amount: BigInt(paymentIntent.amount), // 1000000n = 1 ALGO
  note: new Uint8Array(Buffer.from(paymentIntent.reference, 'utf8')),
  suggestedParams
});
```

### Example using Pera Wallet / Defly SDK
```typescript
const transaction = {
  txn: txn,
  signers: [userWalletAddress]
};
const signedTxn = await peraWallet.signTransaction([transaction]);
```

---

## 5. Teammate UI Integration Guide (`PaywallDialog`)

Here is a recommended React/Next.js hook/component pattern for integrating the Algorand Payment Gateway into the `PaywallDialog`:

```tsx
import React, { useState } from 'react';

interface PaymentIntent {
  paymentId: string;
  amount: number;
  receiver: string;
  reference: string;
  expiresAt: string;
}

export function AlgorandPaywallUpgrade({ userWallet, onUpgradeSuccess }: { userWallet: string; onUpgradeSuccess: () => void }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [paymentIntent, setPaymentIntent] = useState<PaymentIntent | null>(null);

  // 1. Create Payment Intent
  const handleInitiatePayment = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/payments/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ plan: 'pro', walletAddress: userWallet })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create payment');
      setPaymentIntent(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // 2. Submit Transaction ID for Verification
  const handleVerifyTransaction = async (txId: string) => {
    if (!paymentIntent) return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/payments/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentId: paymentIntent.paymentId,
          txId
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Verification failed');
      
      // Upgrade successful! Dashboard is now PRO.
      onUpgradeSuccess();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="paywall-algorand-card">
      <h3>Upgrade to PRO with Algorand TestNet</h3>
      <p>Price: 1 ALGO · Entitlement: 30 Days</p>

      {!paymentIntent ? (
        <button onClick={handleInitiatePayment} disabled={loading}>
          {loading ? 'Creating Intent...' : 'Pay 1 ALGO on TestNet'}
        </button>
      ) : (
        <div className="payment-instructions">
          <p>Send <strong>1 ALGO</strong> to:</p>
          <code>{paymentIntent.receiver}</code>
          <p>Note Reference:</p>
          <code>{paymentIntent.reference}</code>
          {/* External Wallet Sign & Submit Button */}
        </div>
      )}

      {error && <div className="payment-error">{error}</div>}
    </div>
  );
}
```

---

## 6. How to Test on Algorand TestNet

1. **Configure a TestNet Wallet**:
   - Install **Pera Wallet** or **Defly Wallet** mobile app.
   - Switch network settings to **TestNet**.
2. **Fund Your Wallet**:
   - Copy your TestNet address.
   - Request free TestNet ALGO from the official dispenser:
     👉 [https://bank.testnet.algorand.network/](https://bank.testnet.algorand.network/)
3. **Run the Payment CLI**:
   ```bash
   # Step 1: Create Payment Intent
   node scripts/test-algorand-payment.js --create --wallet <YOUR_TESTNET_ADDRESS>

   # Step 2: In Pera/Defly, send 1 ALGO to the receiver with the printed Note reference

   # Step 3: Verify with the broadcasted txId
   node scripts/test-algorand-payment.js --verify --payment-id <PAYMENT_ID> --tx-id <TX_ID>
   ```
4. **Check Entitlement**:
   - Call `GET /api/billing/plan` — `currentPlan.id` is now `"pro"` and contains the 30-day `activeEntitlement` details!
