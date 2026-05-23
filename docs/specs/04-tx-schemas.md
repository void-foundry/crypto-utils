# Transaction Schemas Spec — @thyfus-labs/crypto-utils

**Artifact:** UTILS-04
**Phase:** 2 — crypto-utils
**Plan:** 02-01

---

## Overview

This spec documents the three transaction-related zod schemas exported by `@thyfus-labs/crypto-utils`: `BlockchainTx`, `TokenTransfer`, and `TxReceipt`. All schemas use zod v3 for runtime validation. TypeScript types are derived via `z.infer<>`. No `any` types are permitted — every field is explicitly typed.

---

## Section 1 — `BlockchainTx` Zod Schema and Field Reference

```typescript
const BlockchainTxSchema = z.object({
  hash: z.string(),           // 0x-prefixed, 32-byte transaction hash
  blockHash: z.string(),      // 0x-prefixed, 32-byte block hash
  blockNumber: z.bigint(),    // block number — bigint for precision on large chains
  transactionIndex: z.number().int().nonnegative(), // index within block
  from: z.string(),           // checksummed sender address (EIP-55)
  to: z.string().nullable(),  // nullable: null for contract creation transactions
  value: z.bigint(),          // native token transferred in wei (bigint)
  gasPrice: z.bigint().nullable(),  // legacy gas price in wei; null for EIP-1559 txs
  maxFeePerGas: z.bigint().nullable(),       // EIP-1559 maxFeePerGas in wei
  maxPriorityFeePerGas: z.bigint().nullable(), // EIP-1559 maxPriorityFeePerGas in wei
  gasLimit: z.bigint(),       // gas limit set by the sender
  gasUsed: z.bigint(),        // actual gas used (from receipt)
  nonce: z.number().int().nonnegative(),
  input: z.string(),          // 0x-prefixed calldata hex
  status: TxStatusSchema,     // 'pending' | 'confirmed' | 'failed'
  chainId: z.number().int().positive(), // numeric chainId
  timestamp: z.number().int().positive(), // Unix timestamp of the block (seconds)
});

export type BlockchainTx = z.infer<typeof BlockchainTxSchema>;
```

**Field reference table:**

| Field | Zod Type | Nullable? | Notes |
|-------|----------|-----------|-------|
| `hash` | `z.string()` | no | 0x-prefixed 32-byte tx hash |
| `blockHash` | `z.string()` | no | 0x-prefixed 32-byte block hash |
| `blockNumber` | `z.bigint()` | no | bigint — Ethereum block numbers exceed 2^32 eventually |
| `transactionIndex` | `z.number().int().nonnegative()` | no | position in block; used as sort key in crypto-tax |
| `from` | `z.string()` | no | checksummed EIP-55 address |
| `to` | `z.string().nullable()` | yes | null = contract creation |
| `value` | `z.bigint()` | no | wei amount — never Number (precision loss) |
| `gasPrice` | `z.bigint().nullable()` | yes | null on EIP-1559 txs |
| `maxFeePerGas` | `z.bigint().nullable()` | yes | null on legacy txs |
| `maxPriorityFeePerGas` | `z.bigint().nullable()` | yes | null on legacy txs |
| `gasLimit` | `z.bigint()` | no | set by sender |
| `gasUsed` | `z.bigint()` | no | from receipt — actual cost |
| `nonce` | `z.number().int().nonnegative()` | no | sender nonce at time of tx |
| `input` | `z.string()` | no | 0x-prefixed calldata |
| `status` | `TxStatusSchema` | no | `'pending' \| 'confirmed' \| 'failed'` |
| `chainId` | `z.number().int().positive()` | no | numeric chainId |
| `timestamp` | `z.number().int().positive()` | no | Unix seconds from block.timestamp |

---

## Section 2 — `TokenTransfer` Zod Schema and Field Reference

```typescript
const TokenTransferSchema = z.object({
  transactionHash: z.string(),   // parent tx hash
  logIndex: z.number().int().nonnegative(), // log position in receipt (sort key in crypto-tax)
  blockNumber: z.bigint(),
  blockHash: z.string(),
  tokenAddress: z.string(),      // ERC-20/ERC-721 contract address (checksummed)
  from: z.string(),              // sender address (checksummed)
  to: z.string(),                // recipient address (checksummed)
  value: z.bigint(),             // token amount in raw units (apply decimals externally)
  tokenId: z.bigint().nullable(), // null for ERC-20; token ID for ERC-721
  tokenStandard: z.union([z.literal('ERC-20'), z.literal('ERC-721')]),
  chainId: z.number().int().positive(),
});

export type TokenTransfer = z.infer<typeof TokenTransferSchema>;
```

**Field reference table:**

| Field | Zod Type | Nullable? | Notes |
|-------|----------|-----------|-------|
| `transactionHash` | `z.string()` | no | parent transaction |
| `logIndex` | `z.number().int().nonnegative()` | no | sort key for on-chain ordering in crypto-tax |
| `blockNumber` | `z.bigint()` | no | |
| `blockHash` | `z.string()` | no | for reorg detection |
| `tokenAddress` | `z.string()` | no | contract address |
| `from` | `z.string()` | no | EIP-55 checksummed |
| `to` | `z.string()` | no | EIP-55 checksummed |
| `value` | `z.bigint()` | no | raw amount — apply token decimals externally |
| `tokenId` | `z.bigint().nullable()` | yes | null for ERC-20 |
| `tokenStandard` | `z.union([...])` | no | discriminates ERC-20 vs ERC-721 |
| `chainId` | `z.number().int().positive()` | no | |

**Note on `value` field:** Token amounts must be stored as bigint (raw units), not divided by decimals at the schema layer. The consumer (tx-indexer when persisting, crypto-tax when calculating P&L) applies the correct token decimals at the display/calculation layer. This prevents precision loss in intermediate storage — dividing by decimals (e.g., 10^18) before storing introduces floating-point error into financial records.

---

## Section 3 — `TxReceipt` Zod Schema and Field Reference

```typescript
const LogSchema = z.object({
  address: z.string(),           // emitting contract address
  topics: z.array(z.string()),   // indexed event parameters (0x-prefixed 32-byte values)
  data: z.string(),              // non-indexed event data (0x-prefixed hex)
  logIndex: z.number().int().nonnegative(),
  transactionHash: z.string(),
  blockHash: z.string(),
  blockNumber: z.bigint(),
  removed: z.boolean(),          // true if log was removed in a reorg
});

const TxReceiptSchema = z.object({
  transactionHash: z.string(),
  blockHash: z.string(),
  blockNumber: z.bigint(),
  transactionIndex: z.number().int().nonnegative(),
  from: z.string(),
  to: z.string().nullable(),
  contractAddress: z.string().nullable(), // non-null only for contract creation txs
  gasUsed: z.bigint(),
  effectiveGasPrice: z.bigint(),          // actual gas price paid (wei)
  status: z.union([z.literal(1), z.literal(0)]), // 1 = success, 0 = failure
  logs: z.array(LogSchema),
  logsBloom: z.string(),
  cumulativeGasUsed: z.bigint(),
});

export type TxReceipt = z.infer<typeof TxReceiptSchema>;
export type Log = z.infer<typeof LogSchema>;
```

**Note on `status` field:** `TxReceipt.status` is `0 | 1` (EVM convention) — distinct from `TxStatus` (`'pending' | 'confirmed' | 'failed'`). When building a `BlockchainTx` from a receipt, map: status `1` → `'confirmed'`, status `0` → `'failed'`.

**Note on `logs[].removed`:** This boolean is set to `true` by the RPC node when a log was part of a block that was reorg'd out. The tx-indexer uses this flag in its reorg handling logic. Do not drop logs where `removed: true` — track them explicitly in the database so the reorg rollback process can identify which records to invalidate.

---

## Section 4 — Downstream Consumers

How each consumer repo uses the transaction schemas:

- **tx-indexer:** Ingests raw viem block data → validates against `BlockchainTxSchema` and `TxReceiptSchema` → stores in PostgreSQL → parses ERC-20 Transfer and ERC-721 Transfer logs into `TokenTransfer` records. The `logs[].removed` flag is used to detect reorgs and trigger rollback logic.

- **crypto-tax:** Reads `BlockchainTx` and `TokenTransfer` from the tx-indexer REST API. Uses `blockNumber`, `transactionIndex`, and `logIndex` as the composite sort key for FIFO lot ordering (`block_number ASC, transaction_index ASC, log_index ASC`). All gas cost calculations use `gasUsed * effectiveGasPrice` (bigint arithmetic) to avoid precision loss.

- **hd-wallet-core:** Uses `TxStatus` in wallet state tracking (derived wallet's recent transaction status).

---

## Section 5 — No `any` Rule

> **NORMATIVE:** No field in any schema may use `z.any()` or `z.unknown()` as the type. Every field must have an explicit zod type. If a field's type is context-dependent, use a discriminated union (`z.union([z.literal(...), z.literal(...)])` or `z.discriminatedUnion()`).

This rule is enforced at the TypeScript level by:
- `exactOptionalPropertyTypes: true` in `tsconfig.json`
- TypeScript `strict: true` mode

The `No any Rule` violation will be caught in CI when `tsc --noEmit` is run.

---

## Section 6 — Zod Version Note

Examples use **zod v3 API**. In both v3 and v4, `z.bigint()` is the same. However, array handling (`z.array()`), nullable patterns (`.nullable()`), and union handling differ slightly between versions. If the executor installs zod v4, refer to the zod v4 migration guide at [zod.dev/v4/migration](https://zod.dev/v4/migration).
