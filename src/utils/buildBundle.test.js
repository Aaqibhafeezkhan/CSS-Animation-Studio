import { describe, expect, it } from 'vitest'
import { buildBundle } from './buildBundle.js'

describe('buildBundle', () => {
  it('rejects an empty selection', () => {
    expect(() => buildBundle([])).toThrow('No animations selected')
  })

  it('rejects invalid animation records and omits unsafe export variables', () => {
    expect(() => buildBundle([{ name: 'Broken', css: null }])).toThrow('name and CSS')
    const output = buildBundle([{
      name: 'Safe',
      css: '.safe { opacity: 1; }',
    }], {
      '--primary-color': 'red',
      '--unsafe': 'red; } body { display:none',
      color: 'blue',
    })
    expect(output).toContain('--primary-color: red;')
    expect(output).not.toContain('display:none')
    expect(output).not.toContain('color: blue')
  })

  it('rejects unterminated keyframe blocks', () => {
    expect(() => buildBundle([{
      name: 'Broken',
      css: '@keyframes broken { to { opacity: 1; }',
    }])).toThrow('unterminated')
  })

  it.each([
    `'}'`,
    `"{"`,
    String.raw`'it\'s }'`,
    String.raw`"say \"{"`,
    String.raw`\}`,
    String.raw`\{`,
  ])('preserves keyframes with a quoted or escaped brace in %s', value => {
    const block = `@keyframes label { from { --label: ${value}; } to { opacity: 1; } }`
    const output = buildBundle([{ name: 'Label', css: block }])
    expect(output).toContain(block)
  })

  it('ignores braces in comments and preserves multiple keyframes and surrounding rules', () => {
    const fade = '@keyframes fade { /* } { */ from { opacity: 0; } }'
    const grow = '@keyframes grow { to { /* { */ transform: scale(2); } }'
    const css = `.fade { animation: fade 1s; } ${fade} ${grow} .grow { animation: grow 2s; }`
    const output = buildBundle([{ name: 'Fade and grow', css }])
    expect(output).toContain([
      fade,
      grow,
      '.fade {\n  animation: fade 1s;\n}',
      '.grow {\n  animation: grow 2s;\n}',
    ].join('\n\n'))
  })

  it('deduplicates matching keyframes and includes requested variables', () => {
    const animation = {
      name: 'Pulse',
      css: '.pulse { animation: pulse 1s infinite; } @keyframes pulse { from { opacity: 0; } to { opacity: 1; } }',
    }
    const output = buildBundle([animation, animation], { '--motion-speed': '1' })
    expect(output.match(/@keyframes pulse/g)).toHaveLength(1)
    expect(output).toContain('--motion-speed: 1;')
    expect(output).toContain('.pulse')
  })
})
