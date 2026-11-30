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

function Person({ position, color, active = false }: { position: [number, number, number]; color: string; active?: boolean }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!group.current || !active) return;
    group.current.position.y = position[1] + Math.sin(clock.elapsedTime * 2.2 + position[0]) * 0.025;
  });
  return <group ref={group} position={position}><mesh castShadow position={[0, 0.48, 0]}><sphereGeometry args={[0.18, 20, 20]} /><meshStandardMaterial color="#f2c9a5" /></mesh><mesh castShadow position={[0, 0.08, 0]}><capsuleGeometry args={[0.2, 0.42, 8, 16]} /><meshStandardMaterial color={color} /></mesh></group>;
}

function Desk({ position }: { position: [number, number, number] }) {
  return <group position={position}><mesh castShadow receiveShadow position={[0, 0.42, 0]}><boxGeometry args={[1.25, 0.09, 0.55]} /><meshStandardMaterial color="#b8875f" /></mesh>{[-0.48, 0.48].map((x) => <mesh key={x} castShadow position={[x, 0.2, 0]}><boxGeometry args={[0.08, 0.4, 0.45]} /><meshStandardMaterial color="#6b4a35" /></mesh>)}</group>;
}

function FlowPulse({ playing, speed, alert }: { playing: boolean; speed: number; alert: boolean }) {
  const mesh = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!mesh.current || !playing) return;
    const cycle = (clock.elapsedTime * 0.7 * speed) % 1;
    mesh.current.position.x = -3.4 + cycle * 6.8;
    mesh.current.position.z = 3.45 - Math.sin(cycle * Math.PI) * 0.25;
  });
  return <mesh ref={mesh} position={[-3.4, 0.18, 3.45]}><sphereGeometry args={[0.1, 14, 14]} /><meshStandardMaterial color={alert ? "#f76707" : "#2f9e44"} emissive={alert ? "#9c3600" : "#14532d"} emissiveIntensity={0.6} /></mesh>;
}

function RiskBeacon({ active, playing, speed }: { active: boolean; playing: boolean; speed: number }) {
  const mesh = useRef<Mesh>(null);
  useFrame(({ clock }) => {
    if (!mesh.current || !active || !playing) return;
    const pulse = 1 + Math.sin(clock.elapsedTime * 4 * speed) * 0.12;
    mesh.current.scale.setScalar(pulse);
    mesh.current.rotation.y += 0.015 * speed;
  });
  return <mesh ref={mesh} position={[0, 3.65, -2.75]}><octahedronGeometry args={[0.25]} /><meshStandardMaterial color={active ? "#e03131" : "#2f9e44"} emissive={active ? "#7f1d1d" : "#14532d"} emissiveIntensity={0.35} /></mesh>;
}

function ProcessMarkers({ step, playing, speed }: { step: number; playing: boolean; speed: number }) {
  const group = useRef<Group>(null);
  useFrame(({ clock }) => {
    if (!group.current || !playing) return;
    group.current.children.forEach((child, index) => {
      child.position.y = 0.12 + Math.sin(clock.elapsedTime * 2 * speed + index * 0.7) * 0.035;
    });
  });
  return <group ref={group}>{Array.from({ length: 7 }, (_, index) => { const active = index <= Math.min(6, Math.floor(step * 0.75)); return <mesh key={index} position={[-3.35 + index * 1.12, 0.12, 3.45]}><cylinderGeometry args={[0.13, 0.13, 0.08, 20]} /><meshStandardMaterial color={active ? "#228be6" : "#adb5bd"} emissive={active ? "#0b4f8a" : "#495057"} emissiveIntensity={active ? 0.25 : 0.05} /></mesh>; })}</group>;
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
    {!props.incident && <Person position={[0, 0.72, -2.25]} color="#343a40" active={animate} />}
    {hasSubstitute && <Person position={[0, 0.72, -2.25]} color="#2b8a3e" active={animate} />}
    {hasFacilitator && !hasSubstitute && <Person position={[-1.05, 0.72, -2.05]} color="#6741d9" active={animate} />}
    {participantPositions.map((position, index) => <group key={index}><Desk position={[position[0], 0, position[2] + 0.15]} /><Person position={[position[0], 0.62, position[2]]} color={participantColor} active={animate && (!props.incident || sessionProtected)} /></group>)}
    {hasConfirmation && <group position={[-3.55, 0.25, -2.65]}><mesh castShadow><boxGeometry args={[0.65, 0.5, 0.12]} /><meshStandardMaterial color="#ffffff" /></mesh><mesh position={[0, 0, 0.08]}><boxGeometry args={[0.4, 0.05, 0.02]} /><meshStandardMaterial color="#2f9e44" /></mesh></group>}
    {hasSchedule && <group position={[3.4, 1.1, -3.05]}><mesh castShadow><boxGeometry args={[1.1, 1.35, 0.12]} /><meshStandardMaterial color="#ffffff" /></mesh>{[0.35, 0, -0.35].map((y) => <mesh key={y} position={[0, y, 0.08]}><boxGeometry args={[0.72, 0.07, 0.02]} /><meshStandardMaterial color="#f08c00" /></mesh>)}</group>}
    <ProcessMarkers step={props.step} playing={animate} speed={props.speed} />
    <FlowPulse playing={animate} speed={props.speed} alert={props.incident && !sessionProtected} />
    <EvidenceBoard visible={props.step === 8} />
    <ReportStack visible={props.step === 9} />
    <RiskBeacon active={props.incident && !sessionProtected} playing={animate} speed={props.speed} />
  </>;
}

export default function RiskQuestScene(props: SceneProps) {
  return <div style={{ width: "100%", height: "100%" }} aria-label={`Simulasi proses manajemen risiko. ${props.affectedParticipants} peserta terdampak.`}><Canvas shadows="basic" dpr={[1, 1.5]} camera={{ position: [8.4, 6.6, 9.2], fov: 43 }} gl={{ antialias: true, powerPreference: "high-performance" }} fallback={<div>Visual 3D tidak didukung pada perangkat ini.</div>}><TrainingRoom {...props} /></Canvas></div>;
}
