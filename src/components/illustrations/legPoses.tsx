import type { ReactNode } from 'react';
import {
  AthleteHead,
  BenchFlat,
  Dumbbell,
  FLOOR_Y,
  FloorLine,
  Limb,
  LimbPath,
  Plate,
  RollerPad,
  SEAM,
  STEEL_DARK,
  STEEL_LIGHT,
  type PosePalette,
  type PoseRenderer,
} from './types';

function renderSquatBack(p: PosePalette): ReactNode {
  const quadOn = p.isActive(['quads'], true);
  const gluteOn = p.isActive(['glutes'], false);
  const hamOn = p.isActive(['hamstrings'], false);
  return (
    <g>
      <FloorLine />
      <Limb x1={38} y1={66} x2={64} y2={70} width={10.5} fill={p.bodyDarkGrad} />
      <Limb x1={64} y1={70} x2={52} y2={97} width={8} fill={p.bodyDarkGrad} />
      <Limb x1={52} y1={98} x2={66} y2={99} width={5.5} fill={p.bodyDarkGrad} />
      <Limb x1={40} y1={65} x2={62} y2={36} width={13} fill={p.bodyGrad} />
      <Limb x1={42} y1={66} x2={70} y2={69} width={11.5} fill={p.bodyGrad} />
      <Limb x1={70} y1={69} x2={58} y2={97} width={8.6} fill={p.bodyGrad} />
      <Limb x1={57} y1={98} x2={73} y2={99} width={6} fill={p.bodyGrad} />
      {quadOn ? <path d="M46 60.5 Q59 58 68 64 Q61 68 47 65 Z" fill={p.fillFor(['quads'], true)} stroke={p.muscleStroke(['quads'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={38} cy={65.5} rx={6.8} ry={5.6} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
      {hamOn ? <path d="M44 71 Q54 73.5 64 73 Q56 69.5 45 68.5 Z" fill={p.fillFor(['hamstrings'], false)} stroke={p.muscleStroke(['hamstrings'], false)} strokeWidth="0.6" /> : null}
      <AthleteHead cx={68} cy={27} uid={p.uid} facing="right" />
      <LimbPath d="M60 39 L49 48 L55 34" width={6.2} fill={p.bodyGrad} />
      <Plate cx={55} cy={34} r={13} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderSquatFront(p: PosePalette): ReactNode {
  const quadOn = p.isActive(['quads'], true);
  const gluteOn = p.isActive(['glutes'], false);
  return (
    <g>
      <FloorLine />
      <Limb x1={46} y1={68} x2={72} y2={69} width={10.5} fill={p.bodyDarkGrad} />
      <Limb x1={72} y1={69} x2={58} y2={97} width={8} fill={p.bodyDarkGrad} />
      <Limb x1={58} y1={98} x2={72} y2={99} width={5.5} fill={p.bodyDarkGrad} />
      <Limb x1={49} y1={66} x2={56} y2={35} width={13} fill={p.bodyGrad} />
      <Limb x1={49} y1={67} x2={76} y2={69} width={11.5} fill={p.bodyGrad} />
      <Limb x1={76} y1={69} x2={64} y2={97} width={8.6} fill={p.bodyGrad} />
      <Limb x1={63} y1={98} x2={78} y2={99} width={6} fill={p.bodyGrad} />
      {quadOn ? <path d="M52 60.5 Q65 58.5 74.5 64 Q67 68 53 65.5 Z" fill={p.fillFor(['quads'], true)} stroke={p.muscleStroke(['quads'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={45.5} cy={66.5} rx={6.2} ry={5.5} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
      <AthleteHead cx={57} cy={24} uid={p.uid} facing="right" />
      <LimbPath d="M58 37 L77 41 L64 35" width={6.2} fill={p.bodyGrad} />
      <Plate cx={64} cy={35} r={12.5} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderHackSquat(p: PosePalette): ReactNode {
  const quadOn = p.isActive(['quads'], true);
  const gluteOn = p.isActive(['glutes'], false);
  return (
    <g>
      <FloorLine />
      {/* 45-deg rails, frame & angled footplate */}
      <line x1={22} y1={32} x2={22} y2={FLOOR_Y} stroke={STEEL_DARK} strokeWidth="6" strokeLinecap="round" />
      <line x1={22} y1={32} x2={68} y2={FLOOR_Y - 1} stroke={p.equipGrad} strokeWidth="5.5" strokeLinecap="round" />
      <line x1={18} y1={32} x2={62} y2={FLOOR_Y - 2} stroke={STEEL_LIGHT} strokeWidth="2.2" strokeLinecap="round" />
      <line x1={74} y1={99} x2={98} y2={76} stroke={p.equipGrad} strokeWidth="6.5" strokeLinecap="round" />
      <line x1={74} y1={99} x2={98} y2={76} stroke={STEEL_LIGHT} strokeWidth="1.8" strokeLinecap="round" />
      <line x1={86} y1={89} x2={94} y2={FLOOR_Y} stroke={STEEL_DARK} strokeWidth="5" strokeLinecap="round" />
      <line x1={29} y1={42} x2={52} y2={76} stroke={p.padGrad} strokeWidth="9.5" strokeLinecap="round" />
      <line x1={29} y1={42} x2={52} y2={76} stroke={STEEL_LIGHT} strokeWidth="1" strokeLinecap="round" />
      <Limb x1={55} y1={72} x2={79} y2={62} width={10} fill={p.bodyDarkGrad} />
      <Limb x1={79} y1={62} x2={83} y2={88} width={7.6} fill={p.bodyDarkGrad} />
      <Limb x1={55} y1={71} x2={38} y2={42} width={13} fill={p.bodyGrad} />
      <AthleteHead cx={36} cy={31} uid={p.uid} facing="right" />
      <rect x={34} y={36} width={14} height={7} rx={3} transform="rotate(56 41 39.5)" fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1.1" />
      <Limb x1={57} y1={72} x2={82} y2={64} width={11.5} fill={p.bodyGrad} />
      <Limb x1={82} y1={64} x2={86} y2={89} width={8.4} fill={p.bodyGrad} />
      <Limb x1={86} y1={89} x2={93} y2={82} width={5.8} fill={p.bodyGrad} />
      {quadOn ? <path d="M58 64.5 Q71 57 81 60.5 Q73 66 60 69 Z" fill={p.fillFor(['quads'], true)} stroke={p.muscleStroke(['quads'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={53} cy={72} rx={5.8} ry={4.8} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
      <Plate cx={27} cy={62} r={11} equipGrad={p.equipGrad} />
      <Limb x1={43} y1={46} x2={52} y2={58} width={5.8} fill={p.bodyGrad} />
    </g>
  );
}

function renderLegPress(p: PosePalette): ReactNode {
  const quadOn = p.isActive(['quads'], true);
  const gluteOn = p.isActive(['glutes'], false);
  return (
    <g>
      <FloorLine />
      {/* Base frame, 45-deg rails, seat & sled footplate */}
      <line x1={18} y1={FLOOR_Y - 2} x2={98} y2={FLOOR_Y - 2} stroke={STEEL_DARK} strokeWidth="6" strokeLinecap="round" />
      <line x1={52} y1={98} x2={104} y2={38} stroke={p.equipGrad} strokeWidth="4.8" strokeLinecap="round" />
      <line x1={56} y1={100} x2={106} y2={42} stroke={STEEL_LIGHT} strokeWidth="1.6" strokeLinecap="round" />
      <line x1={18} y1={52} x2={41} y2={84} stroke={p.padGrad} strokeWidth="9" strokeLinecap="round" />
      <line x1={41} y1={85} x2={58} y2={84} stroke={p.padGrad} strokeWidth="8" strokeLinecap="round" />
      <line x1={74} y1={34} x2={93} y2={56} stroke={p.equipGrad} strokeWidth="7" strokeLinecap="round" />
      <line x1={74} y1={34} x2={93} y2={56} stroke={STEEL_LIGHT} strokeWidth="1.8" strokeLinecap="round" />
      <Limb x1={49} y1={78} x2={61} y2={55} width={10} fill={p.bodyDarkGrad} />
      <Limb x1={61} y1={55} x2={79} y2={46} width={7.6} fill={p.bodyDarkGrad} />
      <Limb x1={46} y1={79} x2={28} y2={52} width={12.5} fill={p.bodyGrad} />
      <AthleteHead cx={24} cy={41} uid={p.uid} facing="right" />
      <Limb x1={50} y1={78} x2={65} y2={56} width={11.5} fill={p.bodyGrad} />
      <Limb x1={65} y1={56} x2={83} y2={48} width={8.4} fill={p.bodyGrad} />
      {quadOn ? <path d="M49 70 Q53 56 62 52 Q64 60 56 72 Z" fill={p.fillFor(['quads'], true)} stroke={p.muscleStroke(['quads'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={47} cy={80} rx={5.8} ry={4.6} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
      <Limb x1={33} y1={62} x2={49} y2={74} width={5.6} fill={p.bodyGrad} />
      <Plate cx={92} cy={34} r={11.5} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderBulgarianSplitSquat(p: PosePalette): ReactNode {
  const quadOn = p.isActive(['quads'], true);
  const gluteOn = p.isActive(['glutes'], false);
  return (
    <g>
      <FloorLine />
      {/* Rear bench with back foot clearly elevated on top */}
      <BenchFlat x={11} y={71} width={28} padGrad={p.padGrad} equipGrad={p.equipGrad} />
      <Limb x1={50} y1={60} x2={42} y2={84} width={9.5} fill={p.bodyDarkGrad} />
      <Limb x1={42} y1={84} x2={25} y2={70} width={7.2} fill={p.bodyDarkGrad} />
      <Limb x1={25} y1={70} x2={17} y2={70} width={5.2} fill={p.bodyDarkGrad} />
      <Limb x1={52} y1={59} x2={61} y2={31} width={12.5} fill={p.bodyGrad} />
      <Limb x1={62} y1={35} x2={69} y2={62} width={5.6} fill={p.bodyDarkGrad} />
      <Dumbbell cx={69} cy={65} scale={0.9} equipGrad={p.equipGrad} />
      <Limb x1={53} y1={60} x2={81} y2={67} width={11.5} fill={p.bodyGrad} />
      <Limb x1={81} y1={67} x2={79} y2={97} width={8.6} fill={p.bodyGrad} />
      <Limb x1={78} y1={98} x2={93} y2={99} width={5.8} fill={p.bodyGrad} />
      {quadOn ? <path d="M57 54.5 Q70 55 80 61.5 Q71 66 57 60.5 Z" fill={p.fillFor(['quads'], true)} stroke={p.muscleStroke(['quads'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={49} cy={59.5} rx={6.4} ry={5.4} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
      <AthleteHead cx={64} cy={21} uid={p.uid} facing="right" />
      <Limb x1={58} y1={35} x2={57} y2={65} width={6} fill={p.bodyGrad} />
      <Dumbbell cx={57} cy={68} scale={0.95} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderLungeDumbbell(p: PosePalette): ReactNode {
  const quadOn = p.isActive(['quads'], true);
  const gluteOn = p.isActive(['glutes'], false);
  return (
    <g>
      <FloorLine />
      {/* Wide walking stride: rear heel lifted, knee hovering above floor */}
      <Limb x1={54} y1={59} x2={44} y2={88} width={9.5} fill={p.bodyDarkGrad} />
      <Limb x1={44} y1={88} x2={25} y2={96} width={7.2} fill={p.bodyDarkGrad} />
      <Limb x1={25} y1={96} x2={29} y2={100} width={5.2} fill={p.bodyDarkGrad} />
      <Limb x1={55} y1={58} x2={59} y2={29} width={12.5} fill={p.bodyGrad} />
      <Limb x1={61} y1={34} x2={68} y2={61} width={5.5} fill={p.bodyDarkGrad} />
      <Dumbbell cx={68} cy={64} scale={0.9} equipGrad={p.equipGrad} />
      <Limb x1={56} y1={59} x2={86} y2={66} width={11.5} fill={p.bodyGrad} />
      <Limb x1={86} y1={66} x2={86} y2={97} width={8.6} fill={p.bodyGrad} />
      <Limb x1={85} y1={98} x2={99} y2={99} width={5.8} fill={p.bodyGrad} />
      {quadOn ? <path d="M60 53.5 Q74 54.5 85 61 Q75 65.5 60 60 Z" fill={p.fillFor(['quads'], true)} stroke={p.muscleStroke(['quads'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={51.5} cy={58.5} rx={6.4} ry={5.3} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
      <AthleteHead cx={61} cy={19} uid={p.uid} facing="right" />
      <Limb x1={57} y1={33} x2={54} y2={62} width={6} fill={p.bodyGrad} />
      <Dumbbell cx={54} cy={65} scale={0.95} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderRomanianDeadlift(p: PosePalette): ReactNode {
  const hamOn = p.isActive(['hamstrings'], true);
  const gluteOn = p.isActive(['glutes'], false);
  const backOn = p.isActive(['back'], false);
  return (
    <g>
      <FloorLine />
      <Limb x1={38} y1={52} x2={49} y2={76} width={9.5} fill={p.bodyDarkGrad} />
      <Limb x1={49} y1={76} x2={43} y2={97} width={7.2} fill={p.bodyDarkGrad} />
      <Limb x1={38} y1={51} x2={75} y2={42} width={12.8} fill={p.bodyGrad} />
      {backOn ? <path d="M42 45 L71 37.5 L72 41.5 L43 49 Z" fill={p.fillFor(['back'], false)} stroke={p.muscleStroke(['back'], false)} strokeWidth="0.6" /> : null}
      <Limb x1={39} y1={52} x2={52} y2={76} width={11} fill={p.bodyGrad} />
      <Limb x1={52} y1={76} x2={48} y2={97} width={8.4} fill={p.bodyGrad} />
      <Limb x1={47} y1={98} x2={61} y2={99} width={5.8} fill={p.bodyGrad} />
      {hamOn ? <path d="M35 58 Q40 70 46.5 76 Q49 71 42 56 Z" fill={p.fillFor(['hamstrings'], true)} stroke={p.muscleStroke(['hamstrings'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={36.5} cy={51.5} rx={6.5} ry={5.4} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
      <AthleteHead cx={84} cy={40} uid={p.uid} facing="right" />
      <Limb x1={71} y1={44} x2={69} y2={77} width={6.2} fill={p.bodyGrad} />
      <Plate cx={69} cy={78} r={12} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderDeadlift(p: PosePalette): ReactNode {
  const hamOn = p.isActive(['hamstrings'], true);
  const gluteOn = p.isActive(['glutes'], true);
  const backOn = p.isActive(['back'], false);
  const quadOn = p.isActive(['quads'], false);
  return (
    <g>
      <FloorLine />
      <Limb x1={34} y1={63} x2={57} y2={73} width={10} fill={p.bodyDarkGrad} />
      <Limb x1={57} y1={73} x2={52} y2={97} width={7.6} fill={p.bodyDarkGrad} />
      <Limb x1={35} y1={62} x2={67} y2={39} width={13} fill={p.bodyGrad} />
      {backOn ? <path d="M39 54.5 L63 36 L65.5 39.5 L42 58 Z" fill={p.fillFor(['back'], false)} stroke={p.muscleStroke(['back'], false)} strokeWidth="0.6" /> : null}
      <Limb x1={36} y1={63} x2={62} y2={74} width={11.5} fill={p.bodyGrad} />
      <Limb x1={62} y1={74} x2={56} y2={97} width={8.5} fill={p.bodyGrad} />
      <Limb x1={55} y1={98} x2={70} y2={99} width={5.8} fill={p.bodyGrad} />
      {quadOn ? <path d="M44 62 Q55 64.5 62 71 Q54 73 43 68 Z" fill={p.fillFor(['quads'], false)} stroke={p.muscleStroke(['quads'], false)} strokeWidth="0.6" /> : null}
      {hamOn ? <path d="M36 69 Q46 76 56 77 Q51 72 41 67 Z" fill={p.fillFor(['hamstrings'], true)} stroke={p.muscleStroke(['hamstrings'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={33.5} cy={62} rx={6.6} ry={5.5} fill={p.fillFor(['glutes'], true)} stroke={p.muscleStroke(['glutes'], true)} strokeWidth="0.7" /> : null}
      <AthleteHead cx={74} cy={31} uid={p.uid} facing="right" />
      <Limb x1={65} y1={42} x2={69} y2={86} width={6.2} fill={p.bodyGrad} />
      <Plate cx={70} cy={87} r={14.5} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderLegExtension(p: PosePalette): ReactNode {
  const quadOn = p.isActive(['quads'], true);
  return (
    <g>
      <FloorLine />
      <line x1={30} y1={72} x2={30} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.5" strokeLinecap="round" />
      <line x1={62} y1={72} x2={62} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.5" strokeLinecap="round" />
      <line x1={27} y1={40} x2={33} y2={69} stroke={p.padGrad} strokeWidth="8.5" strokeLinecap="round" />
      <line x1={32} y1={71} x2={66} y2={71} stroke={p.padGrad} strokeWidth="8.5" strokeLinecap="round" />
      <circle cx={68} cy={71} r={4.5} fill={p.equipGrad} stroke={SEAM} strokeWidth="1.2" />
      <line x1={68} y1={71} x2={93} y2={58} stroke={p.equipGrad} strokeWidth="4.2" strokeLinecap="round" />
      <RollerPad cx={94} cy={58} r={5.4} padGrad={p.padGrad} />
      <Limb x1={39} y1={65} x2={37} y2={37} width={12.5} fill={p.bodyGrad} />
      <AthleteHead cx={38} cy={25} uid={p.uid} facing="right" />
      <Limb x1={40} y1={64} x2={67} y2={63} width={10.2} fill={p.bodyDarkGrad} />
      <Limb x1={67} y1={63} x2={92} y2={52} width={7.6} fill={p.bodyDarkGrad} />
      <Limb x1={41} y1={65} x2={69} y2={64} width={11.5} fill={p.bodyGrad} />
      <Limb x1={69} y1={64} x2={95} y2={53} width={8.5} fill={p.bodyGrad} />
      <Limb x1={95} y1={53} x2={97} y2={44} width={5.5} fill={p.bodyGrad} />
      {quadOn ? <path d="M44 59 Q56 56.5 67 60 Q57 63.5 44 63 Z" fill={p.fillFor(['quads'], true)} stroke={p.muscleStroke(['quads'], true)} strokeWidth="0.7" /> : null}
      <Limb x1={39} y1={43} x2={52} y2={67} width={5.6} fill={p.bodyGrad} />
    </g>
  );
}

function renderLegCurlLying(p: PosePalette): ReactNode {
  const hamOn = p.isActive(['hamstrings'], true);
  const gluteOn = p.isActive(['glutes'], false);
  return (
    <g>
      <FloorLine />
      <line x1={29} y1={72} x2={29} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={74} y1={74} x2={74} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={18} y1={67} x2={82} y2={73} stroke={p.padGrad} strokeWidth="8.5" strokeLinecap="round" />
      <circle cx={85} cy={70} r={4.5} fill={p.equipGrad} stroke={SEAM} strokeWidth="1.2" />
      <line x1={85} y1={70} x2={74} y2={38} stroke={p.equipGrad} strokeWidth="4.2" strokeLinecap="round" />
      <RollerPad cx={73} cy={38} r={5.4} padGrad={p.padGrad} />
      <AthleteHead cx={20} cy={53} uid={p.uid} facing="left" />
      <Limb x1={28} y1={59} x2={56} y2={63} width={12.5} fill={p.bodyGrad} />
      <Limb x1={31} y1={60} x2={21} y2={76} width={5.6} fill={p.bodyGrad} />
      <Limb x1={57} y1={63} x2={82} y2={64} width={9.8} fill={p.bodyDarkGrad} />
      <Limb x1={82} y1={64} x2={75} y2={38} width={7.2} fill={p.bodyDarkGrad} />
      <Limb x1={58} y1={64} x2={84} y2={65} width={11.2} fill={p.bodyGrad} />
      <Limb x1={84} y1={65} x2={77} y2={36} width={8.2} fill={p.bodyGrad} />
      {hamOn ? <path d="M61 58.5 Q72 56.5 82 60 Q72 63.5 61 62.5 Z" fill={p.fillFor(['hamstrings'], true)} stroke={p.muscleStroke(['hamstrings'], true)} strokeWidth="0.7" /> : null}
      {gluteOn ? <ellipse cx={56} cy={59.5} rx={6.4} ry={4.6} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" /> : null}
    </g>
  );
}

function renderLegCurlSeated(p: PosePalette): ReactNode {
  const hamOn = p.isActive(['hamstrings'], true);
  return (
    <g>
      <FloorLine />
      <line x1={34} y1={66} x2={34} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={68} y1={66} x2={68} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={29} y1={34} x2={36} y2={62} stroke={p.padGrad} strokeWidth="8.5" strokeLinecap="round" />
      <line x1={36} y1={64} x2={72} y2={64} stroke={p.padGrad} strokeWidth="8.5" strokeLinecap="round" />
      <circle cx={75} cy={63} r={4.5} fill={p.equipGrad} stroke={SEAM} strokeWidth="1.2" />
      <line x1={75} y1={63} x2={56} y2={88} stroke={p.equipGrad} strokeWidth="4.2" strokeLinecap="round" />
      <RollerPad cx={55} cy={88} r={5.4} padGrad={p.padGrad} />
      <Limb x1={42} y1={58} x2={40} y2={31} width={12.5} fill={p.bodyGrad} />
      <AthleteHead cx={41} cy={19} uid={p.uid} facing="right" />
      <Limb x1={43} y1={57} x2={74} y2={58} width={10} fill={p.bodyDarkGrad} />
      <Limb x1={74} y1={58} x2={57} y2={84} width={7.4} fill={p.bodyDarkGrad} />
      <Limb x1={44} y1={58} x2={77} y2={59} width={11.5} fill={p.bodyGrad} />
      <Limb x1={77} y1={59} x2={60} y2={85} width={8.4} fill={p.bodyGrad} />
      <RollerPad cx={63} cy={49} r={5.2} padGrad={p.padGrad} />
      <line x1={63} y1={49} x2={82} y2={49} stroke={p.equipGrad} strokeWidth="3.6" strokeLinecap="round" />
      {hamOn ? <path d="M48 61.5 Q60 65.5 72 62.5 Q60 60 48 59.5 Z" fill={p.fillFor(['hamstrings'], true)} stroke={p.muscleStroke(['hamstrings'], true)} strokeWidth="0.7" /> : null}
      <Limb x1={42} y1={37} x2={58} y2={53} width={5.6} fill={p.bodyGrad} />
    </g>
  );
}

function renderHipThrust(p: PosePalette): ReactNode {
  const gluteOn = p.isActive(['glutes'], true);
  const hamOn = p.isActive(['hamstrings'], false);
  return (
    <g>
      <FloorLine />
      <BenchFlat x={11} y={67} width={28} padGrad={p.padGrad} equipGrad={p.equipGrad} />
      <AthleteHead cx={19} cy={50} uid={p.uid} facing="right" />
      <Limb x1={27} y1={60} x2={62} y2={61} width={13} fill={p.bodyGrad} />
      <Limb x1={62} y1={61} x2={88} y2={63} width={10} fill={p.bodyDarkGrad} />
      <Limb x1={88} y1={63} x2={88} y2={97} width={7.6} fill={p.bodyDarkGrad} />
      <Limb x1={63} y1={62} x2={92} y2={64} width={11.5} fill={p.bodyGrad} />
      <Limb x1={92} y1={64} x2={92} y2={97} width={8.4} fill={p.bodyGrad} />
      <Limb x1={91} y1={98} x2={105} y2={99} width={5.8} fill={p.bodyGrad} />
      {gluteOn ? <ellipse cx={60} cy={65.5} rx={8.4} ry={5.8} fill={p.fillFor(['glutes'], true)} stroke={p.muscleStroke(['glutes'], true)} strokeWidth="0.7" /> : null}
      {hamOn ? <path d="M68 65.5 Q79 69.5 89 67.5 Q80 64.5 68 63.5 Z" fill={p.fillFor(['hamstrings'], false)} stroke={p.muscleStroke(['hamstrings'], false)} strokeWidth="0.6" /> : null}
      <Limb x1={33} y1={60} x2={60} y2={52} width={5.8} fill={p.bodyGrad} />
      <Plate cx={60} cy={52} r={12.5} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderCalfRaiseStanding(p: PosePalette): ReactNode {
  const calfOn = p.isActive(['calves'], true);
  return (
    <g>
      <FloorLine />
      <rect x={44} y={90} width={30} height={12} rx={2.5} fill={p.equipGrad} stroke={SEAM} strokeWidth="1.2" />
      <line x1={46} y1={92} x2={72} y2={92} stroke={STEEL_LIGHT} strokeWidth="1" strokeOpacity="0.5" />
      <line x1={30} y1={16} x2={30} y2={FLOOR_Y} stroke={STEEL_DARK} strokeWidth="5.5" strokeLinecap="round" />
      <line x1={30} y1={28} x2={56} y2={30} stroke={p.equipGrad} strokeWidth="4.6" strokeLinecap="round" />
      <rect x={51} y={24} width={16} height={8} rx={3.5} fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1.1" />
      <AthleteHead cx={59} cy={17} uid={p.uid} facing="right" />
      <Limb x1={59} y1={29} x2={59} y2={56} width={12.5} fill={p.bodyGrad} />
      <Limb x1={59} y1={56} x2={61} y2={74} width={11} fill={p.bodyGrad} />
      <Limb x1={61} y1={74} x2={62} y2={88} width={8.5} fill={p.bodyGrad} />
      <Limb x1={62} y1={88} x2={68} y2={89} width={5.6} fill={p.bodyGrad} />
      <Limb x1={62} y1={88} x2={52} y2={82} width={5} fill={p.bodyGrad} />
      {calfOn ? <path d="M57 71 Q50.5 76.5 55.5 84 Q59.5 82 59.5 74 Z" fill={p.fillFor(['calves'], true)} stroke={p.muscleStroke(['calves'], true)} strokeWidth="0.7" /> : null}
      <Limb x1={59} y1={34} x2={65} y2={49} width={5.8} fill={p.bodyGrad} />
    </g>
  );
}

function renderCalfRaiseSeated(p: PosePalette): ReactNode {
  const calfOn = p.isActive(['calves'], true);
  return (
    <g>
      <FloorLine />
      <line x1={31} y1={68} x2={31} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={21} y1={67} x2={49} y2={67} stroke={p.padGrad} strokeWidth="8.5" strokeLinecap="round" />
      <rect x={71} y={88} width={22} height={14} rx={2.5} fill={p.equipGrad} stroke={SEAM} strokeWidth="1.2" />
      <line x1={48} y1={88} x2={92} y2={88} stroke={STEEL_DARK} strokeWidth="4" strokeLinecap="round" />
      <line x1={52} y1={52} x2={94} y2={58} stroke={p.equipGrad} strokeWidth="4.5" strokeLinecap="round" />
      <RollerPad cx={74} cy={53} r={5.4} padGrad={p.padGrad} />
      <AthleteHead cx={36} cy={25} uid={p.uid} facing="right" />
      <Limb x1={36} y1={36} x2={36} y2={61} width={12.5} fill={p.bodyGrad} />
      <Limb x1={37} y1={61} x2={76} y2={62} width={11.2} fill={p.bodyGrad} />
      <Limb x1={76} y1={62} x2={78} y2={85} width={8.4} fill={p.bodyGrad} />
      <Limb x1={78} y1={85} x2={86} y2={87} width={5.6} fill={p.bodyGrad} />
      <Limb x1={78} y1={85} x2={70} y2={79} width={4.8} fill={p.bodyGrad} />
      {calfOn ? <path d="M73.5 67 Q68.5 73 73 81 Q76.5 78.5 76.5 70 Z" fill={p.fillFor(['calves'], true)} stroke={p.muscleStroke(['calves'], true)} strokeWidth="0.7" /> : null}
      <Limb x1={39} y1={42} x2={61} y2={49} width={5.8} fill={p.bodyGrad} />
      <Plate cx={94} cy={58} r={9.5} equipGrad={p.equipGrad} />
    </g>
  );
}

export const LEG_POSE_RENDERERS = {
  squat_back: renderSquatBack,
  squat_front: renderSquatFront,
  hack_squat: renderHackSquat,
  leg_press: renderLegPress,
  bulgarian_split_squat: renderBulgarianSplitSquat,
  lunge_dumbbell: renderLungeDumbbell,
  romanian_deadlift: renderRomanianDeadlift,
  deadlift: renderDeadlift,
  leg_extension: renderLegExtension,
  leg_curl_lying: renderLegCurlLying,
  leg_curl_seated: renderLegCurlSeated,
  hip_thrust: renderHipThrust,
  calf_raise_standing: renderCalfRaiseStanding,
  calf_raise_seated: renderCalfRaiseSeated,
} satisfies Record<string, PoseRenderer>;
