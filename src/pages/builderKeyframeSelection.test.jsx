import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import Builder from './Builder.jsx'
import useStore from '../store/useStore.js'

afterEach(cleanup)

const transform = (overrides = {}) => ({
  translateX: 0, translateY: 0, translateZ: 0, rotateX: 0, rotateY: 0, rotateZ: 0,
  scaleX: 1, scaleY: 1, skewX: 0, skewY: 0, ...overrides,
})

const filter = { blur: 0, brightness: 100, contrast: 100, hueRotate: 0, saturate: 100 }

const stop = (id, percentage, transformOverrides = {}) => ({
  id, percentage, transform: transform(transformOverrides), opacity: 1,
  backgroundColor: '', filter,
})

function seedKeyframes(keyframes) {
  useStore.setState({ builderKeyframes: keyframes, builderName: 'example' })
}

const rowFor = percentage => screen.getByText(`${percentage}%`).closest('[role="button"]')
const activeRows = () => document.querySelectorAll('.builder-kf-item--active')
const removeButton = percentage => within(rowFor(percentage)).getByRole('button', { name: 'Remove keyframe stop' })
const controls = heading => {
  const section = screen.getByText(heading).closest('section')
  const inputs = section.querySelectorAll('input[type="range"]')
  return {
    percentage: inputs[0],
    translateX: inputs[1],
    translateY: inputs[2],
    rotateZ: inputs[3],
    opacity: inputs[inputs.length - 1],
  }
}
const cssPreview = () => document.querySelector('.builder-pre').textContent
const stopById = id => useStore.getState().builderKeyframes.find(kf => kf.id === id)

beforeEach(() => {
  seedKeyframes([
    stop('start', 0),
    stop('mid', 40, { translateX: 10 }),
    stop('end', 100, { translateY: -30 }),
  ])
})

describe('Builder keyframe deletion keeps a valid selection', () => {
  it('deleting the active middle stop selects the previous neighbour and edits target it', () => {
    render(<Builder />)

    fireEvent.click(rowFor(40))
    expect(activeRows()).toHaveLength(1)
    expect(rowFor(40).className).toContain('builder-kf-item--active')
    expect(screen.getByText('Stop at 40%')).toBeTruthy()

    fireEvent.click(removeButton(40))

    expect(useStore.getState().builderKeyframes.map(kf => kf.id)).toEqual(['start', 'end'])
    expect(activeRows()).toHaveLength(1)
    expect(rowFor(0).className).toContain('builder-kf-item--active')
    expect(screen.getByText('Stop at 0%')).toBeTruthy()
    expect(screen.queryByText('Stop at 40%')).toBeNull()

    const { translateX } = controls('Stop at 0%')
    fireEvent.change(translateX, { target: { value: '25' } })

    expect(stopById('start').transform.translateX).toBe(25)
    expect(stopById('end').transform.translateX).toBe(0)
    expect(screen.getByText('TranslateX: 25')).toBeTruthy()
    expect(cssPreview()).toMatch(/0% \{[^}]*translateX\(25px\)/)
  })

  it('deleting the active first stop selects the next stop', () => {
    render(<Builder />)
    expect(rowFor(0).className).toContain('builder-kf-item--active')

    fireEvent.click(removeButton(0))

    expect(useStore.getState().builderKeyframes.map(kf => kf.id)).toEqual(['mid', 'end'])
    expect(activeRows()).toHaveLength(1)
    expect(rowFor(40).className).toContain('builder-kf-item--active')
    expect(screen.getByText('Stop at 40%')).toBeTruthy()

    fireEvent.change(controls('Stop at 40%').percentage, { target: { value: '45' } })
    expect(stopById('mid').percentage).toBe(45)
    expect(cssPreview()).toMatch(/45% \{[^}]*translateX\(10px\)/)
  })

  it('deleting the active last stop selects the previous stop', () => {
    render(<Builder />)
    fireEvent.click(rowFor(100))
    expect(rowFor(100).className).toContain('builder-kf-item--active')

    fireEvent.click(removeButton(100))

    expect(useStore.getState().builderKeyframes.map(kf => kf.id)).toEqual(['start', 'mid'])
    expect(activeRows()).toHaveLength(1)
    expect(rowFor(40).className).toContain('builder-kf-item--active')
    expect(screen.getByText('Stop at 40%')).toBeTruthy()
  })

  it('deleting an inactive stop preserves the current selection', () => {
    render(<Builder />)
    fireEvent.click(rowFor(100))
    expect(screen.getByText('Stop at 100%')).toBeTruthy()

    fireEvent.click(removeButton(40))

    expect(useStore.getState().builderKeyframes.map(kf => kf.id)).toEqual(['start', 'end'])
    expect(activeRows()).toHaveLength(1)
    expect(rowFor(100).className).toContain('builder-kf-item--active')
    expect(rowFor(0).className).not.toContain('builder-kf-item--active')
    expect(screen.getByText('Stop at 100%')).toBeTruthy()

    fireEvent.change(controls('Stop at 100%').translateY, { target: { value: '-75' } })
    expect(stopById('end').transform.translateY).toBe(-75)
    expect(stopById('start').transform.translateY).toBe(0)
    expect(cssPreview()).toMatch(/100% \{[^}]*translateY\(-75px\)/)
  })

  it('reproduces the issue flow: add a 50% stop, select it, remove it, then edit', () => {
    seedKeyframes([stop('start', 0), stop('end', 100, { translateY: -30 })])
    render(<Builder />)

    fireEvent.click(screen.getByRole('button', { name: '+ Add Stop' }))
    expect(useStore.getState().builderKeyframes.map(kf => kf.percentage)).toEqual([0, 50, 100])
    fireEvent.click(rowFor(50))
    expect(screen.getByText('Stop at 50%')).toBeTruthy()
    const removedId = useStore.getState().builderKeyframes.find(kf => kf.percentage === 50).id

    fireEvent.click(removeButton(50))

    expect(useStore.getState().builderKeyframes.some(kf => kf.id === removedId)).toBe(false)
    expect(activeRows()).toHaveLength(1)
    expect(rowFor(0).className).toContain('builder-kf-item--active')
    expect(screen.getByText('Stop at 0%')).toBeTruthy()

    fireEvent.change(controls('Stop at 0%').rotateZ, { target: { value: '30' } })
    expect(stopById('start').transform.rotateZ).toBe(30)
    expect(cssPreview()).toMatch(/0% \{[^}]*rotateZ\(30deg\)/)
  })

  it('recovers when the selected stop disappears from the store outside the editor', () => {
    render(<Builder />)
    fireEvent.click(rowFor(40))
    expect(screen.getByText('Stop at 40%')).toBeTruthy()

    act(() => {
      useStore.setState(state => ({ builderKeyframes: state.builderKeyframes.filter(kf => kf.id !== 'mid') }))
    })

    expect(activeRows()).toHaveLength(1)
    expect(rowFor(0).className).toContain('builder-kf-item--active')
    expect(screen.getByText('Stop at 0%')).toBeTruthy()

    fireEvent.change(controls('Stop at 0%').translateX, { target: { value: '12' } })
    expect(stopById('start').transform.translateX).toBe(12)
    expect(cssPreview()).toMatch(/0% \{[^}]*translateX\(12px\)/)
  })

  it('keeps the selection when the stop cannot be removed below two stops', () => {
    seedKeyframes([stop('start', 0), stop('end', 100, { translateY: -30 })])
    render(<Builder />)
    expect(screen.queryByRole('button', { name: 'Remove keyframe stop' })).toBeNull()

    act(() => {
      useStore.getState().removeKeyframeStop('start')
    })

    expect(useStore.getState().builderKeyframes.map(kf => kf.id)).toEqual(['start', 'end'])
    expect(activeRows()).toHaveLength(1)
    expect(rowFor(0).className).toContain('builder-kf-item--active')
  })
})
