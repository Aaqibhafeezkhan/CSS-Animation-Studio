import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import AnimationDetail from '../pages/AnimationDetail.jsx'
import useStore from '../store/useStore.js'
import PreviewIframe from './PreviewIframe.jsx'

const intersection = vi.hoisted(() => ({ value: true }))

vi.hoisted(() => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
})

vi.mock('../hooks/useIntersectionObserver.js', () => ({
  useIntersectionObserver: () => ({ ref: null, isIntersecting: intersection.value }),
}))

const originalHidden = Object.getOwnPropertyDescriptor(document, 'hidden')

function setDocumentHidden(hidden) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden })
  document.dispatchEvent(new Event('visibilitychange'))
}

function lastControl(spy) {
  return spy.mock.calls[spy.mock.calls.length - 1][0]
}

afterEach(() => {
  cleanup()
  intersection.value = true
  useStore.getState().setDefaultSpeed(1)
  useStore.getState().setAutoPlay(true)
  useStore.getState().setReducedMotion(false)
  if (originalHidden) Object.defineProperty(document, 'hidden', originalHidden)
  else delete document.hidden
})

it('updates an existing preview when the default changes and honors an explicit speed', () => {
  const animation = useStore.getState().animations[0]
  useStore.getState().setDefaultSpeed(1.5)
  const { rerender } = render(<PreviewIframe animation={animation} />)
  const preview = screen.getByTitle('Preview of ' + animation.name)
  expect(preview.srcdoc).toContain('--preview-playback-rate: 1.5;')
  expect(preview.srcdoc).toContain('--animation-speed-multiplier: 1;')

  act(() => useStore.getState().setDefaultSpeed(2))
  expect(preview.srcdoc).toContain('--preview-playback-rate: 2;')

  rerender(<PreviewIframe animation={animation} speed={0.75} />)
  expect(preview.srcdoc).toContain('--preview-playback-rate: 0.75;')
})

it('keeps a detail speed override local to the view', () => {
  const animation = useStore.getState().animations[0]
  useStore.getState().setDefaultSpeed(1.75)
  render(
    <MemoryRouter initialEntries={['/animation/' + animation.slug]}>
      <Routes>
        <Route path="/animation/:slug" element={<AnimationDetail />} />
      </Routes>
    </MemoryRouter>,
  )
  const slider = screen.getByRole('slider')
  expect(slider.value).toBe('1.75')
  act(() => useStore.getState().setDefaultSpeed(2.5))
  expect(slider.value).toBe('2.5')

  fireEvent.change(slider, { target: { value: '0.75' } })
  expect(slider.value).toBe('0.75')
  expect(useStore.getState().defaultSpeed).toBe(2.5)
  const preview = screen.getAllByTitle('Preview of ' + animation.name)[0]
  expect(preview.srcdoc).toContain('--preview-playback-rate: 0.75;')
})

it('pauses previews when the document is hidden and resumes when it becomes visible', () => {
  const animation = useStore.getState().animations[0]
  render(<PreviewIframe animation={animation} />)
  const preview = screen.getByTitle('Preview of ' + animation.name)
  const srcdoc = preview.srcdoc
  const postMessage = vi.spyOn(preview.contentWindow, 'postMessage')

  act(() => setDocumentHidden(true))
  expect(lastControl(postMessage)).toEqual({ type: 'preview-animation-control', action: 'pause' })

  act(() => setDocumentHidden(false))
  expect(lastControl(postMessage)).toEqual({ type: 'preview-animation-control', action: 'play' })
  expect(preview.srcdoc).toBe(srcdoc)
})

it('applies the saved Auto Play state when the iframe finishes loading', () => {
  const animation = useStore.getState().animations[0]
  useStore.getState().setAutoPlay(false)
  render(<PreviewIframe animation={animation} />)
  const preview = screen.getByTitle('Preview of ' + animation.name)
  const postMessage = vi.spyOn(preview.contentWindow, 'postMessage')

  fireEvent.load(preview)
  expect(lastControl(postMessage)).toEqual({ type: 'preview-animation-control', action: 'pause' })

  act(() => useStore.getState().setAutoPlay(true))
  fireEvent.load(preview)
  expect(lastControl(postMessage)).toEqual({ type: 'preview-animation-control', action: 'play' })
})

it('does not resume when Auto Play is disabled or Reduced Motion is enabled', () => {
  const animation = useStore.getState().animations[0]
  render(<PreviewIframe animation={animation} />)
  const preview = screen.getByTitle('Preview of ' + animation.name)
  const postMessage = vi.spyOn(preview.contentWindow, 'postMessage')

  act(() => {
    useStore.getState().setAutoPlay(false)
    setDocumentHidden(true)
  })
  expect(lastControl(postMessage).action).toBe('pause')
  act(() => setDocumentHidden(false))
  expect(lastControl(postMessage).action).toBe('pause')

  act(() => {
    useStore.getState().setAutoPlay(true)
    useStore.getState().setReducedMotion(true)
  })
  act(() => setDocumentHidden(true))
  act(() => setDocumentHidden(false))
  expect(lastControl(postMessage).action).toBe('pause')
})

it('keeps offscreen previews paused when the document becomes visible', () => {
  const animation = useStore.getState().animations[0]
  const { rerender } = render(<PreviewIframe animation={animation} />)
  const preview = screen.getByTitle('Preview of ' + animation.name)
  const postMessage = vi.spyOn(preview.contentWindow, 'postMessage')

  intersection.value = false
  rerender(<PreviewIframe animation={animation} />)
  act(() => setDocumentHidden(true))
  expect(lastControl(postMessage).action).toBe('pause')
  act(() => setDocumentHidden(false))
  expect(lastControl(postMessage).action).toBe('pause')

  intersection.value = true
  rerender(<PreviewIframe animation={animation} />)
  expect(lastControl(postMessage).action).toBe('play')
})

it('removes the visibility listener on unmount', () => {
  const animation = useStore.getState().animations[0]
  const removeListener = vi.spyOn(document, 'removeEventListener')
  const { unmount } = render(<PreviewIframe animation={animation} />)
  unmount()
  expect(removeListener.mock.calls.some(([type]) => type === 'visibilitychange')).toBe(true)
  removeListener.mockRestore()
})
