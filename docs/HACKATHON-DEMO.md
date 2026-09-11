# Ctrl+Z for Bugs — Hackathon Demo Guide & Script
> **"If you can't reproduce it, replay it."**

---

## ⚡ Quick Start (Under 30 Seconds)

### 1. Start Backend & Dashboard Server
```bash
# In the repository root:
npm run dev
# OR: FUSIONIX_AI_MOCK=true node backend/src/index.js
```
The backend starts at `http://localhost:3000` with static frontend hosting enabled.

### 2. Seed Judge Demo Data (One-Shot Command)
In a separate terminal:
```bash
npm run demo:seed
```
This instantly seeds:
- **`prod-checkout-incident-401`** — Production SDK crash in `POST /api/checkout`
- **`dev-checkout-local-802`** — Development crash in VS Code terminal (`npm run demo:bug`)
- **Deterministic 95% High Confidence Match** across both environments.

### 3. Open the Investigation Dashboard
Open your browser to:
```
http://localhost:3000
```

---

## 🎬 2–3 Minute Judge Flow (Word-for-Word Script)

### STEP 1 — Show Production Failure (30s)
1. **Show the Dashboard**: Point to the top branding: **CTRL+Z FOR BUGS** — *"If you can't reproduce it, replay it."*
2. **Select `prod-checkout-incident-401`** (selected by default or via clicking in sidebar).
3. **Say**:
   > *"Every developer knows the nightmare of a production crash ticket. A customer hits a 500 error during checkout. All we usually get is a raw stack trace: `TypeError: Cannot read properties of undefined (reading calculateTotal)`. We have no idea what state the user was in or how to reproduce it locally."*
4. **Show**:
   - Status badge: `🔴 PRODUCTION INCIDENT`
   - Error: `TypeError` in `https://api.ctrlplusz.io/api/checkout`
   - Replay timeline: captured network events leading to the crash.

---

### STEP 2 — Show Automatic 95% Correlation (25s)
1. **Highlight the Correlation Card**: Point out the glowing hero box: **DEV ↔ PROD CORRELATION — HIGH CONFIDENCE (95%)**.
2. **Say**:
   > *"Instead of guessing or trying to reproduce the bug from scratch, Ctrl+Z for Bugs automatically matches this production crash with failures captured during local development. Right here, our deterministic correlation engine found a 95% match with a local VS Code test run."*
3. **Walk through the 5 Deterministic Reasons**:
   - `✓ Same error type: TypeError` (+15)
   - `✓ Identical error message: "Cannot read properties of undefined (reading calculateTotal)"` (+25)
   - `✓ Same API endpoint: POST /api/checkout` (+25)
   - `✓ Matching source file: checkout.js` (+20)
   - `✓ Matching function: calculateTotal()` (+10)
4. **Say**:
   > *"This isn't black-box hallucination. It's five explainable, deterministic evidence points."*

---

### STEP 3 — Jump to Development Failure (15s)
1. **Click the Hero Action Button**:
   `[ 🔍 View Matched Development Bug (dev-checkout-local-802) ▶ ]`
2. **Observe**: The dashboard instantly switches to `dev-checkout-local-802` with zero reload lag.
3. **Say**:
   > *"With one click, we jump directly from the production incident into the developer's exact local reproduction."*

---

### STEP 4 — Show Exact Source & Git Context (20s)
1. **Scroll / Point to SOURCE CODE CONTEXT & GIT CONTEXT**:
2. **Highlight the Breadcrumb**:
   `Incident ➔ checkout.js ➔ calculateTotal() ➔ line 42`
3. **Highlight the Git Context**:
   - Branch: `feature/checkout-flow`
   - Commit: `8f3b201`
   - Changed Files: `src/checkout.js`, `src/cart.js`
4. **Say**:
   > *"Here is the local developer context that was completely missing in production: the exact file `checkout.js`, the exact function `calculateTotal()`, line 42, the git branch, and the uncommitted files."*

---

### STEP 5 — Open Replay (30s)
1. **Click `[ ⏪ Open Replay ]`** in the top action bar or timeline header.
2. **Demonstrate Keyboard Navigation**:
   - Press `Right Arrow` (or click `Next ▶`) to step forward through chronological facts:
     - `Step 1`: Command started (`npm run demo:bug`)
     - `Step 2`: Network `POST /api/checkout` (500)
     - `Step 3`: Terminal output captured
     - `Step 4`: `TypeError` detected
   - Press `Escape` to close the modal.
3. **Say**:
   > *"We don't just inspect logs — we replay the exact chronological sequence of events. No shell commands are re-executed, and no synthetic facts are invented. You see exactly what happened step-by-step."*

---

### STEP 6 & 7 — AI Analysis & 1-Click Code Fix (30s)
1. **Scroll to AI ANALYSIS**:
2. **Review the Diagnosed Sections**:
   - **Root Cause**: *The `user` object is undefined when `calculateTotal()` attempts to read `user.cart`.*
   - **Why It Happened**: *Unauthenticated checkout session was passed without validation.*
   - **Suggested Fix**: *Validate `user` and `user.cart` before calculation or use optional chaining.*
   - **Proposed Code Change**:
     ```javascript
     function calculateTotal(user) {
     -    return user.cart.calculateTotal();
     +    if (!user || !user.cart) return 0;
     +    return user.cart.calculateTotal();
     }
     ```
3. **Click `[ Copy Fix ]`**:
   - Point out the green toast confirmation: *"Proposed code fix copied to clipboard"*.
4. **Conclusion Statement**:
   > *"From an un-reproducible production crash, to automatic correlation with a local test failure, to step-by-step replay, to root cause and verified code fix — in under 2 minutes. That is Ctrl+Z for Bugs: If you can't reproduce it, replay it."*

---

## 🛠️ VS Code Extension Flow (Optional Bonus Demo)

If judges ask about the developer experience inside the IDE:
1. Open VS Code with `ctrlz-for-bugs-0.1.0.vsix` installed.
2. Open terminal and run `node examples/demo-bug.js`.
3. An error occurs in the terminal.
4. The Ctrl+Z for Bugs notification triggers: **"Bug Detected in terminal"**.
5. Click **"Inspect Bug Capsule"** or **"Analyze Bug with AI"**.
6. The extension opens the local file `src/checkout.js` directly to line 42.
7. Click **"Ctrl+Z: Open Replay / Investigation"** to inspect the timeline directly inside VS Code.
8. Run **"Ctrl+Z: Find Correlated Bugs"** to query production matches from the backend.

---

## 🔒 Reliability & Safety Commitments
- **Zero Hallucinated Events**: Only authentic telemetry captured by SDK or extension is displayed.
- **Zero Dangerous Execution**: Replay inspects facts without running arbitrary bash scripts or commands.
- **Resilient Offline Fallbacks**: Graceful fallback states if AI provider is unconfigured or backend is unreachable.
- **Instant Client Performance**: Correlation caching avoids redundant network polling during judge navigation.
