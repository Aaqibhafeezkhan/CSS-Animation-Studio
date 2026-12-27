import { describe, expect, it } from 'vitest'
import { normalizePersistedState } from './persistedState.js'

describe('normalizePersistedState', () => {
  it('drops unknown animation references and deduplicates saved collections', () => {
    const state = normalizePersistedState({
      favorites: ['hover-scale-up', 'missing', 'hover-scale-up'],
      compareList: ['hover-scale-up', 'missing', 'hover-scale-up'],
      playlists: [{ id: 'p1', name: '  Morning  ', items: ['hover-scale-up', 'missing', 'hover-scale-up'] }],
    })
    expect(state.favorites).toEqual(['hover-scale-up'])
    expect(state.compareList).toEqual(['hover-scale-up'])
    expect(state.playlists[0]).toMatchObject({ name: 'Morning', items: ['hover-scale-up'] })
  })

  it('normalizes malformed values and rejects unsafe theme tokens', () => {
    const state = normalizePersistedState({
      theme: 'neon',
      customVars: { '--primary-color': 'red; } body { display:none', '--unknown': 'red', '--accent-color': 'url(javascript:alert(1))' },
      fontSizeBase: 999,
      previewQuality: 'ultra',
      defaultSpeed: -5,
      savedPresets: [{ name: 'Unsafe', vars: { '--primary-color': 'red; color:blue' } }],
    })
    expect(state.theme).toBe('dark')
    expect(state.customVars['--primary-color']).toBe('hsl(251, 100%, 69%)')
    expect(state.customVars['--unknown']).toBeUndefined()
    expect(state.customVars['--animation-speed-multiplier']).toBe('1')
    expect(state.fontSizeBase).toBe(20)
    expect(state.previewQuality).toBe('high')
    expect(state.defaultSpeed).toBe(0.25)
    expect(state.savedPresets[0].vars['--primary-color']).toBe('hsl(251, 100%, 69%)')
  })

  it('returns a usable default state for malformed stored values', () => {
    const state = normalizePersistedState(null)
    expect(state.customAnimations).toEqual([])
    expect(state.playlists).toEqual([])
    expect(state.theme).toBe('dark')
    expect(state.customVars['--surface-color']).toBe('hsl(235, 22%, 11%)')
  })
})
