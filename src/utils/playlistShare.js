const MAX_SHARE_ITEMS = 100
const MAX_SHARE_DATA_LENGTH = 16384

function encodeBase64Url(value) {
  const bytes = new TextEncoder().encode(value)
  let binary = ''
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000))
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '')
}

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/')
  const padded = normalized + '='.repeat((4 - normalized.length % 4) % 4)
  const binary = atob(padded)
  const bytes = Uint8Array.from(binary, character => character.charCodeAt(0))
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

export function encodeSharedPlaylist(playlist) {
  if (!playlist || typeof playlist.name !== 'string') throw new Error('A playlist name is required.')
  const name = playlist.name.trim()
  if (!name || name.length > 80) throw new Error('Playlist names must contain 1 to 80 characters.')
  if (!Array.isArray(playlist.items) || playlist.items.length > MAX_SHARE_ITEMS) {
    throw new Error('A shared playlist can contain up to 100 animations.')
  }

  const items = [...new Set(playlist.items
    .filter(item => typeof item === 'string' && item.length > 0 && item.length <= 120))]
  const payload = JSON.stringify({ version: 1, name, items })
  const encoded = encodeBase64Url(payload)
  if (encoded.length > MAX_SHARE_DATA_LENGTH) throw new Error('This playlist is too large to share.')
  return encoded
}

export function decodeSharedPlaylist(encoded, animations) {
  if (typeof encoded !== 'string' || !encoded || encoded.length > MAX_SHARE_DATA_LENGTH) {
    throw new Error('This shared playlist link is missing or too large.')
  }

  let payload
  try {
    payload = JSON.parse(decodeBase64Url(encoded))
  } catch {
    throw new Error('This shared playlist link is invalid or corrupted.')
  }

  if (!payload || payload.version !== 1 || typeof payload.name !== 'string' ||
      !payload.name.trim() || payload.name.length > 80 ||
      !Array.isArray(payload.items) || payload.items.length > MAX_SHARE_ITEMS ||
      payload.items.some(item => typeof item !== 'string' || !item || item.length > 120)) {
    throw new Error('This shared playlist does not contain a valid playlist.')
  }

  const bySlug = new Map(animations.map(animation => [animation.slug, animation]))
  const slugs = [...new Set(payload.items)]
  const resolved = slugs.map(slug => bySlug.get(slug)).filter(Boolean)
  return {
    name: payload.name.trim(),
    animations: resolved,
    unavailableCount: slugs.length - resolved.length,
  }
}
