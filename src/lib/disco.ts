import { lantern } from './lantern.ts'
import { night } from './night.ts'

/** Secret: unlocked by playing the first line of Jingle Bells on the smile. */
export const disco = {
  on: false,
  /** Eased, 0 to 1. */
  level: 0,
  /** Radians the mirror ball has turned. */
  spin: 0,
}

// Jingle bells, jingle bells, jingle all the way (coals counted from 0)
const TUNE = '2,2,2,2,2,2,2,4,0,1,2'
const TUNE_LENGTH = TUNE.split(',').length

let played: number[] = []

/** Hears each note played. The tune starts the disco, and again stops it. */
export function hearNote(note: number) {
  played = [...played, note].slice(-TUNE_LENGTH)
  if (played.join() !== TUNE) return
  played = []
  disco.on = !disco.on
  if (disco.on) {
    night.on = true
    lantern.on = true
  }
}
