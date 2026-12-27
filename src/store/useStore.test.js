import { beforeEach, describe, expect, it } from 'vitest'
import useStore from './useStore.js'

const customAnimation = {
  id: 'custom-test-quartz',
  name: 'Quartz Nebula',
  slug: 'quartz-nebula-test',
  category: 'custom',
  tags: ['custom', 'nebula'],
  description: 'A custom test animation.',
  css: '@keyframes quartz-nebula { from { opacity: 0; } to { opacity: 1; } }',
  html: '<div class="quartz-nebula"></div>',
  js: null,
  browserSupport: { chrome: 43 },
  animatedProperties: ['opacity'],
  performanceScore: 8,
  complexityScore: 2,
}

beforeEach(() => {
  useStore.setState({
    customAnimations: [],
    favorites: [],
    compareList: [],
    history: [],
    viewCounts: {},
    copyEvents: [],
    downloadEvents: [],
    search: '',
    activeCategories: [],
    activeTags: [],
    activeBrowserFilter: {},
    activeTrigger: 'all',
    complexityRange: [1, 5],
    performanceRange: [1, 10],
    hasJs: false,
    sort: 'newest',
    customOrder: [],
  })
  useStore.getState().initFuse()
  useStore.getState().computeFiltered()
})

describe('store validation', () => {
  it('ignores unknown IDs in favorites and comparison state', () => {
    useStore.getState().toggleFavorite('missing-animation')
    useStore.getState().addToCompare('missing-animation')
    expect(useStore.getState().favorites).toEqual([])
    expect(useStore.getState().compareList).toEqual([])
  })

  it('rebuilds search after a valid custom animation is added', () => {
    useStore.getState().addCustomAnimation(customAnimation)
    useStore.getState().setSearch('Quartz Nebula')
    useStore.getState().computeFiltered()
    expect(useStore.getState().filtered.map(animation => animation.id)).toContain(customAnimation.id)
  })

  it('ignores an unsafe custom-property key or value', () => {
    const before = useStore.getState().customVars['--primary-color']
    useStore.getState().setCustomVar('--not-a-theme-token', 'red')
    useStore.getState().setCustomVar('--primary-color', 'red; } body { display:none')
    useStore.getState().setCustomVar('--animation-speed-multiplier', 'not-a-number')
    expect(useStore.getState().customVars['--primary-color']).toBe(before)
    expect(useStore.getState().customVars['--not-a-theme-token']).toBeUndefined()
  })
})
