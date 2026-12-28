import type { MuscleGroup } from '../../shared/types';

export const BODY_MAP_IMAGE_WIDTH = 2304;
export const BODY_MAP_IMAGE_HEIGHT = 1728;
export const BODY_MAP_VIEWBOX = `0 0 ${BODY_MAP_IMAGE_WIDTH} ${BODY_MAP_IMAGE_HEIGHT}`;

const FRONT_AXIS_X = 617;
const BACK_AXIS_X = 1687;

export interface MuscleZoneDefinition {
  muscle: MuscleGroup;
  paths: string[];
}

function formatCoord(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
}

/**
 * Строит замкнутый симметричный полигон по левой половине фигуры
 * (сверху → внешняя сторона руки → кисть → внутренняя сторона руки → подмышка →
 * торс/бедро/голень → щиколотка → внутренняя сторона ноги → пах),
 * зеркально отражая точки в обратном порядке относительно axisX.
 */
export function buildSymmetricPolygonPath(
  leftHalfPoints: Array<[number, number]>,
  axisX: number,
): string {
  if (leftHalfPoints.length === 0) return '';

  const points: Array<[number, number]> = [...leftHalfPoints];
  const lastIdx = leftHalfPoints.length - 1;

  for (let i = lastIdx; i >= 0; i -= 1) {
    const [x, y] = leftHalfPoints[i];
    const mirroredX = axisX * 2 - x;
    if ((i === lastIdx || i === 0) && Math.abs(x - axisX) <= 0.5) {
      continue;
    }
    points.push([mirroredX, y]);
  }

  return (
    points
      .map(
        ([x, y], idx) =>
          `${idx === 0 ? 'M' : 'L'} ${formatCoord(x)} ${formatCoord(y)}`,
      )
      .join(' ') + ' Z'
  );
}

/**
 * Отражает абсолютный SVG-путь (команды M, L, C, Q, S, H, V, Z) относительно оси X
 * для строгой анатомической симметрии левой и правой стороны фигуры.
 */
function mirrorPathX(d: string, axisX: number): string {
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
    } else if (
      cmd === 'M' ||
      cmd === 'L' ||
      cmd === 'C' ||
      cmd === 'Q' ||
      cmd === 'S'
    ) {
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

function mirrorPair(leftPath: string, axisX: number): string[] {
  return [leftPath, mirrorPathX(leftPath, axisX)];
}

/* -------------------------------------------------------------------------- */
/*  Силуэтные clip-пути (инсет 2px внутри измеренного переднего плана PNG)    */
/* -------------------------------------------------------------------------- */

const FRONT_LEFT_HALF_SILHOUETTE: Array<[number, number]> = [
  // Верх (ось → левое плечо)
  [617, 342],
  [486, 342],
  [438, 360],
  [404, 380],
  [390, 400],
  [376, 440],
  [374, 460],
  // Внешняя линия левой руки
  [374, 480],
  [370, 520],
  [360, 560],
  [354, 600],
  [334, 640],
  [318, 680],
  [310, 720],
  [306, 760],
  [296, 800],
  [284, 840],
  [260, 858],
  // Запястье → внутренняя линия левой руки
  [330, 858],
  [338, 840],
  [360, 800],
  [384, 760],
  [404, 720],
  [416, 680],
  [408, 640],
  [428, 600],
  [442, 560],
  [446, 520],
  [442, 480],
  // Подмышечный просвет
  [449, 476],
  // Внешняя линия торса, таза и ноги
  [456, 480],
  [484, 520],
  [472, 560],
  [486, 600],
  [486, 640],
  [490, 680],
  [482, 720],
  [482, 760],
  [472, 800],
  [466, 840],
  [456, 880],
  [450, 920],
  [446, 960],
  [442, 1000],
  [448, 1080],
  [454, 1120],
  [466, 1160],
  [472, 1240],
  [468, 1280],
  [460, 1320],
  [460, 1360],
  [466, 1400],
  [474, 1440],
  [482, 1480],
  [488, 1518],
  // Щиколотка → внутренняя линия ноги
  [538, 1518],
  [542, 1480],
  [546, 1440],
  [558, 1400],
  [564, 1360],
  [560, 1320],
  [554, 1280],
  [566, 1240],
  [580, 1160],
  [584, 1120],
  [590, 1080],
  [602, 1000],
  [600, 960],
  // Паховая складка на оси симметрии
  [617, 922],
];

const BACK_LEFT_HALF_SILHOUETTE: Array<[number, number]> = [
  // Верх (ось → левое плечо)
  [1687, 302],
  [1622, 302],
  [1588, 320],
  [1548, 340],
  [1498, 360],
  [1472, 380],
  [1458, 400],
  [1444, 440],
  [1444, 480],
  // Внешняя линия левой руки
  [1444, 500],
  [1428, 540],
  [1424, 580],
  [1422, 600],
  [1400, 640],
  [1384, 680],
  [1378, 720],
  [1372, 760],
  [1364, 800],
  [1350, 840],
  [1330, 858],
  // Запястье → внутренняя линия левой руки
  [1394, 858],
  [1400, 840],
  [1422, 800],
  [1448, 760],
  [1466, 720],
  [1478, 680],
  [1478, 640],
  [1504, 600],
  [1506, 580],
  [1514, 540],
  [1510, 500],
  // Подмышечный просвет
  [1515, 496],
  // Внешняя линия спины, ягодиц и ноги
  [1520, 500],
  [1524, 540],
  [1538, 580],
  [1544, 600],
  [1554, 640],
  [1570, 680],
  [1554, 720],
  [1554, 760],
  [1544, 800],
  [1536, 840],
  [1530, 880],
  [1522, 920],
  [1518, 960],
  [1514, 1000],
  [1518, 1080],
  [1524, 1120],
  [1534, 1160],
  [1538, 1240],
  [1536, 1280],
  [1526, 1320],
  [1522, 1360],
  [1526, 1400],
  [1534, 1440],
  [1546, 1480],
  [1548, 1518],
  // Щиколотка → внутренняя линия ноги
  [1602, 1518],
  [1608, 1480],
  [1614, 1440],
  [1626, 1400],
  [1630, 1360],
  [1624, 1320],
  [1620, 1280],
  [1634, 1240],
  [1648, 1160],
  [1650, 1120],
  [1660, 1080],
  [1672, 1000],
  [1668, 960],
  [1680, 920],
  // Подъягодичная складка на оси симметрии
  [1687, 902],
];

export const FRONT_SILHOUETTE_CLIP_PATH = buildSymmetricPolygonPath(
  FRONT_LEFT_HALF_SILHOUETTE,
  FRONT_AXIS_X,
);

export const BACK_SILHOUETTE_CLIP_PATH = buildSymmetricPolygonPath(
  BACK_LEFT_HALF_SILHOUETTE,
  BACK_AXIS_X,
);

/* -------------------------------------------------------------------------- */
/*  Фронтальные зоны (координаты 2304×1728, ось симметрии x = 617)            */
/* -------------------------------------------------------------------------- */

const FRONT_SHOULDERS_LEFT =
  'M 482 352 C 436 356 394 382 374 434 C 366 468 368 504 392 524 C 424 508 450 474 468 434 C 480 406 484 376 482 352 Z';

const FRONT_CHEST_LEFT =
  'M 476 386 C 524 378 586 384 616 404 C 617 444 617 492 614 528 C 578 546 518 546 482 520 C 464 502 456 470 460 434 C 462 412 468 396 476 386 Z';

const FRONT_BICEPS_LEFT =
  'M 366 502 C 394 486 428 476 448 488 C 452 540 442 600 418 652 C 406 676 382 686 352 680 C 334 654 342 582 366 502 Z';

const FRONT_FOREARMS_LEFT =
  'M 322 664 C 358 658 400 668 418 698 C 408 748 384 802 338 858 L 258 858 C 276 806 298 732 322 664 Z';

const FRONT_ABS_LEFT =
  'M 534 540 C 566 536 596 538 615 546 L 615 848 C 596 864 572 866 554 850 C 534 824 518 776 514 720 C 510 660 516 590 534 540 Z';

const FRONT_OBLIQUES_LEFT =
  'M 480 542 C 502 538 524 544 534 566 C 526 628 526 696 536 760 C 538 788 524 808 502 814 C 476 790 468 742 474 686 C 472 634 468 584 480 542 Z';

const FRONT_QUADS_LEFT =
  'M 464 795 C 506 832 562 868 612 916 C 612 982 602 1068 586 1152 C 578 1188 556 1212 522 1212 C 492 1212 468 1196 456 1166 C 444 1118 436 1052 436 986 C 436 916 446 846 464 795 Z';

const FRONT_CALVES_LEFT =
  'M 468 1240 C 500 1232 544 1238 566 1266 C 572 1314 574 1372 560 1436 C 550 1482 540 1512 522 1522 C 498 1520 480 1496 470 1456 C 458 1404 454 1344 456 1290 C 458 1266 462 1250 468 1240 Z';

export const FRONT_MUSCLE_ZONES: MuscleZoneDefinition[] = [
  {
    muscle: 'shoulders',
    paths: mirrorPair(FRONT_SHOULDERS_LEFT, FRONT_AXIS_X),
  },
  {
    muscle: 'chest',
    paths: mirrorPair(FRONT_CHEST_LEFT, FRONT_AXIS_X),
  },
  {
    muscle: 'biceps',
    paths: mirrorPair(FRONT_BICEPS_LEFT, FRONT_AXIS_X),
  },
  {
    muscle: 'forearms',
    paths: mirrorPair(FRONT_FOREARMS_LEFT, FRONT_AXIS_X),
  },
  {
    muscle: 'abs',
    paths: [
      ...mirrorPair(FRONT_ABS_LEFT, FRONT_AXIS_X),
      ...mirrorPair(FRONT_OBLIQUES_LEFT, FRONT_AXIS_X),
    ],
  },
  {
    muscle: 'quads',
    paths: mirrorPair(FRONT_QUADS_LEFT, FRONT_AXIS_X),
  },
  {
    muscle: 'calves',
    paths: mirrorPair(FRONT_CALVES_LEFT, FRONT_AXIS_X),
  },
];

/* -------------------------------------------------------------------------- */
/*  Тыльные зоны (координаты 2304×1728, ось симметрии x = 1687)               */
/* -------------------------------------------------------------------------- */

const BACK_SHOULDERS_LEFT =
  'M 1554 352 C 1504 356 1460 384 1444 438 C 1436 474 1440 508 1466 526 C 1496 510 1524 476 1544 436 C 1556 408 1560 376 1554 352 Z';

const BACK_TRAPS_LATS_LEFT =
  'M 1687 304 C 1638 320 1586 340 1542 366 C 1526 414 1514 468 1514 526 C 1524 580 1548 636 1562 692 C 1556 730 1544 762 1548 784 C 1602 794 1654 794 1687 786 L 1687 304 Z';

const BACK_TRICEPS_LEFT =
  'M 1436 504 C 1466 490 1500 484 1518 498 C 1522 548 1510 604 1484 656 C 1470 678 1444 686 1418 678 C 1400 650 1412 582 1436 504 Z';

const BACK_FOREARMS_LEFT =
  'M 1392 666 C 1428 658 1466 668 1480 698 C 1470 748 1446 802 1400 858 L 1326 858 C 1342 806 1368 732 1392 666 Z';

const BACK_GLUTES_LEFT =
  'M 1548 776 C 1598 768 1652 772 1687 788 L 1687 910 C 1672 962 1630 976 1578 972 C 1538 966 1516 936 1514 886 C 1516 840 1528 798 1548 776 Z';

const BACK_HAMSTRINGS_LEFT =
  'M 1514 948 C 1558 968 1622 974 1678 952 C 1682 1018 1670 1106 1648 1184 C 1638 1220 1612 1238 1578 1238 C 1548 1238 1530 1218 1522 1182 C 1512 1126 1506 1054 1506 998 C 1506 972 1508 958 1514 948 Z';

const BACK_CALVES_LEFT =
  'M 1534 1236 C 1568 1228 1612 1234 1634 1262 C 1638 1310 1640 1370 1626 1434 C 1614 1480 1604 1512 1584 1522 C 1558 1520 1540 1496 1530 1454 C 1520 1402 1516 1342 1522 1286 C 1524 1262 1528 1246 1534 1236 Z';

export const BACK_MUSCLE_ZONES: MuscleZoneDefinition[] = [
  {
    muscle: 'rear_delts',
    paths: mirrorPair(BACK_SHOULDERS_LEFT, BACK_AXIS_X),
  },
  {
    muscle: 'back',
    paths: mirrorPair(BACK_TRAPS_LATS_LEFT, BACK_AXIS_X),
  },
  {
    muscle: 'triceps',
    paths: mirrorPair(BACK_TRICEPS_LEFT, BACK_AXIS_X),
  },
  {
    muscle: 'forearms',
    paths: mirrorPair(BACK_FOREARMS_LEFT, BACK_AXIS_X),
  },
  {
    muscle: 'glutes',
    paths: mirrorPair(BACK_GLUTES_LEFT, BACK_AXIS_X),
  },
  {
    muscle: 'hamstrings',
    paths: mirrorPair(BACK_HAMSTRINGS_LEFT, BACK_AXIS_X),
  },
  {
    muscle: 'calves',
    paths: mirrorPair(BACK_CALVES_LEFT, BACK_AXIS_X),
  },
];
