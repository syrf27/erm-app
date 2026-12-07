"use client";

import { useMemo, useRef } from "react";
import { Canvas, useFrame, type ThreeEvent } from "@react-three/fiber";
import * as THREE from "three";

export type LoginSceneTheme = "constellation" | "aurora" | "shield";

type LoginBackgroundSceneProps = {
  theme: LoginSceneTheme;
  pulseCount: number;
  reducedMotion?: boolean;
  onBackgroundInteract?: () => void;
};

const THEME_COLORS: Record<
  LoginSceneTheme,
  { primary: string; secondary: string; accent: string; bg: string }
> = {
  constellation: {
    primary: "#38bdf8",
    secondary: "#818cf8",
    accent: "#34d399",
    bg: "#040914",
  },
  aurora: {
    primary: "#2dd4bf",
    secondary: "#38bdf8",
    accent: "#c084fc",
    bg: "#040b14",
  },
  shield: {
    primary: "#60a5fa",
    secondary: "#34d399",
    accent: "#f59e0b",
    bg: "#060a16",
  },
};

function InteractiveWaveField({
  theme,
  pulseRef,
  reducedMotion,
}: {
  theme: LoginSceneTheme;
  pulseRef: React.MutableRefObject<{ time: number; x: number; y: number }>;
  reducedMotion: boolean;
}) {
  const pointsRef = useRef<THREE.Points>(null);
  const linesRef = useRef<THREE.LineSegments>(null);
  const palette = THEME_COLORS[theme];

  const { basePositions, count, linePositions } = useMemo(() => {
    const cols = 28;
    const rows = 18;
    const total = cols * rows;
    const arr = new Float32Array(total * 3);
    const spacingX = 0.72;
    const spacingZ = 0.68;

    let idx = 0;
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        arr[idx * 3] = (c - (cols - 1) / 2) * spacingX;
        arr[idx * 3 + 1] = -2.2;
        arr[idx * 3 + 2] = (r - (rows - 1) / 2) * spacingZ - 1.2;
        idx += 1;
      }
    }

    // Connect horizontal and depth grid edges for a sleek cybernetic mesh
    const segments: number[] = [];
    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const i = r * cols + c;
        if (c < cols - 1) {
          segments.push(
            arr[i * 3],
            arr[i * 3 + 1],
            arr[i * 3 + 2],
            arr[(i + 1) * 3],
            arr[(i + 1) * 3 + 1],
            arr[(i + 1) * 3 + 2]
          );
        }
        if (r < rows - 1) {
          const down = (r + 1) * cols + c;
          segments.push(
            arr[i * 3],
            arr[i * 3 + 1],
            arr[i * 3 + 2],
            arr[down * 3],
            arr[down * 3 + 1],
            arr[down * 3 + 2]
          );
        }
      }
    }

    return {
      basePositions: arr,
      count: total,
      linePositions: new Float32Array(segments),
    };
  }, []);

  useFrame((state) => {
    if (!pointsRef.current) return;
    const posAttr = pointsRef.current.geometry.attributes
      .position as THREE.BufferAttribute;
    const t = reducedMotion ? 0 : state.clock.elapsedTime;
    const pointerX = state.pointer.x * 7.5;
    const pointerZ = -state.pointer.y * 4.5 - 1.2;

    const sincePulse = t - pulseRef.current.time;
    const pulseActive = !reducedMotion && sincePulse >= 0 && sincePulse < 2.6;
    const pulseRadius = sincePulse * 6.5;

    for (let i = 0; i < count; i += 1) {
      const bx = basePositions[i * 3];
      const bz = basePositions[i * 3 + 2];

      const wave = reducedMotion
        ? 0
        : Math.sin(bx * 0.45 + t * 1.15) * 0.34 +
          Math.cos(bz * 0.52 + t * 0.95) * 0.32;

      const distToPointer = Math.hypot(bx - pointerX, bz - pointerZ);
      const pointerLift = Math.max(0, 1 - distToPointer / 3.8) * 1.15;

      let shockwave = 0;
      if (pulseActive) {
        const distToPulse = Math.hypot(
          bx - pulseRef.current.x * 6.5,
          bz - (-pulseRef.current.y * 4.2 - 1.2)
        );
        const ringBand = Math.exp(-Math.pow(distToPulse - pulseRadius, 2) * 0.9);
        shockwave = ringBand * (1 - sincePulse / 2.6) * 1.45;
      }

      posAttr.setY(i, -2.15 + wave + pointerLift + shockwave);
    }
    posAttr.needsUpdate = true;

    if (linesRef.current) {
      const lineAttr = linesRef.current.geometry.attributes
        .position as THREE.BufferAttribute;
      const cols = 28;
      const rows = 18;
      let segIdx = 0;
      for (let r = 0; r < rows; r += 1) {
        for (let c = 0; c < cols; c += 1) {
          const i = r * cols + c;
          const yA = posAttr.getY(i);
          if (c < cols - 1) {
            const yB = posAttr.getY(i + 1);
            lineAttr.setY(segIdx * 2, yA);
            lineAttr.setY(segIdx * 2 + 1, yB);
            segIdx += 1;
          }
          if (r < rows - 1) {
            const yB = posAttr.getY((r + 1) * cols + c);
            lineAttr.setY(segIdx * 2, yA);
            lineAttr.setY(segIdx * 2 + 1, yB);
            segIdx += 1;
          }
        }
      }
      lineAttr.needsUpdate = true;
    }
  });

  return (
    <group>
      <points ref={pointsRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[new Float32Array(basePositions), 3]}
          />
        </bufferGeometry>
        <pointsMaterial
          size={0.095}
          color={palette.primary}
          transparent
          opacity={0.92}
          sizeAttenuation
        />
      </points>

      <lineSegments ref={linesRef}>
        <bufferGeometry>
          <bufferAttribute
            attach="attributes-position"
            args={[linePositions, 3]}
          />
        </bufferGeometry>
        <lineBasicMaterial
          color={palette.secondary}
          transparent
          opacity={0.22}
        />
      </lineSegments>
    </group>
  );
}

function FloatingRiskOrbs({
  theme,
  reducedMotion,
}: {
  theme: LoginSceneTheme;
  reducedMotion: boolean;
}) {
  const groupRef = useRef<THREE.Group>(null);
  const ringARef = useRef<THREE.Mesh>(null);
  const ringBRef = useRef<THREE.Mesh>(null);
  const palette = THEME_COLORS[theme];

  const orbs = useMemo(
    () => [
      { pos: [-4.6, 1.5, -2.5] as [number, number, number], size: 0.42, speed: 0.7 },
      { pos: [4.8, 1.8, -3.2] as [number, number, number], size: 0.52, speed: 0.55 },
      { pos: [-5.5, -0.4, -4.4] as [number, number, number], size: 0.34, speed: 0.9 },
      { pos: [5.2, -0.6, -2.2] as [number, number, number], size: 0.36, speed: 0.8 },
      { pos: [0.2, 2.7, -5.2] as [number, number, number], size: 0.62, speed: 0.45 },
    ],
    []
  );

  useFrame((state, delta) => {
    if (reducedMotion) return;
    const t = state.clock.elapsedTime;
    if (groupRef.current) {
      groupRef.current.rotation.y = THREE.MathUtils.lerp(
        groupRef.current.rotation.y,
        state.pointer.x * 0.22,
        Math.min(1, delta * 2.5)
      );
      groupRef.current.rotation.x = THREE.MathUtils.lerp(
        groupRef.current.rotation.x,
        -state.pointer.y * 0.14,
        Math.min(1, delta * 2.5)
      );
      groupRef.current.children.forEach((child, idx) => {
        const orb = orbs[idx];
        if (!orb) return;
        child.rotation.y += delta * orb.speed;
        child.rotation.x += delta * orb.speed * 0.5;
        child.position.y = orb.pos[1] + Math.sin(t * 1.2 + idx * 1.4) * 0.28;
      });
    }
    if (ringARef.current) {
      ringARef.current.rotation.z = t * 0.18;
    }
    if (ringBRef.current) {
      ringBRef.current.rotation.z = -t * 0.24;
    }
  });

  return (
    <>
      <group ref={groupRef}>
        {orbs.map((orb, idx) => (
          <group key={idx} position={orb.pos}>
            <mesh>
              <octahedronGeometry args={[orb.size, 0]} />
              <meshStandardMaterial
                color={idx % 2 === 0 ? palette.primary : palette.accent}
                emissive={idx % 2 === 0 ? palette.primary : palette.accent}
                emissiveIntensity={0.65}
                roughness={0.18}
                metalness={0.75}
              />
            </mesh>
            <mesh scale={1.45}>
              <icosahedronGeometry args={[orb.size, 0]} />
              <meshStandardMaterial
                color={palette.secondary}
                wireframe
                transparent
                opacity={0.35}
              />
            </mesh>
          </group>
        ))}
      </group>

      {/* Large atmospheric orbital rings */}
      <mesh
        ref={ringARef}
        position={[0, 0.2, -5.5]}
        rotation={[0.35, 0.2, 0]}
      >
        <torusGeometry args={[4.8, 0.022, 12, 96]} />
        <meshStandardMaterial
          color={palette.primary}
          emissive={palette.primary}
          emissiveIntensity={0.6}
          transparent
          opacity={0.42}
        />
      </mesh>
      <mesh
        ref={ringBRef}
        position={[0, 0.2, -5.5]}
        rotation={[-0.45, -0.25, 0.4]}
      >
        <torusGeometry args={[6.1, 0.018, 12, 96]} />
        <meshStandardMaterial
          color={palette.accent}
          emissive={palette.accent}
          emissiveIntensity={0.55}
          transparent
          opacity={0.32}
        />
      </mesh>
    </>
  );
}

function StageContent({
  theme,
  pulseCount,
  reducedMotion,
  onBackgroundInteract,
}: LoginBackgroundSceneProps) {
  const pulseRef = useRef({ time: -10, x: 0, y: 0 });
  const lastPulseCount = useRef(pulseCount);
  const palette = THEME_COLORS[theme];

  useFrame((state) => {
    if (lastPulseCount.current !== pulseCount) {
      lastPulseCount.current = pulseCount;
      pulseRef.current = {
        time: state.clock.elapsedTime,
        x: state.pointer.x,
        y: state.pointer.y,
      };
    }
  });

  const handleClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    pulseRef.current = {
      time: performance.now() * 0.001,
      x: (e.clientX / window.innerWidth) * 2 - 1,
      y: -(e.clientY / window.innerHeight) * 2 + 1,
    };
    onBackgroundInteract?.();
  };

  return (
    <>
      <color attach="background" args={[palette.bg]} />
      <fog attach="fog" args={[palette.bg, 6.5, 19]} />
      <ambientLight intensity={0.75} />
      <pointLight position={[-5, 4, 2]} intensity={2.2} color={palette.primary} />
      <pointLight position={[5, 3, -2]} intensity={1.8} color={palette.secondary} />
      <pointLight position={[0, -2, 3]} intensity={1.4} color={palette.accent} />

      {/* Invisible interactive plane to catch background clicks */}
      <mesh position={[0, 0, -6]} onClick={handleClick}>
        <planeGeometry args={[40, 26]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      <InteractiveWaveField
        theme={theme}
        pulseRef={pulseRef}
        reducedMotion={Boolean(reducedMotion)}
      />
      <FloatingRiskOrbs
        theme={theme}
        reducedMotion={Boolean(reducedMotion)}
      />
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
      }}
      aria-hidden="true"
    >
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 1.15, 7.2], fov: 50 }}
        gl={{ antialias: true, powerPreference: "high-performance" }}
        fallback={
          <div
            style={{
              width: "100%",
              height: "100%",
              background:
                "radial-gradient(circle at 20% 25%, rgba(56,189,248,0.22), transparent 50%), linear-gradient(145deg, #040914 0%, #0b162c 100%)",
            }}
          />
        }
      >
        <StageContent {...props} />
      </Canvas>
    </div>
  );
}
