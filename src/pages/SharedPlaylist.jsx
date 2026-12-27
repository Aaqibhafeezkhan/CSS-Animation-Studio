import { useMemo } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import useStore from '../store/useStore.js'
import { decodeSharedPlaylist } from '../utils/playlistShare.js'
import './SharedPlaylist.css'

export default function SharedPlaylist() {
  const [searchParams] = useSearchParams()
  const data = searchParams.get('data')
  const animations = useStore(state => state.animations)
  const customAnimations = useStore(state => state.customAnimations)
  const allAnimations = useMemo(() => [...animations, ...customAnimations], [animations, customAnimations])

  const result = useMemo(() => {
    if (!data) return { error: 'This shared playlist link is missing its data.' }
    try {
      return decodeSharedPlaylist(data, allAnimations)
    } catch (error) {
      return { error: error.message }
    }
  }, [data, allAnimations])

  if (result.error) {
    return (
      <main className="shared-playlist-page">
        <div className="shared-playlist-empty">
          <h1>Shared playlist unavailable</h1>
          <p>{result.error}</p>
          <Link className="btn btn-primary" to="/playlists">Open your playlists</Link>
        </div>
      </main>
    )
  }

  return (
    <main className="shared-playlist-page">
      <header className="shared-playlist-header">
        <p className="shared-playlist-eyebrow">Read-only shared playlist</p>
        <h1>{result.name}</h1>
        <p>{result.animations.length} available animations</p>
        {result.unavailableCount > 0 && (
          <p className="shared-playlist-warning">
            {result.unavailableCount} animation{result.unavailableCount === 1 ? '' : 's'} no longer exist in this library and were skipped.
          </p>
        )}
      </header>

      {result.animations.length === 0 ? (
        <div className="shared-playlist-empty">
          <p>This playlist does not contain any available animations.</p>
        </div>
      ) : (
        <ul className="shared-playlist-list">
          {result.animations.map(animation => (
            <li key={animation.id}>
              <Link to={`/animation/${encodeURIComponent(animation.slug)}`}>
                <span className="shared-playlist-name">{animation.name}</span>
                <span className="shared-playlist-description">{animation.description}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <p className="shared-playlist-footer">This page does not import or change playlists saved in your browser.</p>
    </main>
  )
}
