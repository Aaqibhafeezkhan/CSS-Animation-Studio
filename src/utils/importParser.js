import { nanoid } from 'nanoid'

const KNOWN_PROPS = new Set([
  'transform', 'opacity', 'background', 'background-color', 'color',
  'filter', 'box-shadow', 'border-color', 'width', 'height', 'top',
  'left', 'right', 'bottom', 'margin', 'padding', 'border-radius',
  'font-size', 'letter-spacing', 'clip-path', 'd', 'stroke-dashoffset',
  'stroke', 'fill', 'scale', 'rotate', 'translate',
])
const MAX_IMPORT_LENGTH = 65536
const MAX_ANIMATIONS = 50
const MAX_STOPS = 100

function scanCssTokens(input) {
  let out = ''
  let quote = null
  let index = 0
  while (index < input.length) {
    const ch = input[index]
    if (quote) {
      out += ch
      if (ch === '\\') {
        if (index + 1 >= input.length) throw new Error('The imported CSS contains an unclosed string.')
        out += input[index + 1]
        index += 2
        continue
      }
      if (ch === quote) quote = null
      index += 1
      continue
    }
    if (ch === '/' && input[index + 1] === '*') {
      const end = input.indexOf('*/', index + 2)
      if (end === -1) throw new Error('The imported CSS contains an unclosed comment.')
      out += ' '
      index = end + 2
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      out += ch
      index += 1
      continue
    }
    if (ch === '\\' && index + 1 < input.length) {
      out += ch + input[index + 1]
      index += 2
      continue
    }
    out += ch
    index += 1
  }
  if (quote) throw new Error('The imported CSS contains an unclosed string.')
  return out
}

function stripQuotedStrings(css) {
  let out = ''
  let quote = null
  for (let i = 0; i < css.length; i += 1) {
    const ch = css[i]
    if (quote) {
      if (ch === '\\' && i + 1 < css.length) {
        i += 1
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '\\' && i + 1 < css.length) {
      out += ch + css[i + 1]
      i += 1
      continue
    }
    out += ch
  }
  return out
}

function findMatchingBrace(css, openIndex) {
  let depth = 1
  let quote = null
  for (let i = openIndex + 1; i < css.length; i += 1) {
    const ch = css[i]
    if (quote) {
      if (ch === '\\' && i + 1 < css.length) {
        i += 1
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '\\' && i + 1 < css.length) {
      i += 1
      continue
    }
    if (ch === '{') depth += 1
    else if (ch === '}') {
      depth -= 1
      if (depth === 0) return i
    }
  }
  return -1
}

function splitTopLevel(input, delimiter) {
  const parts = []
  let start = 0
  let quote = null
  for (let i = 0; i < input.length; i += 1) {
    const ch = input[i]
    if (quote) {
      if (ch === '\\' && i + 1 < input.length) {
        i += 1
        continue
      }
      if (ch === quote) quote = null
      continue
    }
    if (ch === '"' || ch === "'") {
      quote = ch
      continue
    }
    if (ch === '\\' && i + 1 < input.length) {
      i += 1
      continue
    }
    if (ch === delimiter) {
      parts.push(input.slice(start, i))
      start = i + 1
    }
  }
  parts.push(input.slice(start))
  return parts
}

function extractBlocks(css) {
  const blocks = []
  const byName = new Map()
  const header = /@(-webkit-)?keyframes\s+([a-zA-Z_][\w-]*)\s*\{/gi
  let match
  while ((match = header.exec(css)) !== null) {
    const openIndex = header.lastIndex - 1
    const closeIndex = findMatchingBrace(css, openIndex)
    if (closeIndex === -1) throw new Error('A keyframes block is missing its closing brace.')
    blocks.push({ name: match[1], body: css.slice(openIndex + 1, closeIndex) })
    header.lastIndex = closeIndex + 1
    if (blocks.length > MAX_ANIMATIONS) throw new Error('Import up to 50 animations at a time.')
  }
  if (!blocks.length) throw new Error('No valid @keyframes blocks found in the provided CSS.')
  return blocks
}

const CUSTOM_PROPERTY_NAME = /^--[A-Za-z0-9_-]+$/

function parseDeclarations(body) {
  const declarations = {}
  splitTopLevel(body, ';').forEach(part => {
    const separator = part.indexOf(':')
    if (separator < 1) return
    const rawProperty = part.slice(0, separator).trim()
    const isCustomProperty = rawProperty.startsWith('--')
    if (isCustomProperty && !CUSTOM_PROPERTY_NAME.test(rawProperty)) {
      throw new Error('The imported CSS contains an invalid custom property name.')
    }
    const property = isCustomProperty ? rawProperty : rawProperty.toLowerCase()
    const value = part.slice(separator + 1).trim()
    if ((!isCustomProperty && !KNOWN_PROPS.has(property)) || !value) return
    const unquoted = stripQuotedStrings(value)
    if (/[{}]/.test(unquoted) || /[<>\u0000-\u001f]/.test(value) || /url\s*\(|expression\s*\(|javascript\s*:|@import|behavior\s*:|-moz-binding/i.test(value)) {
      throw new Error('The imported CSS contains an unsafe value for ' + property + '.')
    }
    declarations[property] = value.slice(0, 500)
  })
  return declarations
}

function parseAnimation(name, body) {
  const keyframes = {}
  const stopHeader = /(from|to|(?:100|[0-9]{1,2})(?:\.\d+)?%)(?:\s*,\s*(from|to|(?:100|[0-9]{1,2})(?:\.\d+)?%))*\s*\{/g
  let match
  while ((match = stopHeader.exec(body)) !== null) {
    const openIndex = stopHeader.lastIndex - 1
    const closeIndex = findMatchingBrace(body, openIndex)
    if (closeIndex === -1) throw new Error('A keyframe stop is missing its closing brace.')
    const selector = match[0].slice(0, match[0].indexOf('{')).trim()
    const declarations = parseDeclarations(body.slice(openIndex + 1, closeIndex))
    stopHeader.lastIndex = closeIndex + 1
    if (!Object.keys(declarations).length) continue
    selector.split(',').forEach(raw => {
      const value = raw.trim()
      const percentage = value === 'from' ? 0 : value === 'to' ? 100 : Number.parseFloat(value)
      if (Number.isFinite(percentage) && percentage >= 0 && percentage <= 100) keyframes[percentage + '%'] = declarations
    })
  }
  const stops = Object.keys(keyframes)
  if (!stops.length) return null
  if (stops.length > MAX_STOPS) throw new Error('An animation can contain no more than 100 keyframe stops.')
  const properties = [...new Set(Object.values(keyframes).flatMap(stop => Object.keys(stop)))]
  const normalizedName = name.toLowerCase().replace(/[^a-z0-9_-]/g, '-').slice(0, 60) || 'imported'
  const safeName = ['none', 'initial', 'inherit', 'unset', 'revert', 'revert-layer'].includes(normalizedName)
    ? 'animation-' + normalizedName
    : normalizedName
  const now = new Date().toISOString()
  const id = 'custom-' + nanoid(8)
  const animationName = safeName + '-' + id.slice(7)
  const className = 'custom-' + animationName
  const keyframeCss = '@keyframes ' + animationName + ' {\n' + stops
    .sort((a, b) => Number.parseFloat(a) - Number.parseFloat(b))
    .map(stop => '  ' + stop + ' { ' + Object.entries(keyframes[stop]).map(([key, value]) => key + ': ' + value + ';').join(' ') + ' }')
    .join('\n') + '\n}'
  const css = keyframeCss + '\n\n.' + className + '-el { animation: ' + animationName + ' 1s ease infinite; }'
  return {
    id,
    name: name.slice(0, 80),
    slug: className,
    category: 'custom',
    tags: ['custom', 'imported'],
    description: 'Imported animation: ' + name.slice(0, 80),
    longDescription: 'Imported keyframes animate ' + properties.join(', ') + '.',
    addedAt: now,
    updatedAt: now,
    author: 'Imported',
    browserSupport: { chrome: 43, firefox: 16, safari: 9, edge: 12 },
    performanceScore: 7,
    complexityScore: 2,
    animatedProperties: properties,
    triggerType: 'auto',
    css,
    html: '<div class="' + className + '-el">Preview</div>',
    js: null,
    keyframes,
    variants: [
      { name: 'Fast', css: keyframeCss + '\n\n.' + className + '-el { animation: ' + animationName + ' 0.5s ease infinite; }' },
      { name: 'Slow', css: keyframeCss + '\n\n.' + className + '-el { animation: ' + animationName + ' 2s ease infinite; }' },
    ],
    relatedIds: [],
  }
}

export function importParser(rawCss) {
  if (typeof rawCss !== 'string' || !rawCss.trim()) throw new Error('Paste CSS containing one or more @keyframes blocks.')
  if (rawCss.length > MAX_IMPORT_LENGTH) throw new Error('CSS imports must be 64 KB or smaller.')
  const css = scanCssTokens(rawCss)
  if (/@(?!keyframes\b)[\w-]+/i.test(stripQuotedStrings(css))) throw new Error('Only @keyframes rules are supported in imported CSS.')
  const animations = extractBlocks(css).map(({ name, body }) => parseAnimation(name, body)).filter(Boolean)
  if (!animations.length) throw new Error('No supported keyframe declarations were found.')
  return animations
}
