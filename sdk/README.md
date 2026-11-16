# @coffer/sdk

Official type-safe TypeScript & JavaScript client SDK for **COFFER**, the institutional digital asset custody infrastructure platform.

COFFER eliminates the engineering complexity of multi-chain threshold MPC key management, transaction governance, and blockchain connectivity.

---

## Features

- **Strict EOA MPC Custody:** Native support for SECP256K1 (EVM, Bitcoin, TRON) and ED25519 (Solana). Zero private keys or seed phrases ever stored in application memory.
- **Integer Base Units Safety:** Strict BigInt / wei / satoshis / lamports / SUN validation with zero floating-point arithmetic errors.
- **Scoped Credentials:** Support for granular API permission scopes (`wallets:read`, `wallets:write`, `transfers:create`, `webhooks:manage`).
- **Cryptographic Webhook Verification:** Timing-safe HMAC-SHA256 signature validation helper.
- **Zero Dependencies:** Pure ES Module using native `fetch` and standard Node.js crypto. Compatible with Node.js 18+, Bun, and Deno.

---

## Installation

```bash
npm install @coffer/sdk
# or
pnpm add @coffer/sdk
# or
yarn add @coffer/sdk
```

---

## Quickstart

```typescript
import { CofferClient } from '@coffer/sdk';

// Initialize with developer API key (coff_live_... or coff_test_...)
const coffer = new CofferClient({
  apiKey: process.env.COFFER_API_KEY!,
  baseUrl: 'http://127.0.0.1:3000', // Or your self-hosted COFFER gateway
  environment: 'sandbox', // Automatically directs to Sepolia, Devnet, Nile, Testnet
});

async function main() {
  // 1. Create an institutional vault account
  const vault = await coffer.vaults.create({
    name: 'Fintech User Treasury',
    vaultType: 'CLIENT',
  });
  console.log('Created Vault:', vault.id);

  // 2. Provision an MPC wallet container
  const wallet = await coffer.wallets.create({
    vaultId: vault.id,
    assetId: 'ETH_SEPOLIA',
  });
  console.log('MPC Wallet Provisioned:', wallet.id);

  // 3. Initiate an outgoing transfer (evaluated by TAP policy engine)
  const transfer = await coffer.transfers.create({
    sourceVaultId: vault.id,
    destinationAddress: '0x71c841838634586326079be8094a1d52033c467a',
    amount: '500000000000000000', // 0.5 ETH in wei (integer base units only!)
    assetId: 'ETH_SEPOLIA',
    note: 'Automated user withdrawal',
  });

  console.log('Transfer Status:', transfer.status); // 'QUEUED' or 'PENDING_APPROVAL'
}

main().catch(console.error);
```

---

## Verifying Webhook Signatures

When receiving webhooks from COFFER, verify the incoming HMAC-SHA256 signature to protect against tampering and replay:

```typescript
import express from 'express';
import { CofferClient } from '@coffer/sdk';

const app = express();
const coffer = new CofferClient({ apiKey: process.env.COFFER_API_KEY! });

app.post('/api/webhooks', express.raw({ type: 'application/json' }), (req, res) => {
  const signature = req.headers['x-coffer-signature'] as string;
  const rawBody = req.body.toString('utf-8');
  const secret = process.env.COFFER_WEBHOOK_SECRET!;

  const isValid = coffer.webhooks.verifySignature(rawBody, signature, secret);

  if (!isValid) {
    return res.status(401).json({ error: 'Invalid webhook signature' });
  }

  const event = JSON.parse(rawBody);
  console.log('Received valid event:', event.type);
  res.status(200).json({ received: true });
});
```

---

## License

Apache-2.0

