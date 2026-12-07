"use client";

import { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import gsap from "gsap";
import * as THREE from "three";
import type { Group, Mesh } from "three";

type Point = [number, number, number];
type Motion = { playing: boolean; speed: number; reducedMotion: boolean };

export function Desk({
  position,
  status = "normal",
}: {
  position: Point;
  status?: "normal" | "alert" | "protected";
}) {
  const screenColor =
    status === "alert"
      ? "#fb923c"
      : status === "protected"
        ? "#34d399"
        : "#60a5fa";

  return (
    <group position={position}>
      {/* Tabletop */}
      <mesh castShadow receiveShadow position={[0, 0.7, 0]}>
        <boxGeometry args={[1.14, 0.065, 0.6]} />
        <meshStandardMaterial color="#c9a47e" roughness={0.55} />
      </mesh>
      {/* Desk Legs */}
      {[-0.46, 0.46].map((x) => (
        <mesh key={x} castShadow position={[x, 0.34, 0]}>
          <boxGeometry args={[0.06, 0.68, 0.46]} />
          <meshStandardMaterial color="#947456" roughness={0.6} />
        </mesh>
      ))}
      {/* Chair Seat & Backrest */}
      <mesh castShadow position={[0, 0.36, 0.58]}>
        <boxGeometry args={[0.45, 0.08, 0.42]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.45} />
      </mesh>
      <mesh castShadow position={[0, 0.62, 0.78]}>
        <boxGeometry args={[0.45, 0.5, 0.07]} />
        <meshStandardMaterial color="#94a3b8" roughness={0.45} />
      </mesh>
      {/* Participant Laptop Base + Glowing Lid */}
      <mesh position={[0, 0.742, 0.06]}>
        <boxGeometry args={[0.32, 0.015, 0.22]} />
        <meshStandardMaterial color="#334155" metalness={0.5} roughness={0.35} />
      </mesh>
      <mesh position={[0, 0.84, -0.04]} rotation={[0.25, 0, 0]}>
        <boxGeometry args={[0.32, 0.2, 0.015]} />
        <meshStandardMaterial
          color={screenColor}
          emissive={screenColor}
          emissiveIntensity={0.45}
          roughness={0.2}
        />
      </mesh>
      {/* Notebook accent */}
      <mesh position={[0.34, 0.738, 0.05]}>
        <boxGeometry args={[0.19, 0.012, 0.24]} />
        <meshStandardMaterial color="#fffdf8" />
      </mesh>
    </group>
  );
}

function Figure({
  color,
  skin = "#d5a781",
  seated = false,
}: {
  color: string;
  skin?: string;
  seated?: boolean;
}) {
  return (
    <group rotation={[0, seated ? Math.PI : 0, 0]}>
      <mesh castShadow position={[0, 0.36, 0]}>
        <sphereGeometry args={[0.17, 16, 12]} />
        <meshStandardMaterial color={skin} roughness={0.55} />
      </mesh>
      <mesh castShadow position={[0, 0.43, -0.02]}>
        <sphereGeometry args={[0.174, 16, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#2c3540" roughness={0.7} />
      </mesh>
      <mesh castShadow position={[0, 0.05, 0]}>
        <capsuleGeometry args={[0.17, 0.25, 6, 12]} />
        <meshStandardMaterial color={color} roughness={0.48} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh
            castShadow
            position={[side * 0.23, 0.04, seated ? -0.12 : 0.01]}
            rotation={[seated ? -0.55 : -0.2, 0, side * 0.22]}
          >
            <capsuleGeometry args={[0.055, 0.24, 4, 8]} />
            <meshStandardMaterial color={color} roughness={0.48} />
          </mesh>
          <mesh
            castShadow
            position={[side * 0.1, -0.28, seated ? -0.12 : 0]}
            rotation={[seated ? -0.7 : 0, 0, 0]}
          >
            <capsuleGeometry args={[0.07, 0.24, 4, 8]} />
            <meshStandardMaterial color="#475569" roughness={0.6} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function Student({
  position,
  index,
  step,
  affected,
  ...motion
}: {
  position: Point;
  index: number;
  step: number;
  affected: boolean;
} & Motion) {
  const group = useRef<Group>(null);
  const idleRef = useRef<Group>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const initialized = useRef(false);
  const playing = useRef(motion.playing);

  useEffect(() => {
    playing.current = motion.playing;
  }, [motion.playing]);

  useEffect(() => {
    if (!group.current) return;
    tween.current?.kill();
    const target = step >= 1 ? position[2] : position[2] + 0.35;
    if (!initialized.current) {
      initialized.current = true;
      group.current.position.z = target;
      return;
    }
    tween.current = gsap.to(group.current.position, {
      z: target,
      duration: motion.reducedMotion ? 0 : 0.75,
      ease: "power2.out",
      delay: motion.reducedMotion ? 0 : index * 0.055,
      paused: !playing.current,
    });
    return () => {
      tween.current?.kill();
    };
  }, [index, step, position, motion.reducedMotion]);

  useEffect(() => {
    if (motion.playing) tween.current?.resume();
    else tween.current?.pause();
  }, [motion.playing]);

  useEffect(() => {
    tween.current?.timeScale(motion.speed);
  }, [motion.speed]);

  useFrame((state) => {
    if (!idleRef.current || !motion.playing || motion.reducedMotion) return;
    const t = state.clock.elapsedTime * motion.speed;
    idleRef.current.position.y = Math.sin(t * 2.1 + index * 0.85) * 0.018;
    idleRef.current.rotation.y = affected
      ? Math.sin(t * 3.4 + index) * 0.14
      : Math.sin(t * 0.9 + index * 0.5) * 0.04;
  });

  return (
    <group
      ref={group}
      position={[position[0], position[1], position[2] + (step >= 1 ? 0 : 0.35)]}
    >
      <group ref={idleRef}>
        <Figure
          color={affected ? "#ea580c" : "#3b82f6"}
          skin={["#e8bc96", "#bf8d69", "#d9a77f", "#a87859"][index % 4]}
          seated
        />
        {affected && (
          <mesh position={[0, 0.68, 0]}>
            <octahedronGeometry args={[0.075, 0]} />
            <meshStandardMaterial
              color="#f97316"
              emissive="#f97316"
              emissiveIntensity={0.65}
            />
          </mesh>
        )}
      </group>
    </group>
  );
}

export function Teacher({
  position,
  substitute,
  present,
  step,
  ...motion
}: {
  position: Point;
  substitute: boolean;
  present: boolean;
  step: number;
} & Motion) {
  const group = useRef<Group>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const playing = useRef(motion.playing);

  useEffect(() => {
    playing.current = motion.playing;
  }, [motion.playing]);

  useEffect(() => {
    if (!group.current || !present) return;
    tween.current?.kill();
    group.current.rotation.y = 0;
    tween.current = gsap.to(group.current.rotation, {
      y: step >= 1 ? -0.22 : 0,
      duration: motion.reducedMotion ? 0 : 0.65,
      ease: "power2.out",
      paused: !playing.current,
    });
    return () => {
      tween.current?.kill();
    };
  }, [step, present, motion.reducedMotion]);

  useEffect(() => {
    if (motion.playing) tween.current?.resume();
    else tween.current?.pause();
  }, [motion.playing]);

  useEffect(() => {
    tween.current?.timeScale(motion.speed);
  }, [motion.speed]);

  useFrame((state) => {
    if (!group.current || !present || !motion.playing || motion.reducedMotion) return;
    const t = state.clock.elapsedTime * motion.speed;
    group.current.position.y = position[1] + Math.sin(t * 2.2) * 0.022;
  });

  if (!present) return null;
  return (
    <group ref={group} position={position}>
      <Figure color={substitute ? "#10b981" : "#475569"} />
      {substitute && (
        <mesh position={[0, -1.08, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.34, 0.44, 32]} />
          <meshStandardMaterial
            color="#10b981"
            emissive="#10b981"
            emissiveIntensity={0.6}
            side={THREE.DoubleSide}
          />
        </mesh>
      )}
    </group>
  );
}

export function PresentationScreen({
  color,
  alert,
  protectedSession,
}: {
  color: string;
  alert?: boolean;
  protectedSession?: boolean;
}) {
  const pulseBar = useRef<Mesh>(null);
  useFrame((state) => {
    if (!pulseBar.current) return;
    const s = 0.88 + Math.sin(state.clock.elapsedTime * 3) * 0.1;
    pulseBar.current.scale.x = s;
  });

  const glow = alert ? "#fb923c" : protectedSession ? "#34d399" : "#38bdf8";

  return (
    <group>
      <mesh castShadow position={[0, 2.2, -3.18]}>
        <boxGeometry args={[4.15, 1.98, 0.12]} />
        <meshStandardMaterial color="#e2e8f0" roughness={0.35} metalness={0.25} />
      </mesh>
      <mesh position={[0, 2.2, -3.1]}>
        <boxGeometry args={[3.84, 1.68, 0.025]} />
        <meshStandardMaterial
          color={color}
          emissive={glow}
          emissiveIntensity={0.18}
          roughness={0.25}
        />
      </mesh>
      <mesh ref={pulseBar} position={[-0.6, 2.52, -3.07]}>
        <boxGeometry args={[1.75, 0.12, 0.02]} />
        <meshStandardMaterial color="#ffffff" emissive="#ffffff" emissiveIntensity={0.35} />
      </mesh>
      {[2.22, 1.95, 1.68].map((y, idx) => (
        <mesh key={y} position={[-0.35 + idx * 0.12, y, -3.07]}>
          <boxGeometry args={[2.2 - idx * 0.35, 0.055, 0.02]} />
          <meshStandardMaterial color="#ffffff" transparent opacity={0.9} />
        </mesh>
      ))}
    </group>
  );
}

export function EvidenceBoard({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <group position={[3.08, 1.45, -3.02]}>
      <mesh castShadow>
        <boxGeometry args={[1.3, 1.52, 0.08]} />
        <meshStandardMaterial color="#ffffff" roughness={0.3} />
      </mesh>
      {[0.38, -0.18].map((y) => (
        <group key={y} position={[0, y, 0.06]}>
          <mesh position={[-0.38, 0, 0]}>
            <boxGeometry args={[0.16, 0.16, 0.02]} />
            <meshStandardMaterial
              color="#10b981"
              emissive="#10b981"
              emissiveIntensity={0.4}
            />
          </mesh>
          <mesh position={[0.12, 0.04, 0]}>
            <boxGeometry args={[0.64, 0.045, 0.02]} />
            <meshStandardMaterial color="#60a5fa" />
          </mesh>
          <mesh position={[0.02, -0.08, 0]}>
            <boxGeometry args={[0.44, 0.035, 0.02]} />
            <meshStandardMaterial color="#cbd5e1" />
          </mesh>
        </group>
      ))}
    </group>
  );
}

export function ReportStack({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return (
    <group position={[0, 1.14, -1.9]} rotation={[-0.12, 0, 0]}>
      {[0, 1, 2].map((i) => (
        <mesh key={i} position={[i * 0.03, i * 0.035, -i * 0.025]} castShadow>
          <boxGeometry args={[0.95, 0.035, 0.72]} />
          <meshStandardMaterial color={i === 2 ? "#dbeafe" : "#ffffff"} />
        </mesh>
      ))}
      <mesh position={[0, 0.135, 0.13]}>
        <boxGeometry args={[0.55, 0.015, 0.04]} />
        <meshStandardMaterial
          color="#2563eb"
          emissive="#3b82f6"
          emissiveIntensity={0.4}
        />
      </mesh>
    </group>
  );
}

export function RiskMarker({
  visible,
  warning,
  ...motion
}: {
  visible: boolean;
  warning: boolean;
} & Motion) {
  const group = useRef<Group>(null);
  const crystalRef = useRef<Mesh>(null);
  const ringRef = useRef<Mesh>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const initialized = useRef(false);
  const playing = useRef(motion.playing);

  useEffect(() => {
    playing.current = motion.playing;
  }, [motion.playing]);

  useEffect(() => {
    if (!group.current) return;
    tween.current?.kill();
    const target = visible ? 1 : 0;
    if (!initialized.current) {
      initialized.current = true;
      group.current.scale.setScalar(target);
      return;
    }
    tween.current = gsap.to(group.current.scale, {
      x: target,
      y: target,
      z: target,
      duration: motion.reducedMotion ? 0 : 0.55,
      ease: "back.out(1.5)",
      paused: !playing.current,
    });
    return () => {
      tween.current?.kill();
    };
  }, [visible, motion.reducedMotion]);

  useEffect(() => {
    if (motion.playing) tween.current?.resume();
    else tween.current?.pause();
  }, [motion.playing]);

  useEffect(() => {
    tween.current?.timeScale(motion.speed);
  }, [motion.speed]);

  useFrame((state, delta) => {
    if (!motion.playing || motion.reducedMotion) return;
    if (crystalRef.current) {
      crystalRef.current.rotation.y += delta * motion.speed * (warning ? 2.4 : 1.1);
      crystalRef.current.position.y =
        Math.sin(state.clock.elapsedTime * 3 * motion.speed) * 0.08;
    }
    if (ringRef.current) {
      const cycle = (state.clock.elapsedTime * motion.speed * 0.9) % 1;
      const scale = 0.7 + cycle * 1.45;
      ringRef.current.scale.setScalar(scale);
      const mat = ringRef.current.material as THREE.MeshStandardMaterial;
      mat.opacity = (1 - cycle) * 0.65;
    }
  });

  const color = warning ? "#f97316" : "#10b981";

  return (
    <group ref={group} position={[0, 3.48, -3.05]} scale={0}>
      <mesh ref={crystalRef}>
        <octahedronGeometry args={[0.28, 0]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.65}
          roughness={0.2}
          metalness={0.5}
        />
      </mesh>
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.38, 0.022, 10, 36]} />
        <meshStandardMaterial
          color={color}
          emissive={color}
          emissiveIntensity={0.7}
          transparent
          opacity={0.5}
        />
      </mesh>
    </group>
  );
}

export function MitigationShieldAura({
  active,
  controlCount,
  ...motion
}: {
  active: boolean;
  controlCount: number;
} & Motion) {
  const ringOuter = useRef<Mesh>(null);
  const ringInner = useRef<Mesh>(null);

  const particles = useMemo(() => {
    const count = 48;
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const a = (i / count) * Math.PI * 2;
      const r = 3.2 + (i % 4) * 0.22;
      arr[i * 3] = Math.cos(a) * r;
      arr[i * 3 + 1] = 0.18 + (i % 6) * 0.35;
      arr[i * 3 + 2] = Math.sin(a) * r * 0.78 + 0.4;
    }
    return arr;
  }, []);

  useFrame((state, delta) => {
    if (!active || !motion.playing || motion.reducedMotion) return;
    if (ringOuter.current) {
      ringOuter.current.rotation.z += delta * 0.32 * motion.speed;
    }
    if (ringInner.current) {
      ringInner.current.rotation.z -= delta * 0.48 * motion.speed;
      ringInner.current.position.y =
        0.12 + Math.sin(state.clock.elapsedTime * 2 * motion.speed) * 0.04;
    }
  });

  if (!active || controlCount === 0) return null;

  return (
    <group>
      <mesh
        ref={ringOuter}
        position={[0, 0.05, 0.35]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[3.45, 3.55, 64]} />
        <meshStandardMaterial
          color="#10b981"
          emissive="#10b981"
          emissiveIntensity={0.55}
          transparent
          opacity={0.55}
          side={THREE.DoubleSide}
        />
      </mesh>
      <mesh
        ref={ringInner}
        position={[0, 0.12, -1.95]}
        rotation={[-Math.PI / 2, 0, 0]}
      >
        <ringGeometry args={[0.92, 1.02, 48]} />
        <meshStandardMaterial
          color="#38bdf8"
          emissive="#38bdf8"
          emissiveIntensity={0.6}
          transparent
          opacity={0.65}
          side={THREE.DoubleSide}
        />
      </mesh>
      <points>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles, 3]} />
        </bufferGeometry>
        <pointsMaterial
          size={0.075}
          color="#10b981"
          transparent
          opacity={0.75}
          sizeAttenuation
        />
      </points>
    </group>
  );
}

export function RelationshipLine({
  from,
  to,
  visible,
  ...motion
}: {
  from: Point;
  to: Point;
  visible: boolean;
} & Motion) {
  const line = useRef<Group>(null);
  const pulseDot = useRef<Mesh>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const initialized = useRef(false);
  const playing = useRef(motion.playing);

  useEffect(() => {
    playing.current = motion.playing;
  }, [motion.playing]);

  const dx = to[0] - from[0];
  const dz = to[2] - from[2];
  const length = Math.hypot(dx, dz);

  useEffect(() => {
    if (!line.current) return;
    tween.current?.kill();
    if (!initialized.current) {
      initialized.current = true;
      line.current.scale.z = visible ? 1 : 0;
      return;
    }
    tween.current = gsap.to(line.current.scale, {
      z: visible ? 1 : 0,
      duration: motion.reducedMotion ? 0 : 0.7,
      ease: "power2.out",
      paused: !playing.current,
    });
    return () => {
      tween.current?.kill();
    };
  }, [visible, motion.reducedMotion]);

  useEffect(() => {
    if (motion.playing) tween.current?.resume();
    else tween.current?.pause();
  }, [motion.playing]);

  useEffect(() => {
    tween.current?.timeScale(motion.speed);
  }, [motion.speed]);

  useFrame((state) => {
    if (!pulseDot.current || !visible || !motion.playing || motion.reducedMotion) return;
    const progress = (state.clock.elapsedTime * 0.65 * motion.speed) % 1;
    pulseDot.current.position.z = progress * length;
  });

  return (
    <group position={from} rotation={[0, Math.atan2(dx, dz), 0]}>
      <group ref={line} scale={[1, 1, 0]}>
        <mesh position={[0, 0, length / 2]}>
          <boxGeometry args={[0.04, 0.02, length]} />
          <meshStandardMaterial
            color="#3b82f6"
            emissive="#3b82f6"
            emissiveIntensity={0.35}
          />
        </mesh>
        <mesh position={[0, 0, length]}>
          <sphereGeometry args={[0.075, 10, 8]} />
          <meshStandardMaterial
            color="#2563eb"
            emissive="#3b82f6"
            emissiveIntensity={0.45}
          />
        </mesh>
        <mesh ref={pulseDot} position={[0, 0.02, 0]}>
          <sphereGeometry args={[0.055, 10, 8]} />
          <meshStandardMaterial
            color="#38bdf8"
            emissive="#38bdf8"
            emissiveIntensity={0.9}
          />
        </mesh>
      </group>
    </group>
  );
}

export function SceneLabel({ step }: { step: number }) {
  const label =
    step < 2
      ? "Konteks pelatihan · Kamera Isometrik 3D"
      : step < 4
        ? "Ketidakpastian pengajar · Fokus Podium"
        : step < 6
          ? "Penilaian risiko · Eksposur Kelas"
          : step < 8
            ? "Rencana penanganan · Perisai RTP Aktif"
            : step === 8
              ? "Pemantauan · Verifikasi Evidence"
              : "Pelaporan · Ringkasan Eksekutif";

  return (
    <div
      style={{
        position: "absolute",
        bottom: 16,
        right: 16,
        padding: "6px 12px",
        borderRadius: 999,
        background: "rgba(15, 23, 42, 0.78)",
        backdropFilter: "blur(8px)",
        border: "1px solid rgba(148, 163, 184, 0.28)",
        color: "#f8fafc",
        fontSize: 11,
        fontWeight: 700,
        letterSpacing: "0.02em",
        pointerEvents: "none",
      }}
      aria-hidden="true"
    >
      {label}
    </div>
  );
}
