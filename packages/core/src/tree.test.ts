import { describe, expect, it } from 'vitest'
import { createSkillTree } from './tree.js'
import type { SkillNode, SkillTreeState } from './types.js'

const state = (ranks: Record<string, number> = {}, points = 0): SkillTreeState => ({
  ranks,
  points,
})

describe('construction & validation', () => {
  it('throws on duplicate node ids', () => {
    expect(() =>
      createSkillTree([{ id: 'a' }, { id: 'a' }]),
    ).toThrow(/duplicate node id "a"/)
  })

  it('throws on a dangling reference', () => {
    expect(() =>
      createSkillTree([{ id: 'a', requires: 'ghost' }]),
    ).toThrow(/unknown node "ghost"/)
  })

  it('throws on a dangling reference nested in all/any', () => {
    expect(() =>
      createSkillTree([
        { id: 'a' },
        { id: 'b', requires: { all: ['a', { any: ['ghost'] }] } },
      ]),
    ).toThrow(/dangling reference/)
  })

  it('throws on a direct cycle', () => {
    expect(() =>
      createSkillTree([
        { id: 'a', requires: 'b' },
        { id: 'b', requires: 'a' },
      ]),
    ).toThrow(/cycle detected/)
  })

  it('throws on an indirect cycle', () => {
    expect(() =>
      createSkillTree([
        { id: 'a', requires: 'c' },
        { id: 'b', requires: 'a' },
        { id: 'c', requires: 'b' },
      ]),
    ).toThrow(/cycle detected/)
  })

  it('throws on a self-cycle', () => {
    expect(() => createSkillTree([{ id: 'a', requires: 'a' }])).toThrow(/cycle detected/)
  })

  it('accepts a valid DAG where a node has multiple prerequisites', () => {
    expect(() =>
      createSkillTree([
        { id: 'a' },
        { id: 'b' },
        { id: 'c', requires: { all: ['a', 'b'] } },
      ]),
    ).not.toThrow()
  })
})

describe('edges', () => {
  it('derives directed prerequisite -> dependent edges from requires', () => {
    const tree = createSkillTree([
      { id: 'a' },
      { id: 'b' },
      { id: 'c', requires: { all: ['a', 'b'] } },
    ])
    expect(tree.edges).toEqual([
      { from: 'a', to: 'c' },
      { from: 'b', to: 'c' },
    ])
  })

  it('dedupes repeated references into a single edge', () => {
    const tree = createSkillTree([
      { id: 'a' },
      { id: 'b', requires: { any: ['a', { node: 'a', rank: 1 }] } },
    ])
    expect(tree.edges).toEqual([{ from: 'a', to: 'b' }])
  })

  it('produces no edge for a points-only requirement', () => {
    const tree = createSkillTree([{ id: 'a', requires: { points: 3 } }])
    expect(tree.edges).toEqual([])
  })
})

describe('status', () => {
  const tree = createSkillTree([
    { id: 'root' },
    { id: 'child', requires: 'root' },
    { id: 'multi', maxRank: 3 },
  ])

  it('reports available for an affordable root with no prerequisites', () => {
    expect(tree.status('root', state({}, 5))).toBe('available')
  })

  it('reports locked when prerequisites are unmet', () => {
    expect(tree.status('child', state({}, 5))).toBe('locked')
  })

  it('reports locked when the requirement is met but points are insufficient', () => {
    expect(tree.status('root', state({}, 0))).toBe('locked')
  })

  it('reports acquired between rank 1 and maxRank', () => {
    expect(tree.status('multi', state({ multi: 1 }, 5))).toBe('acquired')
  })

  it('reports maxed at maxRank', () => {
    expect(tree.status('multi', state({ multi: 3 }, 5))).toBe('maxed')
    expect(tree.status('root', state({ root: 1 }, 5))).toBe('maxed')
  })

  it('throws for an unknown node', () => {
    expect(() => tree.status('ghost', state())).toThrow(/unknown node/)
  })
})

describe('acquire & point accounting', () => {
  it('acquires an available node and subtracts its cost', () => {
    const tree = createSkillTree([{ id: 'a', cost: 3 }])
    const res = tree.acquire('a', state({}, 5))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.ranks).toEqual({ a: 1 })
      expect(res.value.points).toBe(2)
    }
  })

  it('defaults cost to 1', () => {
    const tree = createSkillTree([{ id: 'a' }])
    const res = tree.acquire('a', state({}, 1))
    expect(res.ok && res.value.points).toBe(0)
  })

  it('rejects acquiring an unknown node', () => {
    const tree = createSkillTree([{ id: 'a' }])
    const res = tree.acquire('ghost', state({}, 9))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('UNKNOWN_NODE')
  })

  it('rejects when requirements are not met', () => {
    const tree = createSkillTree([{ id: 'a' }, { id: 'b', requires: 'a' }])
    const res = tree.acquire('b', state({}, 9))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('REQUIREMENTS_NOT_MET')
  })

  it('rejects when points are insufficient', () => {
    const tree = createSkillTree([{ id: 'a', cost: 5 }])
    const res = tree.acquire('a', state({}, 4))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('INSUFFICIENT_POINTS')
  })

  it('rejects acquiring past maxRank', () => {
    const tree = createSkillTree([{ id: 'a', maxRank: 1 }])
    const res = tree.acquire('a', state({ a: 1 }, 9))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('ALREADY_MAXED')
  })

  it('does not mutate the input state', () => {
    const tree = createSkillTree([{ id: 'a' }])
    const input = state({}, 5)
    tree.acquire('a', input)
    expect(input).toEqual({ ranks: {}, points: 5 })
  })
})

describe('multi-rank nodes', () => {
  const tree = createSkillTree([{ id: 'a', maxRank: 3, cost: 2 }])

  it('can be acquired repeatedly up to maxRank', () => {
    let s = state({}, 10)
    for (const expectedRank of [1, 2, 3]) {
      const res = tree.acquire('a', s)
      expect(res.ok).toBe(true)
      if (res.ok) {
        s = res.value
        expect(s.ranks.a).toBe(expectedRank)
      }
    }
    expect(s.points).toBe(4)
    expect(tree.acquire('a', s).ok).toBe(false)
  })
})

describe('requirement evaluation (AND / OR / rank / points)', () => {
  it('handles { node, rank } against multi-rank prerequisites', () => {
    const tree = createSkillTree([
      { id: 'a', maxRank: 3 },
      { id: 'b', requires: { node: 'a', rank: 2 } },
    ])
    expect(tree.canAcquire('b', state({ a: 1 }, 9))).toBe(false)
    expect(tree.canAcquire('b', state({ a: 2 }, 9))).toBe(true)
  })

  it('handles nested all/any combinations', () => {
    const tree = createSkillTree([
      { id: 'a' },
      { id: 'b' },
      { id: 'c' },
      { id: 'd', requires: { all: ['a', { any: ['b', 'c'] }] } },
    ])
    expect(tree.canAcquire('d', state({ a: 1 }, 9))).toBe(false)
    expect(tree.canAcquire('d', state({ a: 1, b: 1 }, 9))).toBe(true)
    expect(tree.canAcquire('d', state({ a: 1, c: 1 }, 9))).toBe(true)
    expect(tree.canAcquire('d', state({ b: 1, c: 1 }, 9))).toBe(false)
  })

  it('handles a { points } threshold based on cumulative spent points', () => {
    const tree = createSkillTree([
      { id: 'a', cost: 2 },
      { id: 'b', cost: 2 },
      { id: 'gate', requires: { points: 4 } },
    ])
    // Only 2 points spent so far -> gate locked.
    expect(tree.canAcquire('gate', state({ a: 1 }, 9))).toBe(false)
    // 4 points spent -> gate unlocks.
    expect(tree.canAcquire('gate', state({ a: 1, b: 1 }, 9))).toBe(true)
  })
})

describe('refund with cascade', () => {
  it('refunds a single rank and returns its cost', () => {
    const tree = createSkillTree([{ id: 'a', cost: 3, maxRank: 2 }])
    const res = tree.refund('a', state({ a: 2 }, 1))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.ranks.a).toBe(1)
      expect(res.value.points).toBe(4)
    }
  })

  it('rejects refunding a node that is not acquired', () => {
    const tree = createSkillTree([{ id: 'a' }])
    const res = tree.refund('a', state({}, 0))
    expect(res.ok).toBe(false)
    if (!res.ok) expect(res.error.code).toBe('NOT_ACQUIRED')
  })

  it('cascades to a direct dependent', () => {
    const tree = createSkillTree([
      { id: 'a' },
      { id: 'b', requires: 'a' },
    ])
    // Both acquired (2 points spent), 0 left.
    const res = tree.refund('a', state({ a: 1, b: 1 }, 0))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.ranks).toEqual({})
      expect(res.value.points).toBe(2) // both refunded
    }
  })

  it('cascades transitively through a chain', () => {
    const tree = createSkillTree([
      { id: 'a' },
      { id: 'b', requires: 'a' },
      { id: 'c', requires: 'b' },
    ])
    const res = tree.refund('a', state({ a: 1, b: 1, c: 1 }, 0))
    expect(res.ok && res.value.ranks).toEqual({})
    expect(res.ok && res.value.points).toBe(3)
  })

  it('does not cascade dependents whose OR requirement is still satisfied', () => {
    const tree = createSkillTree([
      { id: 'a' },
      { id: 'b' },
      { id: 'c', requires: { any: ['a', 'b'] } },
    ])
    // c depends on a OR b; refunding a leaves b to satisfy c.
    const res = tree.refund('a', state({ a: 1, b: 1, c: 1 }, 0))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.ranks).toEqual({ b: 1, c: 1 })
      expect(res.value.points).toBe(1) // only a refunded
    }
  })

  it('cascades a dependent that loses a { node, rank } requirement on a partial refund', () => {
    const tree = createSkillTree([
      { id: 'a', maxRank: 3 },
      { id: 'b', requires: { node: 'a', rank: 2 } },
    ])
    // a at rank 2, b acquired. Refund one rank of a -> a rank 1 -> b breaks.
    const res = tree.refund('a', state({ a: 2, b: 1 }, 0))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.ranks).toEqual({ a: 1 })
      expect(res.value.points).toBe(2) // 1 rank of a + 1 of b
    }
  })

  it('cascades a dependent that falls below a { points } threshold', () => {
    const tree = createSkillTree([
      { id: 'a', cost: 2 },
      { id: 'b', cost: 2 },
      { id: 'gate', requires: { points: 4 } },
    ])
    // a, b, gate acquired -> spent 5 (2+2+1). Refund b -> spent drops below 4 -> gate cascades.
    const res = tree.refund('b', state({ a: 1, b: 1, gate: 1 }, 0))
    expect(res.ok).toBe(true)
    if (res.ok) {
      expect(res.value.ranks).toEqual({ a: 1 })
      expect(res.value.points).toBe(3) // b (2) + gate (1)
    }
  })
})

describe('reset', () => {
  it('clears ranks and refunds all spent points', () => {
    const tree = createSkillTree([
      { id: 'a', cost: 2 },
      { id: 'b', cost: 3, maxRank: 2 },
    ])
    const res = tree.reset(state({ a: 1, b: 2 }, 1))
    expect(res.ranks).toEqual({})
    expect(res.points).toBe(1 + 2 + 6)
  })
})

describe('end-to-end scenario', () => {
  const nodes: SkillNode<{ title: string }>[] = [
    { id: 'start', data: { title: 'Start' } },
    { id: 'atk', requires: 'start', maxRank: 3, cost: 1, data: { title: 'Attack' } },
    { id: 'def', requires: 'start', data: { title: 'Defense' } },
    { id: 'ult', requires: { all: ['atk', 'def', { points: 4 }] }, cost: 2, data: { title: 'Ultimate' } },
  ]
  const tree = createSkillTree(nodes)

  it('plays through acquire -> gate -> refund cascade', () => {
    let s: SkillTreeState = { ranks: {}, points: 6 }
    const step = (id: string) => {
      const r = tree.acquire(id, s)
      expect(r.ok).toBe(true)
      if (r.ok) s = r.value
    }
    step('start') // spent 1
    step('atk') // spent 2
    step('atk') // spent 3
    step('def') // spent 4 -> points gate satisfied
    expect(tree.canAcquire('ult', s)).toBe(true)
    step('ult') // spent 6
    expect(s.points).toBe(0)
    expect(tree.status('ult', s)).toBe('maxed')

    // Refund start -> everything downstream cascades away.
    const reset = tree.refund('start', s)
    expect(reset.ok && reset.value.ranks).toEqual({})
    expect(reset.ok && reset.value.points).toBe(6)
  })
})
