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

  it('imports @-webkit-keyframes blocks and normalizes them to @keyframes', () => {
    const [animation] = importParser(
      '@-webkit-keyframes pulseWebkit { 0% { opacity: 0.2; } 50% { opacity: 1; transform: scale(1.1); } 100% { opacity: 0.2; } }'
    )
    expect(animation.name).toBe('pulseWebkit')
    expect(animation.css).toContain('@keyframes pulsewebkit-')
    expect(animation.css).not.toContain('-webkit-keyframes')
    expect(animation.keyframes['0%']).toEqual({ opacity: '0.2' })
    expect(animation.keyframes['50%']).toEqual({ opacity: '1', transform: 'scale(1.1)' })
    expect(animation.keyframes['100%']).toEqual({ opacity: '0.2' })
  })

  it('prefers standard @keyframes over @-webkit-keyframes when names collide, regardless of order', () => {
    const pairedPrefixedFirst = importParser([
      '@-webkit-keyframes slide { from { opacity: 0.1; } to { opacity: 0.9; } }',
      '@keyframes slide { from { opacity: 0; } to { opacity: 1; } }',
      '@-webkit-keyframes legacy { to { opacity: 0.5; } }',
    ].join('\n'))
    expect(pairedPrefixedFirst).toHaveLength(2)
    expect(pairedPrefixedFirst.map(a => a.name)).toEqual(['slide', 'legacy'])
    expect(pairedPrefixedFirst[0].keyframes['0%']).toEqual({ opacity: '0' })
    expect(pairedPrefixedFirst[0].keyframes['100%']).toEqual({ opacity: '1' })

    const pairedStandardFirst = importParser([
      '@keyframes slide { from { opacity: 0; } to { opacity: 1; } }',
      '@-webkit-keyframes slide { from { opacity: 0.2; } to { opacity: 0.8; } }',
    ].join('\n'))
    expect(pairedStandardFirst).toHaveLength(1)
    expect(pairedStandardFirst[0].keyframes['0%']).toEqual({ opacity: '0' })
    expect(pairedStandardFirst[0].keyframes['100%']).toEqual({ opacity: '1' })
  })

  it('still rejects unsupported vendor-prefixed keyframe rules and enforces the 50-block limit', () => {
    expect(() => importParser('@-moz-keyframes x { to { opacity: 1; } }')).toThrow('Only @keyframes')
    const fiftyOneMixed = Array.from({ length: 51 }, (_, index) =>
      (index % 2 === 0 ? '@-webkit-keyframes ' : '@keyframes ') + 'motion-' + index + ' { to { opacity: 1; } }'
    ).join(' ')
    expect(() => importParser(fiftyOneMixed)).toThrow('up to 50')
  })
})
