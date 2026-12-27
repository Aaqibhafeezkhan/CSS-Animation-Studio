import { describe, expect, it } from 'vitest'
import { normalizeCompareSlugs, resolveCompareSlugs } from './compareShare.js'

const animations = [
  { id: '1', slug: 'fade-in' },
  { id: '2', slug: 'bounce' },
]

describe('compare share links', () => {
  it('deduplicates, validates and caps shared slugs at four', () => {
    expect(normalizeCompareSlugs([' fade-in ', 'fade-in', '../bad', 'bounce', 'x', 'y', 'z']))
      .toEqual(['fade-in', 'bounce', 'x', 'y'])
  })

  it('resolves existing slugs and ignores removed animations', () => {
    const result = resolveCompareSlugs('fade-in,removed,bounce,fade-in', animations)
    expect(result.animations.map(animation => animation.slug)).toEqual(['fade-in', 'bounce'])
    expect(result.unavailableCount).toBe(1)
  })
})
