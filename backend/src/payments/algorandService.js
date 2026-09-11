const algosdk = require('algosdk');

const TESTNET_GENESIS_ID = 'testnet-v1.0';
const TESTNET_GENESIS_HASH_BASE64 = 'SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOxo=';

// Default TestNet receiver address if not configured in environment
const DEFAULT_TESTNET_RECEIVER = '2UBDNISVNPGWMSB56IPJIPDYWB5IRSUFHSWOPJWIG24YUZUVFBDVKUHENM';

class AlgorandService {
  constructor(options = {}) {
    this.network = options.network || process.env.ALGORAND_NETWORK || 'testnet';
    this.algodUrl = options.algodUrl || process.env.ALGORAND_ALGOD_URL || 'https://testnet-api.algonode.cloud';
    this.algodPort = options.algodPort || process.env.ALGORAND_ALGOD_PORT || '';
    this.algodToken = options.algodToken || process.env.ALGORAND_ALGOD_TOKEN || '';
    this.receiverAddress = options.receiverAddress || process.env.ALGORAND_RECEIVER_ADDRESS || DEFAULT_TESTNET_RECEIVER;

    // Allow injecting a mock client for tests
    if (options.algodClient) {
      this.algodClient = options.algodClient;
    } else {
      this.algodClient = new algosdk.Algodv2(this.algodToken, this.algodUrl, this.algodPort);
    }
  }

  /**
   * Validates whether a string is a checksum-valid 58-character Algorand address.
   */
  isValidAddress(address) {
    if (!address || typeof address !== 'string') return false;
    try {
      return algosdk.isValidAddress(address.trim());
    } catch {
      return false;
    }
  }

  getReceiverAddress() {
    return this.receiverAddress;
  }

  /**
   * Extracts and decodes the transaction note into a UTF-8 string.
   */
  decodeNote(note) {
    if (!note) return '';
    try {
      if (typeof note === 'string') {
        // May be base64 encoded or plain string
        try {
          const buf = Buffer.from(note, 'base64');
          const decoded = buf.toString('utf8');
          // If decoded string contains alphanumeric/printable, check if it matches pattern
          if (/^[\x20-\x7E]+$/.test(decoded)) {
            return decoded;
          }
        } catch {
          // fallback to raw string
        }
        return note;
      }
      if (note instanceof Uint8Array || Buffer.isBuffer(note)) {
        return Buffer.from(note).toString('utf8');
      }
    } catch {
      return '';
    }
    return '';
  }

  /**
   * Normalizes an address from Address object, string, or Uint8Array (32-byte public key).
   */
  normalizeAddress(addr) {
    if (!addr) return '';
    if (typeof addr === 'string') return addr.trim();
    if (typeof addr.toString === 'function' && typeof addr.publicKey === 'undefined') {
      return addr.toString().trim();
    }
    if (addr.publicKey instanceof Uint8Array) {
      return algosdk.encodeAddress(addr.publicKey);
    }
    if (addr instanceof Uint8Array && addr.length === 32) {
      return algosdk.encodeAddress(addr);
    }
    return String(addr).trim();
  }

  /**
   * Queries the Algorand node for transaction details.
   */
  async fetchTransaction(txId) {
    if (!txId || typeof txId !== 'string') {
      throw new Error('Missing or invalid txId');
    }
    const cleanTxId = txId.trim();
    try {
      const info = await this.algodClient.pendingTransactionInformation(cleanTxId).do();
      return info;
    } catch (err) {
      // 404 or not found
      const msg = err?.message || String(err);
      if (msg.includes('404') || msg.includes('not found') || msg.includes('transaction not found')) {
        return null;
      }
      throw err;
    }
  }

  /**
   * Independently verifies transaction data against payment intent using the 10 checks.
   * 
   * @param {object} txInfo - Result from pendingTransactionInformation or mock
   * @param {object} payment - Payment intent object from storage
   * @param {boolean} isTxAlreadyConsumed - Idempotency flag
   */
  verifyTransaction(txInfo, payment, isTxAlreadyConsumed = false) {
    // 1. Transaction exists
    if (!txInfo) {
      return { valid: false, error: 'Transaction not found on Algorand TestNet' };
    }

    if (txInfo.poolError || txInfo['pool-error']) {
      return { valid: false, error: `Transaction rejected by node pool: ${txInfo.poolError || txInfo['pool-error']}` };
    }

    // 2. Transaction is confirmed
    const confirmedRound = txInfo.confirmedRound !== undefined
      ? BigInt(txInfo.confirmedRound)
      : (txInfo['confirmed-round'] !== undefined ? BigInt(txInfo['confirmed-round']) : 0n);

    if (confirmedRound <= 0n) {
      return { valid: false, error: 'Transaction is not confirmed on Algorand blockchain' };
    }

    // Resolve transaction object (supports both algosdk v3 class model and raw REST JSON model)
    const rawTxn = txInfo.txn?.txn || txInfo.txn || {};

    // 3. Network is expected TestNet
    const genesisId = rawTxn.genesisID || rawTxn.gen || '';
    let genesisHashB64 = '';
    if (rawTxn.genesisHash instanceof Uint8Array) {
      genesisHashB64 = Buffer.from(rawTxn.genesisHash).toString('base64');
    } else if (typeof rawTxn.gh === 'string') {
      genesisHashB64 = rawTxn.gh;
    } else if (rawTxn.gh instanceof Uint8Array) {
      genesisHashB64 = Buffer.from(rawTxn.gh).toString('base64');
    }

    const isTestNet = (genesisId === TESTNET_GENESIS_ID) || (genesisHashB64 === TESTNET_GENESIS_HASH_BASE64);
    if (!isTestNet) {
      return { valid: false, error: `Transaction is not on Algorand TestNet (found gen: '${genesisId}')` };
    }

    // 4. Transaction is a payment transaction
    const txType = rawTxn.type || rawTxn.txType || '';
    if (txType !== 'pay') {
      return { valid: false, error: `Expected payment transaction ('pay'), but received '${txType}'` };
    }

    // 5. Sender matches the wallet address associated with paymentId
    const rawSender = rawTxn.sender || rawTxn.snd || '';
    const actualSender = this.normalizeAddress(rawSender);
    if (!actualSender || actualSender.toUpperCase() !== payment.walletAddress.toUpperCase()) {
      return {
        valid: false,
        error: `Sender address mismatch: transaction sender is '${actualSender}', expected '${payment.walletAddress}'`
      };
    }

    // 6. Receiver matches ALGORAND_RECEIVER_ADDRESS
    const rawReceiver = rawTxn.payment?.receiver || rawTxn.rcv || '';
    const actualReceiver = this.normalizeAddress(rawReceiver);
    const expectedReceiver = this.getReceiverAddress();
    if (!actualReceiver || actualReceiver.toUpperCase() !== expectedReceiver.toUpperCase()) {
      return {
        valid: false,
        error: `Receiver address mismatch: funds were sent to '${actualReceiver}', expected gateway receiver '${expectedReceiver}'`
      };
    }

    // 7. Amount exactly matches the payment intent
    const rawAmt = rawTxn.payment?.amount !== undefined ? rawTxn.payment.amount : (rawTxn.amt !== undefined ? rawTxn.amt : 0);
    const actualAmount = BigInt(rawAmt);
    const expectedAmount = BigInt(payment.amount);
    if (actualAmount !== expectedAmount) {
      return {
        valid: false,
        error: `Amount mismatch: received ${actualAmount} microALGO, expected exactly ${expectedAmount} microALGO`
      };
    }

    // 8. Payment reference matches the payment intent
    const noteString = this.decodeNote(rawTxn.note);
    if (!noteString || !noteString.includes(payment.reference)) {
      return {
        valid: false,
        error: `Payment reference mismatch: transaction note is '${noteString}', expected reference '${payment.reference}'`
      };
    }

    // 9. Transaction has not already been consumed
    if (isTxAlreadyConsumed) {
      return {
        valid: false,
        error: 'Transaction has already been consumed for another payment'
      };
    }

    // 10. Payment intent has not expired
    const now = Date.now();
    const expiresAtMs = new Date(payment.expiresAt).getTime();
    if (now > expiresAtMs) {
      return {
        valid: false,
        error: `Payment intent expired at ${payment.expiresAt}`
      };
    }

    // All 10 checks passed!
    return {
      valid: true,
      details: {
        confirmedRound: confirmedRound.toString(),
        sender: actualSender,
        receiver: actualReceiver,
        amount: Number(actualAmount),
        reference: payment.reference,
        genesisId
      }
    };
  }
}

module.exports = {
  AlgorandService,
  TESTNET_GENESIS_ID,
  TESTNET_GENESIS_HASH_BASE64,
  DEFAULT_TESTNET_RECEIVER
};
