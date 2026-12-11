import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import type { LiverySpec } from '../../three/liveries'
import type { AircraftSpec } from '../../three/specs'
import { realModelFor, recolorTexture } from '../../three/realModels'
import { buildTitleDecals } from '../../three/titleDecals'

interface Fit {
  rotationY: number
  scale: number
  center: THREE.Vector3
  span: number
  height: number
}

/** Orienta el modelo con la cola hacia +Z (la deriva marca la cola) y lo escala a su largo real. */
function fitModel(root: THREE.Object3D, realLength: number): Fit {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const size = box.getSize(new THREE.Vector3())
  const center = box.getCenter(new THREE.Vector3())
  const topY = box.max.y - size.y * 0.12
  const acc = new THREE.Vector3()
  let n = 0
  const v = new THREE.Vector3()
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const pos = m.geometry.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(m.matrixWorld)
      if (v.y > topY) {
        acc.add(v)
        n++
      }
    }
  })
  const fin = n ? acc.divideScalar(n) : center.clone()
  const dx = (fin.x - center.x) / (size.x / 2)
  const dz = (fin.z - center.z) / (size.z / 2)
  let rotationY: number
  let length: number
  let span: number
  if (Math.abs(dx) > Math.abs(dz)) {
    rotationY = dx > 0 ? -Math.PI / 2 : Math.PI / 2
    length = size.x
    span = size.z
  } else {
    rotationY = dz > 0 ? 0 : Math.PI
    length = size.z
    span = size.x
  }
  const scale = realLength / length
  return { rotationY, scale, center, span: span * scale, height: size.y * scale }
}

function NavLight({ position, color, flash, night }: { position: [number, number, number]; color: string; flash?: 'strobe' | 'beacon'; night: boolean }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    ref.current.visible = flash === 'strobe' ? t % 1.2 < 0.06 || (t % 1.2 > 0.16 && t % 1.2 < 0.22) : flash === 'beacon' ? t % 1 < 0.12 : true
  })
  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[night ? 0.3 : 0.14, 12, 12]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  )
}

export default function RealAircraft({ type, spec, livery, callsign, night }: { type: string | null; spec: AircraftSpec; livery: LiverySpec; callsign: string; night: boolean }) {
  const { cfg, lengthScale } = realModelFor(type)
  const gltf = useGLTF(cfg.url)

  const { scene, fit, textures } = useMemo(() => {
    const scene = gltf.scene.clone(true)
    let textures: ReturnType<typeof recolorTexture> | null = null
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const src = m.material as THREE.MeshStandardMaterial
      const img = src.map?.image as (CanvasImageSource & { width: number; height: number }) | undefined
      if (img && !textures) textures = recolorTexture(img, cfg, livery, callsign)
      m.material = new THREE.MeshPhysicalMaterial({
        map: textures?.map ?? src.map,
        emissiveMap: textures?.emissiveMap ?? null,
        emissive: new THREE.Color('#ffffff'),
        emissiveIntensity: 0,
        roughness: 0.32,
        metalness: 0.12,
        clearcoat: 0.7,
        clearcoatRoughness: 0.2,
        side: THREE.DoubleSide,
      })
    })
    const fit = fitModel(scene, spec.length)
    return { scene, fit, textures: textures as ReturnType<typeof recolorTexture> | null }
  }, [gltf, cfg, livery, callsign, spec.length])

  useEffect(() => {
    scene.traverse((o) => {
      const m = o as THREE.Mesh
      if (m.isMesh) (m.material as THREE.MeshPhysicalMaterial).emissiveIntensity = night ? 1.6 : 0
    })
  }, [scene, night])

  useEffect(
    () => () => {
      textures?.map.dispose()
      textures?.emissiveMap.dispose()
    },
    [textures],
  )

  const half = fit.span / 2
  const len = spec.length * lengthScale
  const frameRef = useRef<THREE.Group>(null)

  // nombre de la aerolínea proyectado en cada costado
  useEffect(() => {
    const frame = frameRef.current
    if (!frame) return
    let mesh: THREE.Mesh | null = null
    scene.traverse((o) => {
      if (!mesh && (o as THREE.Mesh).isMesh) mesh = o as THREE.Mesh
    })
    if (!mesh) return
    const target: THREE.Mesh = mesh
    const decals = buildTitleDecals(target, frame, livery, len)
    decals.forEach((d) => target.add(d))
    return () => {
      decals.forEach((d) => {
        target.remove(d)
        d.geometry.dispose()
      })
      const mat = decals[0]?.material as THREE.MeshStandardMaterial | undefined
      mat?.map?.dispose()
      mat?.dispose()
    }
  }, [scene, livery, len])

  return (
    <group ref={frameRef}>
      <group scale={[1, 1, lengthScale]}>
        <group rotation={[0, fit.rotationY, 0]} scale={fit.scale}>
          <primitive object={scene} position={[-fit.center.x, -fit.center.y, -fit.center.z]} />
        </group>
      </group>
      {/* luces: roja a babor (-X), verde a estribor (+X) */}
      <NavLight position={[-half, 0.2, len * 0.12]} color="#ff2a2a" night={night} />
      <NavLight position={[half, 0.2, len * 0.12]} color="#22ff66" night={night} />
      <NavLight position={[-half, 0.2, len * 0.14]} color="#ffffff" flash="strobe" night={night} />
      <NavLight position={[half, 0.2, len * 0.14]} color="#ffffff" flash="strobe" night={night} />
      <NavLight position={[0, fit.height * 0.22, 0]} color="#ff3b1f" flash="beacon" night={night} />
      <NavLight position={[0, len * 0.04, len * 0.5]} color="#ffffff" flash="strobe" night={night} />
      {night && <pointLight position={[0, fit.height * 0.9, len * 0.3]} color="#fff2d6" intensity={60} distance={25} />}
    </group>
  )
}

for (const url of ['/models/amvlab/A320.glb']) useGLTF.preload(url)
