const MIN_SHARED_SPEED = 0.25
const MAX_SHARED_SPEED = 4
const SPEED_STEP = 0.25

export function normalizeSharedSpeed(value) {
  if (value === null || value === undefined || value === '') return null
  const speed = Number(value)
  if (!Number.isFinite(speed) || speed < MIN_SHARED_SPEED || speed > MAX_SHARED_SPEED) return null
  const steps = speed / SPEED_STEP
  if (Math.abs(steps - Math.round(steps)) > 1e-8) return null
  return speed
}

export function parseSharedAnimationState(searchParams, animation) {
  const requestedVariant = searchParams?.get('variant') ?? null
  const hasVariant = Array.isArray(animation?.variants) &&
    animation.variants.some(variant => variant?.name === requestedVariant)
  return {
    variant: hasVariant ? requestedVariant : null,
    speed: normalizeSharedSpeed(searchParams?.get('speed') ?? null),
  }
}
