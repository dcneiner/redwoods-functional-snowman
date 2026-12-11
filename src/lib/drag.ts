import type { ThreeEvent } from '@react-three/fiber'

interface Handlers {
  move?: (event: PointerEvent) => void
  end?: (event: PointerEvent, distance: number) => void
}

/**
 * Follows a pointer from a mesh's pointerdown until release, anywhere on the
 * page, with the orbit controls switched off in the meantime.
 */
export function startDrag(
  event: ThreeEvent<PointerEvent>,
  controls: unknown,
  { move, end }: Handlers,
) {
  if (event.nativeEvent.button !== 0) return
  event.stopPropagation()
  const orbit = controls as { enabled: boolean } | null
  if (orbit) orbit.enabled = false
  document.body.style.cursor = 'grabbing'

  const { pointerId, clientX, clientY } = event.nativeEvent
  let distance = 0

  const onMove = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return
    distance = Math.max(distance, Math.hypot(e.clientX - clientX, e.clientY - clientY))
    move?.(e)
  }
  const onEnd = (e: PointerEvent) => {
    if (e.pointerId !== pointerId) return
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onEnd)
    window.removeEventListener('pointercancel', onEnd)
    if (orbit) orbit.enabled = true
    document.body.style.cursor = ''
    end?.(e, distance)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onEnd)
  window.addEventListener('pointercancel', onEnd)
}

export const grabCursor = {
  onPointerOver: () => {
    if (document.body.style.cursor !== 'grabbing') document.body.style.cursor = 'grab'
  },
  onPointerOut: () => {
    if (document.body.style.cursor !== 'grabbing') document.body.style.cursor = ''
  },
}
