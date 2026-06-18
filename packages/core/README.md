# @skill-tree/core

Headless, framework-agnostic, **graph (DAG) based** skill-tree engine. Pure
TypeScript, **zero dependencies**, ESM + CJS + types.

```ts
import { createSkillTree } from '@skill-tree/core'

const tree = createSkillTree([
  { id: 'a' },
  { id: 'b', requires: 'a', maxRank: 3 },
  { id: 'c', requires: { all: ['a', { node: 'b', rank: 2 }] } },
  { id: 'gate', requires: { points: 4 } },
])

let state = { ranks: {}, points: 8 }
state = tree.acquire('a', state).value!   // immutable: returns a new state
tree.status('b', state)                   // 'locked' | 'available' | 'acquired' | 'maxed'
```

## Requirements

```ts
type Requirement =
  | string                          // node must be acquired (rank >= 1)
  | { all: Requirement[] }          // AND
  | { any: Requirement[] }          // OR
  | { node: string; rank: number }  // node at >= rank
  | { points: number }              // cumulative spent points >= threshold
```

## API

| Method | Description |
|---|---|
| `createSkillTree(nodes)` | Build the engine. **Throws** on duplicate ids, dangling refs, or cycles. |
| `nodes` / `edges` | Validated nodes and derived `prerequisite → dependent` edges. |
| `status(id, state)` | `'locked' \| 'available' \| 'acquired' \| 'maxed'`. |
| `canAcquire(id, state)` / `canRefund(id, state)` | Booleans. |
| `acquire(id, state)` | `Result<SkillTreeState>` — validated, returns an error result when not allowed. |
| `refund(id, state)` | `Result<SkillTreeState>` — refunds one rank, **cascading** to dependents. |
| `reset(state)` | Clears ranks, returns all spent points. |

All mutations are pure: state is never mutated in place.

MIT
