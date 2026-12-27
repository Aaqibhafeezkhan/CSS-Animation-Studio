import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, it, vi } from 'vitest'
import AnimationDetail from '../pages/AnimationDetail.jsx'
import useStore from '../store/useStore.js'
import PreviewIframe from './PreviewIframe.jsx'

vi.hoisted(() => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
})

vi.mock('../hooks/useIntersectionObserver.js', () => ({
  useIntersectionObserver: () => ({ ref: null, isIntersecting: true }),
}))

afterEach(() => {
  cleanup()
  useStore.getState().setDefaultSpeed(1)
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
