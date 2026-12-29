import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEvent, cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import ActionMenu from './ActionMenu.jsx'
import useStore from '../store/useStore.js'

vi.hoisted(() => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
})

const animation = useStore.getState().animations[0]

afterEach(cleanup)

beforeEach(() => {
  useStore.setState({ playlists: [], notifications: [], compareList: [] })
  useStore.getState().createPlaylist('Morning')
  useStore.getState().createPlaylist('Work')
})

function renderMenu() {
  return render(
    <MemoryRouter>
      <ActionMenu animation={animation} />
    </MemoryRouter>,
  )
}

function openActionMenu() {
  const menuTrigger = screen.getByRole('button', { name: 'More actions' })
  fireEvent.click(menuTrigger)
  return menuTrigger
}

function playlistTrigger() {
  return screen.getByRole('menuitem', { name: 'Add to Playlist' })
}

function pressKey(element, key) {
  const event = createEvent.keyDown(element, { key, bubbles: true, cancelable: true })
  fireEvent(element, event)
  return event
}

describe('ActionMenu playlist submenu', () => {
  it('opens and closes the playlist submenu with the pointer and exposes its state', () => {
    renderMenu()
    openActionMenu()

    const trigger = playlistTrigger()
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    const submenuId = trigger.getAttribute('aria-controls')
    expect(submenuId).toBeTruthy()
    const submenu = document.getElementById(submenuId)
    expect(submenu.getAttribute('role')).toBe('menu')
    expect(submenu.getAttribute('aria-labelledby')).toBe(trigger.id)
    expect(submenu.getAttribute('aria-hidden')).toBe('true')
    expect(submenu.className).toBe('action-menu__submenu')
    expect(submenu.querySelector('button').getAttribute('tabindex')).toBe('-1')
    expect(screen.queryByRole('menuitem', { name: 'Morning' })).toBeNull()

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(submenu.getAttribute('aria-hidden')).toBeNull()
    expect(submenu.className).toContain('action-menu__submenu--open')
    const morning = screen.getByRole('menuitem', { name: 'Morning' })
    expect(morning.getAttribute('tabindex')).toBe('0')
    expect(screen.getByRole('menuitem', { name: 'Work' })).toBeTruthy()

    fireEvent.click(trigger)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(submenu.getAttribute('aria-hidden')).toBe('true')
    expect(submenu.className).not.toContain('--open')
    expect(screen.queryByRole('menuitem', { name: 'Morning' })).toBeNull()
  })

  it('opens and closes the playlist submenu with Enter and Space without losing focus', () => {
    renderMenu()
    openActionMenu()
    const trigger = playlistTrigger()
    trigger.focus()

    const enter = pressKey(trigger, 'Enter')
    expect(enter.defaultPrevented).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(screen.getByRole('menuitem', { name: 'Morning' })).toBeTruthy()
    expect(document.activeElement).toBe(trigger)

    const space = pressKey(trigger, ' ')
    expect(space.defaultPrevented).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menuitem', { name: 'Morning' })).toBeNull()
    expect(document.activeElement).toBe(trigger)

    const spacebar = pressKey(trigger, 'Spacebar')
    expect(spacebar.defaultPrevented).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
  })

  it('reaches playlist actions with Tab only while the submenu is open and selects one with Enter', async () => {
    const user = userEvent.setup()
    renderMenu()
    const menuTrigger = openActionMenu()
    const trigger = playlistTrigger()

    // Closed: playlist actions are hidden from assistive technology and the tab order.
    expect(screen.queryByRole('menuitem', { name: 'Morning' })).toBeNull()
    trigger.focus()
    await user.tab()
    expect(document.activeElement.classList.contains('action-menu__item--sub')).toBe(false)
    trigger.focus()

    pressKey(trigger, 'Enter')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    await user.tab()
    const morning = screen.getByRole('menuitem', { name: 'Morning' })
    expect(document.activeElement).toBe(morning)

    await user.keyboard('{Enter}')
    const playlists = useStore.getState().playlists
    expect(playlists.find(p => p.name === 'Morning').items).toContain(animation.id)
    expect(playlists.find(p => p.name === 'Work').items).not.toContain(animation.id)
    const notifications = useStore.getState().notifications
    expect(notifications[notifications.length - 1]).toMatchObject({
      message: 'Added to "Morning"',
      type: 'success',
    })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(menuTrigger)
  })

  it('moves focus through the submenu with arrow keys and closes it with Escape', () => {
    renderMenu()
    openActionMenu()
    const trigger = playlistTrigger()
    trigger.focus()

    // ArrowRight opens the submenu and moves focus to its first action.
    const arrowRight = pressKey(trigger, 'ArrowRight')
    expect(arrowRight.defaultPrevented).toBe(true)
    const morning = screen.getByRole('menuitem', { name: 'Morning' })
    const work = screen.getByRole('menuitem', { name: 'Work' })
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(document.activeElement).toBe(morning)

    const arrowDown = pressKey(morning, 'ArrowDown')
    expect(arrowDown.defaultPrevented).toBe(true)
    expect(document.activeElement).toBe(work)
    pressKey(work, 'ArrowDown')
    expect(document.activeElement).toBe(morning)
    pressKey(morning, 'ArrowUp')
    expect(document.activeElement).toBe(work)
    pressKey(work, 'End')
    expect(document.activeElement).toBe(work)
    pressKey(work, 'Home')
    expect(document.activeElement).toBe(morning)

    // Escape closes the submenu and returns focus to its trigger.
    const escape = pressKey(morning, 'Escape')
    expect(escape.defaultPrevented).toBe(true)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menuitem', { name: 'Morning' })).toBeNull()
    expect(document.activeElement).toBe(trigger)

    // Escape on the trigger itself also closes an open submenu.
    pressKey(trigger, 'Enter')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    pressKey(trigger, 'Escape')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)

    // ArrowLeft inside the submenu closes it and returns focus to the trigger.
    pressKey(trigger, 'ArrowRight')
    const reopened = screen.getByRole('menuitem', { name: 'Morning' })
    expect(document.activeElement).toBe(reopened)
    pressKey(reopened, 'ArrowLeft')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(document.activeElement).toBe(trigger)
  })

  it('adds the animation when a playlist action is chosen and resets the submenu for the next open', () => {
    renderMenu()
    const menuTrigger = openActionMenu()
    const trigger = playlistTrigger()
    fireEvent.click(trigger)
    const work = screen.getByRole('menuitem', { name: 'Work' })
    work.focus()
    fireEvent.click(work)

    const playlists = useStore.getState().playlists
    expect(playlists.find(p => p.name === 'Work').items).toContain(animation.id)
    expect(playlists.find(p => p.name === 'Morning').items).not.toContain(animation.id)
    const notifications = useStore.getState().notifications
    expect(notifications[notifications.length - 1]).toMatchObject({
      message: 'Added to "Work"',
      type: 'success',
    })
    expect(screen.queryByRole('menu')).toBeNull()
    expect(document.activeElement).toBe(menuTrigger)

    fireEvent.click(menuTrigger)
    const reopened = playlistTrigger()
    expect(reopened.getAttribute('aria-expanded')).toBe('false')
    expect(screen.queryByRole('menuitem', { name: 'Work' })).toBeNull()
  })

  it('does not show the playlist submenu when there are no playlists', () => {
    useStore.setState({ playlists: [] })
    renderMenu()
    openActionMenu()
    expect(screen.queryByRole('menuitem', { name: 'Add to Playlist' })).toBeNull()
    expect(screen.getByRole('menuitem', { name: 'Open Detail Page' })).toBeTruthy()
  })
})
