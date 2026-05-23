---
date: 2026-05-16
status: accepted
tags: [adr, crypto-utils, build-tooling]
---

# ADR-002: Dual CJS/ESM Output with tsup

**Status:** Accepted
**Date:** 2026-05-16
**Requirement:** UTILS-08

---

> Note: This ADR covers two interrelated decisions: (1) the distribution format decision (CJS+ESM dual output vs alternatives), and (2) the tooling decision (tsup vs esbuild vs tsc). Both decisions are documented here because they are coupled — the format requirement constrains the tooling options (D-25).

## Context and Problem Statement

@thyfus-labs/crypto-utils is a TypeScript npm package consumed by four other repos. The package must work in: (a) ESM consumers — Vite, Next.js, Bun, and modern Node.js with `import` syntax — who benefit from tree-shaking; and (b) CJS consumers — older Node.js scripts, Jest without configuration, tools that use `require()`. Without dual output, one category fails silently. Additionally, the build tool must emit TypeScript declaration files (`.d.ts`) for compile-time type safety.

## Decision Drivers

- Dual format: must produce both `.js` (ESM) and `.cjs` (CJS) output from a single TypeScript source
- Type declarations: must emit `.d.ts` and `.d.cts` for correct type resolution in both module contexts
- Configuration overhead: minimal — portfolio focus is the blockchain domain, not build tooling
- Stability: must work today without relying on experimental features
- Forward compatibility: migration path to newer tooling should exist

## Considered Options

- `tsup` (recommended) — wrapper around esbuild with TypeScript support
- `tsdown` — spiritual successor to tsup, Rolldown-powered
- `esbuild` direct — the underlying bundler that tsup wraps
- tsc only (`tsc`) — TypeScript compiler without bundling

## Decision Outcome

Chosen: `tsup`. It satisfies the dual CJS/ESM requirement with near-zero configuration, is stable at v8.5.1, and can be migrated to tsdown with a single command when the portfolio matures.

## Pros and Cons of the Options

**Tooling comparison table:**

| Tool | Format output | Config complexity | Tree-shaking | TS declarations | Status |
|------|--------------|-------------------|--------------|-----------------|--------|
| `tsup` | CJS + ESM + IIFE | Near-zero (1 config file) | Yes (esbuild) | `.d.ts` + `.d.cts` | Stable; tsdown recommended for new projects |
| `tsdown` | ESM-first + CJS | Compatible with tsup config | Yes (Rolldown) | Yes | Actively maintained; `tsdown migrate` command |
| `esbuild` direct | CJS + ESM | Manual setup required | Yes | No (manual step) | Actively maintained |
| `tsc` only | One format per compilation | Two tsconfig files required | No | Yes | Actively maintained |

### `tsup` (chosen)

**Pros:**
- One config file (`tsup.config.ts`) produces dual output, declarations, sourcemaps, and clean dist in a single command
- Near-zero configuration — portfolio focus stays on blockchain domain
- Stable at v8.5.1 — works correctly today without experimental flags
- Migration to tsdown is one command: `npx tsdown migrate`

**Cons:**
- Not actively maintained upstream: tsup's GitHub README says the author has shifted focus to tsdown (Rolldown-powered). The npm package continues to publish; CI and local builds are unaffected. This trade-off is accepted for this portfolio.
- esbuild-powered: esbuild v0.x has historically made breaking changes; tsup insulates from these, but also delays access to esbuild improvements.

### `tsdown`

**Pros:**
- Actively maintained; replaces tsup in the author's own projects
- Rolldown-powered (Rust-based bundler from Vite team) — faster than esbuild
- `tsdown migrate` command for tsup → tsdown transition

**Cons:**
- v0.22.0 as of research date — pre-1.0; API may change before portfolio completion
- Choosing a pre-1.0 tool in a portfolio increases maintenance risk without clear benefit here
- CLAUDE.md documents `tsup ^8.3` as the decision — this ADR defends the existing decision; tsdown is documented as the forward direction

### `esbuild` direct

**Pros:**
- Fastest possible build time
- Full control

**Cons:**
- TypeScript declarations require a separate `tsc --emitDeclarationOnly` step — adds complexity
- tsup wraps esbuild; going direct adds configuration without adding capability for this use case

### `tsc` only

**Pros:**
- Zero additional dependencies
- Native TypeScript understanding (no esbuild transform)

**Cons:**
- Cannot produce both CJS and ESM from a single run — requires two separate `tsconfig` files and two compile commands
- No bundling — `node_modules` not inlined (acceptable for a library, but no tree-shaking for consumers)
- Significantly more configuration for the same result as tsup

## The Normative tsup Configuration

tsup.config.ts (copy verbatim into the crypto-utils repo):

```typescript
import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['cjs', 'esm'],
  dts: true,
  clean: true,
  sourcemap: true,
});
```

package.json exports field (copy verbatim into the crypto-utils package.json):

```json
{
  "type": "module",
  "main": "./dist/index.cjs",
  "module": "./dist/index.js",
  "types": "./dist/index.d.ts",
  "exports": {
    ".": {
      "import": {
        "types": "./dist/index.d.ts",
        "default": "./dist/index.js"
      },
      "require": {
        "types": "./dist/index.d.cts",
        "default": "./dist/index.cjs"
      }
    }
  }
}
```

**Explanation of each field:**
- `"type": "module"` — `.js` files are treated as ESM. The `.cjs` extension explicitly marks CJS regardless.
- `"main"` — legacy CJS entry for tools that ignore the `exports` field (older bundlers, some Jest versions)
- `"module"` — legacy ESM entry for bundlers that support it but not `exports` (older Rollup)
- `"types"` — default declaration entry for TypeScript without moduleResolution=bundler
- `"exports"` — the modern resolution map; takes priority over `main`/`module`/`types` in Node.js 12+ and modern bundlers
- `.d.cts` declarations — required to give correct types when consuming via `require()` in a CJS context

## Consequences

1. **tsup maintenance status:** The upstream author recommends tsdown for new projects. For this portfolio, tsup is the right choice because it is stable, satisfies all requirements, and can be migrated when needed. Executors who encounter tsup issues in the future should run `npx tsdown migrate` and test that the dual output still works correctly.

2. **`"type": "module"` in package.json:** This means all `.js` files in the package are treated as ESM by Node.js. Any `.js` file that uses `require()` syntax will fail. This is by design — the package source is ESM. The CJS output uses the `.cjs` extension specifically to avoid this.

3. **Dual declaration files:** Both `.d.ts` (for ESM consumers) and `.d.cts` (for CJS consumers) must be present. Missing `.d.cts` causes TypeScript to report type errors in CJS consumer projects even though the runtime code works. tsup generates both automatically with `dts: true`.

4. **Tree-shaking for consumers:** ESM consumers (Vite, Next.js) using the `.js` build can tree-shake unused exports. CJS consumers using the `.cjs` build cannot — the entire library is loaded. This is the standard npm library trade-off and acceptable for crypto-utils's scale.
