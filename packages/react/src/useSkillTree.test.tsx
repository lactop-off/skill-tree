import { createSkillTree } from '@skill-tree/core'
import type { SkillTreeState } from '@skill-tree/core'
import { act, renderHook } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { useSkillTree } from './useSkillTree.js'

const graph = createSkillTree([
  { id: 'a' },
  { id: 'b', requires: 'a' },
])

describe('useSkillTree (uncontrolled)', () => {
  it('starts from defaultValue and exposes derived data', () => {
    const { result } = renderHook(() =>
      useSkillTree({ graph, defaultValue: { ranks: {}, points: 3 } }),
    )
    expect(result.current.pointsLeft).toBe(3)
    expect(result.current.status('a')).toBe('available')
    expect(result.current.status('b')).toBe('locked')
    expect(result.current.edges).toEqual([{ from: 'a', to: 'b' }])
  })

  it('acquires and updates internal state, firing onChange', () => {
    const onChange = vi.fn()
    const { result } = renderHook(() =>
      useSkillTree({ graph, defaultValue: { ranks: {}, points: 3 }, onChange }),
    )

    act(() => {
      const res = result.current.acquire('a')
      expect(res.ok).toBe(true)
    })

    expect(result.current.pointsLeft).toBe(2)
    expect(result.current.status('a')).toBe('maxed')
    expect(result.current.status('b')).toBe('available')
    expect(onChange).toHaveBeenCalledWith({ ranks: { a: 1 }, points: 2 })
  })

  it('returns an error result without mutating state on invalid acquire', () => {
    const { result } = renderHook(() =>
      useSkillTree({ graph, defaultValue: { ranks: {}, points: 3 } }),
    )
    act(() => {
      const res = result.current.acquire('b') // requirements not met
      expect(res.ok).toBe(false)
    })
    expect(result.current.pointsLeft).toBe(3)
  })

  it('refund cascades and reset restores points', () => {
    const { result } = renderHook(() =>
      useSkillTree({ graph, defaultValue: { ranks: {}, points: 3 } }),
    )
    act(() => void result.current.acquire('a'))
    act(() => void result.current.acquire('b'))
    expect(result.current.pointsLeft).toBe(1)

    act(() => void result.current.refund('a'))
    // a refunded -> b cascades.
    expect(result.current.state.ranks).toEqual({})
    expect(result.current.pointsLeft).toBe(3)
  })
})

describe('useSkillTree (controlled)', () => {
  it('does not own state; defers to value/onChange', () => {
    const { result } = renderHook(() => {
      const [value, setValue] = useState<SkillTreeState>({ ranks: {}, points: 5 })
      const tree = useSkillTree({ graph, value, onChange: setValue })
      return { tree, value }
    })

    expect(result.current.tree.pointsLeft).toBe(5)
    act(() => void result.current.tree.acquire('a'))
    expect(result.current.value).toEqual({ ranks: { a: 1 }, points: 4 })
    expect(result.current.tree.pointsLeft).toBe(4)
  })
})
