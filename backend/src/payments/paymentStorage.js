const fs = require('fs');
const path = require('path');

/**
 * PaymentStorage persists Algorand payment intents and tracks consumed transaction IDs
 * to prevent double-spending / replay attacks across server restarts.
 */
class PaymentStorage {
  constructor(storageDir) {
    this.storageDir = storageDir || path.join(__dirname, '..', '..', 'data');
    this.filePath = path.join(this.storageDir, 'payments.json');
    this.payments = new Map();
    this.consumedTxIds = new Map(); // txId -> paymentId
    this.init();
  }

  init() {
    try {
      if (!fs.existsSync(this.storageDir)) {
        fs.mkdirSync(this.storageDir, { recursive: true });
      }
      if (fs.existsSync(this.filePath)) {
        const data = fs.readFileSync(this.filePath, 'utf8');
        const parsed = JSON.parse(data);
        if (parsed && Array.isArray(parsed.payments)) {
          for (const item of parsed.payments) {
            if (item && item.paymentId) {
              this.payments.set(item.paymentId, item);
            }
          }
        }
        if (parsed && typeof parsed.consumedTxIds === 'object') {
          for (const [txId, paymentId] of Object.entries(parsed.consumedTxIds)) {
            this.consumedTxIds.set(txId, paymentId);
          }
        }
      }
    } catch (err) {
      console.error('[Ctrl+Z Payment Storage] Error loading payments from disk:', err);
    }
  }

  savePayment(payment) {
    if (!payment || !payment.paymentId) {
      throw new Error('Invalid payment object: missing paymentId');
    }
    this.payments.set(payment.paymentId, payment);
    this.persist();
    return payment;
  }

  getPayment(paymentId) {
    return this.payments.get(paymentId) || null;
  }

  getPaymentByTxId(txId) {
    if (!txId) return null;
    for (const payment of this.payments.values()) {
      if (payment.txId === txId) {
        return payment;
      }
    }
    return null;
  }

  isTxIdConsumed(txId) {
    if (!txId) return false;
    return this.consumedTxIds.has(txId);
  }

  markTxIdConsumed(txId, paymentId) {
    if (!txId) throw new Error('Cannot mark empty txId as consumed');
    this.consumedTxIds.set(txId, paymentId);
    this.persist();
  }

  getAllPayments() {
    return Array.from(this.payments.values()).sort(
      (a, b) => new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
    );
  }

  clear() {
    this.payments.clear();
    this.consumedTxIds.clear();
    this.persist();
  }

  persist() {
    try {
      if (!fs.existsSync(this.storageDir)) {
        fs.mkdirSync(this.storageDir, { recursive: true });
      }
      const payload = {
        payments: Array.from(this.payments.values()),
        consumedTxIds: Object.fromEntries(this.consumedTxIds.entries())
      };
      const tempPath = `${this.filePath}.tmp.${Date.now()}`;
      fs.writeFileSync(tempPath, JSON.stringify(payload, null, 2), 'utf8');
      fs.renameSync(tempPath, this.filePath);
    } catch (err) {
      console.error('[Ctrl+Z Payment Storage] Error persisting payments to disk:', err);
    }
  }
}

module.exports = { PaymentStorage };
