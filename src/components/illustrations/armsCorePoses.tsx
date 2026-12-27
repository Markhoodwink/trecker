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

function renderCurlBarbell(p: PosePalette): ReactNode {
  const bicepOn = p.isActive(['biceps'], true);
  const forearmOn = p.isActive(['forearms'], false);
  return (
    <g>
      <FloorLine />
      {/* Standing legs */}
      <Limb x1={53} y1={68} x2={49} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={67} y1={68} x2={71} y2={97} width={9.2} fill={p.bodyGrad} />
      <Limb x1={44} y1={98} x2={52} y2={99} width={5.2} fill={p.bodyGrad} />
      <Limb x1={68} y1={99} x2={76} y2={98} width={5.2} fill={p.bodyGrad} />
      {/* Torso */}
      <path
        d="M44 37 H76 L69 70 H51 Z"
        fill={p.bodyGrad}
        stroke={SEAM}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <AthleteHead cx={60} cy={24} uid={p.uid} facing="front" />
      {/* Upper arms pinned at ribs */}
      <Limb x1={43} y1={39} x2={41} y2={58} width={7} fill={p.bodyGrad} />
      <Limb x1={77} y1={39} x2={79} y2={58} width={7} fill={p.bodyGrad} />
      {/* Bicep peaks */}
      {bicepOn ? (
        <g>
          <ellipse cx={41.5} cy={48.5} rx={4.2} ry={5.4} fill={p.fillFor(['biceps'], true)} stroke={p.muscleStroke(['biceps'], true)} strokeWidth="0.6" />
          <ellipse cx={78.5} cy={48.5} rx={4.2} ry={5.4} fill={p.fillFor(['biceps'], true)} stroke={p.muscleStroke(['biceps'], true)} strokeWidth="0.6" />
        </g>
      ) : null}
      {/* Forearms curled across chest holding wide barbell */}
      <Limb x1={41} y1={58} x2={46} y2={49} width={5.8} fill={forearmOn ? p.fillFor(['forearms'], false) : p.bodyGrad} />
      <Limb x1={79} y1={58} x2={74} y2={49} width={5.8} fill={forearmOn ? p.fillFor(['forearms'], false) : p.bodyGrad} />
      <line x1={22} y1={48} x2={98} y2={48} stroke={STEEL_LIGHT} strokeWidth="3.2" strokeLinecap="round" />
      <PlateSide x={27} cy={48} w={5.6} h={18} equipGrad={p.equipGrad} />
      <PlateSide x={93} cy={48} w={5.6} h={18} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderCurlDumbbell(p: PosePalette): ReactNode {
  const bicepOn = p.isActive(['biceps'], true);
  const forearmOn = p.isActive(['forearms'], false);
  return (
    <g>
      <FloorLine />
      {/* Subtle curl motion arc */}
      <path d="M74 71 A21 21 0 0 0 80 48" fill="none" stroke={STEEL_LIGHT} strokeWidth="1.4" strokeDasharray="3 3" strokeLinecap="round" />
      {/* Standing side silhouette */}
      <AthleteHead cx={52} cy={20} uid={p.uid} facing="right" />
      <Limb x1={52} y1={31} x2={52} y2={62} width={13} fill={p.bodyGrad} />
      <Limb x1={52} y1={62} x2={54} y2={80} width={11} fill={p.bodyGrad} />
      <Limb x1={54} y1={80} x2={53} y2={97} width={8.6} fill={p.bodyGrad} />
      <Limb x1={52} y1={98} x2={65} y2={99} width={5.8} fill={p.bodyGrad} />
      {/* Upper arm pinned */}
      <Limb x1={53} y1={37} x2={56} y2={58} width={7.2} fill={p.bodyGrad} />
      {/* Prominent bicep peak */}
      {bicepOn ? (
        <path
          d="M57 40 Q65 45 59.5 53.5 L55.5 52 Z"
          fill={p.fillFor(['biceps'], true)}
          stroke={p.muscleStroke(['biceps'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Supinated curled forearm + horizontal dumbbell */}
      <Limb x1={56} y1={58} x2={75} y2={44} width={6.2} fill={forearmOn ? p.fillFor(['forearms'], false) : p.bodyGrad} />
      <Dumbbell cx={76} cy={43} angle={-16} scale={1.15} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderHammerCurl(p: PosePalette): ReactNode {
  const bicepOn = p.isActive(['biceps'], true);
  const forearmOn = p.isActive(['forearms'], false);
  return (
    <g>
      <FloorLine />
      {/* Motion arc */}
      <path d="M73 72 A19 19 0 0 0 80 51" fill="none" stroke={STEEL_LIGHT} strokeWidth="1.4" strokeDasharray="3 3" strokeLinecap="round" />
      {/* Standing side silhouette */}
      <AthleteHead cx={52} cy={20} uid={p.uid} facing="right" />
      <Limb x1={52} y1={31} x2={52} y2={62} width={13} fill={p.bodyGrad} />
      <Limb x1={52} y1={62} x2={54} y2={80} width={11} fill={p.bodyGrad} />
      <Limb x1={54} y1={80} x2={53} y2={97} width={8.6} fill={p.bodyGrad} />
      <Limb x1={52} y1={98} x2={65} y2={99} width={5.8} fill={p.bodyGrad} />
      {/* Upper arm pinned */}
      <Limb x1={53} y1={37} x2={56} y2={58} width={7.2} fill={p.bodyGrad} />
      {bicepOn ? (
        <path
          d="M57 40 Q65 45 59.5 53.5 L55.5 52 Z"
          fill={p.fillFor(['biceps'], true)}
          stroke={p.muscleStroke(['biceps'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Neutral hammer forearm */}
      <Limb x1={56} y1={58} x2={75} y2={55} width={6.4} fill={forearmOn ? p.fillFor(['forearms'], false) : p.bodyGrad} />
      {/* Vertical neutral-grip dumbbell */}
      <Dumbbell cx={77} cy={55} angle={90} scale={1.18} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderTricepPushdown(p: PosePalette): ReactNode {
  const tricepOn = p.isActive(['triceps'], true);
  return (
    <g>
      <FloorLine />
      {/* Tall vertical cable tower on right */}
      <line x1={96} y1={14} x2={96} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.5" strokeLinecap="round" />
      <line x1={74} y1={14} x2={96} y2={14} stroke={p.equipGrad} strokeWidth="4.6" strokeLinecap="round" />
      <Pulley cx={77} cy={17} r={4} equipGrad={p.equipGrad} />
      <line x1={77} y1={21} x2={77} y2={62} stroke={STEEL_LIGHT} strokeWidth="1.7" />
      {/* Rope / handle */}
      <line x1={71} y1={63} x2={83} y2={63} stroke={STEEL_LIGHT} strokeWidth="3.8" strokeLinecap="round" />
      {/* Athlete leaning slightly forward facing cable */}
      <AthleteHead cx={44} cy={22} uid={p.uid} facing="right" />
      <Limb x1={43} y1={33} x2={48} y2={62} width={13} fill={p.bodyGrad} />
      <Limb x1={48} y1={62} x2={44} y2={97} width={9.5} fill={p.bodyDarkGrad} />
      <Limb x1={48} y1={62} x2={54} y2={97} width={10.2} fill={p.bodyGrad} />
      <Limb x1={53} y1={98} x2={65} y2={99} width={5.6} fill={p.bodyGrad} />
      {/* Upper arm pinned vertical */}
      <Limb x1={46} y1={37} x2={54} y2={58} width={7.2} fill={p.bodyGrad} />
      {/* Tricep horseshoe on back of upper arm */}
      {tricepOn ? (
        <path
          d="M44 40 Q41 48.5 49 55 L52 52.5 Z"
          fill={p.fillFor(['triceps'], true)}
          stroke={p.muscleStroke(['triceps'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Forearm pushing down */}
      <Limb x1={54} y1={58} x2={76} y2={63} width={6.2} fill={p.bodyGrad} />
    </g>
  );
}

function renderTricepOverhead(p: PosePalette): ReactNode {
  const tricepOn = p.isActive(['triceps'], true);
  return (
    <g>
      <FloorLine />
      {/* Tall cable tower on right, athlete facing AWAY (left) */}
      <line x1={99} y1={14} x2={99} y2={FLOOR_Y} stroke={p.equipGrad} strokeWidth="5.5" strokeLinecap="round" />
      <Pulley cx={94} cy={18} r={4} equipGrad={p.equipGrad} />
      {/* Cable running clearly above head to rope handle */}
      <line x1={94} y1={18} x2={39} y2={22} stroke={STEEL_LIGHT} strokeWidth="1.7" />
      {/* Split-stance athlete facing LEFT */}
      <AthleteHead cx={57} cy={34} uid={p.uid} facing="left" />
      <Limb x1={59} y1={44} x2={68} y2={67} width={13} fill={p.bodyGrad} />
      {/* Legs split for stability */}
      <Limb x1={68} y1={67} x2={82} y2={97} width={9.2} fill={p.bodyDarkGrad} />
      <Limb x1={68} y1={67} x2={52} y2={97} width={10.2} fill={p.bodyGrad} />
      <Limb x1={40} y1={99} x2={53} y2={98} width={5.6} fill={p.bodyGrad} />
      {/* Overhead upper arm pointing up-left */}
      <Limb x1={58} y1={44} x2={48} y2={26} width={7.2} fill={p.bodyGrad} />
      {/* Tricep on underside/back of raised upper arm */}
      {tricepOn ? (
        <path
          d="M52 42 Q46 37 45 30 L50 29 Z"
          fill={p.fillFor(['triceps'], true)}
          stroke={p.muscleStroke(['triceps'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Forearm extending forward-left */}
      <Limb x1={48} y1={26} x2={33} y2={22} width={6.2} fill={p.bodyGrad} />
      <circle cx={39} cy={22} r={3.2} fill={STEEL_LIGHT} />
    </g>
  );
}

function renderSkullcrusher(p: PosePalette): ReactNode {
  const tricepOn = p.isActive(['triceps'], true);
  return (
    <g>
      <FloorLine />
      {/* Flat bench */}
      <BenchFlat x={19} y={71} width={68} padGrad={p.padGrad} equipGrad={p.equipGrad} />
      {/* Athlete lying flat */}
      <AthleteHead cx={28} cy={59} uid={p.uid} facing="right" />
      <Limb x1={38} y1={65} x2={72} y2={66} width={12.8} fill={p.bodyGrad} />
      <Limb x1={72} y1={66} x2={93} y2={69} width={10.5} fill={p.bodyGrad} />
      <Limb x1={93} y1={69} x2={93} y2={97} width={8.2} fill={p.bodyGrad} />
      <Limb x1={92} y1={98} x2={104} y2={99} width={5.6} fill={p.bodyGrad} />
      {/* Upper arm angled slightly back, forearm bent down toward forehead */}
      <Limb x1={45} y1={62} x2={41} y2={35} width={7} fill={p.bodyGrad} />
      {/* Tricep on back/left of upper arm */}
      {tricepOn ? (
        <path
          d="M40 57 Q34.5 47 38 38 L42 39 Z"
          fill={p.fillFor(['triceps'], true)}
          stroke={p.muscleStroke(['triceps'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      <Limb x1={41} y1={35} x2={25} y2={42} width={6} fill={p.bodyGrad} />
      {/* EZ-bar plate right above forehead */}
      <Plate cx={24} cy={43} r={9.5} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderWristCurl(p: PosePalette): ReactNode {
  const forearmOn = p.isActive(['forearms'], true);
  return (
    <g>
      <FloorLine />
      {/* Low bench on left */}
      <BenchFlat x={14} y={71} width={44} padGrad={p.padGrad} equipGrad={p.equipGrad} />
      {/* Upward curl arc */}
      <path d="M89 72 A14 14 0 0 0 85 52" fill="none" stroke={STEEL_LIGHT} strokeWidth="1.4" strokeDasharray="3 3" strokeLinecap="round" />
      {/* Seated athlete leaning forward */}
      <AthleteHead cx={44} cy={29} uid={p.uid} facing="right" />
      <Limb x1={31} y1={63} x2={42} y2={39} width={12.8} fill={p.bodyGrad} />
      <Limb x1={33} y1={64} x2={69} y2={66} width={11.5} fill={p.bodyGrad} />
      <Limb x1={69} y1={66} x2={70} y2={97} width={8.6} fill={p.bodyGrad} />
      <Limb x1={69} y1={98} x2={82} y2={99} width={5.8} fill={p.bodyGrad} />
      {/* Upper arm down to knee, forearm flat on thigh */}
      <Limb x1={44} y1={43} x2={52} y2={60} width={6.8} fill={p.bodyGrad} />
      <Limb x1={52} y1={60} x2={84} y2={60} width={6.4} fill={p.bodyGrad} />
      {/* Forearm flexor highlight */}
      {forearmOn ? (
        <path
          d="M56 56 Q69 52.5 81 56.5 Q69 60 56 59.5 Z"
          fill={p.fillFor(['forearms'], true)}
          stroke={p.muscleStroke(['forearms'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Hand curling dumbbell up over knee */}
      <Limb x1={84} y1={60} x2={88} y2={53} width={4.8} fill={p.bodyGrad} />
      <Dumbbell cx={89} cy={53} angle={-20} scale={0.95} equipGrad={p.equipGrad} />
    </g>
  );
}

function renderPlank(p: PosePalette): ReactNode {
  const absOn = p.isActive(['abs'], true);
  return (
    <g>
      {/* Exercise mat */}
      <line x1={12} y1={92} x2={108} y2={92} stroke="#2E2E38" strokeWidth="5.5" strokeLinecap="round" />
      {/* Straight rigid horizontal body */}
      <Limb x1={21} y1={83} x2={84} y2={64} width={11.5} fill={p.bodyGrad} />
      <Limb x1={20} y1={83} x2={18} y2={90} width={5.2} fill={p.bodyGrad} />
      {/* Core/abs block */}
      {absOn ? (
        <path
          d="M46 76 L67 69.5 L69 75 L48 81.5 Z"
          fill={p.fillFor(['abs'], true)}
          stroke={p.muscleStroke(['abs'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      <AthleteHead cx={96} cy={59} uid={p.uid} facing="right" />
      {/* Forearm resting flat on mat */}
      <LimbPath d="M82 65 L82 88 L98 88" width={6.6} fill={p.bodyGrad} />
    </g>
  );
}

function renderCrunch(p: PosePalette): ReactNode {
  const absOn = p.isActive(['abs'], true);
  return (
    <g>
      {/* Exercise mat */}
      <line x1={12} y1={92} x2={108} y2={92} stroke="#2E2E38" strokeWidth="5.5" strokeLinecap="round" />
      {/* Bent knees feet flat */}
      <Limb x1={59} y1={83} x2={79} y2={58} width={11.2} fill={p.bodyGrad} />
      <Limb x1={79} y1={58} x2={93} y2={88} width={8.6} fill={p.bodyGrad} />
      <Limb x1={92} y1={88} x2={103} y2={89} width={5.6} fill={p.bodyGrad} />
      {/* Curled torso off mat */}
      <LimbPath d="M29 58 Q40 82 59 83" width={13} fill={p.bodyGrad} />
      {/* Curved abs belly */}
      {absOn ? (
        <path
          d="M36 58 Q44 73 56 76 L53 81 Q39 76 33 63 Z"
          fill={p.fillFor(['abs'], true)}
          stroke={p.muscleStroke(['abs'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      <AthleteHead cx={24} cy={46} uid={p.uid} facing="right" />
      {/* Arm reaching forward/temples */}
      <Limb x1={32} y1={59} x2={61} y2={52} width={5.8} fill={p.bodyGrad} />
    </g>
  );
}

function renderHangingLegRaise(p: PosePalette): ReactNode {
  const absOn = p.isActive(['abs'], true);
  return (
    <g>
      <FloorLine />
      {/* Pull-up rig side post + top bar */}
      <line x1={34} y1={14} x2={34} y2={FLOOR_Y} stroke={STEEL_DARK} strokeWidth="5.2" strokeLinecap="round" />
      <line x1={28} y1={14} x2={58} y2={14} stroke={p.equipGrad} strokeWidth="4.6" strokeLinecap="round" />
      {/* Straight hanging arms */}
      <Limb x1={48} y1={16} x2={48} y2={38} width={6.6} fill={p.bodyGrad} />
      <AthleteHead cx={54} cy={27} uid={p.uid} facing="right" />
      {/* Vertical hanging torso */}
      <Limb x1={48} y1={38} x2={49} y2={68} width={13} fill={p.bodyGrad} />
      {/* Abs highlight down front of torso */}
      {absOn ? (
        <path
          d="M52 44 L57 44 L57 65 L52 65 Z"
          fill={p.fillFor(['abs'], true)}
          stroke={p.muscleStroke(['abs'], true)}
          strokeWidth="0.7"
        />
      ) : null}
      {/* Legs raised past 90 deg horizontally right */}
      <Limb x1={50} y1={68} x2={93} y2={57} width={10.8} fill={p.bodyGrad} />
      <Limb x1={93} y1={57} x2={100} y2={50} width={5.5} fill={p.bodyGrad} />
    </g>
  );
}

export const ARMS_CORE_POSE_RENDERERS = {
  curl_barbell: renderCurlBarbell,
  curl_dumbbell: renderCurlDumbbell,
  hammer_curl: renderHammerCurl,
  tricep_pushdown: renderTricepPushdown,
  tricep_overhead: renderTricepOverhead,
  skullcrusher: renderSkullcrusher,
  wrist_curl: renderWristCurl,
  plank: renderPlank,
  crunch: renderCrunch,
  hanging_leg_raise: renderHangingLegRaise,
} satisfies Record<string, PoseRenderer>;
