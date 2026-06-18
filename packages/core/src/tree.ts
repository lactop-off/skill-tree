import {
  collectReferencedIds,
  costOf,
  isRequirementMet,
  maxRankOf,
  spentPoints,
} from './requirement.js'
import type {
  NodeStatus,
  Result,
  SkillEdge,
  SkillNode,
  SkillTreeError,
  SkillTreeState,
} from './types.js'

export interface SkillTree<T = unknown> {
  /** The validated node list, in input order. */
  readonly nodes: ReadonlyArray<SkillNode<T>>
  /** Edges derived from `requires`, directed prerequisite → dependent. */
  readonly edges: ReadonlyArray<SkillEdge>
  /** Look up a node by id (`undefined` if it does not exist). */
  get(id: string): SkillNode<T> | undefined
  /** Derive the lifecycle status of a node for the given state. */
  status(id: string, state: SkillTreeState): NodeStatus
  /** Whether one more rank of the node can be acquired right now. */
  canAcquire(id: string, state: SkillTreeState): boolean
  /** Whether the node currently has at least one rank that can be refunded. */
  canRefund(id: string, state: SkillTreeState): boolean
  /** Acquire one rank. Validated — returns an error result when not allowed. */
  acquire(id: string, state: SkillTreeState): Result<SkillTreeState>
  /** Refund one rank, cascading refunds to dependents that lose their requirements. */
  refund(id: string, state: SkillTreeState): Result<SkillTreeState>
  /** Refund everything, returning every spent point. */
  reset(state: SkillTreeState): SkillTreeState
}

function err(error: SkillTreeError): Result<never> {
  return { ok: false, error }
}

function ok<T>(value: T): Result<T> {
  return { ok: true, value }
}

/**
 * Build an immutable skill tree engine from a list of nodes.
 *
 * Throws (at construction time) on:
 * - duplicate node ids,
 * - `requires` that point at a node id which does not exist (dangling reference),
 * - cyclic dependencies (the structure must be a DAG).
 */
export function createSkillTree<T = unknown>(nodes: SkillNode<T>[]): SkillTree<T> {
  const byId = new Map<string, SkillNode<T>>()
  for (const node of nodes) {
    if (byId.has(node.id)) {
      throw new Error(`createSkillTree: duplicate node id "${node.id}"`)
    }
    byId.set(node.id, node)
  }

  // Dangling reference check + edge derivation.
  const edges: SkillEdge[] = []
  const seenEdge = new Set<string>()
  const prereqs = new Map<string, Set<string>>() // node id → set of prerequisite ids
  for (const node of nodes) {
    const refs = new Set<string>()
    collectReferencedIds(node.requires, refs)
    prereqs.set(node.id, refs)
    for (const ref of refs) {
      if (!byId.has(ref)) {
        throw new Error(
          `createSkillTree: node "${node.id}" requires unknown node "${ref}" (dangling reference)`,
        )
      }
      const key = `${ref}->${node.id}`
      if (!seenEdge.has(key)) {
        seenEdge.add(key)
        edges.push({ from: ref, to: node.id })
      }
    }
  }

  // Cycle detection via DFS over the prerequisite graph.
  detectCycle(nodes, prereqs)

  const get = (id: string): SkillNode<T> | undefined => byId.get(id)

  const requirementMet = (node: SkillNode<T>, state: SkillTreeState): boolean => {
    const spent = spentPoints(nodes, state)
    return isRequirementMet(node.requires, (rid) => state.ranks[rid] ?? 0, spent)
  }

  const canAcquire = (id: string, state: SkillTreeState): boolean => {
    const node = byId.get(id)
    if (!node) return false
    const rank = state.ranks[id] ?? 0
    if (rank >= maxRankOf(node)) return false
    if (state.points < costOf(node)) return false
    return requirementMet(node, state)
  }

  const canRefund = (id: string, state: SkillTreeState): boolean => {
    const node = byId.get(id)
    if (!node) return false
    return (state.ranks[id] ?? 0) >= 1
  }

  const status = (id: string, state: SkillTreeState): NodeStatus => {
    const node = byId.get(id)
    if (!node) {
      throw new Error(`status: unknown node "${id}"`)
    }
    const rank = state.ranks[id] ?? 0
    const max = maxRankOf(node)
    if (rank >= max) return 'maxed'
    if (rank >= 1) return 'acquired'
    return canAcquire(id, state) ? 'available' : 'locked'
  }

  const acquire = (id: string, state: SkillTreeState): Result<SkillTreeState> => {
    const node = byId.get(id)
    if (!node) {
      return err({ code: 'UNKNOWN_NODE', message: `Unknown node "${id}"`, nodeId: id })
    }
    const rank = state.ranks[id] ?? 0
    if (rank >= maxRankOf(node)) {
      return err({ code: 'ALREADY_MAXED', message: `Node "${id}" is already at max rank`, nodeId: id })
    }
    if (!requirementMet(node, state)) {
      return err({
        code: 'REQUIREMENTS_NOT_MET',
        message: `Requirements for "${id}" are not met`,
        nodeId: id,
      })
    }
    if (state.points < costOf(node)) {
      return err({
        code: 'INSUFFICIENT_POINTS',
        message: `Not enough points to acquire "${id}"`,
        nodeId: id,
      })
    }
    return ok({
      ranks: { ...state.ranks, [id]: rank + 1 },
      points: state.points - costOf(node),
    })
  }

  const refund = (id: string, state: SkillTreeState): Result<SkillTreeState> => {
    const node = byId.get(id)
    if (!node) {
      return err({ code: 'UNKNOWN_NODE', message: `Unknown node "${id}"`, nodeId: id })
    }
    const rank = state.ranks[id] ?? 0
    if (rank < 1) {
      return err({ code: 'NOT_ACQUIRED', message: `Node "${id}" is not acquired`, nodeId: id })
    }

    const ranks = { ...state.ranks }
    let points = state.points

    // Refund one rank of the target.
    ranks[id] = rank - 1
    if (ranks[id] === 0) delete ranks[id]
    points += costOf(node)

    // Cascade: repeatedly refund any acquired node whose requirements are no
    // longer satisfied, until the state stabilises. Ranks only ever decrease,
    // so this fixpoint always terminates.
    let changed = true
    while (changed) {
      changed = false
      const spent = spentPoints(nodes, { ranks, points })
      for (const candidate of nodes) {
        const cRank = ranks[candidate.id] ?? 0
        if (cRank < 1) continue
        const met = isRequirementMet(
          candidate.requires,
          (rid) => ranks[rid] ?? 0,
          spent,
        )
        if (!met) {
          points += cRank * costOf(candidate)
          delete ranks[candidate.id]
          changed = true
        }
      }
    }

    return ok({ ranks, points })
  }

  const reset = (state: SkillTreeState): SkillTreeState => {
    return { ranks: {}, points: state.points + spentPoints(nodes, state) }
  }

  return {
    nodes,
    edges,
    get,
    status,
    canAcquire,
    canRefund,
    acquire,
    refund,
    reset,
  }
}

function detectCycle<T>(nodes: SkillNode<T>[], prereqs: Map<string, Set<string>>): void {
  const WHITE = 0
  const GRAY = 1
  const BLACK = 2
  const color = new Map<string, number>()
  for (const node of nodes) color.set(node.id, WHITE)

  const stack: string[] = []

  const visit = (id: string): void => {
    color.set(id, GRAY)
    stack.push(id)
    for (const dep of prereqs.get(id) ?? []) {
      const c = color.get(dep)
      if (c === GRAY) {
        const cycleStart = stack.indexOf(dep)
        const cycle = [...stack.slice(cycleStart), dep].join(' -> ')
        throw new Error(`createSkillTree: cycle detected (${cycle})`)
      }
      if (c === WHITE) visit(dep)
    }
    stack.pop()
    color.set(id, BLACK)
  }

  for (const node of nodes) {
    if (color.get(node.id) === WHITE) visit(node.id)
  }
}
