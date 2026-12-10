// Dimensiones reales aproximadas (metros) de los tipos más comunes sobre Santiago.
export type WingtipKind = 'sharklet' | 'blended' | 'raked' | 'winglet' | 'none'
export type Family = 'airbus' | 'boeing' | 'embraer'

export interface AircraftSpec {
  key: string
  label: string
  family: Family
  length: number
  diameter: number
  noseLen: number
  tailLen: number
  span: number
  rootChord: number
  tipChord: number
  sweepDeg: number
  dihedralDeg: number
  /** posición del borde de ataque en la raíz, como fracción del largo desde la nariz */
  wingLeFrac: number
  wingtip: WingtipKind
  wingtipHeight: number
  engineDiam: number
  engineLen: number
  engineSpanFrac: number
  hStabSpan: number
  hStabRoot: number
  hStabTip: number
  hStabSweepDeg: number
  finHeight: number
  finRoot: number
  finTip: number
  finSweepDeg: number
  /** distancia entre ventanillas de cabina */
  windowPitch: number
}

const A320: AircraftSpec = {
  key: 'A320', label: 'Airbus A320', family: 'airbus',
  length: 37.57, diameter: 3.95, noseLen: 5.2, tailLen: 11.5,
  span: 34.1, rootChord: 6.6, tipChord: 1.5, sweepDeg: 25, dihedralDeg: 5.1, wingLeFrac: 0.37,
  wingtip: 'sharklet', wingtipHeight: 2.4,
  engineDiam: 2.2, engineLen: 4.4, engineSpanFrac: 0.33,
  hStabSpan: 12.45, hStabRoot: 3.7, hStabTip: 1.3, hStabSweepDeg: 29,
  finHeight: 6.0, finRoot: 6.2, finTip: 2.3, finSweepDeg: 34,
  windowPitch: 0.53,
}

const SPECS: Record<string, AircraftSpec> = {
  A319: { ...A320, key: 'A319', label: 'Airbus A319', length: 33.84, tailLen: 11 },
  A320: A320,
  A20N: { ...A320, key: 'A20N', label: 'Airbus A320neo', engineDiam: 2.45, engineLen: 4.9 },
  A321: { ...A320, key: 'A321', label: 'Airbus A321', length: 44.51, wingLeFrac: 0.4 },
  A21N: { ...A320, key: 'A21N', label: 'Airbus A321neo', length: 44.51, wingLeFrac: 0.4, engineDiam: 2.45, engineLen: 4.9 },
  B738: {
    key: 'B738', label: 'Boeing 737-800', family: 'boeing',
    length: 39.5, diameter: 3.76, noseLen: 5.0, tailLen: 11,
    span: 34.3, rootChord: 6.2, tipChord: 1.25, sweepDeg: 25, dihedralDeg: 6, wingLeFrac: 0.38,
    wingtip: 'blended', wingtipHeight: 2.5,
    engineDiam: 2.05, engineLen: 4.0, engineSpanFrac: 0.3,
    hStabSpan: 14.35, hStabRoot: 4.0, hStabTip: 1.4, hStabSweepDeg: 30,
    finHeight: 6.4, finRoot: 6.5, finTip: 2.2, finSweepDeg: 35,
    windowPitch: 0.51,
  },
  B788: {
    key: 'B788', label: 'Boeing 787-8', family: 'boeing',
    length: 56.7, diameter: 5.77, noseLen: 7.2, tailLen: 15,
    span: 60.1, rootChord: 10.8, tipChord: 2.0, sweepDeg: 32, dihedralDeg: 6.5, wingLeFrac: 0.36,
    wingtip: 'raked', wingtipHeight: 0,
    engineDiam: 3.25, engineLen: 7.0, engineSpanFrac: 0.31,
    hStabSpan: 19.5, hStabRoot: 5.8, hStabTip: 1.8, hStabSweepDeg: 35,
    finHeight: 9.2, finRoot: 9.5, finTip: 3.0, finSweepDeg: 38,
    windowPitch: 0.6,
  },
  B772: {
    key: 'B772', label: 'Boeing 777-200', family: 'boeing',
    length: 63.7, diameter: 6.2, noseLen: 7.6, tailLen: 16,
    span: 60.9, rootChord: 11.5, tipChord: 2.3, sweepDeg: 31.6, dihedralDeg: 6, wingLeFrac: 0.38,
    wingtip: 'none', wingtipHeight: 0,
    engineDiam: 3.6, engineLen: 7.3, engineSpanFrac: 0.32,
    hStabSpan: 21.5, hStabRoot: 6.0, hStabTip: 2.0, hStabSweepDeg: 35,
    finHeight: 9.6, finRoot: 10, finTip: 3.3, finSweepDeg: 40,
    windowPitch: 0.53,
  },
  A359: {
    key: 'A359', label: 'Airbus A350-900', family: 'airbus',
    length: 66.8, diameter: 5.96, noseLen: 7.4, tailLen: 16,
    span: 64.75, rootChord: 12, tipChord: 2.2, sweepDeg: 31.9, dihedralDeg: 6, wingLeFrac: 0.38,
    wingtip: 'sharklet', wingtipHeight: 3.2,
    engineDiam: 3.6, engineLen: 7.5, engineSpanFrac: 0.31,
    hStabSpan: 18.6, hStabRoot: 6.0, hStabTip: 2.0, hStabSweepDeg: 34,
    finHeight: 9.0, finRoot: 10, finTip: 3.5, finSweepDeg: 38,
    windowPitch: 0.6,
  },
  E190: {
    key: 'E190', label: 'Embraer E190', family: 'embraer',
    length: 36.24, diameter: 3.01, noseLen: 4.3, tailLen: 10,
    span: 28.72, rootChord: 5.4, tipChord: 1.4, sweepDeg: 23.5, dihedralDeg: 5, wingLeFrac: 0.38,
    wingtip: 'winglet', wingtipHeight: 1.3,
    engineDiam: 1.7, engineLen: 3.6, engineSpanFrac: 0.3,
    hStabSpan: 12, hStabRoot: 3.0, hStabTip: 1.1, hStabSweepDeg: 30,
    finHeight: 5.0, finRoot: 5.2, finTip: 2.2, finSweepDeg: 38,
    windowPitch: 0.53,
  },
}

const ALIASES: [RegExp, string][] = [
  [/^A319|^A19N/, 'A319'],
  [/^A20N/, 'A20N'],
  [/^A21N/, 'A21N'],
  [/^A321/, 'A321'],
  [/^A32/, 'A320'],
  [/^B73|^B3[789]M|^B38M|^B39M/, 'B738'],
  [/^B78/, 'B788'],
  [/^B77|^B76|^B74|^A33|^A34|^A38/, 'B772'],
  [/^A35/, 'A359'],
  [/^E1|^E2|^E7|^E9|^CRJ|^AT|^DH/, 'E190'],
]

export function specFor(type: string | null | undefined): AircraftSpec {
  const t = (type ?? '').toUpperCase().replace(/[\s-]/g, '')
  for (const [re, key] of ALIASES) if (re.test(t)) return SPECS[key]
  return A320
}
