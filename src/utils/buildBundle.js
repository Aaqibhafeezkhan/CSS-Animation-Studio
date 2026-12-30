import { saveAs } from 'file-saver'

const SAFE_CUSTOM_PROPERTY = /^--[a-z][a-z0-9-]{0,63}$/i
const isSafeCustomValue = value => (typeof value === 'string' || typeof value === 'number') &&
  String(value).length <= 120 &&
  !/[;{}<>\x00-\x1f]/.test(String(value)) &&
  !/(?:url\s*\(|expression\s*\(|javascript\s*:|@import)/i.test(String(value))

function findKeyframesEnd(css, bodyStart) {
  let depth = 1
  let quote = null

  for (let index = bodyStart; index < css.length; index++) {
    const char = css[index]
    if (char === '\\') {
      index += 1
    } else if (quote) {
      if (char === quote) quote = null
    } else if (char === '"' || char === "'") {
      quote = char
    } else if (char === '/' && css[index + 1] === '*') {
      const commentEnd = css.indexOf('*/', index + 2)
      if (commentEnd === -1) break
      index = commentEnd + 1
    } else if (char === '{') {
      depth += 1
    } else if (char === '}') {
      depth -= 1
      if (depth === 0) return index + 1
    }
  }

  throw new Error('An animation contains an unterminated @keyframes block.')
}

function extractKeyframes(css) {
  const blocks = []
  const ranges = []
  const pattern = /@keyframes\s+([\w-]+)\s*\{/g
  let match

  while ((match = pattern.exec(css)) !== null) {
    const start = match.index
    const end = findKeyframesEnd(css, pattern.lastIndex)

    blocks.push({ name: match[1], css: css.slice(start, end) })
    ranges.push([start, end])
    pattern.lastIndex = end
  }

  let cursor = 0
  let withoutKeyframes = ''
  ranges.forEach(([start, end]) => {
    withoutKeyframes += css.slice(cursor, start) + '\n'
    cursor = end
  })
  withoutKeyframes += css.slice(cursor)

  return { blocks, withoutKeyframes }
}

export function buildBundle(animations, vars = {}) {
  if (!Array.isArray(animations) || animations.length === 0) {
    throw new Error('No animations selected')
  }
  if (animations.some(animation => !animation || typeof animation.name !== 'string' || typeof animation.css !== 'string')) {
    throw new Error('Every selected animation must include a name and CSS source.')
  }
  if (!vars || typeof vars !== 'object' || Array.isArray(vars)) {
    throw new Error('Theme variables must be supplied as an object.')
  }

  const rootVars = Object.entries(vars).filter(([key, value]) =>
    SAFE_CUSTOM_PROPERTY.test(key) && isSafeCustomValue(value)
  )
  const rootBlock = rootVars.length
    ? ':root {\n' + rootVars.map(([key, value]) => '  ' + key + ': ' + value + ';').join('\n') + '\n}\n\n'
    : ''

  const seenKeyframes = new Set()
  const seenRules = new Set()
  const keyframeBlocks = []
  const ruleBlocks = []

  animations.forEach(animation => {
    const { blocks, withoutKeyframes } = extractKeyframes(animation.css)
    blocks.forEach(block => {
      if (seenKeyframes.has(block.name)) return
      seenKeyframes.add(block.name)
      keyframeBlocks.push(block.css)
    })

    const rulePattern = /([^{}@]+)\{([^{}]*)\}/g
    let match
    while ((match = rulePattern.exec(withoutKeyframes)) !== null) {
      const selector = match[1].trim()
      if (!selector) continue
      const declarations = match[2].trim()
      if (!declarations) continue
      const key = selector + '{' + declarations + '}'
      if (seenRules.has(key)) continue
      seenRules.add(key)
      const safeDeclarations = declarations.split(';').map(value => value.trim()).filter(Boolean)
      if (!safeDeclarations.every(value => !/[{}<>\x00-\x1f]/.test(value))) {
        throw new Error('An animation contains an invalid CSS declaration.')
      }
      ruleBlocks.push(selector + ' {\n  ' + safeDeclarations.join(';\n  ') + ';\n}')
    }
  })

  const header = '/* CSS Animation Studio — Animation Bundle */\n' +
    '/* Generated: ' + new Date().toISOString() + ' */\n' +
    '/* Animations: ' + animations.map(animation => animation.name).join(', ') + ' */\n\n'

  return header + rootBlock +
    (keyframeBlocks.length ? keyframeBlocks.join('\n\n') + '\n\n' : '') +
    ruleBlocks.join('\n\n')
}

export function downloadBundle(animations, vars = {}) {
  const css = buildBundle(animations, vars)
  const blob = new Blob([css], { type: 'text/css;charset=utf-8' })
  saveAs(blob, 'css-animation-studio-bundle.css')
  return css
}
