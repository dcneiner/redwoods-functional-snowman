import { heat } from './climate.ts'

/** One wind for the whole scene, so what you hear and what you see agree. */
export const wind = {
  /** How far into a gust we are, 0 to 1. */
  gust: 0.5,
  /** Overall force, 0 to 1: gusts, scaled up by the cold. */
  strength: 0.3,
}

let time = 0

export function updateWind(delta: number) {
  time += delta
  // Unrelated slow waves, so the gusts never noticeably repeat
  const wave =
    0.5 +
    0.3 * Math.sin(time * 0.37) +
    0.22 * Math.sin(time * 0.83 + 1.3) +
    0.14 * Math.sin(time * 1.9 + 4)
  wind.gust = Math.min(1, Math.max(0, wave))
  wind.strength = (0.3 + 0.7 * heat()) * (0.3 + 0.7 * wind.gust)
}
