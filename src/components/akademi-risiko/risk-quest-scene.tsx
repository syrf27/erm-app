"use client";

import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import type { OrthographicCamera } from "three";
import {
  Desk,
  EvidenceBoard,
  MitigationShieldAura,
  PresentationScreen,
  RelationshipLine,
  ReportStack,
  RiskMarker,
  SceneLabel,
  Student,
  Teacher,
} from "./risk-quest-objects";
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
  [-2.25, 0.68, 1.35],
  [-0.75, 0.68, 1.35],
  [0.75, 0.68, 1.35],
  [2.25, 0.68, 1.35],
  [-2.25, 0.68, 2.65],
  [-0.75, 0.68, 2.65],
  [0.75, 0.68, 2.65],
  [2.25, 0.68, 2.65],
];

function getStepCameraPreset(step: number): {
  pos: [number, number, number];
  look: [number, number, number];
  zoomBoost: number;
} {
  if (step === 2) {
    return { pos: [5.6, 5.8, 8.8], look: [0, 0.85, -1.6], zoomBoost: 1.14 };
  }
  if (step === 3 || step === 4 || step === 5) {
    return { pos: [8.4, 7.2, 9.8], look: [0, 0.25, 0.3], zoomBoost: 1.02 };
  }
  if (step === 6 || step === 7) {
    return { pos: [7.2, 6.8, 10.2], look: [-0.2, 0.35, -0.35], zoomBoost: 1.06 };
  }
  if (step === 8) {
    return { pos: [7.6, 6.4, 9.2], look: [1.05, 0.75, -1.35], zoomBoost: 1.12 };
  }
  if (step === 9) {
    return { pos: [6.4, 6.2, 9.4], look: [0.2, 0.65, -1.3], zoomBoost: 1.1 };
  }
  return { pos: [8, 7, 10], look: [0, 0.15, 0], zoomBoost: 1 };
}

function CameraFit({
  step,
  playing,
  reducedMotion,
}: {
  step: number;
  playing: boolean;
  reducedMotion: boolean;
}) {
  const size = useThree((state) => state.size);
  const set = useThree((state) => state.set);
  const camera = useRef<OrthographicCamera>(null);
  const lookTarget = useRef(new THREE.Vector3(0, 0.15, 0));

  useEffect(() => {
    if (camera.current) set({ camera: camera.current });
  }, [set]);

  const baseZoom = Math.min(78, size.width / 11.4, size.height / 8.4);
  const preset = useMemo(() => getStepCameraPreset(step), [step]);

  useFrame((state, delta) => {
    if (!camera.current) return;
    const lerpFactor = reducedMotion ? 1 : Math.min(1, delta * 3.4);
    const parallaxX =
      !reducedMotion && playing ? state.pointer.x * 0.45 : 0;
    const parallaxY =
      !reducedMotion && playing ? state.pointer.y * 0.25 : 0;

    camera.current.position.x = THREE.MathUtils.lerp(
      camera.current.position.x,
      preset.pos[0] + parallaxX,
      lerpFactor
    );
    camera.current.position.y = THREE.MathUtils.lerp(
      camera.current.position.y,
      preset.pos[1] + parallaxY,
      lerpFactor
    );
    camera.current.position.z = THREE.MathUtils.lerp(
      camera.current.position.z,
      preset.pos[2],
      lerpFactor
    );

    lookTarget.current.lerp(
      new THREE.Vector3(preset.look[0], preset.look[1], preset.look[2]),
      lerpFactor
    );
    camera.current.zoom = THREE.MathUtils.lerp(
      camera.current.zoom,
      baseZoom * preset.zoomBoost,
      lerpFactor
    );
    camera.current.lookAt(lookTarget.current);
    camera.current.updateProjectionMatrix();
  });

  return (
    <orthographicCamera
      ref={camera}
      position={[8, 7, 10]}
      left={-size.width / 2}
      right={size.width / 2}
      top={size.height / 2}
      bottom={-size.height / 2}
      zoom={baseZoom}
      near={0.1}
      far={100}
    />
  );
}

function Classroom(props: SceneProps) {
  const substitute =
    props.simulationRun && props.selectedControls.includes("substitute");
  const facilitator =
    props.simulationRun && props.selectedControls.includes("facilitator");
  const protectedSession = substitute || facilitator;
  const disrupted = props.incident && !protectedSession;
  const motion = {
    playing: props.playing,
    speed: props.speed,
    reducedMotion: props.reducedMotion,
  };
  const screenColor = !props.incident
    ? "#60a5fa"
    : protectedSession
      ? "#34d399"
      : "#fb923c";
  const podiumGlow =
    props.step === 2 && !props.incident
      ? "#f59e0b"
      : disrupted
        ? "#ef4444"
        : protectedSession
          ? "#10b981"
          : "#38bdf8";

  return (
    <>
      <color attach="background" args={["#eaf3fb"]} />
      <ambientLight intensity={1.35} />
      <directionalLight
        position={[5, 9, 6]}
        intensity={2.15}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight
        position={[0, 3.2, -2.1]}
        intensity={0.9}
        color={disrupted ? "#fb923c" : protectedSession ? "#34d399" : "#60a5fa"}
      />

      {/* Main Classroom Floor & Subtle Architectural Trim */}
      <mesh receiveShadow position={[0, -0.06, 0]}>
        <boxGeometry args={[9.0, 0.12, 7.6]} />
        <meshStandardMaterial color="#e2eaf2" roughness={0.65} />
      </mesh>
      <gridHelper
        args={[8.6, 14, "#cbd5e1", "#dbe5ef"]}
        position={[0, 0.005, 0.15]}
      />

      {/* Back & Side Architectural Walls */}
      <mesh receiveShadow position={[0, 2.15, -3.38]}>
        <boxGeometry args={[9.0, 4.4, 0.12]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.7} />
      </mesh>
      <mesh receiveShadow position={[-4.44, 2.15, 0]}>
        <boxGeometry args={[0.12, 4.4, 7.6]} />
        <meshStandardMaterial color="#f1f5f9" roughness={0.7} />
      </mesh>
      {/* Side Wall Window Glass Accents */}
      {[-1.5, 1.1].map((zPos) => (
        <mesh key={zPos} position={[-4.36, 2.3, zPos]}>
          <boxGeometry args={[0.03, 1.85, 1.75]} />
          <meshStandardMaterial
            color="#bae6fd"
            emissive="#7dd3fc"
            emissiveIntensity={0.25}
            roughness={0.15}
          />
        </mesh>
      ))}

      <PresentationScreen
        color={screenColor}
        alert={disrupted}
        protectedSession={protectedSession}
      />

      {/* Interactive Podium */}
      <group
        position={[0, 0.52, -1.95]}
        onClick={(event: ThreeEvent<MouseEvent>) => {
          event.stopPropagation();
          if (props.step === 2) props.onTriggerIncident();
        }}
        onPointerOver={() => {
          if (props.step === 2 && !props.incident) {
            document.body.style.cursor = "pointer";
          }
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <mesh castShadow>
          <boxGeometry args={[1.28, 1.04, 0.6]} />
          <meshStandardMaterial color="#cbd5e1" roughness={0.4} metalness={0.15} />
        </mesh>
        {/* Podium LED Status Strip */}
        <mesh position={[0, 0.34, 0.31]}>
          <boxGeometry args={[0.92, 0.075, 0.02]} />
          <meshStandardMaterial
            color={podiumGlow}
            emissive={podiumGlow}
            emissiveIntensity={0.85}
          />
        </mesh>
      </group>

      <Teacher
        position={[0, 1.12, -2.18]}
        substitute={substitute}
        present={!props.incident || substitute}
        step={props.step}
        {...motion}
      />
      {facilitator && !substitute && (
        <Teacher
          position={[-1.15, 1.12, -2.12]}
          substitute
          present
          step={props.step}
          {...motion}
        />
      )}

      {seats.map((position, index) => {
        const isStudentAffected =
          disrupted && index < Math.ceil(props.affectedParticipants / 5);
        const deskStatus = isStudentAffected
          ? "alert"
          : protectedSession
            ? "protected"
            : "normal";

        return (
          <group key={index}>
            <Desk
              position={[position[0], 0, position[2] - 0.62]}
              status={deskStatus}
            />
            <Student
              position={position}
              index={index}
              step={props.step}
              affected={isStudentAffected}
              {...motion}
            />
          </group>
        );
      })}

      <RelationshipLine
        from={[0, 0.03, -1.45]}
        to={[-1.65, 0.03, 0.7]}
        visible={props.step >= 1}
        {...motion}
      />
      <RelationshipLine
        from={[0, 0.03, -1.45]}
        to={[1.65, 0.03, 0.7]}
        visible={props.step >= 1}
        {...motion}
      />

      <MitigationShieldAura
        active={props.step >= 6 && props.selectedControls.length > 0}
        controlCount={props.selectedControls.length}
        {...motion}
      />

      <RiskMarker
        visible={props.step >= 2 && props.incident}
        warning={disrupted}
        {...motion}
      />
      <EvidenceBoard visible={props.step >= 8} />
      <ReportStack visible={props.step === 9} />
    </>
  );
}

export default function RiskQuestScene(props: SceneProps) {
  return (
    <div
      style={{ width: "100%", height: "100%", position: "relative" }}
      aria-label={`Simulasi proses manajemen risiko. ${props.affectedParticipants} peserta terdampak.`}
    >
      <Canvas
        shadows="basic"
        dpr={[1, 1.75]}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        fallback={<div>Visual 3D tidak didukung pada perangkat ini.</div>}
      >
        <CameraFit
          step={props.step}
          playing={props.playing}
          reducedMotion={props.reducedMotion}
        />
        <Classroom {...props} />
      </Canvas>
      <SceneLabel step={props.step} />
    </div>
  );
}
