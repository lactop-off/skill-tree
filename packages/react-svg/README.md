# @skill-tree/react-svg

Default, **zero-dependency** SVG renderer for
[`@skill-tree/core`](https://www.npmjs.com/package/@skill-tree/core), with a
built-in layered layout. Headless to the core — every node's visuals are
overridable, and you can drop the renderer entirely and keep just the layout.

```tsx
import { SkillTreeSvg } from '@skill-tree/react-svg'

<SkillTreeSvg
  graph={graph}
  defaultValue={{ ranks: {}, points: 12 }}
  renderNode={(args) => <MyNode {...args} />} // optional full override
/>
```

Click acquires; right-click / Alt-click refunds (cascading).

## Layout only ("bring your own renderer")

```ts
import { layeredLayout } from '@skill-tree/react-svg'

const { nodes, edges, width, height, position } = layeredLayout(graph)
// feed nodes/edges into React Flow, canvas, your own SVG, ...
```

Nodes use explicit `data.x` / `data.y` when every node provides them, otherwise a
longest-path **layered layout** (dependents always sit in a later layer than
their prerequisites).

MIT
