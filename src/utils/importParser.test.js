import { describe, expect, it } from 'vitest'
import { importParser } from './importParser.js'

describe('importParser', () => {
  it('imports supported keyframes and emits only allow-listed declarations', () => {
    const [animation] = importParser('@keyframes float { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }')
    expect(animation.name).toBe('float')
    expect(animation.animatedProperties).toEqual(expect.arrayContaining(['opacity', 'transform']))
    expect(animation.css).toContain('@keyframes float')
  })

  it('rejects non-keyframes at-rules and unsafe CSS values', () => {
    expect(() => importParser('@import url(https://example.com/a.css); @keyframes x { to { opacity: 1; } }')).toThrow()
    expect(() => importParser('@keyframes x { to { background: url(javascript:alert(1)); } }')).toThrow()
  })

  it('rejects oversized and empty input', () => {
    expect(() => importParser('')).toThrow()
    expect(() => importParser('x'.repeat(65537))).toThrow()
  })

  it('rejects keyframe blocks with missing closing braces', () => {
    expect(() => importParser('@keyframes broken { to { opacity: 1; }')).toThrow('closing brace')
  })

  it('enforces animation and keyframe-stop limits', () => {
    const fiftyOneAnimations = Array.from({ length: 51 }, (_, index) =>
      '@keyframes motion-' + index + ' { to { opacity: 1; } }'
    ).join(' ')
    expect(() => importParser(fiftyOneAnimations)).toThrow('up to 50')

    const oneHundredOneStops = Array.from({ length: 101 }, (_, index) =>
      index + '% { opacity: 1; }'
    ).join(' ')
    expect(() => importParser('@keyframes many { ' + oneHundredOneStops + ' }')).toThrow('100 keyframe stops')
  })

  it('ignores unsupported CSS properties rather than copying them', () => {
    const [animation] = importParser('@keyframes safe { to { opacity: 1; position: fixed; } }')
    expect(animation.css).not.toContain('position: fixed')
  })

  it('preserves custom properties with whitespace, mixed case and var fallbacks', () => {
    const [animation] = importParser(
      '@keyframes travel { from { --motion-distance : 0px ; --AccentColor: red; opacity: 0; } to { --motion-distance: var(--motion-distance-end, 10px); --AccentColor: blue; opacity: 1; } }'
    )
    expect(animation.keyframes['0%']).toMatchObject({
      '--motion-distance': '0px',
      '--AccentColor': 'red',
      opacity: '0',
    })
    expect(animation.keyframes['100%']).toMatchObject({
      '--motion-distance': 'var(--motion-distance-end, 10px)',
      '--AccentColor': 'blue',
    })
    expect(animation.animatedProperties).toEqual(
      expect.arrayContaining(['--motion-distance', '--AccentColor', 'opacity'])
    )
    expect(animation.css).toContain('--motion-distance: var(--motion-distance-end, 10px);')
    expect(animation.css).toContain('--AccentColor: blue;')
  })

  it('rejects malformed custom property names and unsafe custom property values', () => {
    for (const source of [
      '@keyframes x { to { --: 1; } }',
      '@keyframes x { to { --bad name: 1; } }',
      '@keyframes x { to { --bad!: 1; } }',
    ]) {
      expect(() => importParser(source)).toThrow('invalid custom property name')
    }
    for (const value of [
      'url(javascript:alert(1))',
      'expression(alert(1))',
      '</style>',
      '-moz-binding: url(x)',
    ]) {
      expect(() => importParser('@keyframes x { to { --token: ' + value + '; } }')).toThrow()
    }
  })

  it('applies the 500-character value limit to custom properties', () => {
    const [animation] = importParser('@keyframes long { to { --token: ' + 'a'.repeat(600) + '; } }')
    expect(animation.keyframes['100%']['--token']).toHaveLength(500)
  })

  it('ignores braces and semicolons inside quoted strings and comments', () => {
    const [first, second] = importParser([
      '/* @media { } @keyframes fake { to { opacity: 0; } } */',
      '@keyframes first { to { --label: "a; b } { c \\"quoted\\""; /* } ; */ opacity: 1; } }',
      "@keyframes second { to { --single: 'x; } { y \\'ok\\''; --trail: \"end\\\\\"; opacity: 0.5; } }",
    ].join('\n'))
    expect(first.name).toBe('first')
    expect(first.keyframes['100%']).toMatchObject({
      '--label': '"a; b } { c \\"quoted\\""',
      opacity: '1',
    })
    expect(second.name).toBe('second')
    expect(second.keyframes['100%']).toMatchObject({
      '--single': "'x; } { y \\'ok\\''",
      '--trail': '"end\\\\"',
      opacity: '0.5',
    })
  })

  it('does not treat comment delimiters inside strings as comments', () => {
    const [animation] = importParser('@keyframes note { to { --text: "/* keep; } */"; opacity: 1; } }')
    expect(animation.keyframes['100%']['--text']).toBe('"/* keep; } */"')
  })

  it('reports unclosed comments and unclosed strings', () => {
    expect(() => importParser('@keyframes x { to { opacity: 1; } } /* unclosed')).toThrow('unclosed comment')
    expect(() => importParser('@keyframes x { to { --label: "unclosed; } }')).toThrow('unclosed string')
    expect(() => importParser("@keyframes x { to { --label: 'unclosed\\")).toThrow('unclosed string')
  })
})
