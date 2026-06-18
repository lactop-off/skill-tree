import type {
  NodeStatus,
  Result,
  SkillEdge,
  SkillNode,
  SkillTree,
  SkillTreeState,
} from '@skill-tree/core'
import { useCallback, useMemo, useRef, useState } from 'react'

export interface UseSkillTreeOptions<T> {
  /** The engine built with `createSkillTree`. */
  graph: SkillTree<T>
  /** Controlled state. When provided, the hook does not own the state. */
  value?: SkillTreeState
  /** Initial state for the uncontrolled mode. */
  defaultValue?: SkillTreeState
  /** Called whenever the state changes (controlled or uncontrolled). */
  onChange?: (next: SkillTreeState) => void
}

export interface UseSkillTreeReturn<T> {
  nodes: ReadonlyArray<SkillNode<T>>
  edges: ReadonlyArray<SkillEdge>
  /** Current state snapshot. */
  state: SkillTreeState
  /** Points still available to spend. */
  pointsLeft: number
  /** Status of a node under the current state. */
  status: (id: string) => NodeStatus
  canAcquire: (id: string) => boolean
  canRefund: (id: string) => boolean
  get: (id: string) => SkillNode<T> | undefined
  /** Acquire one rank. Returns the engine result; on success the state updates. */
  acquire: (id: string) => Result<SkillTreeState>
  /** Refund one rank (cascading). Returns the engine result; on success the state updates. */
  refund: (id: string) => Result<SkillTreeState>
  /** Refund everything. */
  reset: () => void
}

const EMPTY_STATE: SkillTreeState = { ranks: {}, points: 0 }

/**
 * Thin React binding over a `@skill-tree/core` engine. Supports both controlled
 * (`value` + `onChange`) and uncontrolled (`defaultValue`) usage. Persistence is
 * intentionally left to the caller via `value`/`onChange`.
 */
export function useSkillTree<T = unknown>(
  options: UseSkillTreeOptions<T>,
): UseSkillTreeReturn<T> {
  const { graph, value, defaultValue, onChange } = options
  const isControlled = value !== undefined

  const [internal, setInternal] = useState<SkillTreeState>(
    () => defaultValue ?? EMPTY_STATE,
  )

  const state = isControlled ? value : internal

  // Keep the latest state in a ref so the action callbacks can stay stable
  // while always operating on the freshest snapshot.
  const stateRef = useRef(state)
  stateRef.current = state

  const onChangeRef = useRef(onChange)
  onChangeRef.current = onChange

  const commit = useCallback(
    (next: SkillTreeState) => {
      if (!isControlled) setInternal(next)
      onChangeRef.current?.(next)
    },
    [isControlled],
  )

  const apply = useCallback(
    (op: (id: string, s: SkillTreeState) => Result<SkillTreeState>, id: string) => {
      const result = op(id, stateRef.current)
      if (result.ok) commit(result.value)
      return result
    },
    [commit],
  )

  const acquire = useCallback(
    (id: string) => apply(graph.acquire, id),
    [apply, graph],
  )
  const refund = useCallback((id: string) => apply(graph.refund, id), [apply, graph])
  const reset = useCallback(() => commit(graph.reset(stateRef.current)), [commit, graph])

  const status = useCallback((id: string) => graph.status(id, state), [graph, state])
  const canAcquire = useCallback((id: string) => graph.canAcquire(id, state), [graph, state])
  const canRefund = useCallback((id: string) => graph.canRefund(id, state), [graph, state])
  const get = useCallback((id: string) => graph.get(id), [graph])

  return useMemo(
    () => ({
      nodes: graph.nodes,
      edges: graph.edges,
      state,
      pointsLeft: state.points,
      status,
      canAcquire,
      canRefund,
      get,
      acquire,
      refund,
      reset,
    }),
    [graph, state, status, canAcquire, canRefund, get, acquire, refund, reset],
  )
}
