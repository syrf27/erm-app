"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import type { Group, Mesh } from "three";
import type { TrainerControlId } from "@/lib/akademi-risiko/trainer-quest";

type SceneProps = {
  step: number;
  incident: boolean;
  simulationRun: boolean;
  selectedControls: TrainerControlId[];
  playing: boolean;
  speed: number;
  reducedMotion: boolean;
  affectedParticipants: number;
  onTriggerIncident: () => void;
};

function Person({ position, color, active = false, speed, seated = false, variant = 0 }: {
  position: [number, number, number]; color: string; active?: boolean;
  speed: number; seated?: boolean; variant?: number;
}) {
  const head = useRef<Group>(null);
  const rightArm = useRef<Group>(null);
  const leftArm = useRef<Group>(null);
  const torso = useRef<Group>(null);
  const elapsed = useRef(variant * 1.7);
  const skin = ["#d9a77d", "#b87b55", "#edc7a1"][variant % 3];
  useFrame((_, delta) => {
    if (!active) return;
    elapsed.current += Math.min(delta, 0.05) * speed;
    const time = elapsed.current;
    if (head.current) {
      head.current.rotation.x = (seated ? 0.12 : 0) + Math.sin(time * 1.2) * 0.045;
      head.current.rotation.y = Math.sin(time * 0.65) * 0.13;
    }
    if (torso.current) torso.current.rotation.z = Math.sin(time * 0.8) * 0.015;
    if (rightArm.current) {
      rightArm.current.rotation.x = seated ? -0.8 + Math.sin(time * 3) * 0.05 : -0.5 + Math.sin(time * 1.4) * 0.3;
      rightArm.current.rotation.z = seated ? -0.12 : -0.32 + Math.sin(time) * 0.12;
    }
    if (leftArm.current) leftArm.current.rotation.x = seated ? -0.65 : -0.2 + Math.sin(time * 0.9) * 0.12;
  });
  return <group position={position} rotation={[0, seated ? Math.PI : 0, 0]}>
    <group ref={torso}>
      <mesh castShadow position={[0, 0.08, 0]} scale={[1, 1, 0.7]}><capsuleGeometry args={[0.18, 0.3, 6, 12]} /><meshStandardMaterial color={color} roughness={0.8} /></mesh>
      <mesh position={[0, 0.23, 0.13]} rotation={[0, 0, Math.PI / 4]}><boxGeometry args={[0.1, 0.1, 0.025]} /><meshStandardMaterial color="#f8fafc" /></mesh>
      <group ref={head} position={[0, 0.4, 0]}>
        <mesh castShadow scale={[0.9, 1.05, 0.95]}><sphereGeometry args={[0.17, 16, 12]} /><meshStandardMaterial color={skin} roughness={0.85} /></mesh>
        <mesh position={[0, 0.07, -0.015]}><sphereGeometry args={[0.175, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.5]} /><meshStandardMaterial color={variant % 2 ? "#34251f" : "#202b35"} /></mesh>
        {[-0.062, 0.062].map(x => <mesh key={x} position={[x, 0.015, 0.15]}><sphereGeometry args={[0.018, 8, 8]} /><meshStandardMaterial color="#24303d" /></mesh>)}
        <mesh position={[0, -0.025, 0.165]}><sphereGeometry args={[0.025, 8, 8]} /><meshStandardMaterial color={skin} /></mesh>
        <mesh position={[0, -0.08, 0.14]}><boxGeometry args={[0.055, 0.012, 0.012]} /><meshStandardMaterial color="#875447" /></mesh>
      </group>
      {[-1, 1].map(side => <group key={side} ref={side === 1 ? rightArm : leftArm} position={[side * 0.21, 0.22, 0]} rotation={[seated ? -0.7 : -0.3, 0, side * 0.12]}>
        <mesh castShadow position={[0, -0.12, 0]}><capsuleGeometry args={[0.065, 0.17, 4, 8]} /><meshStandardMaterial color={color} /></mesh>
        <group position={[0, -0.25, 0]} rotation={[-0.65, 0, 0]}>
          <mesh castShadow position={[0, -0.09, 0]}><capsuleGeometry args={[0.048, 0.13, 4, 8]} /><meshStandardMaterial color={skin} /></mesh>
          <mesh position={[0, -0.19, 0]}><sphereGeometry args={[0.058, 8, 8]} /><meshStandardMaterial color={skin} /></mesh>
        </group>
      </group>)}
    </group>
    {[-0.1, 0.1].map(x => <group key={x} position={[x, -0.2, 0]} rotation={[seated ? -Math.PI / 2 : 0, 0, 0]}>
      <mesh castShadow position={[0, -0.14, 0]}><capsuleGeometry args={[0.075, 0.2, 4, 8]} /><meshStandardMaterial color="#334155" /></mesh>
      <group position={[0, -0.28, 0]} rotation={[seated ? Math.PI / 2 : 0, 0, 0]}>
        <mesh castShadow position={[0, -0.12, 0]}><capsuleGeometry args={[0.06, 0.17, 4, 8]} /><meshStandardMaterial color="#334155" /></mesh>
        <mesh castShadow position={[0, -0.25, 0.045]}><boxGeometry args={[0.14, 0.09, 0.24]} /><meshStandardMaterial color="#17202d" /></mesh>
      </group>
    </group>)}
  </group>;
}

function Desk({ position }: { position: [number, number, number] }) {
  return <group position={position}>
    <mesh castShadow receiveShadow position={[0, 0.72, 0]}><boxGeometry args={[1.16, 0.07, 0.55]} /><meshStandardMaterial color="#c49970" roughness={0.8} /></mesh>
    {[-0.46, 0.46].map(x => <mesh key={x} castShadow position={[x, 0.35, 0]}><boxGeometry args={[0.055, 0.7, 0.45]} /><meshStandardMaterial color="#526375" /></mesh>)}
    <mesh receiveShadow position={[0, 0.765, 0.04]}><boxGeometry args={[0.32, 0.012, 0.24]} /><meshStandardMaterial color="#fffdf5" /></mesh>
    <mesh position={[0.18, 0.78, 0.04]} rotation={[0, 0.2, 0]}><boxGeometry args={[0.018, 0.018, 0.2]} /><meshStandardMaterial color="#1c7ed6" /></mesh>
    <mesh castShadow position={[0, 0.4, 0.48]}><boxGeometry args={[0.48, 0.07, 0.46]} /><meshStandardMaterial color="#455e78" /></mesh>
    <mesh castShadow position={[0, 0.66, 0.71]}><boxGeometry args={[0.48, 0.48, 0.05]} /><meshStandardMaterial color="#455e78" /></mesh>
    {[-0.18, 0.18].flatMap(x => [0.32, 0.65].map(z => <mesh key={x + ":" + z} position={[x, 0.19, z]}><boxGeometry args={[0.035, 0.38, 0.035]} /><meshStandardMaterial color="#526375" /></mesh>))}
  </group>;
}

function RiskBeacon({ active, playing, speed }: { active: boolean; playing: boolean; speed: number }) {
  const mesh = useRef<Mesh>(null);
  const elapsed = useRef(0);
  useFrame((_, delta) => {
    if (!mesh.current || !active || !playing) return;
    elapsed.current += Math.min(delta, 0.05) * speed;
    const pulse = 1 + Math.sin(elapsed.current * 4) * 0.12;
    mesh.current.scale.setScalar(pulse);
    mesh.current.rotation.y = elapsed.current * 0.9;
  });
  return <mesh ref={mesh} position={[0, 3.65, -2.75]}><octahedronGeometry args={[0.25]} /><meshStandardMaterial color={active ? "#e03131" : "#2f9e44"} emissive={active ? "#7f1d1d" : "#14532d"} emissiveIntensity={0.35} /></mesh>;
}

function EvidenceBoard({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <group position={[2.9, 1.15, -3.04]}>{[0, 1].map((index) => <group key={index} position={[0, index * 0.85 - 0.35, 0]}><mesh castShadow><boxGeometry args={[1.25, 0.7, 0.1]} /><meshStandardMaterial color="#ffffff" /></mesh><mesh position={[-0.42, 0.12, 0.065]}><boxGeometry args={[0.18, 0.18, 0.02]} /><meshStandardMaterial color="#2f9e44" /></mesh>{[0.15, -0.06, -0.25].map((y) => <mesh key={y} position={[0.2, y, 0.065]}><boxGeometry args={[0.62, 0.045, 0.02]} /><meshStandardMaterial color="#74c0fc" /></mesh>)}</group>)}</group>;
}

function ReportStack({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <group position={[0, 1.05, -2.6]} rotation={[-0.12, 0, 0]}>{[0, 1, 2].map((index) => <mesh key={index} castShadow position={[index * 0.07, index * 0.08, -index * 0.03]}><boxGeometry args={[1.5, 0.08, 1.8]} /><meshStandardMaterial color={index === 2 ? "#e7f5ff" : "#ffffff"} /></mesh>)}<mesh position={[0.13, 0.26, 0.38]}><boxGeometry args={[0.8, 0.035, 0.06]} /><meshStandardMaterial color="#1c7ed6" /></mesh></group>;
}

function TrainingRoom(props: SceneProps) {
  const hasSubstitute = props.simulationRun && props.selectedControls.includes("substitute");
  const hasFacilitator = props.simulationRun && props.selectedControls.includes("facilitator");
  const hasSchedule = props.simulationRun && props.selectedControls.includes("schedule");
  const hasConfirmation = props.simulationRun && props.selectedControls.includes("confirmation");
  const sessionProtected = hasSubstitute || hasFacilitator;
  const participantPositions = useMemo(() => [[-2.5, 0, 1.6], [-1.25, 0, 1.6], [0, 0, 1.6], [1.25, 0, 1.6], [2.5, 0, 1.6], [-2.5, 0, 2.8], [-1.25, 0, 2.8], [0, 0, 2.8], [1.25, 0, 2.8], [2.5, 0, 2.8]] as [number, number, number][], []);
  const participantColor = props.incident && !sessionProtected ? "#e8590c" : "#228be6";
  const screenColor = !props.incident ? "#1c7ed6" : sessionProtected ? "#2f9e44" : hasSchedule ? "#f08c00" : "#c92a2a";
  const animate = props.playing && !props.reducedMotion;

  return <>
    <color attach="background" args={["#eef5fb"]} />
    <ambientLight intensity={1.25} />
    <directionalLight position={[5, 8, 5]} intensity={2.2} castShadow shadow-mapSize={[1024, 1024]} />
    <mesh receiveShadow position={[0, -0.06, 0]}><boxGeometry args={[8.8, 0.12, 7.4]} /><meshStandardMaterial color="#dfe8ef" /></mesh>
    <mesh receiveShadow position={[0, 2.2, -3.35]}><boxGeometry args={[8.8, 4.5, 0.12]} /><meshStandardMaterial color="#f8fafc" /></mesh>
    <mesh castShadow position={[0, 2.35, -3.18]}><boxGeometry args={[4.2, 2.05, 0.12]} /><meshStandardMaterial color={screenColor} emissive={screenColor} emissiveIntensity={0.08} /></mesh>
    <mesh castShadow position={[0, 0.55, -1.9]} onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); props.onTriggerIncident(); }} onPointerOver={() => { document.body.style.cursor = "pointer"; }} onPointerOut={() => { document.body.style.cursor = ""; }}><boxGeometry args={[1.55, 1.1, 0.65]} /><meshStandardMaterial color={props.incident ? "#fff4e6" : "#d0ebff"} /></mesh>
    {!props.incident && !hasSubstitute && <Person position={[0, 0.72, -2.25]} color="#343a40" active={animate} speed={props.speed} />}
    {hasSubstitute && <Person position={[0, 0.72, -2.25]} color="#2b8a3e" active={animate} speed={props.speed} />}
    {hasFacilitator && !hasSubstitute && <Person position={[-1.05, 0.72, -2.05]} color="#6741d9" active={animate} speed={props.speed} />}
    {participantPositions.map((position, index) => <group key={index}><Desk position={[position[0], 0, position[2] + 0.15]} /><Person position={[position[0], 0.62, position[2] + 0.52]} color={participantColor} seated variant={index} speed={props.speed} active={animate && (!props.incident || sessionProtected)} /></group>)}
    {hasConfirmation && <group position={[-3.55, 0.25, -2.65]}><mesh castShadow><boxGeometry args={[0.65, 0.5, 0.12]} /><meshStandardMaterial color="#ffffff" /></mesh><mesh position={[0, 0, 0.08]}><boxGeometry args={[0.4, 0.05, 0.02]} /><meshStandardMaterial color="#2f9e44" /></mesh></group>}
    {hasSchedule && <group position={[3.4, 1.1, -3.05]}><mesh castShadow><boxGeometry args={[1.1, 1.35, 0.12]} /><meshStandardMaterial color="#ffffff" /></mesh>{[0.35, 0, -0.35].map((y) => <mesh key={y} position={[0, y, 0.08]}><boxGeometry args={[0.72, 0.07, 0.02]} /><meshStandardMaterial color="#f08c00" /></mesh>)}</group>}
    <EvidenceBoard visible={props.step === 8} />
    <ReportStack visible={props.step === 9} />
    <RiskBeacon active={props.incident && !sessionProtected} playing={animate} speed={props.speed} />
  </>;
}

export default function RiskQuestScene(props: SceneProps) {
  return <div style={{ width: "100%", height: "100%" }} aria-label={`Simulasi proses manajemen risiko. ${props.affectedParticipants} peserta terdampak.`}><Canvas shadows="basic" dpr={[1, 1.5]} camera={{ position: [8.4, 6.6, 9.2], fov: 43 }} gl={{ antialias: true, powerPreference: "high-performance" }} fallback={<div>Visual 3D tidak didukung pada perangkat ini.</div>}><TrainingRoom {...props} /></Canvas></div>;
}
