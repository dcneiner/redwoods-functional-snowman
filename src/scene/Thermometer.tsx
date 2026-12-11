import { useMemo, useRef } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { CanvasTexture, Group, Mesh, SRGBColorSpace, Vector3 } from 'three'
import { MAX_TEMP, MIN_TEMP, reading, setReading } from '../lib/climate.ts'
import { grabCursor, startDrag } from '../lib/drag.ts'
import { createSnowMaterial } from '../lib/snowMaterial.ts'

const FACE = { width: 0.28, height: 0.72 }
/** Ends of the scale, relative to the middle of the board. */
const LOW = -0.19
const HIGH = 0.29
const BULB = -0.27

function createScale() {
  const canvas = document.createElement('canvas')
  canvas.width = 448
  canvas.height = 1152
  const ctx = canvas.getContext('2d')!
  const unit = canvas.height / FACE.height
  ctx.fillStyle = '#fdf6ee'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.strokeStyle = ctx.fillStyle = '#4b3a3c'
  ctx.textBaseline = 'middle'
  const steps = (MAX_TEMP - MIN_TEMP) / 5
  const mid = canvas.width / 2
  for (let i = 0; i <= steps; i++) {
    const temp = MIN_TEMP + i * 5
    const y = canvas.height / 2 - (LOW + (i / steps) * (HIGH - LOW)) * unit
    const major = temp % 10 === 0
    const length = major ? 52 : 28
    ctx.lineWidth = major ? 8 : 5
    for (const side of [-1, 1]) {
      ctx.beginPath()
      ctx.moveTo(mid + side * 50, y)
      ctx.lineTo(mid + side * (50 + length), y)
      ctx.stroke()
    }
    if (temp % 10 === 0) {
      ctx.font = '700 50px system-ui, sans-serif'
      ctx.textAlign = 'right'
      ctx.fillText(String(temp).replace('-', '−'), mid - 112, y)
    }
  }
  ctx.font = '700 50px system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('°F', mid + 150, canvas.height / 2 - HIGH * unit)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  return texture
}

/** Drag the mercury to set how cold it is outside. Drawn in hero space. */
export function Thermometer() {
  const board = useRef<Group>(null!)
  const mercury = useRef<Mesh>(null!)
  const { camera, gl, controls } = useThree()
  const scale = useMemo(() => createScale(), [])
  const snow = useMemo(() => createSnowMaterial(), [])

  useFrame(() => {
    const top = LOW + reading() * (HIGH - LOW)
    const length = top - BULB
    mercury.current.scale.y = length
    mercury.current.position.y = BULB + length / 2
  })

  const follow = (clientX: number, clientY: number) => {
    const rect = gl.domElement.getBoundingClientRect()
    const toScreen = (y: number) => {
      const p = board.current.localToWorld(new Vector3(0, y, 0)).project(camera)
      return {
        x: rect.left + ((p.x + 1) * rect.width) / 2,
        y: rect.top + ((1 - p.y) * rect.height) / 2,
      }
    }
    const a = toScreen(LOW)
    const b = toScreen(HIGH)
    const [dx, dy] = [b.x - a.x, b.y - a.y]
    setReading(((clientX - a.x) * dx + (clientY - a.y) * dy) / (dx * dx + dy * dy))
  }

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    if (event.nativeEvent.button !== 0) return
    follow(event.nativeEvent.clientX, event.nativeEvent.clientY)
    startDrag(event, controls, { move: (e) => follow(e.clientX, e.clientY) })
  }

  return (
    <group position={[1.76, 0, 0]} rotation={[0, 0, -0.03]}>
      <RoundedBox args={[0.1, 0.8, 0.08]} radius={0.02} position={[0, 0.2, -0.04]} castShadow>
        <meshStandardMaterial color="#a87458" roughness={0.85} />
      </RoundedBox>
      <group ref={board} position={[0, 0.92, 0]}>
        <RoundedBox args={[0.38, 0.84, 0.1]} radius={0.04} castShadow receiveShadow>
          <meshStandardMaterial color="#b98063" roughness={0.8} />
        </RoundedBox>
        <mesh position={[0, 0, 0.053]}>
          <planeGeometry args={[FACE.width, FACE.height]} />
          <meshStandardMaterial map={scale} roughness={0.6} />
        </mesh>
        {/* Glass tube and bulb */}
        <mesh position={[0, (LOW + HIGH) / 2 - 0.02, 0.06]}>
          <capsuleGeometry args={[0.022, HIGH - LOW + 0.06, 8, 16]} />
          <meshStandardMaterial color="#b9b4c9" roughness={0.2} />
        </mesh>
        <mesh ref={mercury} position={[0, 0, 0.066]}>
          <cylinderGeometry args={[0.019, 0.019, 1, 16]} />
          <meshStandardMaterial color="#d81f2a" roughness={0.3} emissive="#7a0a10" />
        </mesh>
        <mesh position={[0, BULB, 0.07]}>
          <sphereGeometry args={[0.048, 24, 16]} />
          <meshStandardMaterial color="#d81f2a" roughness={0.25} emissive="#7a0a10" />
        </mesh>
        <mesh material={snow} position={[0, 0.43, 0]} scale={[0.23, 0.12, 0.13]} castShadow>
          <sphereGeometry args={[1, 32, 20]} />
        </mesh>
        {/* Generous invisible grab area */}
        <mesh position={[0, 0, 0.05]} onPointerDown={onPointerDown} {...grabCursor}>
          <boxGeometry args={[0.5, 0.95, 0.25]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      </group>
    </group>
  )
}
