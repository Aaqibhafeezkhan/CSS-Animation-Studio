import { describe, expect, it } from 'vitest'
import { buildBuilderCss, findAvailableKeyframePercentage, nextKeyframePercentage, normalizeAnimationName } from './builderCss.js'

const base = {
  builderName: 'myAnimation',
  builderKeyframes: [
    { percentage: 0, transform: { translateY: 0 }, opacity: 1 },
    { percentage: 100, transform: { translateY: -30 }, opacity: 0.5 },
  ],
  builderDuration: 1000,
  builderEasing: 'ease-in-out',
  builderIterations: 'infinite',
  builderDirection: 'normal',
  builderDelay: 0,
}

describe('builder CSS generation', () => {
  it('normalizes punctuation and Unicode names into stable CSS identifiers', () => {
    expect(normalizeAnimationName(' Café / 你好! ')).toBe('Café-你好')
    expect(normalizeAnimationName('7 starts')).toBe('animation-7-starts')
    expect(normalizeAnimationName('***')).toBe('my-animation')
    expect(normalizeAnimationName('none')).toBe('animation-none')
  })

  it('generates portable CSS from the normalized animation name', () => {
    const css = buildBuilderCss({ ...base, builderName: 'hello world' })
    expect(css).toContain('@keyframes hello-world')
    expect(css).toContain('.hello-world-el')
  })

  it('defaults older keyframes and the element radius to 12px', () => {
    const css = buildBuilderCss(base)
    expect(css).toMatch(/\n  0% \{[^}]*border-radius: 12px;/)
    expect(css).toMatch(/\n  100% \{[^}]*border-radius: 12px;/)
    expect(css).toContain('.myAnimation-el {\n  border-radius: 12px;')
  })

  it.each([
    [0, 0],
    [120, 120],
    [-30, 0],
    [250, 120],
    [28.6, 29],
    ['30px', 12],
    [null, 12],
  ])('generates a valid radius for a saved value of %j', (value, expected) => {
    const css = buildBuilderCss({
      ...base,
      builderKeyframes: [{ ...base.builderKeyframes[0], borderRadius: value }, base.builderKeyframes[1]],
    })

    expect(css).toMatch(new RegExp(`\\n  0% \\{[^}]*border-radius: ${expected}px;`))
    expect(css).toMatch(/\n  100% \{[^}]*border-radius: 12px;/)
  })

  it('keeps the normal animation and adds a scoped reduced-motion fallback', () => {
    const css = buildBuilderCss({ ...base, builderName: 'hello world' })
    expect(css).toContain('  animation: hello-world 1000ms ease-in-out 0ms infinite normal;')
    expect(css).toContain(
      '@media (prefers-reduced-motion: reduce) {\n' +
      '  .hello-world-el {\n' +
      '    animation: none;\n' +
      '  }\n' +
      '}'
    )
  })

  it('chooses distinct percentages for repeated Add Stop actions', () => {
    const percentages = [0, 100]
    for (let index = 0; index < 4; index += 1) percentages.push(nextKeyframePercentage(percentages))
    expect(percentages).toEqual([0, 100, 50, 25, 75, 13])
    expect(new Set(percentages).size).toBe(percentages.length)
  })

  it('resolves a percentage collision to the nearest available slot', () => {
    expect(findAvailableKeyframePercentage([0, 50, 100], 50)).toBe(51)
    expect(findAvailableKeyframePercentage([0, 50, 51, 100], 50)).toBe(49)
    expect(findAvailableKeyframePercentage(Array.from({ length: 101 }, (_, index) => index), 50)).toBeNull()
  })

  it('keeps every stop in generated CSS when percentages collide', () => {
    const css = buildBuilderCss({
      ...base,
      builderKeyframes: [
        { percentage: 0, opacity: 1 },
        { percentage: 50, opacity: 0.4 },
        { percentage: 50, opacity: 0.6 },
        { percentage: 100, opacity: 0.8 },
      ],
    })
    expect(css).toContain('  50% {')
    expect(css).toContain('  51% {')
    expect(css).toContain('opacity: 0.4')
    expect(css).toContain('opacity: 0.6')
  })

  it('clamps invalid timing and keyframe values and rejects CSS injection', () => {
    const css = buildBuilderCss({
      ...base,
      builderName: 'safe; } body { color: red',
      builderDuration: '999999',
      builderDelay: -20,
      builderEasing: 'url(javascript:alert(1))',
      builderIterations: '3; color:red',
      builderDirection: 'sideways',
      builderKeyframes: [{ percentage: 999, transform: { translateX: '1px; color:red' }, opacity: 20, backgroundColor: 'url(evil)' }],
    })
    expect(css).toContain('@keyframes safe-body-color-red')
    expect(css).toContain('5000ms ease-in-out 0ms 1 normal')
    expect(css).not.toContain('javascript')
    expect(css).not.toContain('color:red')
    expect(css).toContain('100%')
  })
})
