import type { MuscleGroup } from '../../shared/types';

export const BODY_MAP_VIEWBOX = '0 0 140 290';

export interface SilhouettePaths {
  head: string;
  ears: string[];
  neck: string;
  torso: string;
  arms: string[];
  hands: string[];
  legs: string[];
  feet: string[];
  details: string[];
}

export interface MuscleZoneDefinition {
  muscle: MuscleGroup;
  paths: string[];
  fibers: string[];
}

const AXIS_X = 70;

function formatCoord(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Mirrors an SVG path string containing absolute M, L, C, Q, S, H, V, Z commands
 * across vertical axis `axisX` for guaranteed mathematical left/right symmetry.
 */
function mirrorPathX(d: string, axisX = AXIS_X): string {
  const tokens = d.match(/[MLCQSHVZmlcqshvz]|-?\d*\.?\d+/g);
  if (!tokens) return d;

  const out: string[] = [];
  let i = 0;
  let cmd = '';

  while (i < tokens.length) {
    const token = tokens[i];
    if (/^[A-Za-z]$/.test(token)) {
      cmd = token;
      out.push(token);
      i += 1;
      continue;
    }

    if (cmd === 'H') {
      out.push(formatCoord(axisX * 2 - parseFloat(token)));
      i += 1;
    } else if (cmd === 'V') {
      out.push(token);
      i += 1;
    } else if (cmd === 'M' || cmd === 'L' || cmd === 'C' || cmd === 'Q' || cmd === 'S') {
      const x = parseFloat(token);
      const y = tokens[i + 1];
      out.push(formatCoord(axisX * 2 - x), y);
      i += 2;
    } else {
      out.push(token);
      i += 1;
    }
  }

  return out.join(' ');
}

function mirrorPair(leftPath: string): string[] {
  return [leftPath, mirrorPathX(leftPath)];
}

function mirrorList(leftPaths: string[]): string[] {
  return leftPaths.flatMap((p) => [p, mirrorPathX(p)]);
}

/* -------------------------------------------------------------------------- */
/*  Shared Athletic Human Base Silhouette (centered x = 70, 0..140 x 0..290)  */
/* -------------------------------------------------------------------------- */

const HEAD_PATH =
  'M 70 11 C 76.2 11 80.5 14.5 81.4 20.5 C 82 24.4 81.7 28.5 80.3 32.2 C 79.1 35.4 77.2 38.4 74.6 40.8 C 72.8 42.4 71.3 43.2 70 43.2 C 68.7 43.2 67.2 42.4 65.4 40.8 C 62.8 38.4 60.9 35.4 59.7 32.2 C 58.3 28.5 58 24.4 58.6 20.5 C 59.5 14.5 63.8 11 70 11 Z';

const LEFT_EAR_PATH =
  'M 58.7 23.2 C 56.6 23 55.9 25.4 56.4 28 C 56.9 30.3 58 31.6 59.3 31.2';

const NECK_PATH =
  'M 62.4 38.4 L 77.6 38.4 C 77.1 42.6 77.8 46.2 80.8 48.8 C 85 52.2 90 54.4 95 56.2 L 70 60.5 L 45 56.2 C 50 54.4 55 52.2 59.2 48.8 C 62.2 46.2 62.9 42.6 62.4 38.4 Z';

const TORSO_PATH =
  'M 70 55 C 58.5 55 48.2 54.5 40.5 55.8 C 38.2 61.5 38.5 72.5 42.2 82.8 C 44.5 89.2 46.2 97 47.6 104.2 C 48.8 110.2 49.6 114.8 48.9 119.5 C 48 125.6 46.3 130.6 45.6 136.5 C 45.3 139.2 46.2 142.2 49.5 144.4 C 55.6 148.2 63.2 150.2 70 150.2 C 76.8 150.2 84.4 148.2 90.5 144.4 C 93.8 142.2 94.7 139.2 94.4 136.5 C 93.7 130.6 92 125.6 91.1 119.5 C 90.4 114.8 91.2 110.2 92.4 104.2 C 93.8 97 95.5 89.2 97.8 82.8 C 101.5 72.5 101.8 61.5 99.5 55.8 C 91.8 54.5 81.5 55 70 55 Z';

const LEFT_ARM_PATH =
  'M 42.5 56 C 36.8 55.5 32 58.2 30.2 64.2 C 28.6 69.5 29.1 75.5 30.3 80.5 C 28.2 85.8 26.8 92 26.6 98.2 C 26.4 102.5 26.6 105.8 25.5 109.2 C 22.8 114.8 20.6 121.6 19.6 128.8 C 18.8 134.8 18 139.6 17.5 144.5 L 25.2 145.6 C 26.6 140.5 28.5 134.6 30.4 128.4 C 32.1 122.6 33.4 116.5 34.4 110.6 C 36.5 106.2 38.4 101 39.6 95.2 C 40.8 89.5 41.3 84.5 42.5 81 C 43.2 74.5 43.4 64.2 42.5 56 Z';

const LEFT_HAND_PATH =
  'M 17.4 144.4 C 15.6 147.8 13.8 152.2 13.4 156.4 C 13.1 159.4 14.3 162 15.9 162.8 C 16.9 164.6 18.9 165.4 20.6 164.2 C 22.1 163.2 22.9 160.8 23.2 158.2 C 24 155.8 25.5 153.8 27.1 151.6 C 28.4 149.8 28.2 147.4 26.8 146.2 L 25.2 145.4 Z';

const LEFT_LEG_PATH =
  'M 45.6 135.8 C 43.8 144.5 42.2 155.2 42.4 166.4 C 42.6 177.2 44.5 188.6 47.4 198.2 C 48.3 201.4 48.5 204.8 48.2 208.4 C 47.8 213.2 46.2 219.8 46.2 227.2 C 46.2 234.8 47.6 242.6 49.4 249.6 C 50.2 253.2 50.9 256.8 51.3 260.4 L 59.3 260.4 C 59.7 256.8 60.6 252.8 61.6 249 C 63.4 241.6 64.5 234.2 64.3 226.4 C 64.1 219.4 62.6 213 62.1 208.2 C 61.8 204.8 62 201.2 62.9 197.8 C 65 189.2 66.2 178.4 66.6 167.2 C 66.9 158.2 67 151 67.2 146.2 C 61.4 145.6 52.8 142.8 45.6 135.8 Z';

const LEFT_FOOT_PATH =
  'M 51.3 259.6 C 50.2 263 48.1 266.2 45.9 269.2 C 44.1 271.6 44 274 46.2 275 C 48.6 276 54.4 276.2 58.2 275.4 C 60.4 274.9 61.2 273.3 60.8 271.2 C 60.3 268.2 59.5 264.4 59.2 259.6 Z';

const FRONT_DETAILS = mirrorList([
  // Neck SCM contour
  'M 64.6 42.2 C 65.4 46.8 67.2 51.4 69.2 55.2',
  // Clavicle sweep
  'M 66.6 56.2 C 59.4 55.6 51.8 54.6 44.2 56.2',
  // Subtle knee cap contour
  'M 51.8 202 C 54.2 199.6 57.6 199.8 59.6 202.2 C 60.4 204.6 59.2 208.2 56.8 209.2 C 53.8 209.8 51.4 207.2 51.2 204.4',
  // Ankle malleolus hint
  'M 52.4 257.2 C 53.4 258 54.6 258 55.4 257.2',
  // Pelvis / groin crease
  'M 49.4 139.2 C 54.2 143.4 60.4 146.4 66.4 148.2',
]);

const BACK_DETAILS = mirrorList([
  // Upper neck/occipital crease
  'M 64.5 41.2 C 65.4 44.6 67 46.4 69 47.4',
  // Posterior knee crease
  'M 50.6 204.8 C 53.6 206.4 57.2 206.4 60.2 204.6',
  // Achilles subtle edge
  'M 53.6 247.8 C 54.2 252.2 54 256.8 53.6 260.2',
]);

export const FRONT_SILHOUETTE_PATHS: SilhouettePaths = {
  head: HEAD_PATH,
  ears: mirrorPair(LEFT_EAR_PATH),
  neck: NECK_PATH,
  torso: TORSO_PATH,
  arms: mirrorPair(LEFT_ARM_PATH),
  hands: mirrorPair(LEFT_HAND_PATH),
  legs: mirrorPair(LEFT_LEG_PATH),
  feet: mirrorPair(LEFT_FOOT_PATH),
  details: FRONT_DETAILS,
};

export const BACK_SILHOUETTE_PATHS: SilhouettePaths = {
  head: HEAD_PATH,
  ears: mirrorPair(LEFT_EAR_PATH),
  neck: NECK_PATH,
  torso: TORSO_PATH,
  arms: mirrorPair(LEFT_ARM_PATH),
  hands: mirrorPair(LEFT_HAND_PATH),
  legs: mirrorPair(LEFT_LEG_PATH),
  feet: mirrorPair(LEFT_FOOT_PATH),
  details: [
    ...BACK_DETAILS,
    // Central spine groove
    'M 70 48.5 L 70 120.5',
  ],
};

/* -------------------------------------------------------------------------- */
/*  Front Muscle Zones (7 groups, mathematically mirrored)                    */
/* -------------------------------------------------------------------------- */

const FRONT_SHOULDERS_LEFT =
  'M 42.2 56.6 C 36.2 56.4 31.2 59.8 30.2 66.2 C 29.5 71.2 30.4 76.6 32.8 81.2 C 35.8 78.6 38.6 74.2 40.6 69.2 C 41.9 65.4 42.4 60.6 42.2 56.6 Z';

const FRONT_CHEST_LEFT =
  'M 44.6 58.6 C 51.8 57.6 60.8 58.4 67.6 61.2 C 68.4 61.5 68.8 62.4 68.8 63.4 L 68.8 78.8 C 68.8 80.4 67.8 81.6 66.2 82.2 C 60.2 84.4 51.4 84 44.8 80.4 C 41.6 78.6 40.4 75 41.4 70.6 C 42.2 66.8 43.2 62.2 44.6 58.6 Z';

const FRONT_BICEPS_LEFT =
  'M 32.4 81.8 C 35.8 79.4 39.2 76.2 41 72.8 C 40.8 81.4 39.8 90.4 37.6 98.2 C 36.4 102.4 34.8 105.6 32.8 107.2 C 30.4 107.4 28.4 105.8 27.6 102.6 C 27.2 95.8 28.8 88 32.4 81.8 Z';

const FRONT_FOREARMS_LEFT =
  'M 26.8 109.2 C 29.6 108 32.8 108.6 34.2 111.2 C 33.4 118.4 31.4 126.4 28.8 134 C 27.2 138.8 25.8 142 24.4 143.6 C 22.4 144.2 20.2 143.6 18.8 142.4 C 19.6 136.4 20.6 129.6 22.2 122.6 C 23.4 117.2 24.8 112.4 26.8 109.2 Z';

const FRONT_ABS_LEFT_SEGMENTS = [
  // Upper rectus abdominis
  'M 60.2 86.2 C 62.8 85.4 66 85.6 68.5 86.8 C 68.8 89.8 68.8 93.2 68.5 96.4 C 66 97.4 62.8 97.4 60.2 96 C 59.6 93 59.6 89.2 60.2 86.2 Z',
  // Middle rectus abdominis
  'M 60.5 98.8 C 63 98 66 98.2 68.5 99.2 C 68.8 102.2 68.8 105.6 68.5 108.6 C 66 109.6 63 109.6 60.6 108.2 C 60 105.2 60 101.8 60.5 98.8 Z',
  // Lower rectus abdominis
  'M 61 111 C 63.4 110.2 66.2 110.4 68.5 111.4 C 68.8 115 68.8 118.6 68.5 122 C 66.2 123 63.4 122.8 61.2 121.4 C 60.4 118.2 60.4 114.2 61 111 Z',
  // Pelvic lower pack taper (V-line)
  'M 61.8 124.2 C 64 123.6 66.6 123.8 68.5 124.8 L 68.5 137.4 C 68.5 139.2 67.2 140 65.8 139 C 63.4 136.8 62.2 132.4 61.8 124.2 Z',
  // External oblique / serratus athletic curve
  'M 49.4 90.2 C 52.8 89.8 56.2 90.8 58 93.2 C 57.6 101.8 58 110.6 59 119.2 C 59.5 123.6 58.6 127.6 56.4 130.4 C 53.6 129.2 50.8 126.4 49.8 122.4 C 49.6 116.4 49.4 109.8 48.8 103.2 C 48.4 98.2 48.6 93.6 49.4 90.2 Z',
];

const FRONT_QUADS_LEFT =
  'M 45.8 140.4 C 51.8 145.6 59.8 148.6 65.4 149.4 C 66 159.4 65.6 171.2 63.6 183.4 C 62.4 190.4 60.8 195.8 58.8 199 C 56 200 52.8 199.8 50.4 198.4 C 47.4 189.2 45 178 44.2 166.2 C 43.6 156.6 44.4 147.6 45.8 140.4 Z';

const FRONT_CALVES_LEFT =
  'M 49.4 214.2 C 52.6 212.4 57.6 212.6 60.6 214.6 C 62.4 219.8 63.4 225.4 63 231.2 C 62.6 238.4 60.6 246.2 58.2 253.2 C 56.2 254.2 54 254.2 52.2 253.2 C 50 246.6 48 238.8 47.5 231.2 C 47 225 47.8 219.4 49.4 214.2 Z';

export const FRONT_MUSCLE_ZONES: MuscleZoneDefinition[] = [
  {
    muscle: 'forearms',
    paths: mirrorPair(FRONT_FOREARMS_LEFT),
    fibers: mirrorList([
      'M 29.6 112.2 C 28 120.4 26 129.2 23.4 139.2',
      'M 26.2 115.6 C 24.4 123 22.8 130.6 21.4 138.6',
    ]),
  },
  {
    muscle: 'biceps',
    paths: mirrorPair(FRONT_BICEPS_LEFT),
    fibers: mirrorList([
      'M 35.2 82.8 C 34.2 90 32.8 97.6 31.4 104',
    ]),
  },
  {
    muscle: 'chest',
    paths: mirrorPair(FRONT_CHEST_LEFT),
    fibers: mirrorList([
      'M 65.8 65.6 C 58.2 64.8 50.8 65.2 44.8 67.6',
      'M 65.8 72.2 C 58.4 72.2 50.8 72.6 44.2 74.8',
      'M 65.6 78 C 59 79.4 52.2 79.6 46.8 78.2',
    ]),
  },
  {
    muscle: 'shoulders',
    paths: mirrorPair(FRONT_SHOULDERS_LEFT),
    fibers: mirrorList([
      'M 39.2 59.6 C 36.2 64.2 34.4 69.8 33.8 76',
      'M 35.6 61.6 C 33.4 66 32.4 71.2 32.4 76.8',
    ]),
  },
  {
    muscle: 'abs',
    paths: mirrorList(FRONT_ABS_LEFT_SEGMENTS),
    fibers: mirrorList([
      'M 50.8 97.4 C 53.2 98.4 55.4 99.6 56.8 101.2',
      'M 51 106.4 C 53.4 107.6 55.4 109 56.8 110.8',
      'M 51.6 116.2 C 53.8 117.6 55.8 119.4 57 121.6',
    ]),
  },
  {
    muscle: 'quads',
    paths: mirrorPair(FRONT_QUADS_LEFT),
    fibers: mirrorList([
      // Rectus femoris outer seam
      'M 53.2 148.6 C 51.4 162.4 51.4 176.6 53.4 192.4',
      // Rectus femoris / vastus medialis teardrop seam
      'M 57.6 151.6 C 59.8 164.6 59.6 178.2 56.8 193.6',
      // Lateral sweep highlight fiber
      'M 48.2 152 C 46.6 164.8 47.2 177.2 49.8 188.6',
    ]),
  },
  {
    muscle: 'calves',
    paths: mirrorPair(FRONT_CALVES_LEFT),
    fibers: mirrorList([
      'M 55.6 216.8 C 56 227.4 55.8 238.4 55.4 249.4',
      'M 51.2 218.8 C 50.2 227.6 50.6 236.4 52 245.2',
    ]),
  },
];

/* -------------------------------------------------------------------------- */
/*  Back Muscle Zones (7 groups, mathematically mirrored)                     */
/* -------------------------------------------------------------------------- */

const BACK_SHOULDERS_LEFT =
  'M 42.4 56.8 C 36.4 56.4 31.2 59.8 30.2 66.4 C 29.4 71.4 30.4 76.6 32.8 81 C 36.4 78.6 39.4 74.6 41.2 69.8 C 42.4 66 42.8 61.2 42.4 56.8 Z';

const BACK_TRAPS_LATS_LEFT =
  'M 68.4 48.6 C 64.2 51.6 58 54.4 51.2 56.2 C 47.6 57.2 44.6 58.6 43 60.8 C 41.6 66.4 40.4 73.2 41.4 80.2 C 43 87.8 45.2 95.8 47.6 103.8 C 49.4 109.8 50.6 115.6 50.8 120.2 C 56.2 121.6 62.6 121.8 68.4 120.6 L 68.4 48.6 Z';

const BACK_TRICEPS_LEFT =
  'M 32.6 81.6 C 36.2 79 39.4 75.8 41 72.8 C 40.8 81.4 39.8 90.4 37.6 98.2 C 36.4 102.4 34.8 105.6 32.6 107.2 C 30.2 107.4 28.4 105.8 27.6 102.4 C 27.2 95.6 29 88 32.6 81.6 Z';

const BACK_FOREARMS_LEFT =
  'M 26.8 109.2 C 29.6 108 32.8 108.6 34.2 111.2 C 33.4 118.4 31.4 126.4 28.8 134 C 27.2 138.8 25.8 142 24.4 143.6 C 22.4 144.2 20.2 143.6 18.8 142.4 C 19.6 136.4 20.6 129.6 22.2 122.6 C 23.4 117.2 24.8 112.4 26.8 109.2 Z';

const BACK_GLUTES_LEFT =
  'M 50.6 122.8 C 56.6 122 63.2 122.2 68.5 123.6 L 68.5 147.8 C 66.2 149.4 61.8 149.8 56.6 149.2 C 51.2 148.6 47.4 145.4 46.2 140.4 C 45.2 134.8 46.8 127.8 50.6 122.8 Z';

const BACK_HAMSTRINGS_LEFT =
  'M 46.4 147.4 C 52 150.2 59.6 151.2 65.4 150.4 C 65.8 161.2 65 172.8 63.2 184.4 C 62 191.2 60.4 196.2 58.6 199.4 C 56 200.6 52.8 200.4 50.2 198.6 C 47.2 189.6 44.8 178.4 44.4 166.8 C 44.1 159.4 44.8 152.6 46.4 147.4 Z';

const BACK_CALVES_LEFT =
  'M 49.4 214.2 C 52.8 212 57.6 212 60.8 214.2 C 62.8 219.6 63.8 225.4 63.4 231.2 C 62.8 238.8 60.6 246.4 58 253.2 C 56.2 254.2 54.2 254.2 52.4 253.2 C 49.8 246.4 47.6 238.8 47.1 231.2 C 46.7 225 47.6 219.4 49.4 214.2 Z';

export const BACK_MUSCLE_ZONES: MuscleZoneDefinition[] = [
  {
    muscle: 'forearms',
    paths: mirrorPair(BACK_FOREARMS_LEFT),
    fibers: mirrorList([
      'M 29.8 112.4 C 28 120.8 25.8 129.6 23.2 139.2',
      'M 26.2 115.8 C 24.4 123.2 22.8 130.8 21.4 138.8',
    ]),
  },
  {
    muscle: 'triceps',
    paths: mirrorPair(BACK_TRICEPS_LEFT),
    fibers: mirrorList([
      // Horseshoe curve separating lateral & long head
      'M 37.2 82.8 C 35.8 89.2 34.2 94.8 31.8 99.6',
      'M 31.8 86 C 31.2 91.6 31.4 97 32.4 102',
    ]),
  },
  {
    muscle: 'back',
    paths: mirrorPair(BACK_TRAPS_LATS_LEFT),
    fibers: mirrorList([
      // Upper trap slope contour
      'M 65.8 54.8 C 59.8 60.4 53.6 65.8 48.2 71.8',
      // Scapula / rhomboid wing contour
      'M 62.8 64.4 C 58.6 72.2 53.4 79.4 47.2 84.8',
      // Wide latissimus V-sweep
      'M 63.2 84.4 C 57.6 90.2 52.8 97.4 49.6 105.6',
      // Lower lat diagonal
      'M 63.6 97.6 C 59.4 102.6 55.6 108.6 53 115.2',
      // Erector spinae vertical ridge
      'M 64.8 78.2 L 64.8 117.4',
    ]),
  },
  {
    muscle: 'shoulders',
    paths: mirrorPair(BACK_SHOULDERS_LEFT),
    fibers: mirrorList([
      'M 40.4 61.6 C 36.8 65.2 34.4 70.2 33.4 76',
      'M 36.8 61.2 C 33.8 65.6 32.2 70.8 32 76.2',
    ]),
  },
  {
    muscle: 'hamstrings',
    paths: mirrorPair(BACK_HAMSTRINGS_LEFT),
    fibers: mirrorList([
      // Biceps femoris / semitendinosus cleft
      'M 55.6 154.8 C 55.2 169.2 54.6 182.6 54.4 195.2',
      // Lateral contour
      'M 49.4 157.8 C 48.2 170.2 48.4 182.2 50.2 192.4',
    ]),
  },
  {
    muscle: 'glutes',
    paths: mirrorPair(BACK_GLUTES_LEFT),
    fibers: mirrorList([
      // Upper gluteus medius contour
      'M 50.6 128.8 C 56.2 128 61.6 129 65.8 132.4',
      // Lower fullness contour
      'M 51.8 138.6 C 57.2 140.4 62.6 141.6 66.2 141.2',
    ]),
  },
  {
    muscle: 'calves',
    paths: mirrorPair(BACK_CALVES_LEFT),
    fibers: mirrorList([
      // Gastrocnemius cleft between medial & lateral heads
      'M 55.4 215.2 L 55.4 235.6',
      // Lower V-taper Achilles outline
      'M 50.6 232.2 C 52.2 238.4 53.8 244.4 54.8 250.6',
      'M 60.2 232.2 C 58.6 238.4 57 244.4 56 250.6',
    ]),
  },
];
