# 🔐 crypto-utils

[![npm version](https://img.shields.io/npm/v/@void-foundry/crypto-utils.svg)](https://www.npmjs.com/package/@void-foundry/crypto-utils)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![CI](https://github.com/void-foundry/crypto-utils/actions/workflows/ci.yml/badge.svg)](https://github.com/void-foundry/crypto-utils/actions/workflows/ci.yml)

**Shared cryptographic primitives, branded types, and zod-validated schemas** for all services in the void-foundry ecosystem.

---

## What It Is

`@void-foundry/crypto-utils` is the shared TypeScript package that provides branded types (`Address`, `HexString`, `PrivateKey`, `ChainId`, `TxStatus`), zod schemas (`ChainConfig`, `BlockchainTx`, `TokenTransfer`, `TxReceipt`), and synchronous crypto primitives (`signMessage`, `hashKeccak256`, `recoverAddress`) for every repo in the void-foundry wallet suite.

**One entry point.** No subpath exports. Every consumer imports from the root.

---

## Architecture

```mermaid
flowchart TD
    Consumers["Consumer Repos\n(tx-indexer, hd-wallet-core,\nsmart-wallet, crypto-tax)"]
    Utils["@void-foundry/crypto-utils\n(single entry point)"]
    Types["Branded Types\nAddress · HexString · PrivateKey\nChainId · TxStatus"]
    Schemas["Zod Schemas\nChainConfig · BlockchainTx\nTokenTransfer · TxReceipt"]
    Primitives["Crypto Primitives\nsignMessage · hashKeccak256\nrecoverAddress"]
    Noble["@noble/curves\n(secp256k1, keccak256)\nInternal — NOT re-exported"]

    Consumers -->|"import { ... }"| Utils
    Utils --> Types
    Utils --> Schemas
    Utils --> Primitives
    Primitives -->|internal only| Noble
