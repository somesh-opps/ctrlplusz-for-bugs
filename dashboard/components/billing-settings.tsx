"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Sparkles, CreditCard, Loader2, Wallet, CheckCircle2, AlertTriangle, Coins } from "lucide-react"
import type { PeraWalletConnect } from "@perawallet/connect"
import { authFetch, API_BASE, getApiErrorMessage } from "@/lib/api"
import algosdk from "algosdk"

import { useCredits } from "@/components/credit-context"

let peraWalletInstance: PeraWalletConnect | null = null

async function getPeraWallet(): Promise<PeraWalletConnect> {
  if (typeof window === "undefined") {
    throw new Error("PeraWalletConnect is only available in browser environments")
  }
  if (!peraWalletInstance) {
    const { PeraWalletConnect } = await import("@perawallet/connect")
    peraWalletInstance = new PeraWalletConnect({ shouldShowSignTxnToast: true, chainId: 416002 })
  }
  return peraWalletInstance
}

export function BillingSettings() {
  const { credits, costs, refreshCredits } = useCredits()
  const [loading, setLoading] = useState(true)
  const [packs, setPacks] = useState<any[]>([])
  
  // Payment Flow State
  const [showPayment, setShowPayment] = useState(false)
  const [selectedPack, setSelectedPack] = useState<string | null>(null)
  const [accountAddress, setAccountAddress] = useState<string | null>(null)
  const [paymentStatus, setPaymentStatus] = useState<"idle" | "connecting" | "fetching" | "signing" | "submitting" | "verifying" | "success" | "error">("idle")
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [txId, setTxId] = useState<string | null>(null)

  useEffect(() => {
    let isMounted = true
    fetchBilling()

    getPeraWallet()
      .then((wallet) => {
        return wallet.reconnectSession().then((accounts) => {
          if (isMounted && accounts.length > 0) setAccountAddress(accounts[0])
        })
      })
      .catch(() => {
        if (peraWalletInstance) {
          peraWalletInstance.disconnect().catch(() => {})
        }
        if (isMounted) setAccountAddress(null)
      })

    return () => {
      isMounted = false
    }
  }, [])

  async function fetchBilling() {
    setLoading(true)
    try {
      const packRes = await authFetch(`${API_BASE}/api/credits/packs`)
      if (packRes.ok) {
        const packData = await packRes.json()
        const fetchedPacks = packData.packs || []
        setPacks(fetchedPacks)
        if (fetchedPacks.length > 0 && !selectedPack) {
          setSelectedPack(fetchedPacks[0].id)
        }
      }
    } catch (err) {
      console.error(err)
    } finally {
      setLoading(false)
    }
  }

  async function handleConnectWallet() {
    try {
      setPaymentStatus("connecting")
      setErrorMessage(null)
      const wallet = await getPeraWallet()
      const newAccounts = await wallet.connect()
      setAccountAddress(newAccounts[0])
      setPaymentStatus("idle")
    } catch (err) {
      console.error(err)
      setErrorMessage("Failed to connect Pera Wallet. Check if the app is open.")
      setPaymentStatus("idle")
    }
  }

  function handleDisconnectWallet() {
    peraWalletInstance?.disconnect().catch(() => {})
    setAccountAddress(null)
    setPaymentStatus("idle")
  }

  async function handlePay() {
    if (!accountAddress) return
    setPaymentStatus("fetching")
    setErrorMessage(null)
    setTxId(null)

    if (!selectedPack) {
      setErrorMessage("Select a credit pack.")
      setPaymentStatus("idle")
      return
    }

    const pack = packs.find(p => p.id === selectedPack)
    if (!pack) {
      setErrorMessage("Select a credit pack.")
      setPaymentStatus("idle")
      return
    }

    try {
      const paramRes = await authFetch(`${API_BASE}/api/credits/purchase`, {
        method: "POST",
        body: JSON.stringify({ pack: selectedPack })
      })
      if (!paramRes.ok) {
          const err = await paramRes.json()
          const apiMessage = getApiErrorMessage(err)
          if (apiMessage === "Invalid pack selected") {
              throw new Error("This credit pack is unavailable. Refresh and try again.")
          }
          throw new Error(apiMessage === "An unknown error occurred" ? "Unable to prepare payment." : apiMessage)
      }
      const paramData = await paramRes.json()
      
      const sp = paramData.params
      const receiver = paramData.receiver
      const genesisHashBytes = algosdk.base64ToBytes(sp.genesisHash)
      if (!(genesisHashBytes instanceof Uint8Array)) {
          throw new Error("Runtime Guard: genesisHash must be converted to Uint8Array")
      }

      const suggestedParams: algosdk.SuggestedParams = {
        fee: sp.fee,
        minFee: 1000,
        firstValid: sp.firstRound,
        lastValid: sp.lastRound,
        genesisID: sp.genesisID,
        genesisHash: genesisHashBytes,
        flatFee: false
      }

      setPaymentStatus("signing")
      
      const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
        sender: accountAddress,
        receiver: receiver,
        amount: paramData.amount,
        suggestedParams,
      })

      const txnBytes = txn.toByte()
      if (!(txnBytes instanceof Uint8Array)) {
          throw new Error("Runtime Guard: Transaction bytes must be a Uint8Array")
      }
      
      const txGroups = [{ txn, signers: [accountAddress] }]
      const wallet = await getPeraWallet()
      const signedTxns = await wallet.signTransaction([txGroups])
      
      setPaymentStatus("submitting")
      
      const algodClient = new algosdk.Algodv2("", "https://testnet-api.algonode.cloud", "")
      const txResponse = await algodClient.sendRawTransaction(signedTxns[0]).do()
      const txid = txResponse.txid || (txResponse as any).txId
      setTxId(txid)
      
      // Wait for confirmation
      await algosdk.waitForConfirmation(algodClient, txid, 4)
      
      setPaymentStatus("verifying")
      
      const verifyRes = await authFetch(`${API_BASE}/api/credits/payments/verify`, {
        method: "POST",
        body: JSON.stringify({
          transactionId: txid,
          packId: selectedPack,
          walletAddress: accountAddress
        })
      })
      
      if (!verifyRes.ok) {
        const err = await verifyRes.json()
        const apiMessage = getApiErrorMessage(err)
        throw new Error(apiMessage === "An unknown error occurred" ? "Verification failed" : apiMessage)
      }
      
      setPaymentStatus("success")
      refreshCredits()
      
    } catch (err: any) {
      console.error(err)
      setErrorMessage(err.message || "Payment failed or was rejected")
      setPaymentStatus("error")
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl border border-border bg-card p-8 flex items-center justify-center">
        <Loader2 className="size-6 animate-spin text-muted-foreground" />
      </div>
    )
  }

  const selectedPackDetails = packs.find(p => p.id === selectedPack)

  return (
    <div className="rounded-xl border border-border bg-card shadow-sm overflow-hidden flex flex-col">
      <div className="p-4 border-b border-border bg-muted/10 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-primary/10 rounded-md">
            <CreditCard className="size-4 text-primary" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-foreground">Billing & Credits</h2>
            <p className="text-xs text-muted-foreground">Manage your AI credits</p>
          </div>
        </div>
      </div>
      
      <div className="p-4 flex flex-col gap-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs text-muted-foreground uppercase font-semibold mb-1">Current Balance</p>
            <div className="flex items-center gap-2">
              <Coins className="size-5 text-yellow-500" />
              <p className="text-2xl font-bold text-foreground">{(credits ?? 0).toLocaleString()}</p>
              <span className="text-sm font-medium text-muted-foreground">credits</span>
            </div>
          </div>
          
          <div>
            <Button size="sm" className="gap-2 bg-primary" onClick={() => {
              setShowPayment(!showPayment)
              setPaymentStatus("idle")
            }}>
              <Sparkles className="size-3.5" />
              {showPayment ? "Cancel Purchase" : "Buy Credits"}
            </Button>
          </div>
        </div>

        {/* Upgrade Flow */}
        {showPayment && (
          <div className="mt-4 border border-primary/20 bg-primary/5 rounded-md p-4">
            <h3 className="text-sm font-semibold mb-3">Buy Credits (TestNet)</h3>
            
            <div className="flex gap-2 mb-4 overflow-x-auto">
              {packs.map(p => (
                <div 
                  key={p.id}
                  onClick={() => setSelectedPack(p.id)}
                  className={`cursor-pointer border rounded-md p-3 flex-1 min-w-[120px] text-center ${selectedPack === p.id ? 'border-primary bg-primary/10' : 'border-border bg-background hover:border-primary/50'}`}
                >
                  <p className="font-semibold text-sm capitalize">
                    {selectedPack === p.id && <span className="mr-1">✓</span>}
                    {p.id}
                  </p>
                  <p className="text-lg font-bold">{p.credits} credits</p>
                  <p className="text-xs text-muted-foreground">{p.displayPrice} equivalent demo price</p>
                </div>
              ))}
            </div>

            {paymentStatus === "success" ? (
              <div className="flex flex-col items-center justify-center p-4 gap-2 text-center bg-background rounded-md border border-border">
                <CheckCircle2 className="size-8 text-green-500" />
                <p className="font-medium text-foreground">Purchase Successful!</p>
                <p className="text-xs text-muted-foreground break-all">TXID: {txId}</p>
                <p className="text-sm">Your credits have been added to your balance.</p>
                <Button size="sm" variant="outline" className="mt-2" onClick={() => {
                  setShowPayment(false)
                  setPaymentStatus("idle")
                }}>Done</Button>
              </div>
            ) : (
              <div className="flex flex-col gap-4 bg-background p-4 rounded-md border border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="size-4 text-muted-foreground" />
                    <span className="text-sm font-medium">
                      {accountAddress ? `${accountAddress.slice(0, 6)}...${accountAddress.slice(-4)}` : "Not connected"}
                    </span>
                  </div>
                  {accountAddress ? (
                    <Button variant="ghost" size="sm" onClick={handleDisconnectWallet}>Disconnect</Button>
                  ) : (
                    <Button variant="outline" size="sm" onClick={handleConnectWallet} disabled={paymentStatus === "connecting"}>
                      {paymentStatus === "connecting" ? "Connecting..." : "Connect Pera Wallet"}
                    </Button>
                  )}
                </div>

                {errorMessage && (
                  <div className="flex items-start gap-2 text-destructive text-sm bg-destructive/10 p-2 rounded-md">
                    <AlertTriangle className="size-4 mt-0.5" />
                    <p>{errorMessage}</p>
                  </div>
                )}

                <Button 
                  className="w-full" 
                  disabled={!accountAddress || !selectedPack || ["fetching", "signing", "submitting", "verifying"].includes(paymentStatus)}
                  onClick={handlePay}
                >
                  {paymentStatus === "fetching" && "Preparing Transaction..."}
                  {paymentStatus === "signing" && "Please Sign in Wallet"}
                  {paymentStatus === "submitting" && "Submitting..."}
                  {paymentStatus === "verifying" && "Verifying on Backend..."}
                  {paymentStatus === "idle" && accountAddress && "Pay ALGO"}
                  {paymentStatus === "error" && "Try Again"}
                  {!accountAddress && "Connect Wallet to Pay"}
                </Button>
              </div>
            )}
          </div>
        )}
        
        <div className="mt-2 rounded-md border border-border bg-muted/20 p-4">
          <p className="text-sm font-semibold text-foreground mb-3">AI Costs</p>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
            <div>
              <p className="text-muted-foreground text-xs">AI Analyze</p>
              <p className="font-medium text-foreground">{costs ? `${costs.root_cause} credit${costs.root_cause > 1 ? 's' : ''}` : '...'}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Suggested Fix</p>
              <p className="font-medium text-foreground">{costs ? `${costs.suggested_fix} credit${costs.suggested_fix > 1 ? 's' : ''}` : '...'}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Code Diff</p>
              <p className="font-medium text-foreground">{costs ? `${costs.code_diff} credit${costs.code_diff > 1 ? 's' : ''}` : '...'}</p>
            </div>
            <div>
              <p className="text-muted-foreground text-xs">Full Investigation</p>
              <p className="font-medium text-foreground">{costs ? `${costs.full_analysis} credit${costs.full_analysis > 1 ? 's' : ''}` : '...'}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
