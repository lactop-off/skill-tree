import { createSkillTree } from '@skill-tree/core'
import { describe, expect, it } from 'vitest'
import { layeredLayout } from './layout.js'

describe('layeredLayout', () => {
  it('places dependents in strictly later layers than prerequisites', () => {
    const graph = createSkillTree([
      { id: 'a' },
      { id: 'b', requires: 'a' },
      { id: 'c', requires: { all: ['a', 'b'] } },
    ])
    const { position } = layeredLayout(graph, { layerGap: 100, padding: 0 })
    const a = position('a')!
    const b = position('b')!
    const c = position('c')!
    // Longest path: a=0, b=1, c=2 (c depends on b which depends on a).
    expect(a.x).toBe(0)
    expect(b.x).toBe(100)
    expect(c.x).toBe(200)
  })

  it('honours explicit data.x/data.y when every node provides them', () => {
    const graph = createSkillTree([
      { id: 'a', data: { x: 10, y: 20 } },
      { id: 'b', requires: 'a', data: { x: 200, y: 50 } },
    ])
    const { position } = layeredLayout(graph)
    expect(position('a')).toEqual({ x: 10, y: 20 })
    expect(position('b')).toEqual({ x: 200, y: 50 })
  })

  it('supports vertical direction', () => {
    const graph = createSkillTree([{ id: 'a' }, { id: 'b', requires: 'a' }])
    const { position } = layeredLayout(graph, {
      direction: 'vertical',
      layerGap: 80,
      padding: 0,
    })
    expect(position('a')!.y).toBe(0)
    expect(position('b')!.y).toBe(80)
  })
})
