/** Outside temperature range on the thermometer, in °F. */
export const MIN_TEMP = -20
export const MAX_TEMP = 40

/**
 * Shared per-frame state. Deliberately a plain object: it changes every frame
 * while dragging, so it is read in useFrame rather than through React state.
 */
export const climate = {
  /** Where the thermometer was dragged to. Starts where the hero image has it. */
  target: 5,
  /** Eased value everything is drawn from. */
  temp: 5,
}

/**
 * How hard the fridge's light has to work, 0 to 1. It is a heater: the colder
 * it is outside, the brighter it burns to stop the fridge becoming a freezer.
 */
export const heat = () => (MAX_TEMP - climate.temp) / (MAX_TEMP - MIN_TEMP)

/** Thermometer reading as a 0 to 1 height up the tube. */
export const reading = () => 1 - heat()

export function setReading(t: number) {
  const clamped = Math.min(1, Math.max(0, t))
  climate.target = MIN_TEMP + clamped * (MAX_TEMP - MIN_TEMP)
}
