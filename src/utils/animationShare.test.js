import { describe, expect, it } from 'vitest'
import { normalizeSharedSpeed, parseSharedAnimationState } from './animationShare.js'

const animation = {
  variants: [{ name: 'reverse' }, { name: 'alternate' }],
}

describe('animation share state', () => {
  it('restores a variant only when it belongs to the selected animation', () => {
    expect(parseSharedAnimationState(new URLSearchParams('variant=reverse'), animation).variant).toBe('reverse')
    expect(parseSharedAnimationState(new URLSearchParams('variant=missing'), animation).variant).toBeNull()
    expect(parseSharedAnimationState(new URLSearchParams('variant=reverse'), { variants: [] }).variant).toBeNull()
  })

  it('accepts playback speeds within the supported range at quarter-step increments', () => {
    for (const speed of ['0.25', '0.5', '1', '2.75', '4']) {
      expect(normalizeSharedSpeed(speed)).toBe(Number(speed))
    }
  })

  it('rejects invalid speeds and uses the default when a shared speed is absent', () => {
    for (const speed of ['0', '0.2', '4.25', '5', '-1', '1.1', 'NaN', 'Infinity', '']) {
      expect(normalizeSharedSpeed(speed)).toBeNull()
    }
    expect(parseSharedAnimationState(new URLSearchParams('variant=alternate'), animation))
      .toEqual({ variant: 'alternate', speed: null })
  })

  it('does not restore a variant from an unrelated or missing route model', () => {
    expect(parseSharedAnimationState(new URLSearchParams('variant=reverse&speed=2'), null))
      .toEqual({ variant: null, speed: 2 })
  })
})
