import type { MuscleGroup } from '../../shared/types';

export const BODY_MAP_IMAGE_WIDTH = 2304;
export const BODY_MAP_IMAGE_HEIGHT = 1728;
export const BODY_MAP_VIEWBOX = `0 0 ${BODY_MAP_IMAGE_WIDTH} ${BODY_MAP_IMAGE_HEIGHT}`;

const FRONT_AXIS_X = 617;
const BACK_AXIS_X = 1686;

export interface MuscleZoneDefinition {
  muscle: MuscleGroup;
  paths: string[];
}

function formatCoord(value: number): string {
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : String(rounded);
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
/*  Фронтальные зоны (координаты 2304×1728, ось симметрии x = 617)            */
/* -------------------------------------------------------------------------- */

const FRONT_SHOULDERS_LEFT =
  'M 476 364 C 424 366 382 392 374 446 C 368 480 374 508 394 522 C 422 504 446 472 464 434 C 474 410 480 384 476 364 Z';

const FRONT_CHEST_LEFT =
  'M 482 392 C 528 384 584 390 611 408 C 613 446 613 490 607 526 C 574 544 516 544 478 518 C 458 504 454 474 462 438 C 468 416 474 402 482 392 Z';

const FRONT_BICEPS_LEFT =
  'M 366 512 C 392 496 424 476 446 488 C 450 538 440 598 420 648 C 406 672 384 680 364 674 C 348 648 346 588 366 512 Z';

const FRONT_FOREARMS_LEFT =
  'M 332 678 C 362 670 394 676 408 698 C 398 748 378 806 348 858 C 330 874 306 874 288 864 C 296 812 310 744 332 678 Z';

const FRONT_ABS_LEFT =
  'M 538 542 C 566 538 594 540 611 548 L 611 842 C 594 858 574 862 558 848 C 538 824 522 778 518 724 C 514 664 520 592 538 542 Z';

const FRONT_OBLIQUES_LEFT =
  'M 490 546 C 508 542 528 548 536 566 C 526 626 526 694 534 756 C 536 782 526 802 508 810 C 484 786 468 742 466 688 C 464 636 474 584 490 546 Z';

const FRONT_QUADS_LEFT =
  'M 464 826 C 504 856 558 878 602 908 C 608 972 600 1054 578 1126 C 564 1158 536 1168 504 1160 C 478 1128 456 1070 448 1002 C 440 936 446 872 464 826 Z';

const FRONT_CALVES_LEFT =
  'M 480 1254 C 508 1244 544 1248 564 1272 C 574 1316 572 1372 558 1432 C 546 1476 534 1506 516 1518 C 498 1514 484 1492 476 1456 C 466 1404 460 1344 464 1296 C 466 1274 472 1260 480 1254 Z';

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
/*  Тыльные зоны (координаты 2304×1728, ось симметрии x = 1686)               */
/* -------------------------------------------------------------------------- */

const BACK_SHOULDERS_LEFT =
  'M 1546 364 C 1496 366 1450 392 1442 446 C 1436 480 1444 508 1466 524 C 1494 508 1522 476 1538 438 C 1548 412 1552 384 1546 364 Z';

const BACK_TRAPS_LATS_LEFT =
  'M 1680 318 C 1638 340 1588 358 1548 378 C 1534 422 1520 468 1522 522 C 1528 574 1548 632 1558 688 C 1564 726 1564 756 1568 776 C 1612 786 1652 786 1680 778 L 1680 318 Z';

const BACK_TRICEPS_LEFT =
  'M 1436 510 C 1466 494 1500 478 1518 492 C 1522 544 1510 604 1490 652 C 1474 674 1450 680 1430 672 C 1416 644 1414 584 1436 510 Z';

const BACK_FOREARMS_LEFT =
  'M 1402 678 C 1432 670 1464 676 1476 698 C 1466 750 1446 808 1418 860 C 1400 876 1374 876 1354 864 C 1364 812 1380 744 1402 678 Z';

const BACK_GLUTES_LEFT =
  'M 1558 776 C 1600 770 1648 772 1680 790 L 1680 946 C 1660 966 1624 974 1580 968 C 1544 962 1522 932 1518 886 C 1514 842 1530 798 1558 776 Z';

const BACK_HAMSTRINGS_LEFT =
  'M 1522 958 C 1562 978 1616 984 1660 968 C 1670 1022 1664 1094 1642 1158 C 1624 1192 1592 1204 1556 1196 C 1532 1166 1518 1110 1514 1048 C 1512 1006 1514 976 1522 958 Z';

const BACK_CALVES_LEFT =
  'M 1546 1244 C 1574 1232 1608 1236 1626 1262 C 1636 1308 1634 1368 1620 1428 C 1608 1474 1596 1506 1576 1520 C 1558 1516 1544 1492 1536 1454 C 1526 1402 1522 1340 1528 1288 C 1532 1266 1538 1252 1546 1244 Z';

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
