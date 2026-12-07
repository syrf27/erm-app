"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  BPS_MAX_RISK_TOLERANCE,
  BPS_RISK_MATRIX,
  bpsRiskLevel,
} from "@/lib/akademi-risiko/bps-risk-matrix";

export type DioramaSimulationMode = "normal" | "incident" | "mitigated";

export type DioramaStatus = {
  mode: DioramaSimulationMode;
  selectedRow: number;
  selectedCol: number;
  score: number;
  level: string;
  lastAction: string;
};

type LoginBackgroundSceneProps = {
  mode: DioramaSimulationMode;
  selectedRow: number;
  selectedCol: number;
  resetCameraSignal: number;
  reducedMotion?: boolean;
  onModeChange: (mode: DioramaSimulationMode, actionLabel: string) => void;
  onSelectCell: (row: number, col: number) => void;
};

function matrixColor(score: number): string {
  if (score <= 5) return "#60a5fa";
  if (score <= 11) return "#34d399";
  if (score <= 15) return "#fbbf24";
  if (score <= 19) return "#fb923c";
  return "#f87171";
}

function OrbitCameraRig({
  resetCameraSignal,
  reducedMotion,
}: {
  resetCameraSignal: number;
  reducedMotion: boolean;
}) {
  const gl = useThree((state) => state.gl);
  const dragState = useRef({
    isDragging: false,
    lastX: 0,
    lastY: 0,
    targetAzimuth: -0.52,
    targetPolar: 0.92,
    targetZoom: 11.4,
  });
  const currentAzimuth = useRef(-0.52);
  const currentPolar = useRef(0.92);
  const currentZoom = useRef(11.4);

  useEffect(() => {
    const dom = gl.domElement;
    const onPointerDown = (e: PointerEvent) => {
      dragState.current.isDragging = true;
      dragState.current.lastX = e.clientX;
      dragState.current.lastY = e.clientY;
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!dragState.current.isDragging) return;
      const dx = e.clientX - dragState.current.lastX;
      const dy = e.clientY - dragState.current.lastY;
      dragState.current.lastX = e.clientX;
      dragState.current.lastY = e.clientY;
      dragState.current.targetAzimuth -= dx * 0.0065;
      dragState.current.targetPolar = Math.max(
        0.52,
        Math.min(1.32, dragState.current.targetPolar - dy * 0.0055)
      );
    };
    const onPointerUp = () => {
      dragState.current.isDragging = false;
    };
    const onWheel = (e: WheelEvent) => {
      dragState.current.targetZoom = Math.max(
        7.5,
        Math.min(15.5, dragState.current.targetZoom + e.deltaY * 0.004)
      );
    };

    dom.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    dom.addEventListener("wheel", onWheel, { passive: true });
    return () => {
      dom.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      dom.removeEventListener("wheel", onWheel);
    };
  }, [gl]);

  useEffect(() => {
    dragState.current.targetAzimuth = -0.52;
    dragState.current.targetPolar = 0.92;
    dragState.current.targetZoom = 11.4;
  }, [resetCameraSignal]);

  useFrame((state, delta) => {
    const d = dragState.current;
    const damp = reducedMotion ? 1 : Math.min(1, delta * 5.5);

    if (!d.isDragging && !reducedMotion) {
      d.targetAzimuth += delta * 0.045;
    }

    currentAzimuth.current = THREE.MathUtils.lerp(
      currentAzimuth.current,
      d.targetAzimuth,
      damp
    );
    currentPolar.current = THREE.MathUtils.lerp(
      currentPolar.current,
      d.targetPolar,
      damp
    );
    currentZoom.current = THREE.MathUtils.lerp(
      currentZoom.current,
      d.targetZoom,
      damp
    );

    const r = currentZoom.current;
    const sinP = Math.sin(currentPolar.current);
    state.camera.position.set(
      r * sinP * Math.sin(currentAzimuth.current),
      r * Math.cos(currentPolar.current),
      r * sinP * Math.cos(currentAzimuth.current)
    );
    state.camera.lookAt(0, 0.45, 0);
  });

  return null;
}

function MatrixBlock({
  row,
  col,
  rawScore,
  mode,
  selected,
  reducedMotion,
  onSelect,
}: {
  row: number;
  col: number;
  rawScore: number;
  mode: DioramaSimulationMode;
  selected: boolean;
  reducedMotion: boolean;
  onSelect: (r: number, c: number) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const effectiveScore = useMemo(() => {
    if (mode === "mitigated" && rawScore > BPS_MAX_RISK_TOLERANCE) {
      return Math.max(5, Math.round(BPS_MAX_RISK_TOLERANCE - (25 - rawScore) * 0.2));
    }
    if (mode === "incident") {
      return Math.min(25, rawScore + 3);
    }
    return rawScore;
  }, [mode, rawScore]);

  const targetHeight =
    0.16 + (effectiveScore / 25) * 1.18 + (selected ? 0.18 : 0) + (hovered ? 0.08 : 0);

  const targetColor = useMemo(
    () => new THREE.Color(matrixColor(effectiveScore)),
    [effectiveScore]
  );

  useFrame((_, delta) => {
    if (!meshRef.current) return;
    const speed = reducedMotion ? 1 : Math.min(1, delta * 7);
    meshRef.current.scale.y = THREE.MathUtils.lerp(
      meshRef.current.scale.y,
      targetHeight,
      speed
    );
    meshRef.current.position.y = meshRef.current.scale.y * 0.5 + 0.14;
    const mat = meshRef.current.material as THREE.MeshStandardMaterial;
    mat.color.lerp(targetColor, speed);
  });

  const x = (col - 3) * 0.42;
  const z = (3 - row) * 0.42;

  return (
    <mesh
      ref={meshRef}
      castShadow
      receiveShadow
      position={[x, 0.3, z]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onSelect(row, col);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      <boxGeometry args={[0.34, 1, 0.34]} />
      <meshStandardMaterial
        color={matrixColor(effectiveScore)}
        roughness={0.32}
        metalness={0.08}
      />
      {selected && (
        <mesh position={[0, 0.53, 0]}>
          <boxGeometry args={[0.37, 0.06, 0.37]} />
          <meshStandardMaterial color="#0f172a" roughness={0.2} metalness={0.5} />
        </mesh>
      )}
    </mesh>
  );
}

function ControlLeverPedestal({
  mode,
  reducedMotion,
  onToggle,
}: {
  mode: DioramaSimulationMode;
  reducedMotion: boolean;
  onToggle: () => void;
}) {
  const armRef = useRef<THREE.Group>(null);
  const [hovered, setHovered] = useState(false);

  const targetAngle =
    mode === "incident" ? -0.52 : mode === "mitigated" ? 0.52 : 0;

  useFrame((_, delta) => {
    if (!armRef.current) return;
    const speed = reducedMotion ? 1 : Math.min(1, delta * 8);
    armRef.current.rotation.z = THREE.MathUtils.lerp(
      armRef.current.rotation.z,
      targetAngle,
      speed
    );
  });

  const knobColor =
    mode === "incident"
      ? "#f97316"
      : mode === "mitigated"
        ? "#10b981"
        : "#2563eb";

  return (
    <group
      position={[-3.35, 0.14, 1.85]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onToggle();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        setHovered(true);
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        setHovered(false);
        document.body.style.cursor = "auto";
      }}
    >
      {/* Brushed Steel Housing */}
      <mesh castShadow receiveShadow position={[0, 0.16, 0]}>
        <boxGeometry args={[0.92, 0.32, 0.72]} />
        <meshStandardMaterial
          color={hovered ? "#cbd5e1" : "#e2e8f0"}
          roughness={0.35}
          metalness={0.35}
        />
      </mesh>
      <mesh position={[0, 0.33, 0]}>
        <boxGeometry args={[0.66, 0.04, 0.24]} />
        <meshStandardMaterial color="#334155" roughness={0.4} metalness={0.6} />
      </mesh>

      {/* Mechanical Pivot Arm */}
      <group ref={armRef} position={[0, 0.34, 0]}>
        <mesh castShadow position={[0, 0.36, 0]}>
          <cylinderGeometry args={[0.045, 0.055, 0.72, 16]} />
          <meshStandardMaterial color="#475569" metalness={0.75} roughness={0.25} />
        </mesh>
        <mesh castShadow position={[0, 0.74, 0]}>
          <sphereGeometry args={[0.14, 20, 16]} />
          <meshStandardMaterial
            color={knobColor}
            roughness={0.22}
            metalness={0.18}
          />
        </mesh>
      </group>
    </group>
  );
}

function WorkflowConveyorAndGate({
  mode,
  reducedMotion,
  onClickGate,
}: {
  mode: DioramaSimulationMode;
  reducedMotion: boolean;
  onClickGate: () => void;
}) {
  const gateArmRef = useRef<THREE.Group>(null);
  const packetRefs = useRef<(THREE.Mesh | null)[]>([]);
  const progressRefs = useRef([0, 0.25, 0.5, 0.75]);

  useFrame((_, delta) => {
    if (gateArmRef.current) {
      const targetRot = mode === "mitigated" ? 0 : mode === "incident" ? 0.68 : 0.25;
      gateArmRef.current.rotation.z = THREE.MathUtils.lerp(
        gateArmRef.current.rotation.z,
        targetRot,
        reducedMotion ? 1 : Math.min(1, delta * 6)
      );
    }

    if (reducedMotion) return;
    const speed =
      mode === "incident" ? 0.065 : mode === "mitigated" ? 0.24 : 0.16;

    for (let i = 0; i < 4; i += 1) {
      progressRefs.current[i] = (progressRefs.current[i] + delta * speed) % 1;
      const t = progressRefs.current[i];
      const mesh = packetRefs.current[i];
      if (!mesh) continue;

      // Travel along U-shaped governance track on the right side of the diorama
      let x = 0;
      let z = 0;
      if (t < 0.4) {
        const k = t / 0.4;
        x = 2.65;
        z = -2.2 + k * 4.4;
      } else if (t < 0.6) {
        const k = (t - 0.4) / 0.2;
        x = 2.65 + k * 1.35;
        z = 2.2;
      } else {
        const k = (t - 0.6) / 0.4;
        x = 4.0;
        z = 2.2 - k * 4.4;
      }

      mesh.position.set(x, 0.28 + Math.sin(t * Math.PI * 6) * 0.02, z);
    }
  });

  const packetColor =
    mode === "incident"
      ? "#f97316"
      : mode === "mitigated"
        ? "#10b981"
        : "#3b82f6";

  return (
    <group>
      {/* Architectural Conveyor Rails */}
      <mesh receiveShadow position={[2.65, 0.15, 0]}>
        <boxGeometry args={[0.48, 0.08, 4.65]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh receiveShadow position={[4.0, 0.15, 0]}>
        <boxGeometry args={[0.48, 0.08, 4.65]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh receiveShadow position={[3.32, 0.15, 2.2]}>
        <boxGeometry args={[1.82, 0.08, 0.48]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.45} metalness={0.2} />
      </mesh>

      {/* Moving Physical Workflow Capsules */}
      {[0, 1, 2, 3].map((idx) => (
        <mesh
          key={idx}
          ref={(el) => {
            packetRefs.current[idx] = el;
          }}
          castShadow
          position={[2.65, 0.28, -2 + idx]}
        >
          <boxGeometry args={[0.26, 0.18, 0.34]} />
          <meshStandardMaterial
            color={packetColor}
            roughness={0.28}
            metalness={0.18}
          />
        </mesh>
      ))}

      {/* Interactive Mitigation Gate Arch */}
      <group
        position={[3.32, 0.14, 0.2]}
        onClick={(e: ThreeEvent<MouseEvent>) => {
          e.stopPropagation();
          onClickGate();
        }}
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => {
          document.body.style.cursor = "auto";
        }}
      >
        <mesh castShadow position={[-0.95, 0.55, 0]}>
          <boxGeometry args={[0.18, 1.1, 0.28]} />
          <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.4} />
        </mesh>
        <mesh castShadow position={[0.95, 0.55, 0]}>
          <boxGeometry args={[0.18, 1.1, 0.28]} />
          <meshStandardMaterial color="#475569" roughness={0.4} metalness={0.4} />
        </mesh>
        <mesh castShadow position={[0, 1.12, 0]}>
          <boxGeometry args={[2.16, 0.16, 0.32]} />
          <meshStandardMaterial color="#1e293b" roughness={0.35} metalness={0.45} />
        </mesh>
        {/* Status Indicator Bar on Arch */}
        <group ref={gateArmRef} position={[0, 0.88, 0]}>
          <mesh castShadow>
            <boxGeometry args={[1.65, 0.1, 0.1]} />
            <meshStandardMaterial
              color={
                mode === "mitigated"
                  ? "#10b981"
                  : mode === "incident"
                    ? "#f97316"
                    : "#3b82f6"
              }
              roughness={0.25}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function CommandPavilionAndMonitor({
  mode,
  onClickDesk,
}: {
  mode: DioramaSimulationMode;
  onClickDesk: () => void;
}) {
  const screenTone =
    mode === "incident"
      ? "#fb923c"
      : mode === "mitigated"
        ? "#34d399"
        : "#60a5fa";

  return (
    <group
      position={[0, 0.14, -2.55]}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation();
        onClickDesk();
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => {
        document.body.style.cursor = "auto";
      }}
    >
      {/* Architectural Back Wall */}
      <mesh castShadow receiveShadow position={[0, 1.15, -0.55]}>
        <boxGeometry args={[4.4, 2.3, 0.18]} />
        <meshStandardMaterial color="#f8fafc" roughness={0.7} />
      </mesh>
      {/* Oak Accent Panel */}
      <mesh castShadow receiveShadow position={[0, 1.15, -0.43]}>
        <boxGeometry args={[3.4, 1.75, 0.06]} />
        <meshStandardMaterial color="#cbd5e1" roughness={0.5} />
      </mesh>
      {/* Main Telemetry Display */}
      <mesh position={[0, 1.25, -0.37]}>
        <boxGeometry args={[2.55, 1.18, 0.05]} />
        <meshStandardMaterial color="#1e293b" roughness={0.3} metalness={0.4} />
      </mesh>
      <mesh position={[0, 1.25, -0.34]}>
        <boxGeometry args={[2.38, 1.02, 0.02]} />
        <meshStandardMaterial
          color={screenTone}
          emissive={screenTone}
          emissiveIntensity={0.22}
          roughness={0.2}
        />
      </mesh>

      {/* Executive Desk */}
      <mesh castShadow receiveShadow position={[0, 0.44, 0.45]}>
        <boxGeometry args={[2.3, 0.09, 0.85]} />
        <meshStandardMaterial color="#c49a6c" roughness={0.55} />
      </mesh>
      {[-0.95, 0.95].map((x) => (
        <mesh key={x} castShadow position={[x, 0.21, 0.45]}>
          <boxGeometry args={[0.1, 0.42, 0.72]} />
          <meshStandardMaterial color="#334155" roughness={0.45} />
        </mesh>
      ))}
      {/* Audit Binder Stack */}
      <mesh castShadow position={[0.68, 0.53, 0.45]} rotation={[0, -0.18, 0]}>
        <boxGeometry args={[0.42, 0.08, 0.32]} />
        <meshStandardMaterial color="#ffffff" roughness={0.6} />
      </mesh>
      <mesh castShadow position={[0.68, 0.61, 0.45]} rotation={[0, -0.06, 0]}>
        <boxGeometry args={[0.42, 0.07, 0.32]} />
        <meshStandardMaterial color="#dbeafe" roughness={0.5} />
      </mesh>
    </group>
  );
}

function DioramaWorld(props: LoginBackgroundSceneProps) {
  const cycleMode = (sourceLabel: string) => {
    const next: DioramaSimulationMode =
      props.mode === "normal"
        ? "incident"
        : props.mode === "incident"
          ? "mitigated"
          : "normal";
    props.onModeChange(next, sourceLabel);
  };

  return (
    <>
      <color attach="background" args={["#e6eef6"]} />
      <fog attach="fog" args={["#e6eef6", 16, 30]} />
      <hemisphereLight args={["#ffffff", "#cbd5e1", 0.95]} />
      <directionalLight
        position={[7, 12, 8]}
        intensity={1.75}
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-7}
        shadow-camera-right={7}
        shadow-camera-top={7}
        shadow-camera-bottom={-7}
      />
      <directionalLight position={[-6, 5, -5]} intensity={0.55} color="#bfdbfe" />

      <OrbitCameraRig
        resetCameraSignal={props.resetCameraSignal}
        reducedMotion={Boolean(props.reducedMotion)}
      />

      {/* Studio Ground Plane */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, -0.25, 0]}
        receiveShadow
      >
        <planeGeometry args={[50, 50]} />
        <meshStandardMaterial color="#dce6f1" roughness={0.9} />
      </mesh>

      {/* Blender-Style Architectural Diorama Plinth */}
      <group>
        <mesh receiveShadow castShadow position={[0, -0.04, 0]}>
          <boxGeometry args={[9.8, 0.36, 7.6]} />
          <meshStandardMaterial color="#1e293b" roughness={0.45} metalness={0.2} />
        </mesh>
        <mesh receiveShadow position={[0, 0.14, 0]}>
          <boxGeometry args={[9.4, 0.06, 7.2]} />
          <meshStandardMaterial color="#f1f5f9" roughness={0.65} />
        </mesh>
        <gridHelper
          args={[9.2, 16, "#cbd5e1", "#e2e8f0"]}
          position={[0, 0.175, 0]}
        />

        {/* Left Wing: 3D Physical 5x5 BPS Matrix Table */}
        <group position={[-3.3, 0.04, -0.35]}>
          <mesh receiveShadow castShadow position={[0, 0.14, 0]}>
            <boxGeometry args={[2.35, 0.1, 2.35]} />
            <meshStandardMaterial color="#334155" roughness={0.38} metalness={0.35} />
          </mesh>
          {Array.from({ length: 25 }, (_, idx) => {
            const row = Math.floor(idx / 5) + 1;
            const col = (idx % 5) + 1;
            const rawScore = BPS_RISK_MATRIX[row - 1][col - 1];
            return (
              <MatrixBlock
                key={`${row}-${col}`}
                row={row}
                col={col}
                rawScore={rawScore}
                mode={props.mode}
                selected={props.selectedRow === row && props.selectedCol === col}
                reducedMotion={Boolean(props.reducedMotion)}
                onSelect={props.onSelectCell}
              />
            );
          })}
        </group>

        {/* Front-Left: Tactile Mechanical Control Lever */}
        <ControlLeverPedestal
          mode={props.mode}
          reducedMotion={Boolean(props.reducedMotion)}
          onToggle={() => cycleMode("Tuas Kontrol Ditekan")}
        />

        {/* Back-Center: Command Desk & Telemetry Pavilion */}
        <CommandPavilionAndMonitor
          mode={props.mode}
          onClickDesk={() => cycleMode("Meja Komando Diklik")}
        />

        {/* Right Wing: Automated Workflow Track & Mitigation Gate */}
        <WorkflowConveyorAndGate
          mode={props.mode}
          reducedMotion={Boolean(props.reducedMotion)}
          onClickGate={() =>
            props.onModeChange(
              props.mode === "mitigated" ? "incident" : "mitigated",
              props.mode === "mitigated"
                ? "Gerbang Mitigasi Dibuka (Simulasi Risiko)"
                : "Gerbang Mitigasi Diaktifkan"
            )
          }
        />
      </group>
    </>
  );
}

export default function LoginBackgroundScene(props: LoginBackgroundSceneProps) {
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 0,
        cursor: "grab",
      }}
      aria-label={`Simulasi 3D Manajemen Risiko. Status ${props.mode}, skor matriks ${bpsRiskLevel(
        BPS_RISK_MATRIX[props.selectedRow - 1][props.selectedCol - 1]
      )}`}
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [-4.6, 6.2, 8.4], fov: 38 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        fallback={
          <div
            style={{
              width: "100%",
              height: "100%",
              background: "linear-gradient(150deg, #e6edf5 0%, #dce7f2 100%)",
            }}
          />
        }
      >
        <DioramaWorld {...props} />
      </Canvas>
    </div>
  );
}
