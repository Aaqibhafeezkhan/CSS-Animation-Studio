export const DEFAULT_BORDER_RADIUS = 12
export const MAX_BORDER_RADIUS = 120
export const MAX_ANIMATION_NAME_LENGTH = 48
export const MAX_EXPORTED_KEYFRAMES = 100

const DEFAULT_STOP = {
  percentage: 0,
  transform: { translateX: 0, translateY: 0, translateZ: 0, rotateX: 0, rotateY: 0, rotateZ: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
  opacity: 1,
  backgroundColor: '',
  borderRadius: DEFAULT_BORDER_RADIUS,
  filter: { blur: 0, brightness: 100, contrast: 100, hueRotate: 0, saturate: 100 },
}
const TRANSFORM_LIMITS = {
  translateX: [-300, 300], translateY: [-300, 300], translateZ: [-300, 300],
  rotateX: [-360, 360], rotateY: [-360, 360], rotateZ: [-360, 360],
  scaleX: [0, 4], scaleY: [0, 4], skewX: [-89, 89], skewY: [-89, 89],
}
const FILTER_LIMITS = {
  blur: [0, 100], brightness: [0, 500], contrast: [0, 500],
  hueRotate: [-360, 360], saturate: [0, 500],
}
const DIRECTIONS = new Set(['normal', 'reverse', 'alternate', 'alternate-reverse'])
const SIMPLE_EASINGS = new Set(['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out', 'step-start', 'step-end'])

export function normalizeAnimationName(value) {
  const normalized = String(value ?? '')
    .normalize('NFC')
    .trim()
    .replace(/[^\p{L}\p{N}_-]+/gu, '-')
    .replace(/-+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, MAX_ANIMATION_NAME_LENGTH)
  if (!normalized) return 'my-animation'
  if (['none', 'initial', 'inherit', 'unset', 'revert', 'revert-layer'].includes(normalized.toLowerCase())) return 'animation-' + normalized
  return /^[0-9]/.test(normalized) || /^-[0-9]/.test(normalized)
    ? 'animation-' + normalized
    : normalized
}

function boundedNumber(value, fallback, min, max) {
  const number = Number(value)
  return Number.isFinite(number) ? Math.min(max, Math.max(min, number)) : fallback
}

export function normalizeBorderRadius(value) {
  const numericValue = typeof value === 'number' ? value : undefined
  return Math.round(boundedNumber(numericValue, DEFAULT_BORDER_RADIUS, 0, MAX_BORDER_RADIUS))
}

export function findAvailableKeyframePercentage(percentages, preferred = 50) {
  const occupied = new Set(
    (Array.isArray(percentages) ? percentages : [])
      .map(value => Math.round(boundedNumber(value, NaN, 0, 100)))
      .filter(Number.isFinite)
  )
  const target = Math.round(boundedNumber(preferred, 50, 0, 100))
  if (!occupied.has(target)) return target
  for (let distance = 1; distance <= 100; distance += 1) {
    if (target + distance <= 100 && !occupied.has(target + distance)) return target + distance
    if (target - distance >= 0 && !occupied.has(target - distance)) return target - distance
  }
  return null
}

export function nextKeyframePercentage(percentages) {
  const occupied = [...new Set(
    (Array.isArray(percentages) ? percentages : [])
      .map(value => Math.round(boundedNumber(value, NaN, 0, 100)))
      .filter(Number.isFinite)
  )].sort((a, b) => a - b)
  if (occupied.length >= 101) return null
  if (occupied.length === 0) return 50
  let best = null
  const consider = (start, end) => {
    if (end - start < 2) return
    const percentage = Math.round((start + end) / 2)
    const gap = end - start
    if (!best || gap > best.gap) best = { percentage, gap }
  }
  consider(-1, occupied[0])
  for (let index = 1; index < occupied.length; index += 1) consider(occupied[index - 1], occupied[index])
  consider(occupied[occupied.length - 1], 101)
  return best?.percentage ?? findAvailableKeyframePercentage(occupied)
}

function normalizeEasing(value) {
  if (typeof value !== 'string') return 'ease-in-out'
  const easing = value.trim()
  if (SIMPLE_EASINGS.has(easing)) return easing
  const bezier = easing.match(/^cubic-bezier\(\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*,\s*(-?(?:\d+\.?\d*|\.\d+))\s*\)$/)
  if (bezier) {
    const values = bezier.slice(1).map(Number)
    if (values.every(Number.isFinite) && values[0] >= 0 && values[0] <= 1 && values[2] >= 0 && values[2] <= 1) {
      return 'cubic-bezier(' + values.join(', ') + ')'
    }
  }
  const steps = easing.match(/^steps\(\s*(\d+)\s*(?:,\s*(start|end|jump-start|jump-end|jump-none|jump-both))?\s*\)$/)
  if (steps && Number(steps[1]) >= 1 && Number(steps[1]) <= 1000) {
    return 'steps(' + Number(steps[1]) + (steps[2] ? ', ' + steps[2] : '') + ')'
  }
  return 'ease-in-out'
}

function normalizeColor(value) {
  if (typeof value !== 'string') return ''
  const color = value.trim()
  if (/^#[\da-f]{3,8}$/i.test(color) || /^[a-z]{1,24}$/i.test(color)) return color
  if (/^(?:rgb|hsl)a?\([\d\s.,%+\-/]+\)$/i.test(color)) return color
  if (/^var\(\s*--[a-z][a-z0-9-]{0,63}\s*\)$/i.test(color)) return color
  return ''
}

function normalizedStop(stop, index) {
  const transform = {}
  Object.entries(TRANSFORM_LIMITS).forEach(([key, limits]) => {
    transform[key] = boundedNumber(stop?.transform?.[key], DEFAULT_STOP.transform[key], limits[0], limits[1])
  })
  const filter = {}
  Object.entries(FILTER_LIMITS).forEach(([key, limits]) => {
    filter[key] = boundedNumber(stop?.filter?.[key], DEFAULT_STOP.filter[key], limits[0], limits[1])
  })
  return {
    percentage: boundedNumber(stop?.percentage, index === 0 ? 0 : 100, 0, 100),
    transform,
    opacity: boundedNumber(stop?.opacity, 1, 0, 1),
    backgroundColor: normalizeColor(stop?.backgroundColor),
    borderRadius: normalizeBorderRadius(stop?.borderRadius),
    filter,
  }
}

export function buildBuilderCss(config, animationName = config?.builderName) {
  const name = normalizeAnimationName(animationName)
  const duration = boundedNumber(config?.builderDuration, 1000, 100, 5000)
  const delay = boundedNumber(config?.builderDelay, 0, 0, 2000)
  const easing = normalizeEasing(config?.builderEasing)
  const iterations = config?.builderIterations === 'infinite'
    ? 'infinite'
    : String(Math.round(boundedNumber(config?.builderIterations, 1, 1, 1000)))
  const direction = DIRECTIONS.has(config?.builderDirection) ? config.builderDirection : 'normal'
  const inputStops = Array.isArray(config?.builderKeyframes)
    ? config.builderKeyframes.filter(stop => stop && typeof stop === 'object').slice(0, MAX_EXPORTED_KEYFRAMES)
    : []
  let stops = inputStops.map(normalizedStop).sort((a, b) => a.percentage - b.percentage)
  const usedPercentages = []
  stops = stops.map(stop => {
    const percentage = findAvailableKeyframePercentage(usedPercentages, stop.percentage)
    usedPercentages.push(percentage)
    return { ...stop, percentage }
  }).sort((a, b) => a.percentage - b.percentage)
  if (stops.length < 2) {
    const start = stops[0] || normalizedStop(DEFAULT_STOP, 0)
    const end = { ...start, percentage: 100, transform: { ...start.transform }, filter: { ...start.filter } }
    if (start.percentage === 100) start.percentage = 0
    stops = [start, end]
  }
  const declarations = stops.map(stop => {
    const t = stop.transform
    const f = stop.filter
    const transform = 'translateX(' + t.translateX + 'px) translateY(' + t.translateY + 'px) translateZ(' + t.translateZ + 'px) rotateX(' + t.rotateX + 'deg) rotateY(' + t.rotateY + 'deg) rotateZ(' + t.rotateZ + 'deg) scaleX(' + t.scaleX + ') scaleY(' + t.scaleY + ') skewX(' + t.skewX + 'deg) skewY(' + t.skewY + 'deg)'
    const filter = 'blur(' + f.blur + 'px) brightness(' + f.brightness + '%) contrast(' + f.contrast + '%) hue-rotate(' + f.hueRotate + 'deg) saturate(' + f.saturate + '%)'
    return '  ' + stop.percentage + '% {\n' +
      '    transform: ' + transform + ';\n' +
      '    opacity: ' + stop.opacity + ';\n' +
      '    border-radius: ' + stop.borderRadius + 'px;\n' +
      '    filter: ' + filter + ';' +
      (stop.backgroundColor ? '\n    background-color: ' + stop.backgroundColor + ';' : '') + '\n  }'
  }).join('\n')
  return '@keyframes ' + name + ' {\n' + declarations + '\n}\n\n' +
    '.' + name + '-el {\n  border-radius: ' + DEFAULT_BORDER_RADIUS + 'px;\n' +
    '  animation: ' + name + ' ' + duration + 'ms ' + easing + ' ' + delay + 'ms ' + iterations + ' ' + direction + ';\n}\n\n' +
    '@media (prefers-reduced-motion: reduce) {\n  .' + name + '-el {\n    animation: none;\n  }\n}'
}
