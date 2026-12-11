import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import {
  CuboidCollider,
  RigidBody,
  useAfterPhysicsStep,
  useRevoluteJoint,
  type RapierRigidBody,
} from '@react-three/rapier'
import { CatmullRomCurve3, MathUtils, TubeGeometry, Vector3 } from 'three'
import { door as doorState } from '../../lib/door.ts'
import { grabCursor, startDrag } from '../../lib/drag.ts'
import { sound } from '../../lib/sound.ts'
import { createSlab } from '../../lib/slab.ts'
import { FACE_Z, OPENING_HEIGHT, OPENING_WIDTH, OPENING_Y } from './dimensions.ts'

const MAX_ANGLE = MathUtils.degToRad(110)
const OPEN_ANGLE = MathUtils.degToRad(75)
const START_ANGLE = MathUtils.degToRad(35)
const LATCH_ANGLE = MathUtils.degToRad(10)
const CLICK_PIXELS = 5
const DRAG_STEPS = 12
/** Slower knocks than this, in radians per second, make no sound. */
const QUIET_SPEED = 0.15

const HINGE: [number, number, number] = [0.82, OPENING_Y, FACE_Z + 0.005]
const WIDTH = OPENING_WIDTH + 0.1
const HEIGHT = OPENING_HEIGHT + 0.06
const DEPTH = 0.15

function doorAngle(body: RapierRigidBody) {
  const { y, w } = body.rotation()
  return 2 * Math.atan2(y, w)
}

export function Door() {
  const frame = useRef<RapierRigidBody>(null!)
  const door = useRef<RapierRigidBody>(null!)
  const target = useRef(START_ANGLE)
  const applied = useRef(Number.NaN)
  const isShut = useRef(false)
  const { camera, gl, controls } = useThree()

  const joint = useRevoluteJoint(frame, door, [
    [0, 0, 0],
    [0, 0, 0],
    [0, 1, 0],
    [0, MAX_ANGLE],
  ])

  const panel = useMemo(
    () => createSlab({ width: WIDTH, height: HEIGHT, depth: DEPTH, radius: 0.24, bevel: 0.065, dome: 0.05 }),
    [],
  )
  const liner = useMemo(
    () =>
      createSlab({
        width: WIDTH - 0.24,
        height: HEIGHT - 0.24,
        depth: 0.06,
        radius: 0.16,
        bevel: 0.03,
      }),
    [],
  )
  const handle = useMemo(() => {
    const curve = new CatmullRomCurve3(
      [
        [0, -0.38, 0],
        [0, -0.385, 0.1],
        [0, -0.3, 0.145],
        [0, 0, 0.16],
        [0, 0.3, 0.145],
        [0, 0.385, 0.1],
        [0, 0.38, 0],
      ].map(([x, y, z]) => new Vector3(x, y, z)),
    )
    return new TubeGeometry(curve, 60, 0.04, 14)
  }, [])

  useEffect(
    () => () => {
      panel.dispose()
      liner.dispose()
      handle.dispose()
    },
    [panel, liner, handle],
  )

  useFrame(() => {
    if (!joint.current || applied.current === target.current) return
    applied.current = target.current
    joint.current.setLimits(0, MAX_ANGLE)
    joint.current.configureMotorPosition(target.current, 45, 16)
    door.current.wakeUp()
  })

  // The solver's joint limits are springy enough to swing through the snowman,
  // so make the ends of the swing solid, with a little bounce.
  useAfterPhysicsStep(() => {
    const body = door.current
    const angle = doorAngle(body)
    const stop = MathUtils.clamp(angle, 0, MAX_ANGLE)
    // Going by the last step's speed, as hitting the stop has already killed this one's
    const lastSpeed = doorState.speed
    doorState.angle = stop
    doorState.speed = body.angvel().y
    if (!isShut.current && stop < 0.01) {
      isShut.current = true
      if (lastSpeed < -QUIET_SPEED) sound.shut(Math.min(1, -lastSpeed / 2))
    } else if (isShut.current && stop > 0.03) {
      isShut.current = false
      sound.unseal()
    }
    if (angle === stop) return
    body.setRotation({ x: 0, y: Math.sin(stop / 2), z: 0, w: Math.cos(stop / 2) }, true)
    const spin = body.angvel().y
    const outward = (angle - stop) * spin > 0
    body.setAngvel({ x: 0, y: outward ? -0.2 * spin : spin, z: 0 }, true)
  })

  /** Turns a grab point on the door into screen pixels for a given door angle. */
  const toScreen = (reach: number, y: number, angle: number) => {
    const p = new Vector3(
      HINGE[0] - reach * Math.cos(angle),
      y,
      HINGE[2] + reach * Math.sin(angle),
    ).project(camera)
    const rect = gl.domElement.getBoundingClientRect()
    return { x: (p.x * rect.width) / 2, y: (-p.y * rect.height) / 2 }
  }

  const onPointerDown = (event: ThreeEvent<PointerEvent>) => {
    const { x, y, z } = event.point
    const reach = Math.max(0.4, Math.hypot(x - HINGE[0], z - HINGE[2]))
    const wasOpen = target.current > LATCH_ANGLE
    let dragged = doorAngle(door.current)
    let last = { x: event.nativeEvent.clientX, y: event.nativeEvent.clientY }

    startDrag(event, controls, {
      move: (e) => {
        const started = Math.hypot(
          e.clientX - event.nativeEvent.clientX,
          e.clientY - event.nativeEvent.clientY,
        )
        const dx = e.clientX - last.x
        const dy = e.clientY - last.y
        last = { x: e.clientX, y: e.clientY }
        // Follow the pointer in small steps, since the projection bends as the door turns.
        for (let i = 0; i < DRAG_STEPS; i++) {
          // How far the grabbed point moves on screen per radian of swing
          const from = toScreen(reach, y, dragged)
          const to = toScreen(reach, y, dragged + 0.02)
          const jx = (to.x - from.x) / 0.02
          const jy = (to.y - from.y) / 0.02
          // The floor keeps it controllable when the door swings straight at the camera
          const size = Math.max(jx * jx + jy * jy, 120 ** 2) * DRAG_STEPS
          dragged = MathUtils.clamp(dragged + (dx * jx + dy * jy) / size, 0, MAX_ANGLE)
        }
        if (started > CLICK_PIXELS) target.current = dragged
      },
      end: (e, distance) => {
        if (e.type === 'pointercancel') return
        if (distance <= CLICK_PIXELS) target.current = wasOpen ? 0 : OPEN_ANGLE
        else if (target.current < LATCH_ANGLE) target.current = 0
      },
    })
  }

  return (
    <>
      <RigidBody ref={frame} type="fixed" colliders={false} position={HINGE} />
      <RigidBody
        ref={door}
        colliders={false}
        position={HINGE}
        rotation={[0, START_ANGLE, 0]}
        gravityScale={0}
        canSleep
      >
        <CuboidCollider
          args={[WIDTH / 2, HEIGHT / 2, DEPTH / 2]}
          position={[-WIDTH / 2, 0, DEPTH / 2]}
          sensor
          density={1}
        />
        <group onPointerDown={onPointerDown} {...grabCursor}>
          <mesh geometry={panel} position={[-WIDTH / 2, 0, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#f0eef8" roughness={0.42} />
          </mesh>
          <mesh
            geometry={liner}
            position={[-WIDTH / 2, 0, 0.015]}
            rotation={[0, Math.PI, 0]}
            receiveShadow
          >
            <meshStandardMaterial color="#fff0d8" roughness={0.6} />
          </mesh>
          <group position={[-WIDTH + 0.24, -0.04, DEPTH]}>
            <mesh geometry={handle} castShadow receiveShadow>
              <meshStandardMaterial color="#cfccd8" roughness={0.32} metalness={0.45} />
            </mesh>
          </group>
          {[0.48, -0.48].map((y) => (
            <mesh key={y} position={[0.015, y, DEPTH * 0.55]} castShadow>
              <capsuleGeometry args={[0.035, 0.15, 6, 14]} />
              <meshStandardMaterial color="#9a97a6" roughness={0.4} metalness={0.4} />
            </mesh>
          ))}
        </group>
      </RigidBody>
    </>
  )
}
