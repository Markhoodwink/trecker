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
  'M 476 364 C 436 368 400 390 382 438 C 374 468 374 498 394 516 C 420 500 444 470 460 434 C 472 410 478 384 476 364 Z';

const FRONT_CHEST_LEFT =
  'M 482 392 C 528 384 584 390 611 408 C 613 446 613 490 607 524 C 574 542 520 542 486 518 C 470 502 464 472 466 438 C 468 416 474 402 482 392 Z';

const FRONT_BICEPS_LEFT =
  'M 372 512 C 396 496 424 484 442 494 C 446 540 436 594 412 642 C 402 666 382 674 360 668 C 344 646 350 584 372 512 Z';

const FRONT_FOREARMS_LEFT =
  'M 328 682 C 358 674 392 680 404 702 C 396 746 376 796 336 846 C 322 856 300 856 286 846 C 294 802 308 742 328 682 Z';

const FRONT_ABS_LEFT =
  'M 538 542 C 566 538 594 540 611 548 L 611 842 C 594 858 574 862 558 848 C 538 824 522 778 518 724 C 514 664 520 592 538 542 Z';

const FRONT_OBLIQUES_LEFT =
  'M 492 548 C 508 544 526 548 534 566 C 526 626 526 694 534 756 C 536 782 526 800 508 806 C 488 784 484 740 490 688 C 488 638 484 588 492 548 Z';

const FRONT_QUADS_LEFT =
  'M 468 830 C 506 858 558 878 598 910 C 600 974 594 1052 576 1124 C 562 1156 534 1164 504 1156 C 478 1124 456 1068 448 1002 C 444 938 452 874 468 830 Z';

const FRONT_CALVES_LEFT =
  'M 480 1256 C 506 1248 538 1252 552 1274 C 556 1316 560 1368 548 1428 C 540 1472 530 1502 514 1514 C 498 1510 486 1488 478 1452 C 468 1402 464 1346 468 1296 C 470 1276 474 1262 480 1256 Z';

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
  'M 1546 364 C 1502 368 1466 392 1452 442 C 1444 474 1448 504 1468 520 C 1494 504 1518 472 1536 436 C 1546 410 1550 384 1546 364 Z';

const BACK_TRAPS_LATS_LEFT =
  'M 1682 318 C 1640 338 1592 356 1550 378 C 1536 420 1524 468 1526 522 C 1534 574 1556 630 1572 686 C 1570 724 1560 756 1564 774 C 1610 784 1654 784 1682 776 L 1682 318 Z';

const BACK_TRICEPS_LEFT =
  'M 1442 512 C 1468 500 1496 492 1510 504 C 1514 548 1504 598 1480 648 C 1466 668 1444 674 1424 666 C 1408 640 1420 582 1442 512 Z';

const BACK_FOREARMS_LEFT =
  'M 1398 682 C 1428 674 1460 680 1472 702 C 1462 746 1442 796 1400 846 C 1386 856 1364 856 1352 846 C 1362 802 1376 742 1398 682 Z';

const BACK_GLUTES_LEFT =
  'M 1560 776 C 1602 770 1648 772 1682 790 L 1682 902 C 1668 952 1630 968 1582 964 C 1546 958 1526 930 1524 884 C 1526 842 1538 800 1560 776 Z';

const BACK_HAMSTRINGS_LEFT =
  'M 1524 960 C 1562 978 1616 984 1658 968 C 1668 1020 1660 1092 1640 1154 C 1624 1188 1592 1200 1558 1192 C 1536 1162 1522 1108 1518 1046 C 1516 1006 1518 978 1524 960 Z';

const BACK_CALVES_LEFT =
  'M 1548 1246 C 1574 1238 1604 1242 1618 1266 C 1622 1310 1626 1366 1614 1424 C 1604 1468 1594 1500 1576 1514 C 1558 1510 1546 1488 1538 1450 C 1530 1400 1526 1342 1532 1290 C 1536 1268 1540 1254 1548 1246 Z';

export const BACK_MUSCLE_ZONES: MuscleZoneDefinition[] = [
  {
    muscle: 'shoulders',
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
