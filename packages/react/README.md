# @skill-tree/react

Thin React adapter for [`@skill-tree/core`](https://www.npmjs.com/package/@skill-tree/core).
Controlled **and** uncontrolled. Persistence is left to you.

```tsx
import { createSkillTree } from '@skill-tree/core'
import { useSkillTree } from '@skill-tree/react'

const graph = createSkillTree([
  { id: 'a' },
  { id: 'b', requires: 'a' },
])

function Tree() {
  const { nodes, edges, status, pointsLeft, acquire, refund, reset } = useSkillTree({
    graph,
    defaultValue: { ranks: {}, points: 5 }, // uncontrolled
    // value, onChange,                      // ...or controlled
  })

  return nodes.map((n) => (
    <button key={n.id} disabled={status(n.id) === 'locked'} onClick={() => acquire(n.id)}>
      {n.id} — {status(n.id)}
    </button>
  ))
}
```

`acquire` / `refund` return the engine's `Result`; on success the bound state
updates automatically.

MIT
