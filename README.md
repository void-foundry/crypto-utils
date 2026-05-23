# @void-foundry/crypto-utils

![ci](https://github.com/void-foundry/crypto-utils/actions/workflows/ci.yml/badge.svg) ![license](https://img.shields.io/badge/license-MIT-blue) ![node](https://img.shields.io/badge/node-22.x-brightgreen) ![npm](https://img.shields.io/npm/v/@void-foundry%2Fcrypto-utils.svg)

Shared types, schemas, and crypto primitives for the void-foundry ecosystem.

## Architecture

```mermaid
flowchart TD
    Consumers[ConsumerRepos] --> Utils[@void-foundry/crypto-utils]
    Utils --> Types[BrandedTypes]
    Utils --> Schemas[ZodSchemas]
    Utils --> Primitives[CryptoPrimitives]
```

## Key Decisions

- `@noble/*` stack for crypto primitives.
- Dual CJS/ESM output using tsup.
- Explicit named exports only.

## Quick Start

```bash
npm install
npm run build
```

## Specs

- `docs/specs/`
