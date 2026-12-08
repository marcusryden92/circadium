export interface Wave {
  angle: number;
  wavelength: number;
  phase: number;
  speed: number;
  amp: number;
  noiseMult: number;
  enabled: boolean;
}

export interface GlobalSettings {
  strength: number;
  speed: number;
  density: number;
  tilt: number;
  rot: number;
  fov: number;
  zoom: number;
  height: number;
  bend: number;
  tamp: number;
  twx: number;
  twy: number;
  showStrands: boolean;
  showFlowers: boolean;
  bgHueShift: boolean;
  // World units from the flower's centre to the edge of the mark's 100-unit
  // box (the lobes reach 88% of it).
  flowerSize: number;
  // Fraction of stems that carry a flower, 0 to 1; which ones is fixed per stem.
  flowerShare: number;
  // How much of the stem's bend the Canvas 2D flower's face follows: 1 keeps
  // the face square to the stem, lower values keep it turned up toward the
  // camera so the flat mark is never seen edge-on. The WebGL flower is solid
  // and always follows the stem fully.
  flowerTilt: number;
  flowerColor: string;
  // Multiplies the WebGL flower's lighting, 1 as designed. Each channel stops
  // at full, so high values wash the petals toward white. The Canvas 2D
  // flower is unlit and ignores it.
  flowerBrightness: number;
  // How far each stem may stand from its grid point, 0 to 1: 0 keeps the
  // rows exact, 1 lets it stand anywhere in its cell. Each stem's spot is
  // fixed.
  scatter: number;
  bgColor: string;
  strandColor: string;
  strandWidth: number;
  hueShift: number;
  noise: number;
  mforce: number;
  minner: number;
  mouter: number;
  mling: number;
  mattract: boolean;
}

export interface SceneState {
  G: GlobalSettings;
  waves: Wave[];
}

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface ProjectionParams {
  focal: number;
  camPos: Vec3;
  f: Vec3;
  r: Vec3;
  u: Vec3;
}
