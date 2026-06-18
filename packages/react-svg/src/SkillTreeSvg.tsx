import type { NodeStatus, SkillNode, SkillTree, SkillTreeState } from '@skill-tree/core'
import { useSkillTree } from '@skill-tree/react'
import type { CSSProperties, ReactNode } from 'react'
import { useMemo } from 'react'
import { layeredLayout } from './layout.js'
import type { LayeredLayoutOptions } from './layout.js'

/** Everything a custom `renderNode` needs to draw a single node. */
export interface RenderNodeArgs<T> {
  node: SkillNode<T>
  status: NodeStatus
  /** Current rank (`0` when not acquired). */
  rank: number
  /** Maximum rank for this node. */
  maxRank: number
  x: number
  y: number
  radius: number
  canAcquire: boolean
  canRefund: boolean
  /** Acquire one rank of this node. */
  acquire: () => void
  /** Refund one rank of this node (cascading). */
  refund: () => void
}

export interface SkillTreeSvgProps<T> {
  graph: SkillTree<T>
  value?: SkillTreeState
  defaultValue?: SkillTreeState
  onChange?: (next: SkillTreeState) => void
  /** Layout options passed to the built-in layered layout. */
  layout?: LayeredLayoutOptions
  /** Node circle radius. Default `26`. */
  nodeRadius?: number
  /** Full per-node override. Return any SVG content; the default draws a labelled circle. */
  renderNode?: (args: RenderNodeArgs<T>) => ReactNode
  /** Default click behaviour: left-click acquires, with-modifier refunds. Set to override. */
  onNodeClick?: (args: RenderNodeArgs<T>, event: React.MouseEvent) => void
  className?: string
  style?: CSSProperties
}

const STATUS_FILL: Record<NodeStatus, string> = {
  locked: '#2a2f3a',
  available: '#1f6feb',
  acquired: '#2ea043',
  maxed: '#d29922',
}
const STATUS_STROKE: Record<NodeStatus, string> = {
  locked: '#454c59',
  available: '#58a6ff',
  acquired: '#56d364',
  maxed: '#e3b341',
}

function labelOf<T>(node: SkillNode<T>): string {
  const data = node.data as { title?: string; label?: string } | undefined
  return data?.title ?? data?.label ?? node.id
}

function defaultRenderNode<T>(args: RenderNodeArgs<T>): ReactNode {
  const { node, status, x, y, radius, rank, maxRank } = args
  return (
    <g
      style={{ cursor: args.canAcquire || args.canRefund ? 'pointer' : 'default' }}
      aria-label={`${labelOf(node)} (${status})`}
    >
      <circle
        cx={x}
        cy={y}
        r={radius}
        fill={STATUS_FILL[status]}
        stroke={STATUS_STROKE[status]}
        strokeWidth={status === 'available' ? 3 : 2}
      />
      <text
        x={x}
        y={y + 4}
        textAnchor="middle"
        fontSize={12}
        fontFamily="ui-sans-serif, system-ui, sans-serif"
        fill="#f0f6fc"
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        {labelOf(node)}
      </text>
      {maxRank > 1 && (
        <text
          x={x}
          y={y + radius + 14}
          textAnchor="middle"
          fontSize={11}
          fontFamily="ui-sans-serif, system-ui, sans-serif"
          fill="#8b949e"
          style={{ pointerEvents: 'none', userSelect: 'none' }}
        >
          {`${rank}/${maxRank}`}
        </text>
      )}
    </g>
  )
}

/**
 * Default SVG renderer. Lays nodes out with the built-in layered layout (or
 * explicit `data.x/data.y`), draws edges and nodes, and wires click handling to
 * acquire/refund. Override per-node visuals with `renderNode`, or use
 * {@link layeredLayout} directly for a coordinates-only ("bring your own
 * renderer") integration.
 */
export function SkillTreeSvg<T = unknown>(props: SkillTreeSvgProps<T>): ReactNode {
  const {
    graph,
    value,
    defaultValue,
    onChange,
    layout,
    nodeRadius = 26,
    renderNode = defaultRenderNode,
    onNodeClick,
    className,
    style,
  } = props

  const tree = useSkillTree<T>({ graph, value, defaultValue, onChange })
  const laidOut = useMemo(() => layeredLayout(graph, layout), [graph, layout])

  const defaultClick = (args: RenderNodeArgs<T>, event: React.MouseEvent) => {
    if (event.altKey || event.metaKey || event.button === 2) args.refund()
    else args.acquire()
  }

  return (
    <svg
      className={className}
      style={style}
      viewBox={`0 0 ${laidOut.width} ${laidOut.height}`}
      role="group"
      aria-label="Skill tree"
    >
      <g>
        {laidOut.edges.map((edge) => {
          const from = laidOut.position(edge.from)
          const to = laidOut.position(edge.to)
          if (!from || !to) return null
          const acquired = (tree.state.ranks[edge.from] ?? 0) >= 1
          return (
            <line
              key={`${edge.from}->${edge.to}`}
              x1={from.x}
              y1={from.y}
              x2={to.x}
              y2={to.y}
              stroke={acquired ? '#56d364' : '#30363d'}
              strokeWidth={acquired ? 2.5 : 1.5}
            />
          )
        })}
      </g>
      <g>
        {laidOut.nodes.map(({ node, x, y }) => {
          const status = tree.status(node.id)
          const args: RenderNodeArgs<T> = {
            node,
            status,
            rank: tree.state.ranks[node.id] ?? 0,
            maxRank: node.maxRank ?? 1,
            x,
            y,
            radius: nodeRadius,
            canAcquire: tree.canAcquire(node.id),
            canRefund: tree.canRefund(node.id),
            acquire: () => tree.acquire(node.id),
            refund: () => tree.refund(node.id),
          }
          const handler = onNodeClick ?? defaultClick
          return (
            <g
              key={node.id}
              onClick={(event) => handler(args, event)}
              onContextMenu={(event) => {
                event.preventDefault()
                args.refund()
              }}
            >
              {renderNode(args)}
            </g>
          )
        })}
      </g>
    </svg>
  )
}
