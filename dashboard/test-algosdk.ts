import algosdk from "algosdk"

function runTest() {
    const base64Hash = "SGO1GKSzyE7IEPItTxCByw9x8FmnrCDexi9/cOUJOiI="
    const acct = algosdk.generateAccount()
    console.log("Testing direct Base64 string (should fail):")
    try {
        const suggestedParams: algosdk.SuggestedParams = {
            fee: 1000,
            minFee: 1000,
            firstValid: 1000,
            lastValid: 2000,
            genesisID: "testnet-v1.0",
            genesisHash: base64Hash as any,
            flatFee: false
        }
        const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
            sender: acct.addr,
            receiver: acct.addr,
            amount: 1000000,
            suggestedParams
        })
        const bytes = txn.toByte()
        console.log("FAIL: Transaction serialization succeeded with a string hash!")
    } catch (err: any) {
        console.log("PASS: Failed as expected:", err.message)
    }

    console.log("\nTesting Uint8Array conversion (should succeed):")
    try {
        const genesisHashBytes = algosdk.base64ToBytes(base64Hash)
        if (!(genesisHashBytes instanceof Uint8Array)) {
            throw new Error("Not a Uint8Array")
        }
        const suggestedParams: algosdk.SuggestedParams = {
            fee: 1000,
            minFee: 1000,
            firstValid: 1000,
            lastValid: 2000,
            genesisID: "testnet-v1.0",
            genesisHash: genesisHashBytes,
            flatFee: false
        }
        const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
            sender: acct.addr,
            receiver: acct.addr,
            amount: 1000000,
            suggestedParams
        })
        const bytes = txn.toByte()
        if (!(bytes instanceof Uint8Array)) {
            throw new Error("txn bytes not Uint8Array")
        }
        console.log("PASS: Transaction serialized successfully!")
    } catch (err: any) {
        console.log("FAIL: Unexpected error:", err.message)
    }
}

runTest()
