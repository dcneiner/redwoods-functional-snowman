import { useEffect, useState } from 'react'
import { sound } from './lib/sound.ts'

export function MuteButton() {
  const [muted, setMuted] = useState(sound.isMuted)

  useEffect(() => {
    // Which of these counts as permission to play sound varies by browser.
    const events = ['pointerdown', 'pointerup', 'keydown'] as const
    events.forEach((name) => window.addEventListener(name, sound.start, true))
    document.addEventListener('visibilitychange', sound.onVisibilityChange)
    return () => {
      events.forEach((name) => window.removeEventListener(name, sound.start, true))
      document.removeEventListener('visibilitychange', sound.onVisibilityChange)
    }
  }, [])

  const label = muted ? 'Turn sound on' : 'Mute sound'
  return (
    <button
      type="button"
      className="mute"
      aria-label={label}
      title={label}
      onClick={() => {
        sound.setMuted(!muted)
        setMuted(!muted)
      }}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor" />
        {muted ? <path d="m16 9.5 5 5m0-5-5 5" /> : <path d="M15.5 9a4.2 4.2 0 0 1 0 6m2.8-8.8a8.2 8.2 0 0 1 0 11.6" />}
      </svg>
    </button>
  )
}
