# ⛓ skill-tree

**Headless · framework-agnostic · graph (DAG) based skill trees for TypeScript.**

Most "skill tree" libraries hand you a styled React widget backed by a `children`
tree. Real skill trees — Path of Exile passives, Civ tech trees, certification
prerequisites — are *graphs*: one node can require **multiple** prerequisites,
combined with AND / OR / point-threshold logic. `skill-tree` models that, and
gives you only the **state and unlock logic** — you own the rendering.

> Three words: **Headless × Framework-agnostic × Graph-based.**

| | |
|---|---|
| **Headless** | Zero visuals. Just state + logic (TanStack / Radix philosophy). |
| **Framework-agnostic** | Core is pure TypeScript, zero dependencies. React/Vue/Svelte are thin adapters. |
| **Graph-based** | Prerequisites as recursive `AND` / `OR` / `{ node, rank }` / `{ points }` expressions. |

## Packages

| Package | What it is |
|---|---|
| [`@skill-tree/core`](packages/core) | Pure-TS engine: validation, status, acquire/refund (cascading), point accounting. Zero deps. |
| [`@skill-tree/react`](packages/react) | `useSkillTree` hook. Controlled & uncontrolled. |
| [`@skill-tree/react-svg`](packages/react-svg) | Default zero-dep SVG renderer + layered auto-layout. Fully overridable. |

## Quick start (core only)

```ts
import { createSkillTree } from '@skill-tree/core'

const tree = createSkillTree([
  { id: 'foundation' },
  { id: 'exercise', requires: 'foundation', maxRank: 3 },
  { id: 'nutrition', requires: 'foundation' },
  // AND of a rank gate and a plain prerequisite:
  { id: 'fitness', cost: 2, requires: { all: [{ node: 'exercise', rank: 2 }, 'nutrition'] } },
  // unlocks once 6 cumulative points have been spent:
  { id: 'network', requires: { points: 6 } },
])

let state = { ranks: {}, points: 10 }

const res = tree.acquire('foundation', state) // -> Result<SkillTreeState>
if (res.ok) state = res.value

tree.status('exercise', state) // 'available' | 'locked' | 'acquired' | 'maxed'
tree.canAcquire('fitness', state) // false until exercise is rank 2 + nutrition owned

// refunds cascade: dependents that lose their requirements are refunded too
state = tree.refund('foundation', state).value!
```

State is **immutable** — every operation returns a new `SkillTreeState`.
Construction throws on **duplicate ids**, **dangling references**, and **cycles**
(the structure is guaranteed to be a DAG).

## React

```tsx
import { useSkillTree } from '@skill-tree/react'

const { status, pointsLeft, acquire, refund, reset, edges } = useSkillTree({
  graph,               // createSkillTree(...) result
  defaultValue,        // uncontrolled initial state
  // value, onChange,  // ...or fully controlled
})
```

Persistence (localStorage / API) is **deliberately not** handled by the library —
wire it through `value` / `onChange` so you stay in control.

## SVG renderer

```tsx
import { SkillTreeSvg } from '@skill-tree/react-svg'

<SkillTreeSvg
  graph={graph}
  defaultValue={{ ranks: {}, points: 12 }}
  // renderNode={(args) => <MyNode {...args} />}   // override visuals
/>
```

Nodes are positioned by the built-in **layered layout**, or by explicit
`data.x` / `data.y`. Want React Flow / your own canvas instead? Use
`layeredLayout(graph)` for a **coordinates-and-edges-only** integration.

## Demo

A live "人生スキルツリー (life skill tree)" demo lives in [`apps/demo`](apps/demo)
and exercises every requirement form (multi-rank, AND, OR, point gate, cascade refund):

```bash
pnpm install
pnpm dev:demo
```

## Development

```bash
pnpm install
pnpm test        # vitest across all packages (core covers every §3.4 edge case)
pnpm typecheck
pnpm build       # tsup → ESM + CJS + d.ts
```

## License

MIT
