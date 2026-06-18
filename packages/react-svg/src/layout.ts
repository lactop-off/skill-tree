import type { SkillEdge, SkillNode, SkillTree } from '@skill-tree/core'

export interface Point {
  x: number
  y: number
}

export interface PositionedNode<T = unknown> {
  node: SkillNode<T>
  x: number
  y: number
}

export interface LayoutResult<T = unknown> {
  nodes: ReadonlyArray<PositionedNode<T>>
  edges: ReadonlyArray<SkillEdge>
  width: number
  height: number
  /** Resolve a node id to its laid-out position. */
  position: (id: string) => Point | undefined
}

export interface LayeredLayoutOptions {
  /** Horizontal distance between layers. Default `160`. */
  layerGap?: number
  /** Vertical distance between sibling nodes in a layer. Default `100`. */
  nodeGap?: number
  /** Outer padding around the graph. Default `60`. */
  padding?: number
  /** Layout direction. Default `'horizontal'` (layers left→right). */
  direction?: 'horizontal' | 'vertical'
}

interface CoordHint {
  x?: number
  y?: number
}

function coordHint<T>(node: SkillNode<T>): CoordHint {
  const data = node.data as CoordHint | undefined
  const x = typeof data?.x === 'number' ? data.x : undefined
  const y = typeof data?.y === 'number' ? data.y : undefined
  return { x, y }
}

/**
 * Compute a simple layered (Sugiyama-lite) layout for a DAG.
 *
 * Each node's layer is its longest prerequisite-chain depth from a root, so a
 * dependent always sits in a later layer than every prerequisite. If every node
 * provides explicit `data.x` / `data.y`, those coordinates are used verbatim and
 * no automatic layout is performed.
 */
export function layeredLayout<T = unknown>(
  graph: SkillTree<T>,
  options: LayeredLayoutOptions = {},
): LayoutResult<T> {
  const layerGap = options.layerGap ?? 160
  const nodeGap = options.nodeGap ?? 100
  const padding = options.padding ?? 60
  const direction = options.direction ?? 'horizontal'

  const positions = new Map<string, Point>()

  // Fast path: fully explicit coordinates.
  const allExplicit = graph.nodes.every((n) => {
    const { x, y } = coordHint(n)
    return x !== undefined && y !== undefined
  })

  if (allExplicit && graph.nodes.length > 0) {
    let maxX = 0
    let maxY = 0
    for (const node of graph.nodes) {
      const { x, y } = coordHint(node)
      positions.set(node.id, { x: x!, y: y! })
      maxX = Math.max(maxX, x!)
      maxY = Math.max(maxY, y!)
    }
    return finalize(graph, positions, maxX + padding, maxY + padding)
  }

  // Build prerequisite adjacency (node id → its prerequisite ids).
  const prereqs = new Map<string, string[]>()
  for (const node of graph.nodes) prereqs.set(node.id, [])
  for (const edge of graph.edges) {
    prereqs.get(edge.to)?.push(edge.from)
  }

  // Longest-path layering via memoised DFS (graph is a validated DAG).
  const layer = new Map<string, number>()
  const computeLayer = (id: string): number => {
    const cached = layer.get(id)
    if (cached !== undefined) return cached
    const deps = prereqs.get(id) ?? []
    let depth = 0
    for (const dep of deps) depth = Math.max(depth, computeLayer(dep) + 1)
    layer.set(id, depth)
    return depth
  }
  for (const node of graph.nodes) computeLayer(node.id)

  // Group node ids by layer, preserving input order within a layer.
  const byLayer = new Map<number, SkillNode<T>[]>()
  for (const node of graph.nodes) {
    const l = layer.get(node.id) ?? 0
    const bucket = byLayer.get(l)
    if (bucket) bucket.push(node)
    else byLayer.set(l, [node])
  }

  let maxAcross = 0
  let maxLayer = 0
  for (const [l, bucket] of byLayer) {
    maxLayer = Math.max(maxLayer, l)
    bucket.forEach((node, index) => {
      const along = padding + l * layerGap
      const across = padding + index * nodeGap
      const point = direction === 'horizontal' ? { x: along, y: across } : { x: across, y: along }
      positions.set(node.id, point)
      maxAcross = Math.max(maxAcross, across)
    })
  }

  const layerExtent = padding + maxLayer * layerGap + padding
  const acrossExtent = maxAcross + padding
  const width = direction === 'horizontal' ? layerExtent : acrossExtent
  const height = direction === 'horizontal' ? acrossExtent : layerExtent

  return finalize(graph, positions, width, height)
}

function finalize<T>(
  graph: SkillTree<T>,
  positions: Map<string, Point>,
  width: number,
  height: number,
): LayoutResult<T> {
  return {
    nodes: graph.nodes.map((node) => {
      const p = positions.get(node.id) ?? { x: 0, y: 0 }
      return { node, x: p.x, y: p.y }
    }),
    edges: graph.edges,
    width,
    height,
    position: (id) => positions.get(id),
  }
}
