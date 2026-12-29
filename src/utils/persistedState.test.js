import { describe, expect, it } from 'vitest'
import { DEFAULT_CUSTOM_VARS, isValidCustomVar, normalizePersistedState } from './persistedState.js'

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

describe('--global-easing validation', () => {
  it('accepts valid cubic-bezier curves including the 0 and 1 X boundaries', () => {
    for (const value of [
      'cubic-bezier(0, 0, 1, 1)',
      'cubic-bezier(0.4, 0, 0.2, 1)',
      'cubic-bezier(0, 0, 0, 1)',
      'cubic-bezier(1, 1, 1, 0)',
      'cubic-bezier(.25, .1, .25, 1)',
      'cubic-bezier(0.175, 0.885, 0.32, 1.275)',
      'CUBIC-BEZIER(0.25, 0.1, 0.25, 1)',
      'cubic-bezier(1e-1, 0, 5e-1, 1)',
      'cubic-bezier(5E-1, -2e-1, .5, 1.5e+0)',
      'cubic-bezier(0., 0, .5, 1)',
    ]) {
      expect(isValidCustomVar('--global-easing', value), value).toBe(true)
    }
  })

  it('accepts finite Y coordinates outside 0..1', () => {
    for (const value of [
      'cubic-bezier(0.34, 1.56, 0.64, 1)',
      'cubic-bezier(0.68, -0.55, 0.27, 1.55)',
      'cubic-bezier(0, -10, 1, 10)',
      'cubic-bezier(0.5, 999.5, 0.5, -0.001)',
    ]) {
      expect(isValidCustomVar('--global-easing', value), value).toBe(true)
    }
  })

  it('rejects X coordinates outside 0..1', () => {
    for (const value of [
      'cubic-bezier(-0.2, 0.4, 1.5, 0.8)',
      'cubic-bezier(-0.01, 0, 0.5, 1)',
      'cubic-bezier(1.01, 0, 0.5, 1)',
      'cubic-bezier(0.5, 0, -0.01, 1)',
      'cubic-bezier(0.5, 1, 1.01, 0)',
      'cubic-bezier(2, 0, 0.5, 1)',
      'cubic-bezier(0.5, 0, 5, 1)',
      'cubic-bezier(-1e-1, 0, 0.5, 1)',
      'cubic-bezier(0.5, 0, 1.01e0, 1)',
    ]) {
      expect(isValidCustomVar('--global-easing', value), value).toBe(false)
    }
  })

  it('rejects malformed or non-finite coordinate values', () => {
    for (const value of [
      'cubic-bezier(0.4, 0, 0.2)',
      'cubic-bezier(0.4, 0, 0.2, 1, 2)',
      'cubic-bezier(0.4, 0, 0.2, 1',
      'cubic-bezier 0.4, 0, 0.2, 1)',
      'cubic-bezier(NaN, 0, 0.5, 1)',
      'cubic-bezier(0.4, Infinity, 0.5, 1)',
      'cubic-bezier(0.4, 0, 0.5, -Infinity)',
      'cubic-bezier(1e2, 0, 0.5, 1)',
      'cubic-bezier(1e999, 0, 0.5, 1)',
      'cubic-bezier(0.4., 0, 0.2, 1)',
      'cubic-bezier(0.4; 0; 0.2; 1)',
      'cubic-bezier(0.4, 0, 0.2, 1); color: red',
      `cubic-bezier(${'9'.repeat(400)}, 0, 0.5, 1)`,
      '',
    ]) {
      expect(isValidCustomVar('--global-easing', value), value).toBe(false)
    }
    for (const value of [null, undefined, 1, {}, []]) {
      expect(isValidCustomVar('--global-easing', value)).toBe(false)
    }
    expect(isValidCustomVar('--global-easing', 'linear')).toBe(true)
    expect(isValidCustomVar('--global-easing', 'steps(4, end)')).toBe(true)
    expect(isValidCustomVar('--global-easing', 'steps(0)')).toBe(true)
  })

  it('falls back to the default when a persisted global easing is invalid', () => {
    const invalid = normalizePersistedState({
      customVars: {
        '--global-easing': 'cubic-bezier(-0.2, 0.4, 1.5, 0.8)',
        '--primary-color': 'hsl(10, 80%, 50%)',
      },
      savedPresets: [{ name: 'Bad easing', vars: { '--global-easing': 'cubic-bezier(0.4, 0, 1.5, 1)' } }],
    })
    expect(invalid.customVars['--global-easing']).toBe(DEFAULT_CUSTOM_VARS['--global-easing'])
    expect(invalid.customVars['--primary-color']).toBe('hsl(10, 80%, 50%)')
    expect(invalid.savedPresets[0].vars['--global-easing']).toBe(DEFAULT_CUSTOM_VARS['--global-easing'])
  })

  it('keeps valid persisted global easing values, including Y overshoot', () => {
    for (const value of ['cubic-bezier(0, -0.5, 1, 1.5)', 'ease-in-out', 'steps(3)']) {
      const state = normalizePersistedState({ customVars: { '--global-easing': value } })
      expect(state.customVars['--global-easing']).toBe(value)
    }
  })
})
