import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Edges, OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import type { AircraftCategory, FlightTelemetry, LiveryConfig, ViewMode } from '../lib/types'

const AIRCRAFT_DIMS: Record<AircraftCategory, { length: number; radius: number; wingSpan: number; engineScale: number }> = {
  narrowbody: { length: 7.6, radius: 0.56, wingSpan: 3.9, engineScale: 1.0 },
  widebody: { length: 9.8, radius: 0.76, wingSpan: 5.2, engineScale: 1.35 },
  regional: { length: 5.8, radius: 0.44, wingSpan: 2.9, engineScale: 0.78 },
}

const EXTERIOR_CAM = new THREE.Vector3(7.5, 3.6, 8.5)

function createTailTexture(livery: LiveryConfig): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  if (livery.tailPattern === 'gradient') {
    const grad = ctx.createLinearGradient(0, 0, 512, 512)
    grad.addColorStop(0, livery.secondaryHex)
    grad.addColorStop(1, livery.accentHex)
    ctx.fillStyle = grad
  } else {
    ctx.fillStyle = livery.secondaryHex
  }
  ctx.fillRect(0, 0, 512, 512)

  if (livery.tailPattern === 'stripes') {
    ctx.fillStyle = livery.accentHex
    for (let i = 0; i < 5; i++) {
      ctx.beginPath()
      ctx.moveTo(0, 110 + i * 75)
      ctx.lineTo(512, 30 + i * 75)
      ctx.lineTo(512, 68 + i * 75)
      ctx.lineTo(0, 148 + i * 75)
      ctx.closePath()
      ctx.fill()
    }
  } else if (livery.tailPattern === 'solid') {
    ctx.fillStyle = livery.accentHex
    ctx.beginPath()
    ctx.moveTo(0, 360)
    ctx.lineTo(512, 180)
    ctx.lineTo(512, 512)
    ctx.lineTo(0, 512)
    ctx.closePath()
    ctx.fill()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function createFuselageTexture(livery: LiveryConfig, callsign: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')!

  ctx.fillStyle = livery.primaryHex
  ctx.fillRect(0, 0, 1024, 512)

  ctx.fillStyle = livery.secondaryHex
  ctx.fillRect(0, 360, 1024, 152)
  ctx.fillStyle = livery.accentHex
  ctx.fillRect(0, 342, 1024, 18)

  ctx.fillStyle = '#0f172a'
  for (let x = 140; x < 880; x += 26) ctx.fillRect(x, 235, 11, 16)

  ctx.fillStyle = livery.secondaryHex
  ctx.font = 'bold 54px monospace'
  ctx.fillText(callsign || 'LA-320', 220, 205)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.needsUpdate = true
  return tex
}

function drawCockpitDisplay(ctx: CanvasRenderingContext2D, telemetry: FlightTelemetry, accentHex: string) {
  const w = 1024
  const h = 384
  ctx.fillStyle = '#050b16'
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = '#38bdf8'
  ctx.lineWidth = 3
  ctx.strokeRect(18, 18, 480, 348)
  ctx.strokeRect(526, 18, 480, 348)

  // PFD
  ctx.fillStyle = '#0c4a6e'
  ctx.fillRect(118, 56, 280, 136)
  ctx.fillStyle = '#451a03'
  ctx.fillRect(118, 192, 280, 136)
  ctx.strokeStyle = '#f8fafc'
  ctx.beginPath()
  ctx.moveTo(118, 192)
  ctx.lineTo(398, 192)
  ctx.stroke()

  ctx.fillStyle = '#0f172a'
  ctx.fillRect(30, 56, 76, 272)
  ctx.fillStyle = '#38bdf8'
  ctx.font = 'bold 18px monospace'
  ctx.fillText('SPD KT', 34, 46)
  ctx.fillStyle = '#22c55e'
  ctx.font = 'bold 28px monospace'
  ctx.fillText(`${Math.round(telemetry.speedKts)}`, 38, 200)

  ctx.fillStyle = '#0f172a'
  ctx.fillRect(410, 56, 78, 272)
  ctx.fillStyle = '#38bdf8'
  ctx.font = 'bold 18px monospace'
  ctx.fillText('ALT FT', 412, 46)
  ctx.fillStyle = '#22c55e'
  ctx.font = 'bold 22px monospace'
  ctx.fillText(`${Math.round(telemetry.altitudeFt)}`, 413, 200)

  const vs = Math.round(telemetry.verticalRateFpm ?? 0)
  ctx.fillStyle = '#94a3b8'
  ctx.font = '16px monospace'
  ctx.fillText(`V/S ${vs >= 0 ? '+' : ''}${vs} FPM`, 185, 352)

  // ND
  ctx.fillStyle = accentHex
  ctx.font = 'bold 24px monospace'
  ctx.fillText(`${telemetry.callsign}  ${telemetry.origin} -> ${telemetry.destination}`, 552, 58)

  ctx.strokeStyle = '#1e293b'
  ctx.lineWidth = 2
  for (const r of [75, 135, 195]) {
    ctx.beginPath()
    ctx.arc(766, 290, r, Math.PI * 1.15, Math.PI * 1.85)
    ctx.stroke()
  }

  ctx.strokeStyle = '#e879f9'
  ctx.lineWidth = 4
  ctx.beginPath()
  ctx.moveTo(766, 295)
  ctx.lineTo(766, 108)
  ctx.stroke()

  ctx.fillStyle = '#38bdf8'
  ctx.font = 'bold 26px monospace'
  ctx.fillText(`HDG ${String(Math.round(telemetry.headingDeg) % 360).padStart(3, '0')}°`, 552, 344)

  ctx.fillStyle = '#f8fafc'
  ctx.font = 'bold 22px monospace'
  ctx.fillText(`ETA ${telemetry.etaMin ?? '--'} MIN`, 825, 344)
}

function CameraRig({
  viewMode,
  cockpitZ,
  pitchDeg,
  rollDeg,
  turbulence,
}: {
  viewMode: ViewMode
  cockpitZ: number
  pitchDeg: number
  rollDeg: number
  turbulence: boolean
}) {
  const { camera } = useThree()
  const returning = useRef(0)
  const prevMode = useRef<ViewMode>(viewMode)

  useEffect(() => {
    if (prevMode.current === 'cockpit' && viewMode === 'exterior') returning.current = 0.75
    prevMode.current = viewMode
  }, [viewMode])

  useFrame((state, delta) => {
    const shake = turbulence ? Math.sin(state.clock.elapsedTime * 34) * 0.03 : 0

    const cam = camera as THREE.PerspectiveCamera
    const targetFov = viewMode === 'cockpit' ? 72 : 55
    if (Math.abs(cam.fov - targetFov) > 0.1) {
      cam.fov = THREE.MathUtils.lerp(cam.fov, targetFov, Math.min(1, delta * 5))
      cam.updateProjectionMatrix()
    }

    if (viewMode === 'cockpit') {
      const targetPos = new THREE.Vector3(shake * 0.6, 0.62 + shake, cockpitZ - 0.6)
      camera.position.lerp(targetPos, Math.min(1, delta * 5))
      // mirar ~12° hacia abajo para ver pantallas y horizonte a la vez
      const lookY = 0.62 - 3.0 + Math.tan(THREE.MathUtils.degToRad(pitchDeg)) * 12 + shake * 2
      const r = THREE.MathUtils.degToRad(-rollDeg * 0.65)
      camera.up.set(Math.sin(r), Math.cos(r), 0)
      camera.lookAt(0, lookY, cockpitZ + 14)
    } else if (returning.current > 0) {
      returning.current -= delta
      camera.up.set(0, 1, 0)
      camera.position.lerp(EXTERIOR_CAM, Math.min(1, delta * 5))
      camera.lookAt(0, 0, 0)
    } else if (turbulence) {
      camera.position.y += shake * 0.5
    }
  })

  return <OrbitControls makeDefault enabled={viewMode === 'exterior'} enablePan={false} minDistance={4} maxDistance={22} />
}

function AirflowStreaks({ speedKts }: { speedKts: number }) {
  const pointsRef = useRef<THREE.Points>(null)
  const count = 90

  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3)
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 18
      arr[i * 3 + 1] = (Math.random() - 0.5) * 8
      arr[i * 3 + 2] = (Math.random() - 0.5) * 34
    }
    return arr
  }, [])

  useFrame((_, delta) => {
    if (!pointsRef.current) return
    const attr = pointsRef.current.geometry.attributes.position as THREE.BufferAttribute
    const velocity = Math.max(8, (speedKts / 450) * 26)
    for (let i = 0; i < count; i++) {
      let z = attr.getZ(i) - velocity * delta
      if (z < -17) z = 17
      attr.setZ(i, z)
    }
    attr.needsUpdate = true
  })

  return (
    <points ref={pointsRef}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color="#38bdf8" size={0.07} transparent opacity={0.55} />
    </points>
  )
}

function CockpitInterior({
  zPos,
  telemetry,
  accentHex,
  rollDeg,
  pitchDeg,
}: {
  zPos: number
  telemetry: FlightTelemetry
  accentHex: string
  rollDeg: number
  pitchDeg: number
}) {
  const horizonBarRef = useRef<THREE.Mesh>(null)
  const { canvas, texture } = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = 1024
    c.height = 384
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return { canvas: c, texture: t }
  }, [])

  useEffect(() => {
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    drawCockpitDisplay(ctx, telemetry, accentHex)
    texture.needsUpdate = true
  }, [canvas, texture, telemetry, accentHex])

  useFrame(() => {
    if (!horizonBarRef.current) return
    horizonBarRef.current.rotation.z = THREE.MathUtils.degToRad(rollDeg)
    horizonBarRef.current.position.y = 0.24 + THREE.MathUtils.clamp(pitchDeg * 0.004, -0.08, 0.08)
  })

  return (
    <group position={[0, 0, zPos]}>
      <mesh position={[0, 0.08, 0.72]}>
        <boxGeometry args={[1.55, 0.44, 0.55]} />
        <meshStandardMaterial color="#0b1120" roughness={0.6} />
        <Edges color="#38bdf8" />
      </mesh>

      <mesh position={[0, 0.31, 0.45]}>
        <boxGeometry args={[1.48, 0.018, 0.03]} />
        <meshBasicMaterial color={accentHex} />
      </mesh>

      <mesh position={[0, 0.22, 0.43]} rotation={[0.16, Math.PI, 0]}>
        <planeGeometry args={[1.18, 0.42]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>

      <mesh ref={horizonBarRef} position={[0.28, 0.24, 0.42]} rotation={[0, Math.PI, 0]}>
        <planeGeometry args={[0.26, 0.008]} />
        <meshBasicMaterial color="#fde047" />
      </mesh>

      <mesh position={[0, -0.18, 0.35]}>
        <boxGeometry args={[0.34, 0.26, 0.65]} />
        <meshStandardMaterial color="#0f172a" />
        <Edges color="#1e293b" />
      </mesh>
      <mesh position={[0, -0.01, 0.34]} rotation={[-0.45, 0, 0]}>
        <boxGeometry args={[0.14, 0.16, 0.04]} />
        <meshStandardMaterial color="#e2e8f0" />
      </mesh>

      <mesh position={[0, 0.62, 0.78]}>
        <boxGeometry args={[0.04, 0.68, 0.04]} />
        <meshStandardMaterial color="#0b1120" />
        <Edges color="#38bdf8" />
      </mesh>
      <mesh position={[-0.72, 0.58, 0.68]} rotation={[0, 0, -0.24]}>
        <boxGeometry args={[0.05, 0.72, 0.05]} />
        <meshStandardMaterial color="#0b1120" />
        <Edges color="#38bdf8" />
      </mesh>
      <mesh position={[0.72, 0.58, 0.68]} rotation={[0, 0, 0.24]}>
        <boxGeometry args={[0.05, 0.72, 0.05]} />
        <meshStandardMaterial color="#0b1120" />
        <Edges color="#38bdf8" />
      </mesh>
      <mesh position={[0, 0.94, 0.72]}>
        <boxGeometry args={[1.45, 0.05, 0.12]} />
        <meshStandardMaterial color="#0b1120" />
        <Edges color="#38bdf8" />
      </mesh>
    </group>
  )
}

function ProceduralAircraft({
  livery,
  telemetry,
  viewMode,
  turbulence,
}: {
  livery: LiveryConfig
  telemetry: FlightTelemetry
  viewMode: ViewMode
  turbulence: boolean
}) {
  const groupRef = useRef<THREE.Group>(null)
  const fanLeftRef = useRef<THREE.Mesh>(null)
  const fanRightRef = useRef<THREE.Mesh>(null)

  const dims = AIRCRAFT_DIMS[livery.aircraftType] ?? AIRCRAFT_DIMS.narrowbody
  const fuselageTex = useMemo(() => createFuselageTexture(livery, telemetry.callsign), [livery, telemetry.callsign])
  const tailTex = useMemo(() => createTailTexture(livery), [livery])

  const wingGeo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0.9)
    s.lineTo(dims.wingSpan, -1.15)
    s.lineTo(dims.wingSpan, -1.6)
    s.lineTo(0, -0.45)
    s.closePath()
    return new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false })
  }, [dims.wingSpan])

  const tailGeo = useMemo(() => {
    const s = new THREE.Shape()
    s.moveTo(0, 0)
    s.lineTo(1.5, 0)
    s.lineTo(0.55, 1.85)
    s.lineTo(0, 1.85)
    s.closePath()
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false })
    const pos = geo.attributes.position
    const uvs = new Float32Array(pos.count * 2)
    for (let i = 0; i < pos.count; i++) {
      uvs[i * 2] = pos.getX(i) / 1.5
      uvs[i * 2 + 1] = pos.getY(i) / 1.85
    }
    geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2))
    return geo
  }, [])

  const pitch = telemetry.pitchDeg ?? (telemetry.verticalRateFpm ?? 0) / 400
  const roll = telemetry.rollDeg ?? 0

  useFrame((state, delta) => {
    if (fanLeftRef.current) fanLeftRef.current.rotation.z += delta * 28
    if (fanRightRef.current) fanRightRef.current.rotation.z += delta * 28

    if (!groupRef.current) return
    if (viewMode === 'exterior') {
      const turbShake = turbulence ? Math.sin(state.clock.elapsedTime * 28) * 0.04 : 0
      groupRef.current.rotation.x = THREE.MathUtils.lerp(groupRef.current.rotation.x, THREE.MathUtils.degToRad(-pitch) + turbShake, delta * 4)
      groupRef.current.rotation.z = THREE.MathUtils.lerp(groupRef.current.rotation.z, THREE.MathUtils.degToRad(roll) + turbShake, delta * 4)
    } else {
      groupRef.current.rotation.set(0, 0, 0)
    }
  })

  const isExterior = viewMode === 'exterior'
  const cockpitZ = dims.length / 2 - 0.55

  return (
    <>
      <CameraRig viewMode={viewMode} cockpitZ={cockpitZ} pitchDeg={pitch} rollDeg={roll} turbulence={turbulence} />

      <group ref={groupRef}>
        <group visible={isExterior}>
          <mesh rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[dims.radius, dims.radius, dims.length, 28]} />
            <meshStandardMaterial map={fuselageTex} roughness={0.35} metalness={0.15} />
            <Edges threshold={25} color="#38bdf8" />
          </mesh>

          <mesh position={[0, -0.04, dims.length / 2 + 0.65]} rotation={[Math.PI / 2, 0, 0]}>
            <coneGeometry args={[dims.radius, 1.3, 28]} />
            <meshStandardMaterial color={livery.primaryHex} roughness={0.3} />
          </mesh>
          <mesh position={[0, 0.24, dims.length / 2 + 0.18]} rotation={[0.35, 0, 0]}>
            <boxGeometry args={[dims.radius * 1.25, 0.24, 0.45]} />
            <meshStandardMaterial color="#020617" roughness={0.1} metalness={0.8} />
            <Edges color="#38bdf8" />
          </mesh>

          <mesh position={[0, 0.08, -dims.length / 2 - 0.85]} rotation={[-Math.PI / 2, 0, 0]}>
            <coneGeometry args={[dims.radius, 1.7, 24]} />
            <meshStandardMaterial color={livery.secondaryHex} roughness={0.4} />
          </mesh>
          <mesh geometry={tailGeo} position={[-0.035, dims.radius * 0.65, -dims.length / 2 - 0.1]} rotation={[0, Math.PI / 2, 0]}>
            <meshStandardMaterial map={tailTex} roughness={0.35} />
            <Edges color="#38bdf8" />
          </mesh>
        </group>

        {[-1, 1].map((side) => (
          <group key={side} scale={[side, 1, 1]}>
            <mesh geometry={wingGeo} position={[dims.radius * 0.75, -0.12, 0.3]} rotation={[Math.PI / 2, 0, 0]}>
              <meshStandardMaterial color="#e2e8f0" roughness={0.4} metalness={0.25} side={THREE.DoubleSide} />
              <Edges color="#38bdf8" />
            </mesh>

            <mesh position={[dims.radius * 0.75 + dims.wingSpan, 0.24, -1.05]} rotation={[0, 0, -0.22]}>
              <boxGeometry args={[0.05, 0.62, 0.42]} />
              <meshStandardMaterial color={livery.wingletHex} roughness={0.3} />
              <Edges color="#f8fafc" />
            </mesh>

            <group position={[dims.radius + dims.wingSpan * 0.36, -0.44, 0.35]} scale={dims.engineScale}>
              <mesh rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.28, 0.24, 0.95, 20]} />
                <meshStandardMaterial color={livery.secondaryHex} roughness={0.3} />
                <Edges color="#38bdf8" />
              </mesh>
              <mesh ref={side === -1 ? fanLeftRef : fanRightRef} position={[0, 0, 0.48]}>
                <boxGeometry args={[0.44, 0.07, 0.02]} />
                <meshBasicMaterial color="#38bdf8" />
              </mesh>
            </group>
          </group>
        ))}

        {!isExterior && (
          <CockpitInterior zPos={cockpitZ} telemetry={telemetry} accentHex={livery.accentHex} rollDeg={roll} pitchDeg={pitch} />
        )}
      </group>

      <AirflowStreaks speedKts={telemetry.speedKts} />
      <gridHelper args={[60, 40, '#1e293b', '#0f172a']} position={[0, -4.2, 0]} />
    </>
  )
}

export default function ProceduralAircraftScene({
  livery,
  telemetry,
  viewMode,
  turbulence = false,
}: {
  livery: LiveryConfig
  telemetry: FlightTelemetry
  viewMode: ViewMode
  turbulence?: boolean
}) {
  return (
    <div style={{ width: '100%', height: '100%', background: '#030712', position: 'relative' }}>
      <Canvas camera={{ position: [EXTERIOR_CAM.x, EXTERIOR_CAM.y, EXTERIOR_CAM.z], fov: 55 }} dpr={[1, 2]}>
        <color attach="background" args={['#030712']} />
        <fog attach="fog" args={['#030712', 14, 42]} />
        <ambientLight intensity={0.75} />
        <directionalLight position={[10, 14, 8]} intensity={1.4} />
        <directionalLight position={[-8, -4, -6]} intensity={0.35} color="#38bdf8" />
        <ProceduralAircraft livery={livery} telemetry={telemetry} viewMode={viewMode} turbulence={turbulence} />
      </Canvas>
    </div>
  )
}
