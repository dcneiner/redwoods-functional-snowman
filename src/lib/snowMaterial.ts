import { MeshStandardMaterial, type ColorRepresentation } from 'three'

/** Matte white with a fine, procedural bump, so it needs no UVs. */
export function createSnowMaterial(color: ColorRepresentation = '#f6f5ff') {
  const material = new MeshStandardMaterial({ color, roughness: 0.92 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSnow = position;')
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSnow;
        float snowHash(vec3 p) {
          p = fract(p * 0.3183099 + 0.1);
          p *= 17.0;
          return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
        }
        float snowNoise(vec3 p) {
          vec3 i = floor(p), f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(mix(snowHash(i), snowHash(i + vec3(1,0,0)), f.x),
                mix(snowHash(i + vec3(0,1,0)), snowHash(i + vec3(1,1,0)), f.x), f.y),
            mix(mix(snowHash(i + vec3(0,0,1)), snowHash(i + vec3(1,0,1)), f.x),
                mix(snowHash(i + vec3(0,1,1)), snowHash(i + vec3(1,1,1)), f.x), f.y), f.z);
        }
        float snowHeight(vec3 p) {
          return snowNoise(p * 9.0) * 0.016 + snowNoise(p * 55.0) * 0.0016;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          float e = 0.008;
          float h = snowHeight(vSnow);
          vec3 grad = vec3(
            snowHeight(vSnow + vec3(e, 0, 0)) - h,
            snowHeight(vSnow + vec3(0, e, 0)) - h,
            snowHeight(vSnow + vec3(0, 0, e)) - h) / e;
          normal = normalize(normal - 0.8 * (viewMatrix * vec4(grad, 0.0)).xyz);
        }`,
      )
  }
  return material
}
