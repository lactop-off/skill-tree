# skill-tree — architecture & decisions

This implements the MVP from the project handoff: a headless,
framework-agnostic, graph (DAG) based skill-tree toolkit.

## What's in the MVP

1. **`@skill-tree/core`** — pure-TS engine (zero deps):
   - `createSkillTree(nodes)` with construction-time validation:
     duplicate ids, dangling references, and **cycle detection** (DAG guarantee).
   - Recursive `Requirement` evaluation: `string` / `{ all }` / `{ any }` /
     `{ node, rank }` / `{ points }`.
   - `status`, `canAcquire`, `canRefund`, `acquire`, `refund`, `reset`.
   - **Cascading refund**: refunding a node fully refunds any acquired dependent
     that loses its requirements (transitive, fixpoint — covers rank-gate and
     point-threshold breakages too).
   - Point accounting: `cost` per rank, `{ points }` measured against cumulative
     spent points.
   - Immutable: every mutation returns a new `SkillTreeState`.
   - vitest covers every edge case from §3.4 of the handoff.
2. **`@skill-tree/react`** — `useSkillTree` (controlled + uncontrolled).
3. **`@skill-tree/react-svg`** — default SVG renderer + `layeredLayout`
   (also usable coordinates-only).
4. **`apps/demo`** — "人生スキルツリー" flagship demo (Vite + React),
   exercising multi-rank, AND, OR, point-gate, and cascade refund, persisted to
   localStorage via `value`/`onChange`.

## Resolved open questions (handoff appendix)

| Question | Decision |
|---|---|
| Package naming | Scoped `@skill-tree/{core,react,react-svg}` — namespaced & npm-safe. |
| `acquire` error handling | **`Result<T>`** discriminated union (no throwing on invalid ops); construction errors still throw. |
| Auto-layout in MVP | Yes — minimal longest-path **layered layout** shipped; explicit `data.x/y` respected; advanced layout is v2. |
| Flagship demo | "人生スキルツリー (life skill tree)". |
| License | MIT. |

## Deliberately *not* done (per handoff §10 + v2 scope)

- No imposed styling (headless; `renderNode` overrides everything).
- No built-in persistence (delegated to `value`/`onChange`).
- No `children` tree fallback (DAG only).
- v2: Vue/Svelte adapters, advanced layout, docs site, Changesets release CI.

## Toolchain

TypeScript (strict) · pnpm workspaces · tsup (ESM + CJS + d.ts) · vitest · Vite (demo).

```bash
pnpm install
pnpm test        # all packages
pnpm typecheck
pnpm build
pnpm dev:demo
```
