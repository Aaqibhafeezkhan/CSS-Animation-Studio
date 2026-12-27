import { describe, expect, it } from 'vitest'
import { decodeSharedPlaylist, encodeSharedPlaylist } from './playlistShare.js'

const animations = [
  { id: '1', slug: 'fade-in', name: 'Fade In' },
  { id: '2', slug: 'bounce', name: 'Bounce' },
]

describe('playlist sharing', () => {
  it('round-trips Unicode names and slug lists', () => {
    const encoded = encodeSharedPlaylist({ name: '早晨 ✨ Café', items: ['fade-in', 'bounce'] })
    const result = decodeSharedPlaylist(encoded, animations)
    expect(result.name).toBe('早晨 ✨ Café')
    expect(result.animations.map(animation => animation.slug)).toEqual(['fade-in', 'bounce'])
    expect(result.unavailableCount).toBe(0)
  })

  it('deduplicates slugs and reports animations removed from the library', () => {
    const encoded = encodeSharedPlaylist({ name: 'Morning', items: ['fade-in', 'removed', 'fade-in'] })
    const result = decodeSharedPlaylist(encoded, animations)
    expect(result.animations.map(animation => animation.slug)).toEqual(['fade-in'])
    expect(result.unavailableCount).toBe(1)
  })

  it('rejects malformed, unsupported and oversized payloads', () => {
    expect(() => decodeSharedPlaylist('not-base64', animations)).toThrow()
    const invalid = btoa(JSON.stringify({ version: 2, name: 'Old', items: [] }))
    expect(() => decodeSharedPlaylist(invalid, animations)).toThrow()
    expect(() => decodeSharedPlaylist('a'.repeat(16385), animations)).toThrow()
  })

  it('rejects invalid item arrays and playlist names while encoding', () => {
    expect(() => encodeSharedPlaylist({ name: '   ', items: [] })).toThrow()
    expect(() => encodeSharedPlaylist({ name: 'Morning', items: 'fade-in' })).toThrow()
  })
})
