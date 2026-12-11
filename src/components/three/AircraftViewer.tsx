import { Component, Suspense, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import Aircraft3D from './Aircraft3D'
import RealAircraft from './RealAircraft'

/** Si el modelo real no carga, se muestra el avión procedural. */
class ModelBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
import Cockpit3D, { CAPTAIN_EYE } from './Cockpit3D'
import World3D from './World3D'
import { specFor } from '../../three/specs'
import { liverySpecFor } from '../../three/liveries'
import { computeSun, type TimeMode } from '../../three/sunMode'
import { AIRPORTS, SCL, bearingDeg, distanceNm, etaMinutes } from '../../lib/geo'
import type { Flight, ViewMode } from '../../lib/types'
import type { CockpitData } from '../../three/cockpitDisplays'

function toLocal(flight: Flight, lat: number, lon: number) {
  const dE = (lon - flight.lon) * 111320 * Math.cos((flight.lat * Math.PI) / 180)
  const dN = (lat - flight.lat) * 110540
  const h = (flight.headingDeg * Math.PI) / 180
  return { x: dE * Math.cos(h) - dN * Math.sin(h), z: -(dE * Math.sin(h) + dN * Math.cos(h)) }
}

function ExteriorRig({ length }: { length: number }) {
  const { camera } = useThree()
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.near = 0.5
    cam.fov = 40
    const port = new URLSearchParams(window.location.search).get('cam') === 'port'
    cam.position.set(length * 0.78 * (port ? -1 : 1), length * 0.22, -length * 0.72)
    cam.up.set(0, 1, 0)
    cam.updateProjectionMatrix()
  }, [camera, length])
  return <OrbitControls makeDefault target={[0, 0, 0]} enablePan={false} minDistance={length * 0.55} maxDistance={length * 3} enableDamping dampingFactor={0.08} />
}

function CockpitRig() {
  const { camera } = useThree()
  const target = useMemo(() => CAPTAIN_EYE.clone().add(new THREE.Vector3(0, -0.006, -0.02)), [])
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera
    cam.near = 0.03
    cam.fov = 68
    cam.position.copy(CAPTAIN_EYE)
    cam.up.set(0, 1, 0)
    cam.updateProjectionMatrix()
  }, [camera])
  return (
    <OrbitControls
      makeDefault
      target={target}
      enableZoom={false}
      enablePan={false}
      rotateSpeed={-0.35}
      minPolarAngle={0.85}
      maxPolarAngle={2.25}
      minAzimuthAngle={-2.0}
      maxAzimuthAngle={2.0}
      enableDamping
      dampingFactor={0.1}
    />
  )
}

function Shake({ on, children }: { on: boolean; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (!ref.current) return
    const t = clock.elapsedTime
    const a = on ? 1 : 0
    ref.current.position.set(Math.sin(t * 23) * 0.012 * a, Math.sin(t * 31) * 0.02 * a, 0)
    ref.current.rotation.z = Math.sin(t * 17) * 0.012 * a
  })
  return <group ref={ref}>{children}</group>
}

export default function AircraftViewer({ flight, viewMode, timeMode, turbulence }: { flight: Flight; viewMode: ViewMode; timeMode: TimeMode; turbulence: boolean }) {
  const spec = useMemo(() => specFor(flight.aircraftType), [flight.aircraftType])
  const livery = useMemo(
    () => liverySpecFor(flight.airlineIcao, flight.livery, flight.airlineName, flight.callsign),
    [flight.airlineIcao, flight.livery, flight.airlineName, flight.callsign],
  )
  const sun = computeSun(flight, timeMode)
  const night = sun.phase === 'night'
  const altitudeM = flight.altitudeFt * 0.3048
  const pitchDeg = THREE.MathUtils.clamp((Math.atan2(flight.verticalRateFpm, Math.max(60, flight.speedKts) * 101.27) * 180) / Math.PI + 2.5, -8, 15)

  const roundedLat = Math.round(flight.lat * 50) / 50
  const roundedLon = Math.round(flight.lon * 50) / 50
  const roundedHdg = Math.round(flight.headingDeg)
  const geo = useMemo(() => {
    const f = { ...flight, lat: roundedLat, lon: roundedLon, headingDeg: roundedHdg }
    const city = toLocal(f, SCL.lat, SCL.lon)
    const ridge = toLocal(f, roundedLat, -69.95)
    return { city, andes: { x: ridge.x, z: ridge.z, axisAngle: (roundedHdg * Math.PI) / 180 + Math.PI } }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundedLat, roundedLon, roundedHdg])

  const dest = flight.destLat != null && flight.destLon != null ? { lat: flight.destLat, lon: flight.destLon } : flight.destination ? AIRPORTS[flight.destination] : undefined
  const cockpitData: CockpitData = {
    callsign: flight.callsign,
    origin: flight.origin ?? '----',
    destination: flight.destination ?? '----',
    altitudeFt: flight.altitudeFt,
    speedKts: flight.speedKts,
    headingDeg: flight.headingDeg,
    verticalRateFpm: flight.verticalRateFpm,
    etaMin: etaMinutes(flight),
    distNm: dest ? distanceNm(flight.lat, flight.lon, dest.lat, dest.lon) : undefined,
    bearingToDestDeg: dest ? bearingDeg(flight.lat, flight.lon, dest.lat, dest.lon) : undefined,
    pitchDeg,
    rollDeg: 0,
    family: spec.family,
  }

  const procedural = <Aircraft3D spec={spec} livery={livery} callsign={flight.callsign} night={night} />
  const relAz = sun.az - flight.headingDeg
  const pitchRad = THREE.MathUtils.degToRad(pitchDeg)

  return (
    <Canvas
      gl={{ antialias: true, logarithmicDepthBuffer: true, toneMapping: THREE.ACESFilmicToneMapping, toneMappingExposure: 0.62 }}
      camera={{ position: [30, 10, -30], fov: 40, near: 0.5, far: 400000 }}
      dpr={[1, 2]}
    >
      <Shake on={turbulence}>
        {viewMode === 'exterior' ? (
          <>
            <World3D phase={sun.phase} sunElev={sun.elev} sunRelAz={relAz} altitudeM={altitudeM} cityOffset={geo.city} andes={geo.andes} />
            <group rotation={[pitchRad, 0, 0]}>
              <ModelBoundary fallback={procedural}>
                <Suspense fallback={procedural}>
                  <RealAircraft type={flight.aircraftType} spec={spec} livery={livery} callsign={flight.callsign} night={night} />
                </Suspense>
              </ModelBoundary>
            </group>
          </>
        ) : (
          <>
            <group rotation={[-pitchRad, 0, 0]}>
              <World3D phase={sun.phase} sunElev={sun.elev} sunRelAz={relAz} altitudeM={altitudeM} cityOffset={geo.city} andes={geo.andes} />
            </group>
            <Cockpit3D data={cockpitData} night={night} turbulence={turbulence} />
          </>
        )}
      </Shake>
      {viewMode === 'exterior' ? <ExteriorRig key="ext" length={spec.length} /> : <CockpitRig key="ckpt" />}
    </Canvas>
  )
}
