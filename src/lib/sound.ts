import discoTrack from '../assets/disco.m4a'
import { heat } from './climate.ts'
import { disco } from './disco.ts'
import { door } from './door.ts'
import { lantern } from './lantern.ts'
import { night } from './night.ts'
import { wind } from './wind.ts'

/**
 * Every sound is synthesized here with Web Audio, apart from the disco track.
 * Browsers only allow sound after the visitor interacts, so nothing is built
 * until start() is called from a click or key press.
 */

const MUTED_KEY = 'snowman-muted'
const FADE_IN = 2.5
const VOLUME = 0.9
const MUSIC_VOLUME = 0.6

// The track repeats every 48 seconds. Looping from just after its start keeps
// the seam clear of any silence the encoder added there.
const LOOP_START = 0.5
const LOOP_LENGTH = 48

/** C to G: the five notes that Jingle Bells needs. */
const BELL_NOTES = [523.25, 587.33, 659.26, 698.46, 783.99]

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

function createEngine() {
  const ctx = new AudioContext()
  const noise = createPinkNoise(ctx)

  const master = ctx.createGain()
  master.gain.value = muted ? 0 : VOLUME
  const limiter = ctx.createDynamicsCompressor()
  master.connect(limiter).connect(ctx.destination)

  // Continuous sounds fade in; one-off effects are heard straight away.
  const ambience = ctx.createGain()
  ambience.gain.value = 0
  // Quieter while the disco's music plays
  const background = ctx.createGain()
  ambience.connect(background).connect(master)

  const gain = (to: AudioNode, value = 0) => {
    const node = ctx.createGain()
    node.gain.value = value
    node.connect(to)
    return node
  }
  const filter = (to: AudioNode, type: BiquadFilterType, frequency: number, q: number) => {
    const node = ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = frequency
    node.Q.value = q
    node.connect(to)
    return node
  }
  const tone = (to: AudioNode, type: OscillatorType, frequency: number) => {
    const node = ctx.createOscillator()
    node.type = type
    node.frequency.value = frequency
    node.connect(to)
    node.start()
    return node
  }
  const noiseLoop = (to: AudioNode, rate: number) => {
    const node = ctx.createBufferSource()
    node.buffer = noise
    node.loop = true
    node.playbackRate.value = rate
    node.connect(to)
    node.start()
  }

  // Wind: a broad rush, plus a narrow whistle that comes and goes
  const airy = filter(ambience, 'highpass', 170, 0.5)
  const rush = gain(airy)
  const rushTone = filter(rush, 'bandpass', 480, 0.6)
  noiseLoop(rushTone, 1)
  const whistle = gain(ambience)
  const whistleTone = filter(whistle, 'bandpass', 620, 9)
  noiseLoop(whistleTone, 0.83)

  // Fridge: a mains hum and its harmonics, muffled while the door is shut
  const hum = gain(ambience)
  const humTone = filter(hum, 'lowpass', 180, 0.7)
  tone(gain(humTone, 0.6), 'sine', 60)
  tone(gain(humTone, 1), 'triangle', 120)
  tone(gain(humTone, 0.35), 'sawtooth', 120.6)
  tone(gain(humTone, 0.3), 'sine', 240)

  // Lantern: a thin electric buzz
  const buzz = gain(ambience)
  tone(filter(buzz, 'bandpass', 1500, 2), 'sawtooth', 120)

  /** A decaying burst of filtered noise. */
  const burst = (
    type: BiquadFilterType,
    frequency: number,
    level: number,
    decay: number,
    delay = 0,
  ) => {
    const at = ctx.currentTime + delay
    const out = gain(master)
    out.gain.setValueAtTime(level, at)
    out.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    const source = ctx.createBufferSource()
    source.buffer = noise
    source.connect(filter(out, type, frequency, 0.8))
    source.start(at, Math.random() * (noise.duration - 1), decay)
    source.onended = () => out.disconnect()
  }

  /** A decaying pitch that drops, like something heavy being struck. */
  const knock = (from: number, to: number, level: number, decay: number) => {
    const at = ctx.currentTime
    const out = gain(master)
    out.gain.setValueAtTime(level, at)
    out.gain.exponentialRampToValueAtTime(0.0001, at + decay)
    const source = ctx.createOscillator()
    source.frequency.setValueAtTime(from, at)
    source.frequency.exponentialRampToValueAtTime(to, at + decay)
    source.connect(out)
    source.start(at)
    source.stop(at + decay)
    source.onended = () => out.disconnect()
  }

  const ease = (param: AudioParam, value: number, seconds = 0.12) =>
    param.setTargetAtTime(value, ctx.currentTime, seconds)

  // Disco: fetched once someone starts playing the bells
  let track: AudioBuffer | undefined
  let loading = false
  const loadTrack = async () => {
    if (loading || track) return
    loading = true
    try {
      const response = await fetch(discoTrack)
      track = await ctx.decodeAudioData(await response.arrayBuffer())
    } catch {
      // The disco will just be silent; the next note tries again.
    }
    loading = false
  }

  let stopMusic: (() => void) | undefined
  const startMusic = (buffer: AudioBuffer) => {
    const out = gain(master, MUSIC_VOLUME)
    const source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = LOOP_START
    source.loopEnd = LOOP_START + LOOP_LENGTH
    source.connect(out)
    // A beat's pause, so the last bell is heard
    source.start(ctx.currentTime + 0.5)
    source.onended = () => out.disconnect()
    stopMusic = () => {
      ease(out.gain, 0, 0.25)
      source.stop(ctx.currentTime + 1.5)
      stopMusic = undefined
    }
  }

  return {
    ctx,
    master,
    ambience,
    ease,

    /** Follows the scene; called every frame. */
    update() {
      if (!disco.on) stopMusic?.()
      else if (track && !stopMusic) startMusic(track)
      ease(background.gain, stopMusic ? 0.35 : 1, 0.4)

      const cold = heat()
      const n = night.level

      const { gust, strength } = wind
      ease(rush.gain, strength * lerp(0.42, 0.3, n))
      ease(rushTone.frequency, lerp(340, 760, strength) * lerp(1, 0.75, n))
      ease(whistle.gain, strength ** 2 * lerp(0.7, 0.95, n) * gust)
      ease(whistleTone.frequency, lerp(380, 760, gust) * lerp(1, 0.8, n) + cold * 120)

      const open = clamp01(door.angle / 1.2)
      ease(hum.gain, lerp(0.012, 0.034, open) * lerp(0.5, 1.15, cold))
      ease(humTone.frequency, lerp(170, 620, open))

      ease(buzz.gain, 0.012 * lantern.level)
    },

    /** The door meets the snowman; `force` is 0 to 1. */
    shut(force: number) {
      knock(120, 46, 0.3 + 0.4 * force, 0.2)
      burst('lowpass', 480, 0.8 + 0.8 * force, 0.13)
      // The rubber seal, then bottles rattling
      burst('bandpass', 1100, 0.18 * force, 0.2, 0.05)
      burst('highpass', 4200, 0.1 * force, 0.07, 0.04)
      burst('highpass', 5200, 0.06 * force, 0.06, 0.1)
    },

    /** The seal letting go as the door starts to open. */
    unseal() {
      burst('bandpass', 620, 1, 0.1)
      knock(90, 140, 0.12, 0.08)
    },

    /** A small bell; `note` is 0 to 4, low to high. */
    bell(note: number) {
      void loadTrack()
      const at = ctx.currentTime
      // Overtones fade faster than the note itself, as they do in metal
      for (const [overtone, level, decay] of [
        [1, 0.26, 1.6],
        [2, 0.1, 0.9],
        [3, 0.06, 0.5],
        [5.4, 0.035, 0.18],
      ]) {
        const out = gain(master)
        out.gain.setValueAtTime(0.0001, at)
        out.gain.exponentialRampToValueAtTime(level, at + 0.004)
        out.gain.exponentialRampToValueAtTime(0.0001, at + decay)
        const source = ctx.createOscillator()
        source.frequency.value = BELL_NOTES[note] * overtone
        source.connect(out)
        source.start(at)
        source.stop(at + decay)
        source.onended = () => out.disconnect()
      }
      // The jingle
      burst('highpass', 6500, 0.35, 0.09)
    },

    lanternClick(on: boolean) {
      burst('highpass', on ? 2600 : 2000, 1.6, 0.03)
      burst('bandpass', on ? 1700 : 1200, 2, 0.06, 0.012)
    },
  }
}

/** Pink noise, closer to wind than white, with its ends blended to loop cleanly. */
function createPinkNoise(ctx: AudioContext) {
  const seconds = 8
  const blend = Math.floor(ctx.sampleRate * 0.5)
  const length = ctx.sampleRate * seconds
  const raw = new Float32Array(length + blend)
  let b0 = 0
  let b1 = 0
  let b2 = 0
  let sum = 0
  for (let i = 0; i < raw.length; i++) {
    const white = Math.random() * 2 - 1
    b0 = 0.99765 * b0 + white * 0.099046
    b1 = 0.963 * b1 + white * 0.2965164
    b2 = 0.57 * b2 + white * 1.0526913
    raw[i] = b0 + b1 + b2 + white * 0.1848
    sum += raw[i] * raw[i]
  }
  const level = 0.2 / Math.sqrt(sum / raw.length)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) {
    const t = i / blend
    data[i] =
      level *
      (t < 1 ? raw[i] * Math.sqrt(t) + raw[length + i] * Math.sqrt(1 - t) : raw[i])
  }
  return buffer
}

// Storage can be unavailable, in private windows for example.
function readMuted() {
  try {
    return localStorage.getItem(MUTED_KEY) === 'yes'
  } catch {
    return false
  }
}

let muted = readMuted()
let engine: ReturnType<typeof createEngine> | undefined

export const sound = {
  isMuted: () => muted,

  setMuted(value: boolean) {
    muted = value
    try {
      localStorage.setItem(MUTED_KEY, value ? 'yes' : 'no')
    } catch {
      // The choice just won't be remembered.
    }
    engine?.ease(engine.master.gain, muted ? 0 : VOLUME, 0.05)
  },

  /** Safe to call on every interaction. */
  start() {
    if (!engine) {
      engine = createEngine()
      const { ambience, ctx } = engine
      ctx.addEventListener(
        'statechange',
        () => ambience.gain.setTargetAtTime(1, ctx.currentTime, FADE_IN / 3),
        { once: true },
      )
    }
    if (engine.ctx.state === 'suspended' && !document.hidden) void engine.ctx.resume()
  },

  /** Silent while the tab is in the background. */
  onVisibilityChange() {
    if (document.hidden) void engine?.ctx.suspend()
    else void engine?.ctx.resume()
  },

  update: () => engine?.update(),
  shut: (force: number) => engine?.shut(force),
  unseal: () => engine?.unseal(),
  bell: (note: number) => engine?.bell(note),
  lanternClick: (on: boolean) => engine?.lanternClick(on),
}

if (import.meta.hot) import.meta.hot.dispose(() => void engine?.ctx.close())
