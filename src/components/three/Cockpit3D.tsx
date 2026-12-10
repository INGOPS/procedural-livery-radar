import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { drawEWD, drawFCU, drawMCDU, drawND, drawOverhead, drawPFD, drawSD, type CockpitData } from '../../three/cockpitDisplays'

// Cabina de mando en su propio sistema: adelante = -Z, derecha = +X, piso en y = 0. Capitán a la izquierda (x < 0).

export const CAPTAIN_EYE = new THREE.Vector3(-0.5, 1.12, 0.15)

type Painter = (ctx: CanvasRenderingContext2D, d: CockpitData) => void

function useDisplay(painter: Painter, w: number, h: number) {
  return useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    tex.anisotropy = 8
    return { canvas, tex, painter }
  }, [painter, w, h])
}

function Screen({ tex, position, rotation, size, night }: { tex: THREE.Texture; position: [number, number, number]; rotation?: [number, number, number]; size: [number, number]; night: boolean }) {
  return (
    <group position={position} rotation={rotation}>
      <mesh position={[0, 0, -0.004]}>
        <boxGeometry args={[size[0] + 0.03, size[1] + 0.03, 0.02]} />
        <meshStandardMaterial color="#15181c" roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.007]}>
        <planeGeometry args={size} />
        <meshBasicMaterial map={tex} toneMapped={false} color={night ? '#d9d9d9' : '#ffffff'} />
      </mesh>
    </group>
  )
}

function shapeWithHoles(outline: [number, number][], holes: [number, number][][]) {
  const s = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)))
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))))
  return new THREE.ShapeGeometry(s, 8)
}

function Seat({ x }: { x: number }) {
  return (
    <group position={[x, 0, 0.42]}>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[0.5, 0.14, 0.5]} />
        <meshStandardMaterial color="#2b2f36" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.85, 0.24]} rotation={[0.12, 0, 0]}>
        <boxGeometry args={[0.5, 0.8, 0.14]} />
        <meshStandardMaterial color="#d8cfbf" roughness={1} />
      </mesh>
      <mesh position={[0, 1.32, 0.3]} rotation={[0.12, 0, 0]}>
        <boxGeometry args={[0.3, 0.2, 0.12]} />
        <meshStandardMaterial color="#d8cfbf" roughness={1} />
      </mesh>
      {[-0.28, 0.28].map((ax) => (
        <mesh key={ax} position={[ax, 0.62, 0.05]}>
          <boxGeometry args={[0.06, 0.06, 0.4]} />
          <meshStandardMaterial color="#1d2025" />
        </mesh>
      ))}
      <mesh position={[0, 0.18, 0]}>
        <cylinderGeometry args={[0.06, 0.12, 0.36, 12]} />
        <meshStandardMaterial color="#3a3f47" metalness={0.6} roughness={0.4} />
      </mesh>
    </group>
  )
}

function Sidestick({ x }: { x: number }) {
  return (
    <group position={[x, 0.74, -0.18]}>
      <mesh>
        <cylinderGeometry args={[0.05, 0.07, 0.04, 16]} />
        <meshStandardMaterial color="#1b1e22" />
      </mesh>
      <mesh position={[0, 0.09, 0]} rotation={[-0.15, 0, 0]}>
        <capsuleGeometry args={[0.022, 0.13, 6, 12]} />
        <meshStandardMaterial color="#202328" roughness={0.7} />
      </mesh>
    </group>
  )
}

function Yoke({ x }: { x: number }) {
  return (
    <group position={[x, 0, -0.55]}>
      <mesh position={[0, 0.35, 0]}>
        <boxGeometry args={[0.08, 0.7, 0.08]} />
        <meshStandardMaterial color="#25292e" />
      </mesh>
      <mesh position={[0, 0.74, 0.05]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.15, 0.022, 8, 24, Math.PI]} />
        <meshStandardMaterial color="#1d2024" />
      </mesh>
    </group>
  )
}

export default function Cockpit3D({ data, night, turbulence }: { data: CockpitData; night: boolean; turbulence: boolean }) {
  const airbus = data.family === 'airbus'
  const panelColor = airbus ? '#4b5866' : '#5a5f66'
  const pfdL = useDisplay(drawPFD, 512, 512)
  const ndL = useDisplay(drawND, 512, 512)
  const pfdR = useDisplay(drawPFD, 512, 512)
  const ndR = useDisplay(drawND, 512, 512)
  const ewd = useDisplay(drawEWD, 512, 512)
  const sd = useDisplay(drawSD, 512, 512)
  const mcduL = useDisplay(drawMCDU, 512, 400)
  const mcduR = useDisplay(drawMCDU, 512, 400)
  const fcu = useDisplay(drawFCU, 1024, 128)
  const displays = [pfdL, ndL, pfdR, ndR, ewd, sd, mcduL, mcduR, fcu]

  const overhead = useMemo(() => {
    const make = (em: boolean) => {
      const c = document.createElement('canvas')
      c.width = 1024
      c.height = 1024
      drawOverhead(c.getContext('2d')!, em)
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      return t
    }
    return { map: make(false), emissive: make(true) }
  }, [])

  const dataRef = useRef(data)
  useEffect(() => {
    dataRef.current = data
  }, [data])

  // redibujo de pantallas ~6 veces por segundo, con pequeñas oscilaciones de actitud
  const acc = useRef(1)
  useFrame(({ clock }, dt) => {
    acc.current += dt
    if (acc.current < 0.16) return
    acc.current = 0
    const t = clock.elapsedTime
    const wobble = turbulence ? 3 : 0.4
    const d: CockpitData = {
      ...dataRef.current,
      pitchDeg: dataRef.current.pitchDeg + Math.sin(t * 1.3) * 0.3 * wobble,
      rollDeg: dataRef.current.rollDeg + Math.sin(t * 0.9) * 0.6 * wobble,
    }
    for (const disp of displays) {
      disp.painter(disp.canvas.getContext('2d')!, d)
      disp.tex.needsUpdate = true
    }
  })

  // marcos de ventanas
  const front = useMemo(
    () =>
      shapeWithHoles(
        [[-1.05, 0], [1.05, 0], [0.92, 0.62], [-0.92, 0.62]],
        [
          [[-0.96, 0.05], [-0.045, 0.05], [-0.045, 0.55], [-0.82, 0.55]],
          [[0.045, 0.05], [0.96, 0.05], [0.82, 0.55], [0.045, 0.55]],
        ],
      ),
    [],
  )
  const side = useMemo(
    () =>
      shapeWithHoles(
        [[-1.05, 0.9], [1.0, 0.9], [1.0, 1.62], [-0.62, 1.62], [-1.05, 1.08]],
        [
          [[-0.95, 1.02], [-0.42, 1.0], [-0.42, 1.44], [-0.66, 1.5], [-0.95, 1.16]],
          [[-0.32, 1.0], [0.25, 1.0], [0.25, 1.42], [-0.32, 1.44]],
        ],
      ),
    [],
  )
  const frameMat = <meshStandardMaterial color={panelColor} roughness={0.75} side={THREE.DoubleSide} />
  const darkMat = <meshStandardMaterial color="#1d2126" roughness={0.8} />

  return (
    <group>
      {/* parabrisas delantero (inclinado hacia el piloto) */}
      <group position={[0, 1.02, -1.02]} rotation={[0.72, 0, 0]}>
        <mesh geometry={front}>{frameMat}</mesh>
        <mesh position={[0, 0.3, -0.005]}>
          <planeGeometry args={[2, 0.6]} />
          <meshBasicMaterial color="#9cc4e8" transparent opacity={night ? 0.04 : 0.06} depthWrite={false} />
        </mesh>
        {/* limpiaparabrisas */}
        {[-0.5, 0.5].map((x) => (
          <mesh key={x} position={[x, 0.08, 0.01]} rotation={[0, 0, x < 0 ? 0.25 : -0.25]}>
            <boxGeometry args={[0.55, 0.012, 0.01]} />
            <meshStandardMaterial color="#0e0f11" />
          </mesh>
        ))}
      </group>
      {/* paredes laterales con ventanas */}
      <mesh geometry={side} position={[-1.0, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        {frameMat}
      </mesh>
      <mesh geometry={side} position={[1.0, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
        {frameMat}
      </mesh>
      {/* techo + panel overhead */}
      <mesh position={[0, 1.62, 0.15]} rotation={[Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.1, 1.6]} />
        <meshStandardMaterial color={panelColor} side={THREE.DoubleSide} />
      </mesh>
      <mesh position={[0, 1.52, -0.12]} rotation={[Math.PI / 2 + 0.45, 0, 0]}>
        <planeGeometry args={[0.95, 0.95]} />
        <meshStandardMaterial map={overhead.map} emissiveMap={overhead.emissive} emissive="#ffffff" emissiveIntensity={night ? 0.9 : 0} side={THREE.DoubleSide} />
      </mesh>
      {/* pared trasera y piso */}
      <mesh position={[0, 0.8, 1.0]}>
        <planeGeometry args={[2.1, 1.7]} />
        {darkMat}
      </mesh>
      <mesh position={[0, 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[2.2, 2.2]} />
        <meshStandardMaterial color="#25282d" roughness={1} />
      </mesh>
      {/* mamparo inferior bajo el panel y paredes bajas laterales */}
      <mesh position={[0, 0.25, -1.06]}>
        <boxGeometry args={[2.1, 0.52, 0.05]} />
        {darkMat}
      </mesh>
      {[-1.0, 1.0].map((x) => (
        <mesh key={`w${x}`} position={[x, 0.46, -0.02]}>
          <boxGeometry args={[0.04, 0.92, 2.1]} />
          <meshStandardMaterial color={panelColor} roughness={0.8} />
        </mesh>
      ))}
      {/* consolas laterales */}
      {[-0.9, 0.9].map((x) => (
        <mesh key={x} position={[x, 0.36, -0.1]}>
          <boxGeometry args={[0.22, 0.72, 1.4]} />
          <meshStandardMaterial color={panelColor} roughness={0.8} />
        </mesh>
      ))}

      {/* panel principal */}
      <mesh position={[0, 0.72, -0.98]} rotation={[-0.18, 0, 0]}>
        <boxGeometry args={[2.0, 0.56, 0.12]} />
        <meshStandardMaterial color={panelColor} roughness={0.8} />
      </mesh>
      {/* glareshield + FCU */}
      <mesh position={[0, 1.02, -0.86]}>
        <boxGeometry args={[2.0, 0.07, 0.36]} />
        <meshStandardMaterial color="#17191c" roughness={0.9} />
      </mesh>
      <mesh position={[0, 0.965, -0.68]} rotation={[-0.35, 0, 0]}>
        <boxGeometry args={[2.0, 0.09, 0.02]} />
        <meshStandardMaterial color="#2c3138" />
      </mesh>
      <mesh position={[0, 0.965, -0.668]} rotation={[-0.35, 0, 0]}>
        <planeGeometry args={[0.9, 0.08]} />
        <meshBasicMaterial map={fcu.tex} toneMapped={false} />
      </mesh>

      {/* 6 pantallas: PFD/ND capitán, E/WD + SD centro, ND/PFD copiloto */}
      <Screen tex={pfdL.tex} position={[-0.74, 0.76, -0.91]} rotation={[-0.18, 0.12, 0]} size={[0.2, 0.2]} night={night} />
      <Screen tex={ndL.tex} position={[-0.5, 0.76, -0.92]} rotation={[-0.18, 0.06, 0]} size={[0.2, 0.2]} night={night} />
      <Screen tex={ewd.tex} position={[0, 0.8, -0.93]} rotation={[-0.18, 0, 0]} size={[0.2, 0.2]} night={night} />
      <Screen tex={sd.tex} position={[0, 0.57, -0.86]} rotation={[-0.55, 0, 0]} size={[0.2, 0.2]} night={night} />
      <Screen tex={ndR.tex} position={[0.5, 0.76, -0.92]} rotation={[-0.18, -0.06, 0]} size={[0.2, 0.2]} night={night} />
      <Screen tex={pfdR.tex} position={[0.74, 0.76, -0.91]} rotation={[-0.18, -0.12, 0]} size={[0.2, 0.2]} night={night} />

      {/* pedestal con MCDU y palancas de empuje */}
      <mesh position={[0, 0.34, -0.25]}>
        <boxGeometry args={[0.46, 0.68, 1.1]} />
        <meshStandardMaterial color={panelColor} roughness={0.8} />
      </mesh>
      <Screen tex={mcduL.tex} position={[-0.11, 0.66, -0.62]} rotation={[-1.0, 0, 0]} size={[0.11, 0.085]} night={night} />
      <Screen tex={mcduR.tex} position={[0.11, 0.66, -0.62]} rotation={[-1.0, 0, 0]} size={[0.11, 0.085]} night={night} />
      {[-0.06, 0.06].map((x) => (
        <group key={x} position={[x, 0.72, -0.3]} rotation={[0.35, 0, 0]}>
          <mesh position={[0, 0.07, 0]}>
            <boxGeometry args={[0.025, 0.14, 0.025]} />
            <meshStandardMaterial color="#9aa0a8" metalness={0.7} roughness={0.35} />
          </mesh>
          <mesh position={[0, 0.15, 0]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.014, 0.014, 0.06, 12]} />
            <meshStandardMaterial color="#1c1f23" />
          </mesh>
        </group>
      ))}

      {airbus ? (
        <>
          <Sidestick x={-0.88} />
          <Sidestick x={0.88} />
        </>
      ) : (
        <>
          <Yoke x={-0.5} />
          <Yoke x={0.5} />
        </>
      )}
      <Seat x={0.5} />

      {/* iluminación interior */}
      <pointLight position={[0, 1.5, -0.2]} color={night ? '#ffcf96' : '#ffffff'} intensity={night ? 0.35 : 0.8} distance={3} />
      <pointLight position={[0, 1.0, -0.6]} color="#bcd7ff" intensity={night ? 0.25 : 0} distance={1.5} />
      <ambientLight intensity={night ? 0.05 : 0.35} />
    </group>
  )
}
