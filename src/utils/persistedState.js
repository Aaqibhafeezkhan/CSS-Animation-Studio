import ALL_ANIMATIONS from '../animations/index.js'

export const DEFAULT_CUSTOM_VARS = {
  '--primary-color': 'hsl(251, 100%, 69%)',
  '--secondary-color': 'hsl(330, 100%, 71%)',
  '--accent-color': 'hsl(170, 80%, 50%)',
  '--surface-color': 'hsl(235, 22%, 11%)',
  '--text-color': 'hsl(220, 20%, 95%)',
  '--border-radius-base': '10px',
  '--animation-speed-multiplier': '1',
  '--shadow-intensity': '0.6',
  '--blur-amount': '10px',
  '--global-easing': 'cubic-bezier(0.4, 0, 0.2, 1)',
}

const VALID_SORTS = new Set(['newest', 'oldest', 'name-az', 'name-za', 'performance', 'complexity'])
const VALID_LAYOUTS = new Set(['comfortable', 'compact', 'list'])
const VALID_QUALITIES = new Set(['high', 'medium', 'low'])
const VALID_THEMES = new Set(['dark', 'light'])

function uniqueValidIds(values, validIds, limit = Infinity) {
  if (!Array.isArray(values)) return []
  return [...new Set(values.filter(value => typeof value === 'string' && validIds.has(value)))].slice(0, limit)
}

function isSafeCssScalar(value) {
  return typeof value === 'string' && value.length <= 120 &&
    !/[;{}<>\u0000-\u001f]/.test(value) &&
    !/(?:url\s*\(|expression\s*\(|javascript\s*:|@import)/i.test(value)
}

const CUBIC_BEZIER_RE = /^cubic-bezier\(\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*,\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*\)$/i

function isValidCubicBezier(value) {
  const match = CUBIC_BEZIER_RE.exec(value)
  if (!match) return false
  const [x1, y1, x2, y2] = match.slice(1).map(Number)
  if (![x1, y1, x2, y2].every(Number.isFinite)) return false
  // CSS requires both X coordinates within 0..1; Y coordinates may be any
  // finite value (for example overshoot curves like cubic-bezier(0.34, 1.56, 0.64, 1)).
  return x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1
}

export function isValidCustomVar(key, value) {
  if (!Object.prototype.hasOwnProperty.call(DEFAULT_CUSTOM_VARS, key) || !isSafeCssScalar(value)) return false
  if (['--primary-color', '--secondary-color', '--accent-color', '--surface-color', '--text-color'].includes(key)) {
    return /^#[\da-f]{3,8}$/i.test(value) ||
      /^[a-z]{1,24}$/i.test(value) ||
      /^(?:rgb|hsl)a?\([\d\s.,%+\-/]+\)$/i.test(value) ||
      /^var\(\s*--[a-z][a-z0-9-]{0,63}\s*\)$/i.test(value)
  }
  if (key === '--animation-speed-multiplier') {
    const number = Number(value)
    return Number.isFinite(number) && number > 0 && number <= 5
  }
  if (key === '--shadow-intensity') {
    const number = Number(value)
    return Number.isFinite(number) && number >= 0 && number <= 1.5
  }
  if (key === '--border-radius-base' || key === '--blur-amount') {
    return value === '0' || /^(?:\d+(?:\.\d+)?|\.\d+)(?:px|rem|em)$/i.test(value)
  }
  if (key === '--global-easing') {
    return ['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out'].includes(value) ||
      isValidCubicBezier(value) ||
      /^steps\(\s*\d+\s*(?:,\s*(?:start|end))?\s*\)$/i.test(value)
  }
  return false
}

function normalizeCustomVars(value, defaults = DEFAULT_CUSTOM_VARS) {
  const normalized = { ...defaults }
  if (!value || typeof value !== 'object' || Array.isArray(value)) return normalized
  Object.entries(value).forEach(([key, raw]) => {
    if (isValidCustomVar(key, raw)) {
      normalized[key] = raw.trim()
    }
  })
  return normalized
}

export function normalizePersistedState(persistedState) {
  const source = persistedState && typeof persistedState === 'object' && !Array.isArray(persistedState)
    ? persistedState
    : {}
  const customAnimations = []
  const customIds = new Set(ALL_ANIMATIONS.map(animation => animation.id))
  const customSlugs = new Set(ALL_ANIMATIONS.map(animation => animation.slug))
  for (const animation of (Array.isArray(source.customAnimations) ? source.customAnimations : []).slice(0, 200)) {
    if (!animation || typeof animation !== 'object' ||
        typeof animation.id !== 'string' || !animation.id ||
        typeof animation.name !== 'string' || !animation.name.trim() ||
        typeof animation.slug !== 'string' || !animation.slug ||
        typeof animation.css !== 'string' || animation.css.length > 65536 ||
        typeof animation.html !== 'string' || animation.html.length > 16384 ||
        customIds.has(animation.id) || customSlugs.has(animation.slug)) continue

    customIds.add(animation.id)
    customSlugs.add(animation.slug)
    customAnimations.push({
      ...animation,
      name: animation.name.trim().slice(0, 80),
      slug: animation.slug.slice(0, 120),
      tags: Array.isArray(animation.tags) ? animation.tags.filter(tag => typeof tag === 'string').slice(0, 50) : [],
      animatedProperties: Array.isArray(animation.animatedProperties)
        ? animation.animatedProperties.filter(property => typeof property === 'string').slice(0, 50)
        : [],
      browserSupport: animation.browserSupport && typeof animation.browserSupport === 'object' && !Array.isArray(animation.browserSupport)
        ? Object.fromEntries(Object.entries(animation.browserSupport)
            .filter(([browser, version]) =>
              ['chrome', 'firefox', 'safari', 'edge', 'opera'].includes(browser.toLowerCase()) &&
              Number.isFinite(version) && version >= 0
            ))
        : {},
      performanceScore: Number.isFinite(animation.performanceScore)
        ? Math.min(10, Math.max(1, animation.performanceScore))
        : 5,
      complexityScore: Number.isFinite(animation.complexityScore)
        ? Math.min(5, Math.max(1, animation.complexityScore))
        : 3,
    })
  }
  const validIds = new Set([...ALL_ANIMATIONS, ...customAnimations].map(animation => animation.id))
  const normalizeTimestamp = value => {
    const date = typeof value === 'string' || typeof value === 'number' ? new Date(value) : null
    return date && Number.isFinite(date.getTime()) ? date.toISOString() : null
  }
  const history = (Array.isArray(source.history) ? source.history : [])
    .filter(entry => entry && typeof entry.id === 'string' && validIds.has(entry.id))
    .slice(0, 30)
    .map(entry => ({ id: entry.id, timestamp: normalizeTimestamp(entry.timestamp) || new Date(0).toISOString() }))
  const playlists = (Array.isArray(source.playlists) ? source.playlists : [])
    .filter(playlist => playlist && typeof playlist.id === 'string' &&
      typeof playlist.name === 'string' && playlist.name.trim())
    .slice(0, 50)
    .map(playlist => ({
      id: playlist.id.slice(0, 100),
      name: playlist.name.trim().slice(0, 80),
      items: uniqueValidIds(playlist.items, validIds, 100),
      createdAt: normalizeTimestamp(playlist.createdAt) || new Date(0).toISOString(),
    }))
  const theme = VALID_THEMES.has(source.theme) ? source.theme : 'dark'
  const themeDefaults = theme === 'light'
    ? { ...DEFAULT_CUSTOM_VARS, '--surface-color': 'hsl(0, 0%, 100%)', '--text-color': 'hsl(220, 25%, 10%)' }
    : DEFAULT_CUSTOM_VARS
  const normalizeEvents = (value, includeTab = false) => (Array.isArray(value) ? value : [])
    .filter(event => event && typeof event.id === 'string' && validIds.has(event.id) &&
      normalizeTimestamp(event.timestamp))
    .slice(-1000)
    .map(event => ({
      id: event.id,
      timestamp: normalizeTimestamp(event.timestamp),
      ...(includeTab && typeof event.tab === 'string' ? { tab: event.tab.slice(0, 40) } : {}),
    }))
  const sessions = (Array.isArray(source.sessions) ? source.sessions : [])
    .filter(session => session && normalizeTimestamp(session.start) &&
      Number.isFinite(session.duration) && session.duration >= 0)
    .slice(-200)
    .map(session => ({ start: normalizeTimestamp(session.start), duration: session.duration }))
  const savedPresets = (Array.isArray(source.savedPresets) ? source.savedPresets : [])
    .filter(preset => preset && typeof preset.name === 'string' && preset.name.trim())
    .slice(0, 30)
    .map(preset => ({ name: preset.name.trim().slice(0, 80), vars: normalizeCustomVars(preset.vars, themeDefaults) }))
  const numericMap = value => {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return {}
    return Object.fromEntries(Object.entries(value)
      .filter(([id, count]) => validIds.has(id) && Number.isFinite(count) && count >= 0))
  }

  return {
    customAnimations,
    favorites: uniqueValidIds(source.favorites, validIds),
    history,
    compareList: uniqueValidIds(source.compareList, validIds, 4),
    playlists,
    theme,
    customVars: normalizeCustomVars(source.customVars, themeDefaults),
    savedPresets,
    viewCounts: numericMap(source.viewCounts),
    copyEvents: normalizeEvents(source.copyEvents, true),
    downloadEvents: normalizeEvents(source.downloadEvents),
    sessions,
    sort: VALID_SORTS.has(source.sort) ? source.sort : 'newest',
    layout: VALID_LAYOUTS.has(source.layout) ? source.layout : 'comfortable',
    customOrder: uniqueValidIds(source.customOrder, validIds),
    reducedMotion: typeof source.reducedMotion === 'boolean'
      ? source.reducedMotion
      : typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    previewQuality: VALID_QUALITIES.has(source.previewQuality) ? source.previewQuality : 'high',
    defaultSpeed: Number.isFinite(source.defaultSpeed) ? Math.min(4, Math.max(0.25, source.defaultSpeed)) : 1,
    autoPlay: typeof source.autoPlay === 'boolean' ? source.autoPlay : true,
    gridDensity: Number.isFinite(source.gridDensity) ? Math.min(3, Math.max(0.5, source.gridDensity)) : 1,
    fontSizeBase: Number.isFinite(source.fontSizeBase) ? Math.min(20, Math.max(12, source.fontSizeBase)) : 16,
  }
}
