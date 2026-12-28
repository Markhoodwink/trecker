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
  PlateSide,
  Pulley,
  SEAM,
  STEEL_DARK,
  STEEL_LIGHT,
  type PosePalette,
  type PoseRenderer,
} from './types';

function renderBenchBarbell(p: PosePalette): ReactNode {
  const chestOn = p.isActive(['chest'], true);
  const tricepOn = p.isActive(['triceps'], false);
  const shoulderOn = p.isActive(['shoulders'], false);
  return (
    <g>
      <FloorLine />
      {/* Rack upright behind head */}
      <line x1={23} y1={34} x2={23} y2={FLOOR_Y} stroke={STEEL_DARK} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={18} y1={38} x2={28} y2={38} stroke={STEEL_LIGHT} strokeWidth="2.8" strokeLinecap="round" />
      {/* Flat bench */}
      <BenchFlat x={19} y={71} width={68} padGrad={p.padGrad} equipGrad={p.equipGrad} />
      {/* Athlete lying flat */}
      <AthleteHead cx={28} cy={59} uid={p.uid} facing="right" />
      <Limb x1={38} y1={65} x2={72} y2={66} width={12.8} fill={p.bodyGrad} />
      <Limb x1={72} y1={66} x2={93} y2={69} width={10.5} fill={p.bodyGrad} />
      <Limb x1={93} y1={69} x2={93} y2={97} width={8.2} fill={p.bodyGrad} />
      <Limb x1={92} y1={98} x2={104} y2={99} width={5.6} fill={p.bodyGrad} />
      {/* Chest pec */}
      {chestOn ? (
        <path
          d="M39 63 Q48 53 59 62.5 Z"
          fill={p.fillFor(['chest'], true)}
          stroke={p.muscleStroke(['chest'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Arm pressing barbell straight up */}
      <Limb x1={45} y1={62} x2={48} y2={28} width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      {shoulderOn ? (
        <circle cx={45} cy={61} r={4.8} fill={p.fillFor(['shoulders'], false)} stroke={p.muscleStroke(['shoulders'], false)} strokeWidth="0.6" />
      ) : null}
      <Plate cx={48} cy={26} r={13} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderBenchDumbbell(p: PosePalette): ReactNode {
  const chestOn = p.isActive(['chest'], true);
  const tricepOn = p.isActive(['triceps'], false);
  return (
    <g>
      <FloorLine />
      {/* Flat bench */}
      <BenchFlat x={19} y={71} width={68} padGrad={p.padGrad} equipGrad={p.equipGrad} />
      {/* Back arm pressing second dumbbell (depth cue!) */}
      <Limb x1={50} y1={61} x2={60} y2={30} width={6.2} fill={p.bodyDarkGrad} />
      <Dumbbell cx={60} cy={28} angle={-12} scale={1.15} equipGrad={p.equipGrad} />
      {/* Athlete lying flat */}
      <AthleteHead cx={28} cy={59} uid={p.uid} facing="right" />
      <Limb x1={38} y1={65} x2={72} y2={66} width={12.8} fill={p.bodyGrad} />
      <Limb x1={72} y1={66} x2={93} y2={69} width={10.5} fill={p.bodyGrad} />
      <Limb x1={93} y1={69} x2={93} y2={97} width={8.2} fill={p.bodyGrad} />
      <Limb x1={92} y1={98} x2={104} y2={99} width={5.6} fill={p.bodyGrad} />
      {/* Chest pec */}
      {chestOn ? (
        <path
          d="M39 63 Q48 53 59 62.5 Z"
          fill={p.fillFor(['chest'], true)}
          stroke={p.muscleStroke(['chest'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Foreground arm pressing dumbbell */}
      <Limb x1={43} y1={63} x2={41} y2={33} width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      <Dumbbell cx={41} cy={31} angle={8} scale={1.2} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderInclineBench(p: PosePalette): ReactNode {
  const chestOn = p.isActive(['chest'], true);
  const shoulderOn = p.isActive(['shoulders'], false);
  const tricepOn = p.isActive(['triceps'], false);
  return (
    <g>
      <FloorLine />
      {/* Adjustable incline bench frame */}
      <line x1={38} y1={61} x2={38} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={72} y1={78} x2={72} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      {/* 35-deg inclined backrest + seat */}
      <line x1={22} y1={43} x2={60} y2={76} stroke={p.padGrad} strokeWidth="9" strokeLinecap="round" />
      <line x1={60} y1={76} x2={80} y2={76} stroke={p.padGrad} strokeWidth="8.5" strokeLinecap="round" />
      {/* Athlete */}
      <AthleteHead cx={28} cy={32} uid={p.uid} facing="right" />
      <Limb x1={34} y1={42} x2={64} y2={68} width={13} fill={p.bodyGrad} />
      <Limb x1={64} y1={68} x2={88} y2={72} width={10.5} fill={p.bodyGrad} />
      <Limb x1={88} y1={72} x2={90} y2={97} width={8.2} fill={p.bodyGrad} />
      <Limb x1={89} y1={98} x2={101} y2={99} width={5.6} fill={p.bodyGrad} />
      {/* Upper pec highlight */}
      {chestOn ? (
        <path
          d="M36 42 Q47 41 53 53 Q44 55 36 47 Z"
          fill={p.fillFor(['chest'], true)}
          stroke={p.muscleStroke(['chest'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Arm pressing barbell vertically */}
      <Limb x1={43} y1={46} x2={52} y2={22} width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      {shoulderOn ? (
        <circle cx={43} cy={46} r={4.6} fill={p.fillFor(['shoulders'], false)} stroke={p.muscleStroke(['shoulders'], false)} strokeWidth="0.6" />
      ) : null}
      <Plate cx={52} cy={22} r={12.5} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderFlyCable(p: PosePalette): ReactNode {
  const chestOn = p.isActive(['chest'], true);
  const shoulderOn = p.isActive(['shoulders'], false);
  return (
    <g>
      <FloorLine />
      {/* Twin tall cable towers */}
      <line x1={15} y1={14} x2={15} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={105} y1={14} x2={105} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <Pulley cx={18} cy={27} equipGrad={p.equipGrad} />
      <Pulley cx={102} cy={27} equipGrad={p.equipGrad} />
      {/* Angled cables meeting at hands */}
      <line x1={18} y1={27} x2={49} y2={58} stroke={STEEL_LIGHT} strokeWidth="1.5" strokeDasharray="3 0" />
      <line x1={102} y1={27} x2={71} y2={58} stroke={STEEL_LIGHT} strokeWidth="1.5" strokeDasharray="3 0" />
      {/* Athlete front view */}
      <Limb x1={53} y1={66} x2={49} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={67} y1={66} x2={71} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={44} y1={98} x2={52} y2={99} width={5.2} fill={p.bodyGrad} />
      <Limb x1={68} y1={99} x2={76} y2={98} width={5.2} fill={p.bodyGrad} />
      {/* V-taper torso */}
      <path
        d="M44 37 H76 L69 68 H51 Z"
        fill={p.bodyGrad}
        stroke={SEAM}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {/* Pectoral bellies */}
      {chestOn ? (
        <g>
          <path d="M47 41 Q53 38 59 41 Q58.5 48.5 52 48.5 Q47 47 47 41 Z" fill={p.fillFor(['chest'], true)} stroke={p.muscleStroke(['chest'], true)} strokeWidth="0.6" />
          <path d="M73 41 Q67 38 61 41 Q61.5 48.5 68 48.5 Q73 47 73 41 Z" fill={p.fillFor(['chest'], true)} stroke={p.muscleStroke(['chest'], true)} strokeWidth="0.6" />
        </g>
      ) : null}
      <AthleteHead cx={60} cy={24} uid={p.uid} facing="front" />
      {/* Arms curving inward */}
      <LimbPath d="M43 39 Q28 49 48 58" width={6.8} fill={p.bodyGrad} />
      <LimbPath d="M77 39 Q92 49 72 58" width={6.8} fill={p.bodyGrad} />
      {shoulderOn ? (
        <g>
          <circle cx={43} cy={39} r={4.8} fill={p.fillFor(['shoulders'], false)} stroke={p.muscleStroke(['shoulders'], false)} strokeWidth="0.6" />
          <circle cx={77} cy={39} r={4.8} fill={p.fillFor(['shoulders'], false)} stroke={p.muscleStroke(['shoulders'], false)} strokeWidth="0.6" />
        </g>
      ) : null}
      {/* Cable handles */}
      <line x1={49} y1={54} x2={49} y2={62} stroke={STEEL_LIGHT} strokeWidth="3.2" strokeLinecap="round" />
      <line x1={71} y1={54} x2={71} y2={62} stroke={STEEL_LIGHT} strokeWidth="3.2" strokeLinecap="round" />
    </g>
  );
}

function renderPushup(p: PosePalette): ReactNode {
  const chestOn = p.isActive(['chest'], true);
  const tricepOn = p.isActive(['triceps'], false);
  const absOn = p.isActive(['abs'], false);
  return (
    <g>
      {/* Mat */}
      <line x1={12} y1={94} x2={108} y2={94} stroke="#2E2E38" strokeWidth="5" strokeLinecap="round" />
      {/* Back arm */}
      <LimbPath d="M84 56 L77 74 L84 91" width={6.2} fill={p.bodyDarkGrad} />
      {/* Straight plank body inclined from toes to shoulders */}
      <Limb x1={22} y1={85} x2={82} y2={58} width={11.5} fill={p.bodyGrad} />
      <Limb x1={22} y1={85} x2={19} y2={92} width={5.2} fill={p.bodyGrad} />
      {/* Chest highlight underneath upper torso */}
      {chestOn ? (
        <path
          d="M66 65 Q75 61 81 62 Q78 70 67 70 Z"
          fill={p.fillFor(['chest'], true)}
          stroke={p.muscleStroke(['chest'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {absOn ? (
        <path
          d="M47 75 L64 68 L66 72 L49 79 Z"
          fill={p.fillFor(['abs'], false)}
          stroke={p.muscleStroke(['abs'], false)}
          strokeWidth="0.6"
        />
      ) : null}
      <AthleteHead cx={94} cy={52} uid={p.uid} facing="right" />
      {/* Foreground arm pressing floor */}
      <LimbPath d="M80 60 L72 76 L82 91" width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      <Limb x1={82} y1={91} x2={90} y2={91} width={4.8} fill={p.bodyGrad} />
    </g>
  );
}

function renderDip(p: PosePalette): ReactNode {
  const chestOn = p.isActive(['chest'], true);
  const tricepOn = p.isActive(['triceps'], true);
  return (
    <g>
      <FloorLine />
      {/* Parallel dip bars */}
      <line x1={28} y1={56} x2={28} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={92} y1={56} x2={92} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={18} y1={56} x2={44} y2={56} stroke={STEEL_LIGHT} strokeWidth="4.2" strokeLinecap="round" />
      <line x1={76} y1={56} x2={102} y2={56} stroke={STEEL_LIGHT} strokeWidth="4.2" strokeLinecap="round" />
      {/* Suspended bent legs */}
      <LimbPath d="M54 65 L52 84 L59 91" width={8.6} fill={p.bodyDarkGrad} />
      <LimbPath d="M66 65 L68 84 L61 91" width={8.6} fill={p.bodyGrad} />
      {/* Torso */}
      <path
        d="M46 37 H74 L68 66 H52 Z"
        fill={p.bodyGrad}
        stroke={SEAM}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      {chestOn ? (
        <g>
          <path d="M49 42 Q55 39 59.5 43 Q58.5 50 52 49 Q49 47 49 42 Z" fill={p.fillFor(['chest'], true)} stroke={p.muscleStroke(['chest'], true)} strokeWidth="0.6" />
          <path d="M71 42 Q65 39 60.5 43 Q61.5 50 68 49 Q71 47 71 42 Z" fill={p.fillFor(['chest'], true)} stroke={p.muscleStroke(['chest'], true)} strokeWidth="0.6" />
        </g>
      ) : null}
      <AthleteHead cx={60} cy={23} uid={p.uid} facing="front" />
      {/* Bent arms gripping bars */}
      <LimbPath d="M45 38 L34 33 L39 54" width={7} fill={tricepOn ? p.fillFor(['triceps'], true) : p.bodyGrad} />
      <LimbPath d="M75 38 L86 33 L81 54" width={7} fill={tricepOn ? p.fillFor(['triceps'], true) : p.bodyGrad} />
    </g>
  );
}

function renderOhpBarbell(p: PosePalette): ReactNode {
  const shoulderOn = p.isActive(['rear_delts', 'shoulders'], true);
  const tricepOn = p.isActive(['triceps'], false);
  return (
    <g>
      <FloorLine />
      {/* Standing legs */}
      <Limb x1={53} y1={70} x2={49} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={67} y1={70} x2={71} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={44} y1={98} x2={52} y2={99} width={5.2} fill={p.bodyGrad} />
      <Limb x1={68} y1={99} x2={76} y2={98} width={5.2} fill={p.bodyGrad} />
      {/* Overhead barbell */}
      <line x1={16} y1={17} x2={104} y2={17} stroke={STEEL_LIGHT} strokeWidth="3.2" strokeLinecap="round" />
      <PlateSide x={21} cy={17} w={6} h={20} equipGrad={p.equipGrad} />
      <PlateSide x={99} cy={17} w={6} h={20} equipGrad={p.equipGrad} />
      {/* Arms pressing barbell overhead */}
      <LimbPath d="M44 45 L35 30 L38 18" width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      <LimbPath d="M76 45 L85 30 L82 18" width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      {/* Torso */}
      <path
        d="M45 43 H75 L69 72 H51 Z"
        fill={p.bodyGrad}
        stroke={SEAM}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <AthleteHead cx={60} cy={31} uid={p.uid} facing="front" />
      {/* Deltoid caps */}
      {shoulderOn ? (
        <g>
          <circle cx={44} cy={45} r={5.8} fill={p.fillFor(['shoulders'], true)} stroke={p.muscleStroke(['shoulders'], true)} strokeWidth="0.7" />
          <circle cx={76} cy={45} r={5.8} fill={p.fillFor(['shoulders'], true)} stroke={p.muscleStroke(['shoulders'], true)} strokeWidth="0.7" />
        </g>
      ) : null}
    </g>
  );
}

function renderOhpDumbbell(p: PosePalette): ReactNode {
  const shoulderOn = p.isActive(['rear_delts', 'shoulders'], true);
  const tricepOn = p.isActive(['triceps'], false);
  return (
    <g>
      <FloorLine />
      {/* Upright seated bench behind athlete */}
      <rect x={47} y={36} width={26} height={36} rx={4} fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1.1" />
      <line x1={60} y1={72} x2={60} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.2" strokeLinecap="round" />
      <rect x={42} y={70} width={36} height={6.5} rx={2.5} fill={p.padGrad} stroke={STEEL_LIGHT} strokeWidth="1.1" />
      {/* Seated legs spread */}
      <Limb x1={48} y1={74} x2={40} y2={97} width={9} fill={p.bodyGrad} />
      <Limb x1={72} y1={74} x2={80} y2={97} width={9} fill={p.bodyGrad} />
      {/* Arms pressing two independent dumbbells */}
      <LimbPath d="M44 46 L31 32 L40 20" width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      <LimbPath d="M76 46 L89 32 L80 20" width={6.8} fill={tricepOn ? p.fillFor(['triceps'], false) : p.bodyGrad} />
      <Dumbbell cx={40} cy={18} angle={-10} scale={1.1} equipGrad={p.equipGrad} />
      <Dumbbell cx={80} cy={18} angle={10} scale={1.1} equipGrad={p.equipGrad} />
      {/* Torso */}
      <path
        d="M45 44 H75 L69 72 H51 Z"
        fill={p.bodyGrad}
        stroke={SEAM}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <AthleteHead cx={60} cy={31} uid={p.uid} facing="front" />
      {shoulderOn ? (
        <g>
          <circle cx={44} cy={46} r={5.8} fill={p.fillFor(['shoulders'], true)} stroke={p.muscleStroke(['shoulders'], true)} strokeWidth="0.7" />
          <circle cx={76} cy={46} r={5.8} fill={p.fillFor(['shoulders'], true)} stroke={p.muscleStroke(['shoulders'], true)} strokeWidth="0.7" />
        </g>
      ) : null}
    </g>
  );
}

function renderLateralRaise(p: PosePalette): ReactNode {
  const shoulderOn = p.isActive(['rear_delts', 'shoulders'], true);
  return (
    <g>
      <FloorLine />
      {/* Subtle motion arcs */}
      <path d="M36 68 A26 26 0 0 1 20 46" fill="none" stroke={STEEL_LIGHT} strokeWidth="1.3" strokeDasharray="3 3" strokeLinecap="round" />
      <path d="M84 68 A26 26 0 0 0 100 46" fill="none" stroke={STEEL_LIGHT} strokeWidth="1.3" strokeDasharray="3 3" strokeLinecap="round" />
      {/* Standing legs */}
      <Limb x1={53} y1={68} x2={49} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={67} y1={68} x2={71} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={44} y1={98} x2={52} y2={99} width={5.2} fill={p.bodyGrad} />
      <Limb x1={68} y1={99} x2={76} y2={98} width={5.2} fill={p.bodyGrad} />
      {/* Torso */}
      <path
        d="M44 38 H76 L69 70 H51 Z"
        fill={p.bodyGrad}
        stroke={SEAM}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <AthleteHead cx={60} cy={25} uid={p.uid} facing="front" />
      {/* Wide raised arms */}
      <Limb x1={43} y1={40} x2={16} y2={42} width={6.8} fill={p.bodyGrad} />
      <Limb x1={77} y1={40} x2={104} y2={42} width={6.8} fill={p.bodyGrad} />
      <Dumbbell cx={15} cy={42} angle={90} scale={0.9} equipGrad={p.equipGrad} />
      <Dumbbell cx={105} cy={42} angle={90} scale={0.9} equipGrad={p.equipGrad} />
      {/* Side deltoid caps */}
      {shoulderOn ? (
        <g>
          <circle cx={43} cy={40} r={6} fill={p.fillFor(['shoulders'], true)} stroke={p.muscleStroke(['shoulders'], true)} strokeWidth="0.7" />
          <circle cx={77} cy={40} r={6} fill={p.fillFor(['shoulders'], true)} stroke={p.muscleStroke(['shoulders'], true)} strokeWidth="0.7" />
        </g>
      ) : null}
    </g>
  );
}

function renderRearDeltFly(p: PosePalette): ReactNode {
  const shoulderOn = p.isActive(['rear_delts', 'shoulders'], true);
  const backOn = p.isActive(['back'], false);
  return (
    <g>
      <FloorLine />
      {/* Back leg */}
      <Limb x1={38} y1={60} x2={49} y2={78} width={9.5} fill={p.bodyDarkGrad} />
      <Limb x1={49} y1={78} x2={44} y2={97} width={7.2} fill={p.bodyDarkGrad} />
      {/* Hinged torso */}
      <Limb x1={39} y1={59} x2={75} y2={44} width={13} fill={p.bodyGrad} />
      {backOn ? (
        <path
          d="M44 52 L71 40 L73 45 L46 56 Z"
          fill={p.fillFor(['back'], false)}
          stroke={p.muscleStroke(['back'], false)}
          strokeWidth="0.6"
        />
      ) : null}
      {/* Back arm swept high */}
      <Limb x1={71} y1={43} x2={52} y2={25} width={6} fill={p.bodyDarkGrad} />
      <Dumbbell cx={50} cy={23} angle={-35} scale={0.85} equipGrad={p.equipGrad} />
      {/* Front leg */}
      <Limb x1={40} y1={60} x2={53} y2={78} width={11} fill={p.bodyGrad} />
      <Limb x1={53} y1={78} x2={49} y2={97} width={8.4} fill={p.bodyGrad} />
      <Limb x1={48} y1={98} x2={62} y2={99} width={5.8} fill={p.bodyGrad} />
      {/* Motion arc */}
      <path d="M68 74 A26 26 0 0 1 56 32" fill="none" stroke={STEEL_LIGHT} strokeWidth="1.3" strokeDasharray="3 3" strokeLinecap="round" />
      <AthleteHead cx={83} cy={38} uid={p.uid} facing="right" />
      {/* Foreground arm lifted out & back */}
      <Limb x1={68} y1={46} x2={44} y2={31} width={6.6} fill={p.bodyGrad} />
      <Dumbbell cx={42} cy={30} angle={-30} scale={0.92} equipGrad={p.equipGrad} />
      {/* Rear deltoid cap */}
      {shoulderOn ? (
        <circle cx={68} cy={43} r={6.2} fill={p.fillFor(['rear_delts', 'shoulders'], true)} stroke={p.muscleStroke(['rear_delts', 'shoulders'], true)} strokeWidth="0.7" />
      ) : null}
    </g>
  );
}

export const PUSH_POSE_RENDERERS = {
  bench_barbell: renderBenchBarbell,
  bench_dumbbell: renderBenchDumbbell,
  incline_bench: renderInclineBench,
  fly_cable: renderFlyCable,
  pushup: renderPushup,
  dip: renderDip,
  ohp_barbell: renderOhpBarbell,
  ohp_dumbbell: renderOhpDumbbell,
  lateral_raise: renderLateralRaise,
  rear_delt_fly: renderRearDeltFly,
} satisfies Record<string, PoseRenderer>;
