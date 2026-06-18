/**
 * A prerequisite expression. Requirements compose recursively so that a single
 * node can depend on an arbitrary boolean combination of other nodes, ranks and
 * point thresholds — this is what makes the structure a graph (DAG) rather than
 * a `children` tree.
 */
export type Requirement =
  /** A single prerequisite node id (that node must be `acquired` or higher). */
  | string
  /** AND — every nested requirement must be satisfied. */
  | { all: Requirement[] }
  /** OR — at least one nested requirement must be satisfied. */
  | { any: Requirement[] }
  /** The referenced node must be at least the given rank. */
  | { node: string; rank: number }
  /** The cumulative points spent in the tree must be at least the threshold. */
  | { points: number }

/**
 * A node in the skill graph. Headless: any rendering / labelling payload lives
 * in `data` and is never interpreted by the engine.
 */
export interface SkillNode<T = unknown> {
  id: string
  /** Prerequisite expression. Omit for a root node (no prerequisites). */
  requires?: Requirement
  /** Points required to acquire one rank. Defaults to `1`. */
  cost?: number
  /** Maximum rank for multi-rank nodes. `1` means a simple on/off node. Defaults to `1`. */
  maxRank?: number
  /** Arbitrary user payload (title, icon, x/y coordinates, ...). */
  data?: T
}

/**
 * Per-node lifecycle status, derived from a {@link SkillTreeState}.
 *
 * - `locked`    — prerequisites unmet or not enough points.
 * - `available` — acquirable right now (prerequisites met and points suffice).
 * - `acquired`  — owned, with `1 <= rank < maxRank`.
 * - `maxed`     — owned at the maximum rank.
 */
export type NodeStatus = 'locked' | 'available' | 'acquired' | 'maxed'

/** Immutable snapshot of player progress. */
export interface SkillTreeState {
  /** Node id → current rank. `0` (or absent) means not acquired. */
  ranks: Record<string, number>
  /** Points still available to spend. */
  points: number
}

/** A directed edge from a prerequisite node (`from`) to a dependent node (`to`). */
export interface SkillEdge {
  from: string
  to: string
}

/** Discriminated result type returned by mutating operations. */
export type Result<T, E = SkillTreeError> =
  | { ok: true; value: T }
  | { ok: false; error: E }

/** Error codes produced by the engine. */
export type SkillTreeErrorCode =
  | 'UNKNOWN_NODE'
  | 'REQUIREMENTS_NOT_MET'
  | 'INSUFFICIENT_POINTS'
  | 'ALREADY_MAXED'
  | 'NOT_ACQUIRED'

export interface SkillTreeError {
  code: SkillTreeErrorCode
  message: string
  /** The node id the operation targeted, when applicable. */
  nodeId?: string
}
