from algosdk.v2client import algod
idx_client = algod.AlgodClient("", "https://testnet-api.algonode.cloud")
# Let's search a tx from block
last_round = idx_client.status()["last-round"]
for i in range(100):
    block = idx_client.block_info(last_round - i)
    txns = block["block"].get("txns", [])
    for tx in txns:
        if tx["txn"].get("type") == "pay":
            # Just print the raw snd from the raw dict
            print("Block SND:", tx["txn"].get("snd"))
            # If we had txid we could test pending
            # Wait, tx["id"] might not be there? Let's check
            if "id" in tx:
                print("ID exists:", tx["id"])
            pass
