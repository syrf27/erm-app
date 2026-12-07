"use client";

import { useMemo, useRef, useState } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";
import {
  BPS_MAX_RISK_TOLERANCE,
  BPS_RISK_MATRIX,
  bpsRiskLevel,
} from "@/lib/akademi-risiko/bps-risk-matrix";

export type SelectedMatrixCell = {
  likelihood: number;
  impact: number;
  score: number;
  effectiveScore: number;
  level: string;
};

type HeroSceneProps = {
  shieldActive: boolean;
  reducedMotion?: boolean;
  selectedCell: SelectedMatrixCell;
  onSelectCell: (cell: SelectedMatrixCell) => void;
};

function scoreHex(score: number): string {
  if (score <= 5) return "#38bdf8";
  if (score <= 11) return "#34d399";
  if (score <= 15) return "#fbbf24";
  if (score <= 19) return "#fb923c";
  return "#f43f5e";
}

function MatrixPillar({
  row,
  col,
  rawScore,
  shieldActive,
  isSelected,
  reducedMotion,
  onSelect,
}: {
  row: number;
  col: number;
  rawScore: number;
  shieldActive: boolean;
  isSelected: boolean;
  reducedMotion: boolean;
  onSelect: (cell: SelectedMatrixCell) => void;
}) {
  const meshRef = useRef<THREE.Mesh>(null);
  const capRef = useRef<THREE.Mesh>(null);
  const [hovered, setHovered] = useState(false);

  const effectiveScore = useMemo(() => {
    if (!shieldActive) return rawScore;
    if (rawScore <= BPS_MAX_RISK_TOLERANCE) return rawScore;
    return Math.max(4, Math.round(BPS_MAX_RISK_TOLERANCE - (25 - rawScore) * 0.25));
  }, [rawScore, shieldActive]);

  const targetHeight = 0.28 + (effectiveScore / 25) * 1.95 + (isSelected ? 0.18 : 0);
  const x = (col - 3) * 0.72;
  const z = (3 - row) * 0.72;

  const targetColor = useMemo(
    () => new THREE.Color(scoreHex(effectiveScore)),
    [effectiveScore]
  );

  useFrame((state, delta) => {
    if (!meshRef.current) return;
    const speed = reducedMotion ? 1 : Math.min(1, delta * 7.5);
    const wave =
      reducedMotion
        ? 0
        : Math.sin(state.clock.elapsedTime * 2.1 + row * 0.55 + col * 0.45) * 0.035;
    const desiredScaleY = Math.max(0.2, targetHeight + wave + (hovered ? 0.14 : 0));

    meshRef.current.scale.y = THREE.MathUtils.lerp(
      meshRef.current.scale.y,
      desiredScaleY,
      speed
    );
    meshRef.current.position.y = meshRef.current.scale.y * 0.5;

    const mat = meshRef.current.material as THREE.MeshStandardMaterial;
    mat.color.lerp(targetColor, speed);
    mat.emissive.lerp(targetColor, speed);
    const targetEmissive = isSelected ? 0.62 : hovered ? 0.48 : 0.22;
    mat.emissiveIntensity = THREE.MathUtils.lerp(
      mat.emissiveIntensity,
      targetEmissive,
      speed
    );

    if (capRef.current) {
      capRef.current.position.y = meshRef.current.scale.y + 0.04;
      const capScale = isSelected || hovered ? 1.08 : 0.92;
      capRef.current.scale.setScalar(
        THREE.MathUtils.lerp(capRef.current.scale.x, capScale, speed)
      );
    }
  });

  const handlePick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    onSelect({
      likelihood: row,
      impact: col,
      score: rawScore,
      effectiveScore,
      level: bpsRiskLevel(effectiveScore),
    });
  };

  return (
    <group position={[x, 0, z]}>
      <mesh
        ref={meshRef}
        castShadow
        receiveShadow
        position={[0, 0.4, 0]}
        onClick={handlePick}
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
        <boxGeometry args={[0.54, 1, 0.54]} />
        <meshStandardMaterial
          color={scoreHex(effectiveScore)}
          emissive={scoreHex(effectiveScore)}
          emissiveIntensity={0.24}
          roughness={0.22}
          metalness={0.35}
        />
      </mesh>
      <mesh ref={capRef} position={[0, 0.85, 0]}>
        <boxGeometry args={[0.56, 0.045, 0.56]} />
        <meshStandardMaterial
          color={isSelected ? "#ffffff" : "#e2e8f0"}
          emissive={isSelected ? "#38bdf8" : "#0f172a"}
          emissiveIntensity={isSelected ? 0.8 : 0.1}
          roughness={0.15}
          metalness={0.6}
        />
      </mesh>
    </group>
  );
}

function ShieldCoreAndOrbits({
  shieldActive,
  reducedMotion,
}: {
  shieldActive: boolean;
  reducedMotion: boolean;
}) {
  const coreRef = useRef<THREE.Group>(null);
  const outerRingRef = useRef<THREE.Mesh>(null);
  const innerRingRef = useRef<THREE.Mesh>(null);
  const domeRef = useRef<THREE.Mesh>(null);

  const particles = useMemo(() => {
    const count = 90;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 * 3.7;
      const radius = 2.2 + ((i * 17) % 23) * 0.085;
      const height = 0.25 + ((i * 13) % 19) * 0.14;
      positions[i * 3] = Math.cos(angle) * radius;
      positions[i * 3 + 1] = height;
      positions[i * 3 + 2] = Math.sin(angle) * radius;
    }
    return positions;
  }, []);

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    if (coreRef.current && !reducedMotion) {
      coreRef.current.rotation.y += delta * (shieldActive ? 0.85 : 0.45);
      coreRef.current.rotation.x = Math.sin(t * 0.9) * 0.18;
      coreRef.current.position.y = 2.65 + Math.sin(t * 1.6) * 0.12;
    }
    if (outerRingRef.current && !reducedMotion) {
      outerRingRef.current.rotation.z = t * 0.35;
    }
    if (innerRingRef.current && !reducedMotion) {
      innerRingRef.current.rotation.z = -t * 0.55;
    }
    if (domeRef.current) {
      const targetScale = shieldActive ? 1 : 0.01;
      const s = THREE.MathUtils.lerp(
        domeRef.current.scale.x,
        targetScale,
        reducedMotion ? 1 : Math.min(1, delta * 5)
      );
      domeRef.current.scale.setScalar(s);
    }
  });

  const accent = shieldActive ? "#34d399" : "#38bdf8";

  return (
    <group>
      {/* Floating Geodesic Risk Crystal */}
      <group ref={coreRef} position={[0, 2.65, 0]}>
        <mesh castShadow>
          <octahedronGeometry args={[0.38, 0]} />
          <meshStandardMaterial
            color={accent}
            emissive={accent}
            emissiveIntensity={0.75}
            roughness={0.12}
            metalness={0.7}
          />
        </mesh>
        <mesh scale={1.38}>
          <icosahedronGeometry args={[0.36, 0]} />
          <meshStandardMaterial
            color={shieldActive ? "#6ee7b7" : "#93c5fd"}
            wireframe
            transparent
            opacity={0.55}
          />
        </mesh>
      </group>

      {/* Orbital Tolerance Rings */}
      <mesh
        ref={outerRingRef}
        position={[0, 1.05, 0]}
        rotation={[Math.PI / 2, 0, 0]}
      >
        <torusGeometry args={[2.55, 0.022, 12, 72]} />
        <meshStandardMaterial
          color={accent}
          emissive={accent}
          emissiveIntensity={0.65}
          transparent
          opacity={0.75}
        />
      </mesh>

      <mesh
        ref={innerRingRef}
        position={[0, 1.85, 0]}
        rotation={[Math.PI / 2.25, 0.18, 0]}
      >
        <torusGeometry args={[1.65, 0.018, 12, 64]} />
        <meshStandardMaterial
          color={shieldActive ? "#2dd4bf" : "#818cf8"}
          emissive={shieldActive ? "#2dd4bf" : "#818cf8"}
          emissiveIntensity={0.6}
          transparent
          opacity={0.6}
        />
      </mesh>

      {/* Protective Tolerance Dome when Shield is Active */}
      <mesh ref={domeRef} position={[0, 0.2, 0]} scale={0.01}>
        <sphereGeometry args={[2.45, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.52]} />
        <meshStandardMaterial
          color="#10b981"
          emissive="#10b981"
          emissiveIntensity={0.35}
          wireframe
          transparent
          opacity={0.22}
        />
      </mesh>

      {/* Ambient Data Particle Field */}
      <points>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[particles, 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.055}
          color={shieldActive ? "#6ee7b7" : "#7dd3fc"}
          transparent
          opacity={0.75}
          sizeAttenuation
        />
      </points>
    </group>
  );
}

function InteractiveStage(props: HeroSceneProps) {
  const rigRef = useRef<THREE.Group>(null);
  const reducedMotion = Boolean(props.reducedMotion);

  useFrame((state, delta) => {
    if (!rigRef.current) return;
    const targetRotY = reducedMotion
      ? -0.58
      : -0.58 + state.pointer.x * 0.34 + Math.sin(state.clock.elapsedTime * 0.28) * 0.08;
    const targetRotX = reducedMotion ? 0.08 : 0.08 - state.pointer.y * 0.16;

    rigRef.current.rotation.y = THREE.MathUtils.lerp(
      rigRef.current.rotation.y,
      targetRotY,
      Math.min(1, delta * 3.5)
    );
    rigRef.current.rotation.x = THREE.MathUtils.lerp(
      rigRef.current.rotation.x,
      targetRotX,
      Math.min(1, delta * 3.5)
    );
  });

  return (
    <>
      <color attach="background" args={["#070d19"]} />
      <fog attach="fog" args={["#070d19", 7.5, 16]} />
      <ambientLight intensity={0.95} />
      <directionalLight
        position={[5, 8, 5]}
        intensity={2.1}
        castShadow
        shadow-mapSize={[1024, 1024]}
      />
      <pointLight
        position={[-4, 4, -3]}
        intensity={1.6}
        color={props.shieldActive ? "#10b981" : "#38bdf8"}
      />
      <pointLight position={[3, 3, 4]} intensity={1.2} color="#818cf8" />

      <group ref={rigRef} position={[0, -0.78, 0]} rotation={[0.08, -0.58, 0]}>
        {/* Sculpted Platform Base */}
        <mesh receiveShadow position={[0, -0.1, 0]}>
          <cylinderGeometry args={[2.75, 2.95, 0.2, 48]} />
          <meshStandardMaterial
            color="#0f172a"
            roughness={0.35}
            metalness={0.75}
          />
        </mesh>
        <mesh receiveShadow position={[0, 0.01, 0]}>
          <boxGeometry args={[3.9, 0.05, 3.9]} />
          <meshStandardMaterial
            color="#1e293b"
            roughness={0.28}
            metalness={0.55}
          />
        </mesh>

        {/* 5x5 Official BPS Lookup Matrix Pillars */}
        {Array.from({ length: 25 }, (_, idx) => {
          const row = Math.floor(idx / 5) + 1;
          const col = (idx % 5) + 1;
          const rawScore = BPS_RISK_MATRIX[row - 1][col - 1];
          const isSelected =
            props.selectedCell.likelihood === row &&
            props.selectedCell.impact === col;

          return (
            <MatrixPillar
              key={`${row}-${col}`}
              row={row}
              col={col}
              rawScore={rawScore}
              shieldActive={props.shieldActive}
              isSelected={isSelected}
              reducedMotion={reducedMotion}
              onSelect={props.onSelectCell}
            />
          );
        })}

        <ShieldCoreAndOrbits
          shieldActive={props.shieldActive}
          reducedMotion={reducedMotion}
        />
      </group>
    </>
  );
}

export default function AcademyHeroScene(props: HeroSceneProps) {
  return (
    <div
      style={{ width: "100%", height: "100%", position: "relative" }}
      aria-label="Visualisasi 3D interaktif Matriks Risiko 5 kali 5 BPS"
    >
      <Canvas
        shadows
        dpr={[1, 1.75]}
        camera={{ position: [0, 3.4, 6.5], fov: 39 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        fallback={
          <div
            style={{
              height: "100%",
              display: "grid",
              placeItems: "center",
              color: "#94a3b8",
              padding: 20,
              textAlign: "center",
            }}
          >
            Matriks Risiko 3D BPS · Mode kompatibilitas aktif
          </div>
        }
      >
        <InteractiveStage {...props} />
      </Canvas>
    </div>
  );
}
