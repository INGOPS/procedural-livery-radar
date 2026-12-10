import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { buildFin, buildFuselage, buildHStab, buildNacelle, buildWing } from '../../three/geometry'
import type { AircraftSpec } from '../../three/specs'
import type { LiverySpec } from '../../three/liveries'
import { createFuselageTextures, createTailTexture } from '../../three/textures'

function Engine({ spec, liv, position }: { spec: AircraftSpec; liv: LiverySpec; position: THREE.Vector3 }) {
  const fanRef = useRef<THREE.Group>(null)
  const { shell, plug, spinner } = useMemo(() => buildNacelle(spec), [spec])
  const D = spec.engineDiam
  useFrame((_, dt) => {
    if (fanRef.current) fanRef.current.rotation.z += dt * 18
  })
  const blades = 22
  return (
    <group position={position}>
      <mesh geometry={shell}>
        <meshPhysicalMaterial color={liv.engine} roughness={0.32} metalness={0.15} clearcoat={0.6} side={THREE.DoubleSide} />
      </mesh>
      {/* labio de toma de aire metálico */}
      <mesh position={[0, 0, 0.02]}>
        <torusGeometry args={[D * 0.43, D * 0.035, 12, 48]} />
        <meshStandardMaterial color={liv.engineLip} metalness={0.9} roughness={0.25} />
      </mesh>
      {/* fondo oscuro + fan */}
      <mesh position={[0, 0, D * 0.32]}>
        <circleGeometry args={[D * 0.45, 40]} />
        <meshStandardMaterial color="#14171c" side={THREE.DoubleSide} />
      </mesh>
      <group ref={fanRef} position={[0, 0, D * 0.28]}>
        {Array.from({ length: blades }, (_, i) => (
          <mesh key={i} rotation={[0, 0, (i / blades) * Math.PI * 2]} position={[0, 0, 0]}>
            <boxGeometry args={[D * 0.05, D * 0.8, 0.02]} />
            <meshStandardMaterial color="#8a9098" metalness={0.85} roughness={0.3} />
          </mesh>
        ))}
      </group>
      <mesh geometry={spinner}>
        <meshStandardMaterial color="#cfd3d8" metalness={0.8} roughness={0.25} />
      </mesh>
      <mesh geometry={plug}>
        <meshStandardMaterial color="#5b5f66" metalness={0.7} roughness={0.45} />
      </mesh>
      {/* pilón */}
      <mesh position={[0, D * 0.55, spec.engineLen * 0.5]}>
        <boxGeometry args={[D * 0.13, D * 0.42, spec.engineLen * 0.85]} />
        <meshStandardMaterial color={liv.wing} roughness={0.5} metalness={0.2} />
      </mesh>
    </group>
  )
}

function Light({ position, color, flash, night, size = 0.12 }: { position: THREE.Vector3; color: string; flash?: 'strobe' | 'beacon'; night: boolean; size?: number }) {
  const ref = useRef<THREE.Mesh>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    let on = true
    if (flash === 'strobe') on = t % 1.2 < 0.06 || (t % 1.2 > 0.16 && t % 1.2 < 0.22)
    if (flash === 'beacon') on = t % 1.0 < 0.12
    ref.current.visible = on
  })
  return (
    <mesh ref={ref} position={position}>
      <sphereGeometry args={[night ? size * 2.2 : size, 12, 12]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  )
}

export default function Aircraft3D({
  spec,
  livery,
  callsign,
  night,
}: {
  spec: AircraftSpec
  livery: LiverySpec
  callsign: string
  night: boolean
}) {
  const { geometry: fuselage, profile } = useMemo(() => buildFuselage(spec), [spec])
  const wing = useMemo(() => buildWing(spec, profile), [spec, profile])
  const hstab = useMemo(() => buildHStab(spec, profile), [spec, profile])
  const fin = useMemo(() => buildFin(spec, profile), [spec, profile])
  const fusTex = useMemo(() => createFuselageTextures(spec, livery, callsign), [spec, livery, callsign])
  const tailTex = useMemo(() => createTailTexture(livery), [livery])

  useEffect(
    () => () => {
      fusTex.map.dispose()
      fusTex.emissiveMap.dispose()
      tailTex.dispose()
    },
    [fusTex, tailTex],
  )

  const R = profile.R
  const engineX = wing.semi * spec.engineSpanFrac
  const le = wing.leAt(engineX)
  const enginePos = new THREE.Vector3(engineX, le.y - spec.engineDiam * 0.72, le.z - spec.engineLen * 0.62)
  const fairingZ = wing.rootLeZ + spec.rootChord * 0.45
  const canoes = [0.42, 0.6, 0.76]
  const tailEnd = profile.zAt(profile.L)

  return (
    <group>
      <mesh geometry={fuselage}>
        <meshPhysicalMaterial
          map={fusTex.map}
          emissiveMap={fusTex.emissiveMap}
          emissive="#ffffff"
          emissiveIntensity={night ? 1.4 : 0}
          roughness={0.32}
          metalness={0.08}
          clearcoat={0.8}
          clearcoatRoughness={0.15}
        />
      </mesh>

      {/* carenado ala-fuselaje */}
      <mesh position={[0, -R * 0.6, fairingZ]} scale={[R * 0.98, R * 0.48, spec.rootChord * 0.95]}>
        <sphereGeometry args={[1, 40, 24]} />
        <meshPhysicalMaterial color={livery.belly?.color ?? livery.base} roughness={0.35} clearcoat={0.5} />
      </mesh>

      {[1, -1].map((side) => (
        <group key={side} scale={[side, 1, 1]}>
          <mesh geometry={wing.geometry}>
            <meshStandardMaterial color={livery.wing} roughness={0.45} metalness={0.35} side={THREE.DoubleSide} />
          </mesh>
          {wing.wingletGeometry && (
            <mesh geometry={wing.wingletGeometry}>
              <meshPhysicalMaterial color={livery.wingtip} roughness={0.3} clearcoat={0.6} side={THREE.DoubleSide} />
            </mesh>
          )}
          {canoes.map((f) => {
            const p = wing.leAt(wing.semi * f)
            return (
              <mesh key={f} position={[p.x, p.y - 0.18, p.z + spec.rootChord * 0.55]} scale={[0.22, 0.25, spec.rootChord * 0.32]}>
                <sphereGeometry args={[1, 16, 12]} />
                <meshStandardMaterial color={livery.wing} roughness={0.5} metalness={0.3} />
              </mesh>
            )
          })}
          <mesh geometry={hstab}>
            <meshStandardMaterial color={livery.tailWrap ?? livery.wing} roughness={0.4} metalness={0.25} side={THREE.DoubleSide} />
          </mesh>
          <Engine spec={spec} liv={livery} position={enginePos} />
        </group>
      ))}

      <mesh geometry={fin.geometry}>
        <meshPhysicalMaterial map={tailTex} roughness={0.3} clearcoat={0.7} side={THREE.DoubleSide} />
      </mesh>

      {/* escape del APU */}
      <mesh position={[0, profile.centerYAt(profile.L), tailEnd + 0.01]}>
        <circleGeometry args={[R * 0.12, 20]} />
        <meshStandardMaterial color="#2a2d33" />
      </mesh>

      {/* luces de navegación: roja a babor (-X), verde a estribor (+X), estrobos blancos y beacon rojo */}
      <Light position={wing.tipPoint.clone().setX(-wing.tipPoint.x)} color="#ff2a2a" night={night} />
      <Light position={wing.tipPoint} color="#22ff66" night={night} />
      <Light position={wing.tipPoint.clone().setX(-wing.tipPoint.x).add(new THREE.Vector3(0, 0, 0.3))} color="#ffffff" flash="strobe" night={night} />
      <Light position={wing.tipPoint.clone().add(new THREE.Vector3(0, 0, 0.3))} color="#ffffff" flash="strobe" night={night} />
      <Light position={new THREE.Vector3(0, R * 1.05, wing.rootLeZ)} color="#ff3b1f" flash="beacon" night={night} />
      <Light position={new THREE.Vector3(0, -R * 1.1, wing.rootLeZ + spec.rootChord * 0.4)} color="#ff3b1f" flash="beacon" night={night} />
      <Light position={new THREE.Vector3(0, profile.centerYAt(profile.L), tailEnd + 0.05)} color="#ffffff" flash="strobe" night={night} />
      {night && (
        <>
          <pointLight position={[0, R * 2.6, profile.zAt(profile.L - spec.tailLen * 0.4)]} color="#fff2d6" intensity={60} distance={18} />
          <pointLight position={wing.tipPoint} color="#22ff66" intensity={8} distance={8} />
          <pointLight position={wing.tipPoint.clone().setX(-wing.tipPoint.x)} color="#ff2a2a" intensity={8} distance={8} />
        </>
      )}
    </group>
  )
}
