export function normalizeCompareSlugs(slugs) {
  const values = Array.isArray(slugs)
    ? slugs
    : typeof slugs === 'string'
      ? slugs.split(',')
      : []
  return [...new Set(values
    .filter(slug => typeof slug === 'string')
    .map(slug => slug.trim())
    .filter(slug => /^[\p{L}\p{N}_-]{1,120}$/u.test(slug)))]
    .slice(0, 4)
}

export function resolveCompareSlugs(slugs, animations) {
  const requested = normalizeCompareSlugs(slugs)
  const bySlug = new Map(animations.map(animation => [animation.slug, animation]))
  const resolved = requested.map(slug => bySlug.get(slug)).filter(Boolean)
  return { animations: resolved, unavailableCount: requested.length - resolved.length }
}
