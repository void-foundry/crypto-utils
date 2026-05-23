# @void-foundry/crypto-utils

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
