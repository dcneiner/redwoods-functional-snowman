import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import {
  BufferAttribute,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  ShaderMaterial,
  SphereGeometry,
} from 'three'
import { disco } from '../lib/disco.ts'
import { fromHero, HERO_YAW } from '../lib/heroSpace.ts'
import { LANTERN_POSITION } from './Porch.tsx'

const SPIN_SPEED = 0.32
const REDUCED_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)')

/** Shared by every lit material in the scene. */
const uniforms = {
  uDisco: { value: 0 },
  uDiscoSpin: { value: 0 },
  uDiscoFrom: { value: fromHero(...LANTERN_POSITION) },
}

const SPOTS = /* glsl */ `
uniform float uDisco;
uniform float uDiscoSpin;
uniform vec3 uDiscoFrom;
varying vec3 vDiscoWorld;

// Coloured reflections thrown by a mirror ball: rows of dots around a sphere.
vec3 discoLight(vec3 worldNormal) {
  vec3 ray = vDiscoWorld - uDiscoFrom;
  float range = length(ray);
  ray /= range;
  float facing = max(dot(worldNormal, -ray), 0.0);

  const float STEP = 0.165;
  float latitude = asin(clamp(ray.y, -1.0, 1.0));
  float row = floor(latitude / STEP);
  float middle = (row + 0.5) * STEP;
  float around = max(5.0, floor(cos(middle) * 34.0));
  float turn = (atan(ray.z, ray.x) + uDiscoSpin + row * 0.7) / 6.2831853;
  float across = mod(turn * around, around);
  float column = floor(across);

  vec2 offset = vec2(
    (fract(across) - 0.5) * 6.2831853 * cos(middle) / around,
    latitude - middle);
  float dot_ = 1.0 - smoothstep(0.028, 0.048, length(offset));

  float pick = fract(sin(dot(vec2(row, column), vec2(12.9898, 78.233))) * 43758.5453);
  vec3 hue = 0.5 + 0.5 * cos(6.2831853 * (pick + vec3(0.0, 0.33, 0.67)));
  hue = mix(vec3(dot(hue, vec3(0.333))), hue, 1.5);
  return max(hue, 0.0) * dot_ * facing * 3.2 / (1.0 + 0.018 * range * range);
}
`

function addSpots(material: MeshStandardMaterial) {
  if (material.userData.disco) return
  material.userData.disco = true
  const original = material.onBeforeCompile
  material.onBeforeCompile = (shader, renderer) => {
    original.call(material, shader, renderer)
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vDiscoWorld;')
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        {
          vec4 p = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            p = instanceMatrix * p;
          #endif
          vDiscoWorld = (modelMatrix * p).xyz;
        }`,
      )
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\n${SPOTS}`)
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        if (uDisco > 0.001) {
          reflectedLight.directDiffuse += uDisco * diffuseColor.rgb
            * discoLight(inverseTransformDirection(normal, viewMatrix));
        }`,
      )
  }
  // Wrapping hides the original's source, which three uses to tell programs apart.
  material.customProgramCacheKey = () => `disco ${original.toString()}`
  material.needsUpdate = true
}

/** Flat facets that each catch a few fixed, coloured lights as the ball turns. */
function createBall() {
  const geometry = new SphereGeometry(0.135, 22, 14).toNonIndexed()
  geometry.computeVertexNormals()
  const pos = geometry.attributes.position
  // Two triangles make one mirror, so they share a tint.
  const tint = new Float32Array(pos.count)
  for (let i = 0; i < pos.count; i++) {
    const tile = Math.floor(i / 6)
    tint[i] = Math.abs(Math.sin(tile * 127.1) * 43758.5453) % 1
  }
  geometry.setAttribute('tint', new BufferAttribute(tint, 1))
  const material = new ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute float tint;
      varying vec3 vFacet;
      varying float vTint;
      void main() {
        vFacet = normalize(mat3(modelMatrix) * normal);
        vTint = tint;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vFacet;
      varying float vTint;
      vec3 glint(vec3 from, vec3 color) {
        return color * pow(max(dot(vFacet, normalize(from)), 0.0), 14.0);
      }
      void main() {
        vec3 color = vec3(0.16, 0.17, 0.24) + 0.45 * vTint * vTint;
        color += 2.6 * glint(vec3(0.5, 0.4, 1.0), vec3(1.0, 0.25, 0.7));
        color += 2.6 * glint(vec3(-0.6, -0.2, 1.0), vec3(0.2, 0.8, 1.0));
        color += 2.6 * glint(vec3(1.0, 0.1, 0.1), vec3(1.0, 0.8, 0.25));
        color += 2.6 * glint(vec3(0.1, -0.4, -1.0), vec3(0.5, 1.0, 0.4));
        gl_FragColor = vec4(color * (0.6 + 0.8 * vTint), 1.0);
      }`,
  })
  return { geometry, material }
}

export function Disco() {
  const ball = useRef<Mesh>(null!)
  const scene = useThree((state) => state.scene)
  const { geometry, material } = useMemo(() => createBall(), [])

  // Done up front, so there's no stutter when the secret is found.
  useEffect(() => {
    scene.traverse((object) => {
      const own = (object as Mesh).material
      for (const each of Array.isArray(own) ? own : [own]) {
        if (each instanceof MeshStandardMaterial) addSpots(each)
      }
    })
  }, [scene])

  useFrame((_, delta) => {
    disco.level = MathUtils.damp(disco.level, disco.on ? 1 : 0, 4, delta)
    disco.spin += Math.min(delta, 0.1) * SPIN_SPEED * (REDUCED_MOTION.matches ? 0.25 : 1)
    uniforms.uDisco.value = disco.level
    uniforms.uDiscoSpin.value = disco.spin
    ball.current.visible = disco.level > 0.02
    ball.current.scale.setScalar(Math.max(0.01, disco.level))
    ball.current.rotation.y = disco.spin * 2
  })

  return (
    <group rotation={[0, HERO_YAW, 0]}>
      <mesh ref={ball} geometry={geometry} material={material} position={LANTERN_POSITION} />
    </group>
  )
}
