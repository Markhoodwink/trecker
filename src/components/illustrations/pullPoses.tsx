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
  Pulley,
  RollerPad,
  SEAM,
  STEEL_DARK,
  STEEL_LIGHT,
  type PosePalette,
  type PoseRenderer,
} from './types';

function renderPullup(p: PosePalette): ReactNode {
  const backOn = p.isActive(['back'], true);
  const bicepOn = p.isActive(['biceps'], false);
  return (
    <g>
      <FloorLine />
      {/* Overhead pull-up rig */}
      <line x1={16} y1={18} x2={16} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={104} y1={18} x2={104} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={12} y1={18} x2={108} y2={18} stroke={STEEL_LIGHT} strokeWidth="4.2" strokeLinecap="round" />
      {/* Hanging legs bent */}
      <LimbPath d="M54 67 L52 84 L59 92" width={8.6} fill={p.bodyDarkGrad} />
      <LimbPath d="M66 67 L68 84 L61 92" width={8.6} fill={p.bodyGrad} />
      {/* Wide pulling arms */}
      <LimbPath d="M31 19 L29 36 L44 43" width={6.8} fill={bicepOn ? p.fillFor(['biceps'], false) : p.bodyGrad} />
      <LimbPath d="M89 19 L91 36 L76 43" width={6.8} fill={bicepOn ? p.fillFor(['biceps'], false) : p.bodyGrad} />
      {/* Wide V-taper back */}
      <path
        d="M42 41 H78 L69 70 H51 Z"
        fill={backOn ? p.fillFor(['back'], true) : p.bodyGrad}
        stroke={backOn ? p.muscleStroke(['back'], true) : SEAM}
        strokeWidth={backOn ? 1.1 : 1.4}
        strokeLinejoin="round"
      />
      <line x1={60} y1={43} x2={60} y2={67} stroke={SEAM} strokeOpacity={0.35} strokeWidth="1.2" />
      <AthleteHead cx={60} cy={29} uid={p.uid} facing="front" />
    </g>
  );
}

function renderPulldownWide(p: PosePalette): ReactNode {
  const backOn = p.isActive(['back'], true);
  const bicepOn = p.isActive(['biceps'], false);
  return (
    <g>
      <FloorLine />
      {/* Overhead beam & pulley cable */}
      <line x1={14} y1={14} x2={106} y2={14} stroke={p.equipGrad} strokeWidth="4.8" strokeLinecap="round" />
      <Pulley cx={60} cy={17} r={3.8} equipGrad={p.equipGrad} />
      <line x1={60} y1={21} x2={60} y2={29} stroke={STEEL_LIGHT} strokeWidth="1.8" />
      {/* Wide angled lat bar */}
      <path d="M24 35 L42 29 H78 L96 35" fill="none" stroke={STEEL_LIGHT} strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
      {/* Machine seat & thigh pads */}
      <line x1={60} y1={78} x2={60} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <rect x={42} y={76} width={36} height={6.5} rx={2.5} fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1.1" />
      <rect x={44} y={67} width={32} height={5.2} rx={2.5} fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1" />
      {/* Seated legs */}
      <Limb x1={49} y1={79} x2={46} y2={98} width={8.6} fill={p.bodyGrad} />
      <Limb x1={71} y1={79} x2={74} y2={98} width={8.6} fill={p.bodyGrad} />
      {/* Arms pulling wide bar down */}
      <LimbPath d="M28 35 L33 49 L45 50" width={6.8} fill={bicepOn ? p.fillFor(['biceps'], false) : p.bodyGrad} />
      <LimbPath d="M92 35 L87 49 L75 50" width={6.8} fill={bicepOn ? p.fillFor(['biceps'], false) : p.bodyGrad} />
      {/* Wide V-taper lats */}
      <path
        d="M44 48 H76 L69 73 H51 Z"
        fill={backOn ? p.fillFor(['back'], true) : p.bodyGrad}
        stroke={backOn ? p.muscleStroke(['back'], true) : SEAM}
        strokeWidth={backOn ? 1.1 : 1.4}
        strokeLinejoin="round"
      />
      <line x1={60} y1={50} x2={60} y2={70} stroke={SEAM} strokeOpacity={0.35} strokeWidth="1.2" />
      <AthleteHead cx={60} cy={38} uid={p.uid} facing="front" />
    </g>
  );
}

function renderRowBarbell(p: PosePalette): ReactNode {
  const backOn = p.isActive(['back'], true);
  const hamOn = p.isActive(['hamstrings', 'glutes'], false);
  return (
    <g>
      <FloorLine />
      {/* Back leg */}
      <Limb x1={32} y1={58} x2={44} y2={77} width={9.5} fill={p.bodyDarkGrad} />
      <Limb x1={44} y1={77} x2={38} y2={97} width={7.2} fill={p.bodyDarkGrad} />
      {/* Front leg */}
      <Limb x1={34} y1={59} x2={47} y2={77} width={11} fill={hamOn ? p.fillFor(['hamstrings', 'glutes'], false) : p.bodyGrad} />
      <Limb x1={47} y1={77} x2={42} y2={97} width={8.4} fill={p.bodyGrad} />
      <Limb x1={41} y1={98} x2={55} y2={99} width={5.8} fill={p.bodyGrad} />
      {/* Hinged torso */}
      <Limb x1={34} y1={58} x2={73} y2={41} width={13} fill={p.bodyGrad} />
      {/* Back ridge highlight */}
      {backOn ? (
        <path
          d="M39 50 L69 36.5 L71.5 41.5 L42 54.5 Z"
          fill={p.fillFor(['back'], true)}
          stroke={p.muscleStroke(['back'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      <AthleteHead cx={81} cy={34} uid={p.uid} facing="right" />
      {/* Arm pulling bar high to lower ribs */}
      <LimbPath d="M68 43 L52 50 L65 69" width={6.6} fill={p.bodyGrad} />
      <Plate cx={66} cy={71} r={12.5} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderRowDumbbell(p: PosePalette): ReactNode {
  const backOn = p.isActive(['back'], true);
  return (
    <g>
      <FloorLine />
      {/* Bench underneath athlete */}
      <BenchFlat x={24} y={67} width={64} padGrad={p.padGrad} equipGrad={p.equipGrad} />
      {/* Planted far floor leg */}
      <Limb x1={33} y1={54} x2={21} y2={97} width={8.5} fill={p.bodyDarkGrad} />
      <Limb x1={20} y1={98} x2={31} y2={99} width={5.5} fill={p.bodyDarkGrad} />
      {/* Left knee braced clearly on top of bench pad */}
      <LimbPath d="M36 53 L47 64 L32 64" width={9.5} fill={p.bodyGrad} />
      {/* Horizontal torso */}
      <Limb x1={37} y1={51} x2={76} y2={48} width={13} fill={p.bodyGrad} />
      {/* Back/lat highlight */}
      {backOn ? (
        <path
          d="M42 44.5 L72 41.5 L72.5 46.5 L43 49.5 Z"
          fill={p.fillFor(['back'], true)}
          stroke={p.muscleStroke(['back'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Support arm braced straight down onto bench */}
      <Limb x1={74} y1={48} x2={77} y2={65} width={6} fill={p.bodyDarkGrad} />
      <AthleteHead cx={87} cy={45} uid={p.uid} facing="right" />
      {/* Foreground pulling arm + chunky dumbbell */}
      <LimbPath d="M68 49 L52 41 L64 62" width={6.8} fill={p.bodyGrad} />
      <Dumbbell cx={64} cy={65} scale={1.15} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderRowCable(p: PosePalette): ReactNode {
  const backOn = p.isActive(['back'], true);
  return (
    <g>
      <FloorLine />
      {/* Cable machine tower + rail + footplate */}
      <line x1={102} y1={24} x2={102} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.5" strokeLinecap="round" />
      <line x1={16} y1={85} x2={102} y2={85} stroke={STEEL_DARK} strokeWidth="5" strokeLinecap="round" />
      <line x1={82} y1={84} x2={91} y2={62} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <rect x={20} y={77} width={28} height={6.5} rx={2.5} fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1.1" />
      <Pulley cx={98} cy={59} r={4.2} equipGrad={p.equipGrad} />
      <line x1={98} y1={59} x2={59} y2={58} stroke={STEEL_LIGHT} strokeWidth="1.8" />
      {/* Athlete seated upright */}
      <AthleteHead cx={36} cy={29} uid={p.uid} facing="right" />
      <Limb x1={36} y1={40} x2={36} y2={71} width={13} fill={p.bodyGrad} />
      {/* Back highlight */}
      {backOn ? (
        <path
          d="M29 42 L34 42 L34 67 L29 67 Z"
          fill={p.fillFor(['back'], true)}
          stroke={p.muscleStroke(['back'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Slightly bent legs pressed on footplate */}
      <Limb x1={38} y1={72} x2={64} y2={68} width={10.5} fill={p.bodyGrad} />
      <Limb x1={64} y1={68} x2={84} y2={74} width={8.2} fill={p.bodyGrad} />
      {/* Arm pulling close-grip handle into stomach */}
      <LimbPath d="M38 45 L21 57 L58 58" width={6.8} fill={p.bodyGrad} />
      {/* Close-grip handle */}
      <line x1={59} y1={53} x2={59} y2={63} stroke={STEEL_LIGHT} strokeWidth="3.6" strokeLinecap="round" />
    </g>
  );
}

function renderBackExtension(p: PosePalette): ReactNode {
  const backOn = p.isActive(['back'], true);
  const gluteOn = p.isActive(['glutes'], false);
  const hamOn = p.isActive(['hamstrings'], false);
  return (
    <g>
      <FloorLine />
      {/* 45-deg Roman chair / hyperextension bench */}
      <line x1={26} y1={FLOOR_Y - 2} x2={68} y2={FLOOR_Y - 2} stroke={STEEL_DARK} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={34} y1={98} x2={66} y2={58} stroke={p.equipGrad} strokeWidth="5.5" strokeLinecap="round" />
      <line x1={64} y1={61} x2={64} y2={FLOOR_Y - 2} stroke={STEEL_DARK} strokeWidth="4.8" strokeLinecap="round" />
      {/* Hip pad */}
      <rect x={54} y={48} width={16} height={8} rx={3.5} transform="rotate(32 62 52)" fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1.1" />
      {/* Athlete lower body anchored */}
      <Limb x1={33} y1={93} x2={59} y2={57} width={10.5} fill={hamOn ? p.fillFor(['hamstrings'], false) : p.bodyGrad} />
      {/* Ankle lock roller pad */}
      <RollerPad cx={31} cy={88} r={5} padGrad={p.padGrad} />
      {/* Glutes */}
      {gluteOn ? (
        <ellipse cx={60} cy={52} rx={6.4} ry={5.2} fill={p.fillFor(['glutes'], false)} stroke={p.muscleStroke(['glutes'], false)} strokeWidth="0.7" />
      ) : null}
      {/* Extended upper torso */}
      <Limb x1={61} y1={52} x2={92} y2={38} width={12.8} fill={p.bodyGrad} />
      {backOn ? (
        <path
          d="M62 45 L89 33 L91 37.5 L64 49.5 Z"
          fill={p.fillFor(['back'], true)}
          stroke={p.muscleStroke(['back'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      <AthleteHead cx={100} cy={34} uid={p.uid} facing="right" />
      {/* Arms crossed at chest */}
      <LimbPath d="M87 40 L79 49 L86 48" width={5.8} fill={p.bodyGrad} />
    </g>
  );
}

export const PULL_POSE_RENDERERS = {
  pullup: renderPullup,
  pulldown_wide: renderPulldownWide,
  row_barbell: renderRowBarbell,
  row_dumbbell: renderRowDumbbell,
  row_cable: renderRowCable,
  back_extension: renderBackExtension,
} satisfies Record<string, PoseRenderer>;
