import { describe, expect, it } from 'vitest'
import { createEvent, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { useKeyboardShortcuts } from './useKeyboardShortcuts.js'

function ShortcutHarness() {
  useKeyboardShortcuts()
  const location = useLocation()
  return (
    <>
      <input aria-label="Editor input" />
      <input id="global-search-input" aria-label="Global search" />
      <output data-testid="path">{location.pathname}</output>
    </>
  )
}

describe('global keyboard shortcuts', () => {
  it('does not intercept search or navigation shortcuts while editing', () => {
    render(
      <MemoryRouter initialEntries={['/']}>
        <ShortcutHarness />
      </MemoryRouter>
    )

    const editor = screen.getByRole('textbox', { name: 'Editor input' })
    const globalSearch = screen.getByRole('textbox', { name: 'Global search' })
    editor.focus()

    const slash = createEvent.keyDown(editor, { key: '/', bubbles: true, cancelable: true })
    fireEvent(editor, slash)
    expect(slash.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(editor)

    const ctrlK = createEvent.keyDown(editor, { key: 'k', ctrlKey: true, bubbles: true, cancelable: true })
    fireEvent(editor, ctrlK)
    expect(ctrlK.defaultPrevented).toBe(false)
    expect(document.activeElement).toBe(editor)

    fireEvent.keyDown(editor, { key: 'b' })
    fireEvent.keyDown(editor, { key: 'p' })
    expect(screen.getByTestId('path').textContent).toBe('/')

    expect(document.activeElement).not.toBe(globalSearch)
  })
})
