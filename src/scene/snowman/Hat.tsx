import { useMemo } from 'react'
import { LatheGeometry, Vector2 } from 'three'
import { HAT_POSITION, HAT_ROTATION } from './hatPlacement.ts'

/** Crown wall radius at local height y (slight flare toward the top). */
function crownR(y: number) {
  const t = Math.min(Math.max((y - 0.1) / 0.62, 0), 1)
  return 0.515 + 0.045 * t * t
}

function hatProfile() {
  const p: [number, number][] = []
  // underside of the brim, rounded and slightly curled edge
  p.push([0.001, 0], [0.35, 0], [0.62, 0.004], [0.75, 0.016], [0.805, 0.036])
  // rounded curled lip
  for (let i = 0; i <= 8; i++) {
    const a = -0.5 + (i / 8) * 2.0 // radians sweep around the lip
    p.push([0.795 + 0.04 * Math.cos(a), 0.072 + 0.04 * Math.sin(a) - 0.01])
  }
  // top of brim sloping gently down to the crown
  p.push([0.75, 0.1], [0.68, 0.088], [0.6, 0.076], [0.545, 0.074])
  // crown wall with flare
  for (let i = 0; i <= 10; i++) {
    const y = 0.09 + (i / 10) * 0.6
    p.push([crownR(y), y])
  }
  // rounded top edge
  const rTop = crownR(0.69)
  const rr = 0.07
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * (Math.PI / 2)
    p.push([rTop - rr + rr * Math.cos(a), 0.69 + rr * Math.sin(a)])
  }
  p.push([0.3, 0.76], [0.001, 0.76])
  return p.map(([x, y]) => new Vector2(x, y))
}

function bandProfile() {
  const y0 = 0.1
  const y1 = 0.34
  const o = 0.014
  const p: [number, number][] = [
    [crownR(y0) - 0.02, y0],
    [crownR(y0) + 0.006, y0],
    [crownR(y0) + o, y0 + 0.012],
  ]
  for (let i = 1; i < 6; i++) {
    const y = y0 + 0.012 + (i / 6) * (y1 - y0 - 0.024)
    p.push([crownR(y) + o, y])
  }
  p.push([crownR(y1) + o, y1 - 0.012], [crownR(y1) + 0.006, y1], [crownR(y1) - 0.02, y1])
  return p.map(([x, y]) => new Vector2(x, y))
}

export function Hat() {
  const hatGeo = useMemo(() => new LatheGeometry(hatProfile(), 96), [])
  const bandGeo = useMemo(() => new LatheGeometry(bandProfile(), 96), [])
  return (
    <group position={HAT_POSITION} rotation={HAT_ROTATION} scale={[1, 0.88, 1]}>
      <mesh geometry={hatGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#282a3c" roughness={0.9} />
      </mesh>
      <mesh geometry={bandGeo} castShadow receiveShadow>
        <meshStandardMaterial color="#a31a38" roughness={0.75} />
      </mesh>
    </group>
  )
}
