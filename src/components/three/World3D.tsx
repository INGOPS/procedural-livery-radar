import { useMemo } from 'react'
import * as THREE from 'three'
import type { DayPhase } from '../../three/sun'

export interface WorldProps {
  phase: DayPhase
  /** elevación solar en grados */
  sunElev: number
  /** azimut solar relativo a la nariz del avión, grados (horario) */
  sunRelAz: number
  altitudeM: number
  /** posición de Santiago relativa al avión en metros (x = derecha, z = atrás) */
  cityOffset: { x: number; z: number }
  /** cordillera: desplazamiento lateral en metros y dirección de su eje */
  andes: { x: number; z: number; axisAngle: number }
}

const HORIZON: Record<DayPhase, string> = { day: '#c4dcf2', twilight: '#e08a5a', night: '#0c1630' }

export function sunVector(elevDeg: number, relAzDeg: number, dist = 1): THREE.Vector3 {
  const e = THREE.MathUtils.degToRad(elevDeg)
  const a = THREE.MathUtils.degToRad(relAzDeg)
  return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)).multiplyScalar(dist)
}

function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function useTerrainTexture(phase: DayPhase) {
  return useMemo(() => {
    const S = 1024
    const c = document.createElement('canvas')
    c.width = S
    c.height = S
    const ctx = c.getContext('2d')!
    const r = rng(7)
    const day = phase !== 'night'
    ctx.fillStyle = day ? '#8a8061' : '#06080c'
    ctx.fillRect(0, 0, S, S)
    const palette = day ? ['#7b8a55', '#9c8f68', '#6f7d4a', '#a49470', '#5f6e43', '#b3a27a'] : ['#07090e', '#090b10', '#05070a']
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = palette[Math.floor(r() * palette.length)]
      ctx.globalAlpha = 0.35 + r() * 0.4
      const w = 20 + r() * 90
      const h = 15 + r() * 70
      ctx.save()
      ctx.translate(r() * S, r() * S)
      ctx.rotate(r() * Math.PI)
      ctx.fillRect(-w / 2, -h / 2, w, h)
      ctx.restore()
    }
    ctx.globalAlpha = 1
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(60, 60)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [phase])
}

function useCloudTexture() {
  return useMemo(() => {
    const S = 256
    const c = document.createElement('canvas')
    c.width = S
    c.height = S
    const ctx = c.getContext('2d')!
    const r = rng(3)
    for (let i = 0; i < 18; i++) {
      const x = S * (0.25 + r() * 0.5)
      const y = S * (0.35 + r() * 0.3)
      const rad = S * (0.12 + r() * 0.16)
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
      g.addColorStop(0, 'rgba(255,255,255,0.55)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      ctx.fillStyle = g
      ctx.fillRect(0, 0, S, S)
    }
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    return t
  }, [])
}

const SKY_COLORS: Record<DayPhase, { zenith: string; horizon: string; glow: string }> = {
  day: { zenith: '#2c6cc4', horizon: '#c4dcf2', glow: '#fff6dc' },
  twilight: { zenith: '#1e2a52', horizon: '#f0915a', glow: '#ffb070' },
  night: { zenith: '#01030a', horizon: '#0c1630', glow: '#1a2440' },
}

/** Cúpula de cielo con degradado cenit-horizonte y halo solar. */
function GradientSky({ phase, sunDir }: { phase: DayPhase; sunDir: THREE.Vector3 }) {
  const mat = useMemo(() => {
    const c = SKY_COLORS[phase]
    return new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: false,
      fog: false,
      uniforms: {
        zenith: { value: new THREE.Color(c.zenith) },
        horizon: { value: new THREE.Color(c.horizon) },
        glow: { value: new THREE.Color(c.glow) },
        sunDir: { value: sunDir.clone().normalize() },
        glowStrength: { value: phase === 'night' ? 0.15 : phase === 'twilight' ? 0.9 : 0.6 },
      },
      vertexShader: `varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `
        uniform vec3 zenith; uniform vec3 horizon; uniform vec3 glow; uniform vec3 sunDir; uniform float glowStrength;
        varying vec3 vDir;
        void main(){
          float h = clamp(vDir.y, -0.2, 1.0);
          float t = pow(max(h, 0.0), 0.45);
          vec3 col = mix(horizon, zenith, t);
          if (h < 0.0) col = mix(horizon, horizon * 0.55, clamp(-h * 5.0, 0.0, 1.0));
          float d = max(dot(normalize(vDir), normalize(sunDir)), 0.0);
          col += glow * (pow(d, 8.0) * 0.35 + pow(d, 400.0) * 2.5) * glowStrength;
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  }, [phase, sunDir])
  return (
    <mesh material={mat} renderOrder={-10} frustumCulled={false}>
      <sphereGeometry args={[150000, 48, 24]} />
    </mesh>
  )
}

function CityLights({ center, groundY }: { center: { x: number; z: number }; groundY: number }) {
  const geo = useMemo(() => {
    const r = rng(42)
    const pts: number[] = []
    const cols: number[] = []
    const warm = new THREE.Color('#ffb35c')
    const white = new THREE.Color('#fff1d6')
    const add = (cx: number, cz: number, radius: number, n: number) => {
      for (let i = 0; i < n; i++) {
        const a = r() * Math.PI * 2
        const d = Math.pow(r(), 0.6) * radius
        pts.push(cx + Math.cos(a) * d, groundY + 5, cz + Math.sin(a) * d)
        const c = r() < 0.7 ? warm : white
        cols.push(c.r, c.g, c.b)
      }
    }
    add(center.x, center.z, 16000, 9000)
    // pueblos y ciudades cercanas aleatorias
    for (let k = 0; k < 40; k++) add(center.x + (r() - 0.5) * 260000, center.z + (r() - 0.5) * 260000, 1500 + r() * 3000, 200)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    return g
  }, [center.x, center.z, groundY])
  return (
    <points geometry={geo}>
      <pointsMaterial vertexColors size={2.2} sizeAttenuation={false} toneMapped={false} fog={false} />
    </points>
  )
}

function Stars() {
  const geo = useMemo(() => {
    const r = rng(11)
    const pts: number[] = []
    for (let i = 0; i < 3500; i++) {
      const a = r() * Math.PI * 2
      const e = Math.asin(r()) // solo hemisferio superior
      const d = 200000
      pts.push(Math.cos(a) * Math.cos(e) * d, Math.sin(e) * d, Math.sin(a) * Math.cos(e) * d)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    return g
  }, [])
  return (
    <points geometry={geo}>
      <pointsMaterial color="#dfe8ff" size={1.6} sizeAttenuation={false} fog={false} toneMapped={false} />
    </points>
  )
}

function Andes({ groundY, andes, phase }: { groundY: number; andes: WorldProps['andes']; phase: DayPhase }) {
  const peaks = useMemo(() => {
    const r = rng(99)
    return Array.from({ length: 70 }, () => ({
      along: (r() - 0.5) * 400000,
      across: (r() - 0.5) * 30000,
      h: 2800 + r() * 3200,
      rad: 6000 + r() * 9000,
    }))
  }, [])
  const geo = useMemo(() => {
    const g = new THREE.ConeGeometry(1, 1, 11, 6)
    g.translate(0, 0.5, 0)
    const pos = g.attributes.position as THREE.BufferAttribute
    const r = rng(23)
    // relieve irregular: desplaza vértices intermedios (no la base ni la cima)
    const jitter = new Map<string, number>()
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      if (y <= 0.001 || y >= 0.999) continue
      const key = `${pos.getX(i).toFixed(3)},${y.toFixed(3)},${pos.getZ(i).toFixed(3)}`
      if (!jitter.has(key)) jitter.set(key, 0.7 + r() * 0.6)
      const k = jitter.get(key)!
      pos.setXYZ(i, pos.getX(i) * k, y * (0.85 + (k - 0.7) * 0.4), pos.getZ(i) * k)
    }
    g.computeVertexNormals()
    const cols: number[] = []
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      const c = y > 0.72 ? new THREE.Color('#f2f5f8') : y > 0.45 ? new THREE.Color('#7b6f63') : new THREE.Color('#5e5547')
      cols.push(c.r, c.g, c.b)
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3))
    return g
  }, [])
  const dark = phase === 'night'
  return (
    <group position={[andes.x, groundY, andes.z]} rotation={[0, andes.axisAngle, 0]}>
      {peaks.map((p, i) => (
        <mesh key={i} geometry={geo} position={[p.across, 0, p.along]} scale={[p.rad, p.h, p.rad]}>
          <meshStandardMaterial vertexColors flatShading roughness={1} color={dark ? '#1a1d26' : '#ffffff'} />
        </mesh>
      ))}
    </group>
  )
}

export default function World3D({ phase, sunElev, sunRelAz, altitudeM, cityOffset, andes }: WorldProps) {
  const groundY = -Math.max(300, altitudeM)
  const terrain = useTerrainTexture(phase)
  const cloudTex = useCloudTexture()
  const sunDir = sunVector(sunElev, sunRelAz)
  const clouds = useMemo(() => {
    const r = rng(5)
    return Array.from({ length: 90 }, () => ({
      x: (r() - 0.5) * 90000,
      z: (r() - 0.5) * 90000,
      s: 1200 + r() * 2600,
      dy: r() * 400,
    }))
  }, [])
  const cloudY = altitudeM > 3500 ? groundY + Math.min(2600, altitudeM * 0.45) : groundY + altitudeM + 900
  const cloudColor = phase === 'day' ? '#ffffff' : phase === 'twilight' ? '#f1b48d' : '#2a3142'
  const sunIntensity = phase === 'day' ? 4.2 : phase === 'twilight' ? 1.8 : 0
  const ambient = phase === 'day' ? 1.3 : phase === 'twilight' ? 0.7 : 0.25

  return (
    <>
      <color attach="background" args={[HORIZON[phase]]} />
      <fog attach="fog" args={[HORIZON[phase], 25000, 230000]} />
      <GradientSky phase={phase} sunDir={sunDir} />
      {sunElev < -6 && <Stars />}
      <hemisphereLight args={[phase === 'night' ? '#1b2440' : '#cfe3ff', phase === 'night' ? '#05060a' : '#6d6450', ambient]} />
      {sunIntensity > 0 && <directionalLight position={sunDir.clone().multiplyScalar(100)} intensity={sunIntensity} color={phase === 'twilight' ? '#ffb27a' : '#fff6e8'} />}
      {phase === 'night' && <directionalLight position={[40, 80, -30]} intensity={0.6} color="#8fa6ff" />}

      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, groundY, 0]}>
        <circleGeometry args={[260000, 64]} />
        <meshStandardMaterial map={terrain} roughness={1} />
      </mesh>
      <Andes groundY={groundY} andes={andes} phase={phase} />
      {phase !== 'day' && <CityLights center={cityOffset} groundY={groundY} />}

      {clouds.map((c, i) => (
        <sprite key={i} position={[c.x, cloudY + c.dy, c.z]} scale={[c.s * 2.2, c.s, 1]}>
          <spriteMaterial map={cloudTex} color={cloudColor} transparent opacity={phase === 'night' ? 0.3 : 0.7} depthWrite={false} />
        </sprite>
      ))}
    </>
  )
}
