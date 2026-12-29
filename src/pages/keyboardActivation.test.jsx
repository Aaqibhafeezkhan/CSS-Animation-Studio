import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import Builder from './Builder.jsx'
import Playlists from './Playlists.jsx'
import useStore from '../store/useStore.js'

afterEach(cleanup)

beforeEach(() => {
  useStore.setState({ playlists: [] })
  useStore.setState({ reducedMotion: false })
  useStore.getState().setBuilderName('example')
  useStore.setState({
    builderKeyframes: [
      {
        id: 'start',
        percentage: 0,
        transform: { translateX: 0, translateY: 0, translateZ: 0, rotateX: 0, rotateY: 0, rotateZ: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
        opacity: 1,
        backgroundColor: '',
        filter: { blur: 0, brightness: 100, contrast: 100, hueRotate: 0, saturate: 100 },
      },
      {
        id: 'end',
        percentage: 100,
        transform: { translateX: 0, translateY: -30, translateZ: 0, rotateX: 0, rotateY: 0, rotateZ: 0, scaleX: 1, scaleY: 1, skewX: 0, skewY: 0 },
        opacity: 1,
        backgroundColor: '',
        filter: { blur: 0, brightness: 100, contrast: 100, hueRotate: 0, saturate: 100 },
      },
    ],
  })
})

describe('Builder reduced motion', () => {
  it('updates the live preview when the reduced motion setting changes', () => {
    const { container } = render(<Builder />)
    const preview = container.querySelector('.example-el')
    const generatedCss = container.querySelector('.builder-canvas style').textContent
    expect(preview.style.animationPlayState).toBe('running')
    expect(generatedCss).toContain('@media (prefers-reduced-motion: reduce)')

    act(() => useStore.getState().setReducedMotion(true))
    expect(preview.style.animationPlayState).toBe('paused')
    expect(container.querySelector('.builder-canvas style').textContent).toBe(generatedCss)

    act(() => useStore.getState().setReducedMotion(false))
    expect(preview.style.animationPlayState).toBe('running')
    expect(container.querySelector('.builder-canvas style').textContent).toBe(generatedCss)
  })
})

describe('button-role list keyboard behavior', () => {
  it('activates a playlist row with Enter and Space', () => {
    useStore.getState().createPlaylist('Morning')
    render(<Playlists />)

    const enterRow = screen.getByText('Morning').closest('[role="button"]')
    expect(enterRow).not.toBeNull()
    fireEvent.keyDown(enterRow, { key: 'Enter' })
    expect(enterRow.className).toContain('playlists-item--active')

    cleanup()
    render(<Playlists />)
    const spaceRow = screen.getByText('Morning').closest('[role="button"]')
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    act(() => spaceRow.dispatchEvent(space))

    expect(space.defaultPrevented).toBe(true)
    expect(spaceRow.className).toContain('playlists-item--active')
  })

  it('does not activate a playlist row from its nested rename input', () => {
    useStore.getState().createPlaylist('Morning')
    render(<Playlists />)

    fireEvent.click(screen.getByRole('button', { name: 'Rename playlist' }))
    const input = screen.getByRole('textbox', { name: 'Rename playlist' })
    const row = input.closest('[role="button"]')

    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    act(() => input.dispatchEvent(space))
    expect(space.defaultPrevented).toBe(false)
    expect(row.className).not.toContain('playlists-item--active')

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(screen.getByText('Morning')).toBeTruthy()
    expect(row.className).not.toContain('playlists-item--active')
  })

  it('activates a keyframe row with Enter and Space', () => {
    render(<Builder />)

    const enterRow = screen.getByText('100%').closest('[role="button"]')
    expect(enterRow).not.toBeNull()
    fireEvent.keyDown(enterRow, { key: 'Enter' })
    expect(enterRow.className).toContain('builder-kf-item--active')

    cleanup()
    render(<Builder />)
    const spaceRow = screen.getByText('100%').closest('[role="button"]')
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })
    act(() => spaceRow.dispatchEvent(space))

    expect(space.defaultPrevented).toBe(true)
    expect(spaceRow.className).toContain('builder-kf-item--active')
  })

  it('does not activate a keyframe row from its nested remove button', () => {
    useStore.getState().addKeyframeStop()
    render(<Builder />)

    const row = screen.getByText('50%').closest('[role="button"]')
    const removeButton = within(row).getByRole('button', { name: 'Remove keyframe stop' })
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true })

    act(() => removeButton.dispatchEvent(space))

    expect(space.defaultPrevented).toBe(false)
    expect(row.className).not.toContain('builder-kf-item--active')
  })
})
