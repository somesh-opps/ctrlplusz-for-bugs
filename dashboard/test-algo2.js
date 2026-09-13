const algosdk = require("algosdk");
try {
    algosdk.encodeUnsignedTransaction(new Uint8Array(10));
} catch (e) {
    console.log("Error:", e.message);
}
