"use client";

import { useEffect, useRef } from "react";
import { Canvas, useThree, type ThreeEvent } from "@react-three/fiber";
import type { OrthographicCamera } from "three";
import { Desk, EvidenceBoard, PresentationScreen, RelationshipLine, ReportStack, RiskMarker, SceneLabel, Student, Teacher } from "./risk-quest-objects";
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

const seats: [number, number, number][] = [
  [-2.25, .68, 1.35], [-.75, .68, 1.35], [.75, .68, 1.35], [2.25, .68, 1.35],
  [-2.25, .68, 2.65], [-.75, .68, 2.65], [.75, .68, 2.65], [2.25, .68, 2.65],
];

function CameraFit() {
  const size = useThree(state => state.size);
  const set = useThree(state => state.set);
  const camera = useRef<OrthographicCamera>(null);
  useEffect(() => { if (camera.current) set({ camera: camera.current }); }, [set]);
  return <orthographicCamera
    ref={camera}
    position={[8, 7, 10]}
    left={-size.width / 2}
    right={size.width / 2}
    top={size.height / 2}
    bottom={-size.height / 2}
    zoom={Math.min(76, size.width / 11.5, size.height / 8.5)}
    near={.1}
    far={100}
    onUpdate={view => { view.lookAt(0, 0, 0); view.updateProjectionMatrix(); }}
  />;
}

function Classroom(props: SceneProps) {
  const substitute = props.simulationRun && props.selectedControls.includes("substitute");
  const facilitator = props.simulationRun && props.selectedControls.includes("facilitator");
  const protectedSession = substitute || facilitator;
  const disrupted = props.incident && !protectedSession;
  const motion = { playing: props.playing, speed: props.speed, reducedMotion: props.reducedMotion };
  const screenColor = !props.incident ? "#82b2d6" : protectedSession ? "#90bfa9" : "#d89b91";

  return <>
    <color attach="background" args={["#edf6fc"]} />
    <ambientLight intensity={1.55} />
    <directionalLight position={[4, 8, 6]} intensity={2} castShadow shadow-mapSize={[1024, 1024]} />
    <mesh receiveShadow position={[0, -.06, 0]}><boxGeometry args={[8.7, .12, 7.3]} /><meshStandardMaterial color="#e4ebef" /></mesh>
    <mesh receiveShadow position={[0, 2.15, -3.38]}><boxGeometry args={[8.7, 4.4, .1]} /><meshStandardMaterial color="#f6f8fa" /></mesh>
    <PresentationScreen color={screenColor} />
    <mesh castShadow position={[0, .52, -1.95]} onClick={(event: ThreeEvent<MouseEvent>) => { event.stopPropagation(); if (props.step === 2) props.onTriggerIncident(); }}>
      <boxGeometry args={[1.25, 1.04, .58]} /><meshStandardMaterial color="#d2e4ed" />
    </mesh>
    <Teacher position={[0, 1.12, -2.18]} substitute={substitute} present={!props.incident || substitute} step={props.step} {...motion} />
    {facilitator && !substitute && <Teacher position={[-1.15, 1.12, -2.12]} substitute present step={props.step} {...motion} />}
    {seats.map((position, index) => <group key={index}>
      <Desk position={[position[0], 0, position[2] - .62]} />
      <Student position={position} index={index} step={props.step} affected={disrupted && index < Math.ceil(props.affectedParticipants / 5)} {...motion} />
    </group>)}
    <RelationshipLine from={[0, .03, -1.45]} to={[-1.65, .03, .7]} visible={props.step >= 1} {...motion} />
    <RelationshipLine from={[0, .03, -1.45]} to={[1.65, .03, .7]} visible={props.step >= 1} {...motion} />
    <RiskMarker visible={props.step >= 2 && props.incident} warning={disrupted} {...motion} />
    <EvidenceBoard visible={props.step >= 8} />
    <ReportStack visible={props.step === 9} />
  </>;
}

export default function RiskQuestScene(props: SceneProps) {
  return <div style={{ width: "100%", height: "100%", position: "relative" }} aria-label={`Simulasi proses manajemen risiko. ${props.affectedParticipants} peserta terdampak.`}>
    <Canvas shadows="basic" dpr={[1, 1.5]} gl={{ antialias: true, powerPreference: "high-performance" }} fallback={<div>Visual 3D tidak didukung pada perangkat ini.</div>}>
      <CameraFit />
      <Classroom {...props} />
    </Canvas>
    <SceneLabel step={props.step} />
  </div>;
}
