import type { Requirement, SkillNode, SkillTreeState } from './types.js'

/** Collect every node id referenced anywhere inside a requirement expression. */
export function collectReferencedIds(req: Requirement | undefined, out: Set<string>): void {
  if (req === undefined) return
  if (typeof req === 'string') {
    out.add(req)
    return
  }
  if ('all' in req) {
    for (const sub of req.all) collectReferencedIds(sub, out)
    return
  }
  if ('any' in req) {
    for (const sub of req.any) collectReferencedIds(sub, out)
    return
  }
  if ('node' in req) {
    out.add(req.node)
    return
  }
  // { points } references no node.
}

/** The cumulative points spent given the current ranks. */
export function spentPoints<T>(nodes: ReadonlyArray<SkillNode<T>>, state: SkillTreeState): number {
  let spent = 0
  for (const node of nodes) {
    const rank = state.ranks[node.id] ?? 0
    if (rank > 0) spent += rank * costOf(node)
  }
  return spent
}

/** Points required to acquire one rank of a node. */
export function costOf<T>(node: SkillNode<T>): number {
  return node.cost ?? 1
}

/** Maximum rank for a node. */
export function maxRankOf<T>(node: SkillNode<T>): number {
  return node.maxRank ?? 1
}

/**
 * Recursively evaluate a requirement expression against a state.
 * `getRank` resolves the current rank of a node id; `spent` is the cumulative
 * points spent (precomputed once per evaluation for the `{ points }` form).
 */
export function isRequirementMet(
  req: Requirement | undefined,
  getRank: (id: string) => number,
  spent: number,
): boolean {
  if (req === undefined) return true
  if (typeof req === 'string') {
    return getRank(req) >= 1
  }
  if ('all' in req) {
    return req.all.every((sub) => isRequirementMet(sub, getRank, spent))
  }
  if ('any' in req) {
    return req.any.some((sub) => isRequirementMet(sub, getRank, spent))
  }
  if ('node' in req) {
    return getRank(req.node) >= req.rank
  }
  return spent >= req.points
}
