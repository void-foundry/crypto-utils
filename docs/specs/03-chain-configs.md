# Chain Configs Spec — @thyfus-labs/crypto-utils

**Artifact:** UTILS-03
**Phase:** 2 — crypto-utils
**Plan:** 02-01

---

## Overview

This spec documents the `ChainConfig` type and the four concrete chain configuration objects shipped by `@thyfus-labs/crypto-utils`. The zod schema is the normative definition — the TypeScript type is derived from it via `z.infer<>`. Executors implement from the schema, not from a separate type declaration (D-11).

---

## Section 1 — Normative: ChainConfig Zod Schema

> **NORMATIVE:** The following zod schema is the normative definition of `ChainConfig`. The TypeScript type is derived from it via `z.infer<typeof ChainConfigSchema>`. Do not write a separate hand-authored interface.

```typescript
import { z } from 'zod';

const NativeTokenSchema = z.object({
  symbol: z.string(),
  decimals: z.literal(18),   // always 18 for EVM chains (D-09)
});

const ChainConfigSchema = z.object({
  chainId: z.number().int().positive(),
  name: z.string(),
  rpcUrl: z.string().url(),
  blockExplorerUrl: z.string().url(),  // D-08: prevents field name duplication across services
  nativeToken: NativeTokenSchema,
  blockTime: z.number().positive(),    // seconds between blocks (approximate)
});

export type ChainConfig = z.infer<typeof ChainConfigSchema>;
```

**Explanation of `decimals: z.literal(18)` (D-09):** All EVM chains use 18 decimals for their native token. This literal constraint self-documents the invariant and prevents magic numbers in crypto-tax and tx-indexer. If a future non-EVM chain is added (v2 scope), this literal would require a version bump — that is acceptable and desirable.

**Explanation of `blockExplorerUrl` (D-08):** Without a shared field name, tx-indexer would invent `explorerUrl`, crypto-tax would invent `etherscanUrl`, and a consumer composing both would have to bridge them. The shared field name is the contract. Every downstream repo that renders transaction links must use `blockExplorerUrl` from the imported `ChainConfig` object.

---

## Section 2 — Concrete Chain Values

Complete reference table. Executors can copy these values directly.

| Chain | chainId | name | blockTime (s) | nativeToken.symbol |
|-------|---------|------|---------------|-------------------|
| Ethereum Mainnet | 1 | "Ethereum Mainnet" | 12 | "ETH" |
| Arbitrum One | 42161 | "Arbitrum One" | 0.25 | "ETH" |
| Polygon PoS | 137 | "Polygon" | 2 | "MATIC" |
| Sepolia Testnet | 11155111 | "Sepolia" | 12 | "ETH" |

Full concrete objects:

> **Note:** `{ALCHEMY_API_KEY}` is a template placeholder, not a literal string. Executors replace it with the value of `process.env.ALCHEMY_API_KEY` at runtime — do NOT hardcode the API key.

```typescript
export const ETHEREUM_MAINNET: ChainConfig = {
  chainId: 1,
  name: 'Ethereum Mainnet',
  rpcUrl: 'https://eth-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
  blockExplorerUrl: 'https://etherscan.io',
  nativeToken: { symbol: 'ETH', decimals: 18 },
  blockTime: 12,
};

export const ARBITRUM_ONE: ChainConfig = {
  chainId: 42161,
  name: 'Arbitrum One',
  rpcUrl: 'https://arb-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
  blockExplorerUrl: 'https://arbiscan.io',
  nativeToken: { symbol: 'ETH', decimals: 18 },
  blockTime: 0.25,
};

export const POLYGON: ChainConfig = {
  chainId: 137,
  name: 'Polygon',
  rpcUrl: 'https://polygon-mainnet.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
  blockExplorerUrl: 'https://polygonscan.com',
  nativeToken: { symbol: 'MATIC', decimals: 18 },
  blockTime: 2,
};

export const SEPOLIA: ChainConfig = {
  chainId: 11155111,
  name: 'Sepolia',
  rpcUrl: 'https://eth-sepolia.g.alchemy.com/v2/{ALCHEMY_API_KEY}',
  blockExplorerUrl: 'https://sepolia.etherscan.io',
  nativeToken: { symbol: 'ETH', decimals: 18 },
  blockTime: 12,
};
```

---

## Section 3 — Downstream Consumers

How each consumer repo uses the exported chain config objects:

- **tx-indexer:** Imports `SEPOLIA` for testnet indexing. Reads `chainId` to tag indexed blocks with the originating chain. Reads `blockTime` to configure a polling interval fallback when WebSocket subscriptions are unavailable. Uses `blockExplorerUrl` when surfacing block/tx links in the API response.

- **crypto-tax:** Imports the chain object for the wallet under analysis. Uses `chainId` as part of the lot key (per-wallet per-chain per-token pools, IRS 2025 rule — gains are computed per chain). Uses `blockExplorerUrl` to generate clickable transaction links in the P&L report CSV/HTML output.

- **hd-wallet-core:** Reads `chainId` when formatting derived addresses for chain-specific display (BIP-44 coin type derivation uses the numeric chainId). Validates that a derived key's intended network matches the configured `ChainConfig`.

---

## Section 4 — Common Pitfalls

**Pitfall 1 — Hardcoding the RPC URL with the API key**

- **Symptom:** `rpcUrl` contains the literal Alchemy API key committed to version control.
- **Root cause:** Interpolating the key directly into the config object instead of reading from environment variables at runtime.
- **Fix:** Always read from `process.env.ALCHEMY_API_KEY` and interpolate at startup:
  ```typescript
  const apiKey = process.env.ALCHEMY_API_KEY;
  if (!apiKey) throw new Error('ALCHEMY_API_KEY environment variable not set');
  const rpcUrl = `https://eth-mainnet.g.alchemy.com/v2/${apiKey}`;
  ```

**Pitfall 2 — Using `blockTime` for exact time calculations**

- **Symptom:** Duration calculations or time-range queries using `blockTime` produce wrong results during network congestion (e.g., during gas spikes, Ethereum average block time can reach 30+ seconds).
- **Root cause:** `blockTime` is an approximation based on steady-state network conditions. It is not a guarantee.
- **Fix:** `blockTime` is for display and estimation only (e.g., "approximately 24 hours" for 7200 blocks on mainnet). Use block numbers — not timestamps or `blockTime` math — for ordering and duration calculation. Block timestamps from `block.timestamp` are authoritative for actual timing.

---

## Section 5 — Zod Version Note

Examples use **zod v3 API**. The `.object()`, `.literal()`, `.string()`, `.url()`, and `.number()` APIs are similar in v4, but `z.infer<>` behavior and discriminated union handling have changed. If the executor installs zod v4, refer to the zod v4 migration guide at [zod.dev/v4/migration](https://zod.dev/v4/migration).
