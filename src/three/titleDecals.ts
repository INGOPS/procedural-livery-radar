import * as THREE from 'three'
import { DecalGeometry } from 'three/examples/jsm/geometries/DecalGeometry.js'
import type { LiverySpec } from './liveries'

/** Textura transparente con el nombre de la aerolínea (y marca abstracta opcional). */
function titleTexture(liv: NonNullable<LiverySpec['title']>) {
  const font = `${liv.italic ? 'italic ' : ''}900 160px ${liv.font ?? 'Arial, sans-serif'}`
  const probe = document.createElement('canvas').getContext('2d')!
  probe.font = font
  const tw = probe.measureText(liv.text).width
  const mark = liv.accent ? 150 : 0
  const c = document.createElement('canvas')
  c.width = Math.ceil(tw + mark + 40)
  c.height = 220
  const ctx = c.getContext('2d')!
  ctx.font = font
  ctx.textBaseline = 'middle'
  if (liv.accent) {
    ctx.fillStyle = liv.accent
    ctx.beginPath()
    ctx.ellipse(70, 110, 46, 66, -0.5, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = liv.color
  ctx.fillText(liv.text, mark + 10, 112)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 8
  return { texture: t, aspect: c.width / c.height }
}

/**
 * Proyecta el nombre en ambos costados del fuselaje. `frame` es el grupo raíz del avión
 * (cola hacia +Z, estribor +X); las posiciones se calculan en ese sistema con raycasts.
 */
export function buildTitleDecals(mesh: THREE.Mesh, frame: THREE.Object3D, liv: LiverySpec, length: number): THREE.Mesh[] {
  if (!liv.title) return []
  frame.updateWorldMatrix(true, true)
  const toWorld = frame.matrixWorld
  const frameQuat = new THREE.Quaternion()
  frame.getWorldQuaternion(frameQuat)
  const ray = new THREE.Raycaster()
  // estación de medición delante de los motores; el texto parte desde ahí hacia la cola
  const z = -length / 2 + length * 0.17

  // perfil vertical del fuselaje en esa estación: barrido de rayos horizontales desde estribor
  const hits: { y: number; x: number }[] = []
  for (let y = -8; y <= 8; y += 0.08) {
    const origin = new THREE.Vector3(40, y, z).applyMatrix4(toWorld)
    const dir = new THREE.Vector3(-1, 0, 0).applyQuaternion(frameQuat)
    ray.set(origin, dir)
    const h = ray.intersectObject(mesh, false)[0]
    if (h) {
      const local = frame.worldToLocal(h.point.clone())
      if (Math.abs(local.z - z) < 0.5) hits.push({ y, x: local.x })
    }
  }
  if (hits.length < 5) return []
  // el fuselaje es el tramo continuo más alto donde los impactos están cerca del eje
  const maxX = Math.max(...hits.map((h) => h.x))
  const body = hits.filter((h) => h.x > maxX * 0.6)
  const yTop = Math.max(...body.map((h) => h.y))
  const yBot = Math.min(...body.map((h) => h.y))
  const R = (yTop - yBot) / 2
  const yc = (yTop + yBot) / 2
  const yTitle = yc + R * 0.5
  if (import.meta.env.DEV) console.info('[titleDecals]', JSON.stringify({ n: hits.length, maxX, yTop, yBot, R, yc, z }))

  const { texture, aspect } = titleTexture(liv.title)
  const height = Math.min(R * 0.72, liv.title.sizeM * 1.5)
  const width = height * aspect
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -4,
    roughness: 0.35,
  })

  const decals: THREE.Mesh[] = []
  for (const side of [1, -1]) {
    // centro del texto: borde cercano a la nariz en z, el texto se extiende hacia la cola
    const center = new THREE.Vector3(side * R * 0.9, yTitle, z + width / 2).applyMatrix4(toWorld)
    const localRot = new THREE.Euler(0, side === 1 ? Math.PI / 2 : -Math.PI / 2, 0)
    const q = frameQuat.clone().multiply(new THREE.Quaternion().setFromEuler(localRot))
    const geo = new DecalGeometry(mesh, center, new THREE.Euler().setFromQuaternion(q), new THREE.Vector3(width, height, R * 1.1))
    // separa la calcomanía 2 cm de la superficie (con depth buffer logarítmico el polygonOffset no aplica)
    const pos = geo.attributes.position as THREE.BufferAttribute
    const nor = geo.attributes.normal as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      pos.setXYZ(i, pos.getX(i) + nor.getX(i) * 0.02, pos.getY(i) + nor.getY(i) * 0.02, pos.getZ(i) + nor.getZ(i) * 0.02)
    }
    // la geometría queda en coordenadas de mundo: se pasa al espacio local de la malla
    geo.applyMatrix4(mesh.matrixWorld.clone().invert())
    decals.push(new THREE.Mesh(geo, material))
  }
  return decals
}
