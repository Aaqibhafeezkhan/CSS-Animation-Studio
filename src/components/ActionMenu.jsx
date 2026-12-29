import { useState, useRef, useCallback, useEffect, useId } from 'react'
import { useNavigate } from 'react-router-dom'
import useStore from '../store/useStore.js'
import './ActionMenu.css'

export default function ActionMenu({ animation, onCompare, onStagger, stagger }) {
  const [open, setOpen] = useState(false)
  const [playlistOpen, setPlaylistOpen] = useState(false)
  const menuRef = useRef(null)
  const triggerRef = useRef(null)
  const playlistTriggerRef = useRef(null)
  const submenuRef = useRef(null)
  const focusSubmenuOnOpen = useRef(false)
  const playlistTriggerId = useId()
  const submenuId = useId()
  const navigate = useNavigate()
  const { playlists, addToPlaylist, pushNotification } = useStore()

  const toggle = useCallback((e) => {
    e.stopPropagation()
    setOpen(o => !o)
  }, [])

  useEffect(() => {
    if (!open) setPlaylistOpen(false)
  }, [open])

  const focusFirstPlaylistItem = useCallback(() => {
    const first = submenuRef.current?.querySelector('button[role="menuitem"]')
    first?.focus()
  }, [])

  useEffect(() => {
    if (!playlistOpen) {
      focusSubmenuOnOpen.current = false
      return
    }
    if (focusSubmenuOnOpen.current) {
      focusSubmenuOnOpen.current = false
      focusFirstPlaylistItem()
    }
  }, [playlistOpen, focusFirstPlaylistItem])

  const togglePlaylistSubmenu = useCallback((e) => {
    e.stopPropagation()
    focusSubmenuOnOpen.current = false
    setPlaylistOpen(o => !o)
  }, [])

  const closePlaylistSubmenu = useCallback((returnFocus) => {
    focusSubmenuOnOpen.current = false
    setPlaylistOpen(false)
    if (returnFocus) playlistTriggerRef.current?.focus()
  }, [])

  const handlePlaylistTriggerKeyDown = useCallback((e) => {
    if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
      e.preventDefault()
      e.stopPropagation()
      togglePlaylistSubmenu(e)
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault()
      e.stopPropagation()
      if (playlistOpen) {
        focusFirstPlaylistItem()
      } else {
        focusSubmenuOnOpen.current = true
        setPlaylistOpen(true)
      }
    } else if (e.key === 'Escape' && playlistOpen) {
      e.preventDefault()
      e.stopPropagation()
      closePlaylistSubmenu(true)
    }
  }, [playlistOpen, togglePlaylistSubmenu, focusFirstPlaylistItem, closePlaylistSubmenu])

  const handleSubmenuKeyDown = useCallback((e) => {
    const items = submenuRef.current
      ? Array.from(submenuRef.current.querySelectorAll('button[role="menuitem"]'))
      : []
    const currentIndex = items.indexOf(document.activeElement)
    const focusAt = (index) => {
      if (items.length > 0) items[(index + items.length) % items.length].focus()
    }
    if (e.key === 'Escape' || e.key === 'ArrowLeft') {
      e.preventDefault()
      e.stopPropagation()
      closePlaylistSubmenu(true)
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      e.stopPropagation()
      focusAt(currentIndex + 1)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      e.stopPropagation()
      focusAt(currentIndex < 0 ? items.length - 1 : currentIndex - 1)
    } else if (e.key === 'Home') {
      e.preventDefault()
      e.stopPropagation()
      focusAt(0)
    } else if (e.key === 'End') {
      e.preventDefault()
      e.stopPropagation()
      focusAt(items.length - 1)
    } else if (e.key === 'Tab') {
      closePlaylistSubmenu(false)
    }
  }, [closePlaylistSubmenu])

  const handleAddToPlaylist = useCallback((e, playlistId) => {
    e.stopPropagation()
    addToPlaylist(playlistId, animation.id)
    const pl = playlists.find(p => p.id === playlistId)
    pushNotification(`Added to "${pl?.name}"`, 'success')
    focusSubmenuOnOpen.current = false
    setPlaylistOpen(false)
    setOpen(false)
    triggerRef.current?.focus()
  }, [animation.id, addToPlaylist, playlists, pushNotification])

  const handleViewDetails = useCallback((e) => {
    e.stopPropagation()
    navigate(`/animation/${animation.slug}`)
    setOpen(false)
  }, [animation.slug, navigate])

  return (
    <div className="action-menu" ref={menuRef} data-no-card-click>
      <button
        ref={triggerRef}
        type="button"
        className="action-menu__trigger"
        onClick={toggle}
        aria-label="More actions"
        aria-haspopup="true"
        aria-expanded={open}
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
          <circle cx="8" cy="3" r="1.5" fill="currentColor"/>
          <circle cx="8" cy="8" r="1.5" fill="currentColor"/>
          <circle cx="8" cy="13" r="1.5" fill="currentColor"/>
        </svg>
      </button>

      {open && (
        <div className="action-menu__dropdown" role="menu">
          <button type="button" className="action-menu__item" onClick={handleViewDetails} role="menuitem">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M7 1.5C4 1.5 1.5 7 1.5 7S4 12.5 7 12.5 12.5 7 12.5 7 10 1.5 7 1.5z" stroke="currentColor" strokeWidth="1.2" fill="none"/>
              <circle cx="7" cy="7" r="1.8" fill="currentColor"/>
            </svg>
            Open Detail Page
          </button>

          <button type="button" className="action-menu__item" onClick={(e) => { e.stopPropagation(); onCompare?.(); setOpen(false) }} role="menuitem">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <rect x="1" y="3" width="5" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" fill="none"/>
              <rect x="8" y="3" width="5" height="8" rx="1" stroke="currentColor" strokeWidth="1.2" fill="none"/>
            </svg>
            Add to Compare
          </button>

          <button type="button" className="action-menu__item" onClick={(e) => { e.stopPropagation(); onStagger?.(); setOpen(false) }} role="menuitem">
            <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
              <rect x="1" y="2" width="3" height="10" rx="1" fill="currentColor" opacity="0.4"/>
              <rect x="5.5" y="4" width="3" height="8" rx="1" fill="currentColor" opacity="0.7"/>
              <rect x="10" y="6" width="3" height="6" rx="1" fill="currentColor"/>
            </svg>
            {stagger ? 'Single Preview' : 'Stagger Preview'}
          </button>

          {playlists.length > 0 && (
            <div className="action-menu__submenu-parent" role="none">
              <button
                id={playlistTriggerId}
                ref={playlistTriggerRef}
                type="button"
                className="action-menu__item"
                role="menuitem"
                aria-haspopup="menu"
                aria-expanded={playlistOpen}
                aria-controls={submenuId}
                onClick={togglePlaylistSubmenu}
                onKeyDown={handlePlaylistTriggerKeyDown}
              >
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
                  <path d="M2 4h10M2 7h8M2 10h6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
                  <circle cx="11" cy="10" r="2" fill="none" stroke="currentColor" strokeWidth="1.2"/>
                  <path d="M11 9v2M10 10h2" stroke="currentColor" strokeWidth="1"/>
                </svg>
                Add to Playlist
              </button>
              <div
                id={submenuId}
                ref={submenuRef}
                className={`action-menu__submenu${playlistOpen ? ' action-menu__submenu--open' : ''}`}
                role="menu"
                aria-labelledby={playlistTriggerId}
                aria-hidden={playlistOpen ? undefined : true}
                onKeyDown={handleSubmenuKeyDown}
              >
                {playlists.map(pl => (
                  <button
                    key={pl.id}
                    type="button"
                    className="action-menu__item action-menu__item--sub"
                    onClick={(e) => handleAddToPlaylist(e, pl.id)}
                    role="menuitem"
                    tabIndex={playlistOpen ? 0 : -1}
                  >
                    {pl.name}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
