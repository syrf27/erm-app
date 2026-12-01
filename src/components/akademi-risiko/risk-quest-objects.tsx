"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import type { Group } from "three";

type Point = [number, number, number];
type Motion = { playing: boolean; speed: number; reducedMotion: boolean };

export function Desk({ position }: { position: Point }) {
  return <group position={position}>
    <mesh castShadow receiveShadow position={[0, .7, 0]}><boxGeometry args={[1.12, .07, .58]} /><meshStandardMaterial color="#c9a47e" /></mesh>
    {[-.45, .45].map(x => <mesh key={x} castShadow position={[x, .34, 0]}><boxGeometry args={[.06, .68, .45]} /><meshStandardMaterial color="#a88769" /></mesh>)}
    <mesh castShadow position={[0, .36, .58]}><boxGeometry args={[.44, .08, .42]} /><meshStandardMaterial color="#a9b7c4" /></mesh>
    <mesh castShadow position={[0, .61, .78]}><boxGeometry args={[.44, .5, .07]} /><meshStandardMaterial color="#a9b7c4" /></mesh>
    <mesh position={[0, .745, .04]}><boxGeometry args={[.28, .01, .22]} /><meshStandardMaterial color="#fffdf8" /></mesh>
  </group>;
}

function Figure({ color, skin = "#d5a781", seated = false }: { color: string; skin?: string; seated?: boolean }) {
  return <group rotation={[0, seated ? Math.PI : 0, 0]}>
    <mesh castShadow position={[0, .36, 0]}><sphereGeometry args={[.17, 12, 8]} /><meshStandardMaterial color={skin} /></mesh>
    <mesh castShadow position={[0, .43, -.02]}><sphereGeometry args={[.17, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /><meshStandardMaterial color="#39444e" /></mesh>
    <mesh castShadow position={[0, .05, 0]}><capsuleGeometry args={[.17, .25, 4, 8]} /><meshStandardMaterial color={color} /></mesh>
    {[-1, 1].map(side => <group key={side}>
      <mesh castShadow position={[side * .23, .04, seated ? -.12 : .01]} rotation={[seated ? -.55 : -.2, 0, side * .22]}><capsuleGeometry args={[.055, .24, 4, 6]} /><meshStandardMaterial color={color} /></mesh>
      <mesh castShadow position={[side * .1, -.28, seated ? -.12 : 0]} rotation={[seated ? -.7 : 0, 0, 0]}><capsuleGeometry args={[.07, .24, 4, 6]} /><meshStandardMaterial color="#667789" /></mesh>
    </group>)}
  </group>;
}

export function Student({ position, index, step, affected, ...motion }: { position: Point; index: number; step: number; affected: boolean } & Motion) {
  const group = useRef<Group>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const initialized = useRef(false);
  const playing = useRef(motion.playing);
  useEffect(() => { playing.current = motion.playing; }, [motion.playing]);
  useEffect(() => {
    if (!group.current) return;
    tween.current?.kill();
    const target = step >= 1 ? position[2] : position[2] + .35;
    if (!initialized.current) {
      initialized.current = true;
      group.current.position.z = target;
      return;
    }
    tween.current = gsap.to(group.current.position, { z: target, duration: motion.reducedMotion ? 0 : .75, ease: "power2.out", delay: motion.reducedMotion ? 0 : index * .06, paused: !playing.current });
    return () => { tween.current?.kill(); };
  }, [index, step, position, motion.reducedMotion]);
  useEffect(() => { if (motion.playing) tween.current?.resume(); else tween.current?.pause(); }, [motion.playing]);
  useEffect(() => { tween.current?.timeScale(motion.speed); }, [motion.speed]);
  return <group ref={group} position={[position[0], position[1], position[2] + (step >= 1 ? 0 : .35)]}>
    <Figure color={affected ? "#d38b66" : "#6f9fcb"} skin={["#e8bc96", "#bf8d69", "#d9a77f", "#a87859"][index % 4]} seated />
  </group>;
}

export function Teacher({ position, substitute, present, step, ...motion }: { position: Point; substitute: boolean; present: boolean; step: number } & Motion) {
  const group = useRef<Group>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const playing = useRef(motion.playing);
  useEffect(() => { playing.current = motion.playing; }, [motion.playing]);
  useEffect(() => {
    if (!group.current || !present) return;
    tween.current?.kill();
    group.current.rotation.y = 0;
    tween.current = gsap.to(group.current.rotation, { y: step >= 1 ? -.22 : 0, duration: motion.reducedMotion ? 0 : .65, ease: "power2.out", paused: !playing.current });
    return () => { tween.current?.kill(); };
  }, [step, present, motion.reducedMotion]);
  useEffect(() => { if (motion.playing) tween.current?.resume(); else tween.current?.pause(); }, [motion.playing]);
  useEffect(() => { tween.current?.timeScale(motion.speed); }, [motion.speed]);
  if (!present) return null;
  return <group ref={group} position={position}><Figure color={substitute ? "#7cae99" : "#6d8296"} /></group>;
}

export function PresentationScreen({ color }: { color: string }) {
  return <group>
    <mesh castShadow position={[0, 2.2, -3.18]}><boxGeometry args={[4, 1.9, .12]} /><meshStandardMaterial color="#ecf0f3" /></mesh>
    <mesh position={[0, 2.2, -3.1]}><boxGeometry args={[3.72, 1.62, .025]} /><meshStandardMaterial color={color} /></mesh>
    <mesh position={[-.6, 2.48, -3.07]}><boxGeometry args={[1.7, .12, .02]} /><meshStandardMaterial color="#ffffff" /></mesh>
    {[2.2, 1.94].map(y => <mesh key={y} position={[-.35, y, -3.07]}><boxGeometry args={[2.2, .05, .02]} /><meshStandardMaterial color="#ffffff" /></mesh>)}
  </group>;
}

export function EvidenceBoard({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <group position={[3.08, 1.45, -3.02]}>
    <mesh castShadow><boxGeometry args={[1.25, 1.48, .08]} /><meshStandardMaterial color="#ffffff" /></mesh>
    {[.38, -.18].map(y => <group key={y} position={[0, y, .06]}>
      <mesh position={[-.37, 0, 0]}><boxGeometry args={[.15, .15, .02]} /><meshStandardMaterial color="#82b99e" /></mesh>
      <mesh position={[.12, .04, 0]}><boxGeometry args={[.64, .04, .02]} /><meshStandardMaterial color="#9bb9d0" /></mesh>
      <mesh position={[.02, -.08, 0]}><boxGeometry args={[.44, .035, .02]} /><meshStandardMaterial color="#c6d5df" /></mesh>
    </group>)}
  </group>;
}

export function ReportStack({ visible }: { visible: boolean }) {
  if (!visible) return null;
  return <group position={[0, 1.14, -1.9]} rotation={[-.12, 0, 0]}>
    {[0, 1, 2].map(i => <mesh key={i} position={[i * .03, i * .035, -i * .025]}><boxGeometry args={[.95, .035, .72]} /><meshStandardMaterial color={i === 2 ? "#edf5fb" : "#ffffff"} /></mesh>)}
    <mesh position={[0, .135, .13]}><boxGeometry args={[.55, .01, .035]} /><meshStandardMaterial color="#6c9bc0" /></mesh>
  </group>;
}

export function RiskMarker({ visible, warning, ...motion }: { visible: boolean; warning: boolean } & Motion) {
  const group = useRef<Group>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const initialized = useRef(false);
  const playing = useRef(motion.playing);
  useEffect(() => { playing.current = motion.playing; }, [motion.playing]);
  useEffect(() => {
    if (!group.current) return;
    tween.current?.kill();
    const target = visible ? 1 : 0;
    if (!initialized.current) {
      initialized.current = true;
      group.current.scale.setScalar(target);
      return;
    }
    tween.current = gsap.to(group.current.scale, { x: target, y: target, z: target, duration: motion.reducedMotion ? 0 : .55, ease: "back.out(1.5)", paused: !playing.current });
    return () => { tween.current?.kill(); };
  }, [visible, motion.reducedMotion]);
  useEffect(() => { if (motion.playing) tween.current?.resume(); else tween.current?.pause(); }, [motion.playing]);
  useEffect(() => { tween.current?.timeScale(motion.speed); }, [motion.speed]);
  return <group ref={group} position={[0, 3.48, -3.05]} scale={0}>
    <mesh><octahedronGeometry args={[.25]} /><meshStandardMaterial color={warning ? "#df8566" : "#7cb3d9"} /></mesh>
  </group>;
}

export function RelationshipLine({ from, to, visible, ...motion }: { from: Point; to: Point; visible: boolean } & Motion) {
  const line = useRef<Group>(null);
  const tween = useRef<gsap.core.Tween | null>(null);
  const initialized = useRef(false);
  const playing = useRef(motion.playing);
  useEffect(() => { playing.current = motion.playing; }, [motion.playing]);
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
    tween.current = gsap.to(line.current.scale, { z: visible ? 1 : 0, duration: motion.reducedMotion ? 0 : .7, ease: "power2.out", paused: !playing.current });
    return () => { tween.current?.kill(); };
  }, [visible, motion.reducedMotion]);
  useEffect(() => { if (motion.playing) tween.current?.resume(); else tween.current?.pause(); }, [motion.playing]);
  useEffect(() => { tween.current?.timeScale(motion.speed); }, [motion.speed]);
  return <group position={from} rotation={[0, Math.atan2(dx, dz), 0]}>
    <group ref={line} scale={[1, 1, 0]}>
      <mesh position={[0, 0, length / 2]}><boxGeometry args={[.035, .018, length]} /><meshStandardMaterial color="#5d99ca" /></mesh>
      <mesh position={[0, 0, length]}><sphereGeometry args={[.07, 8, 6]} /><meshStandardMaterial color="#5d99ca" /></mesh>
    </group>
  </group>;
}

export function SceneLabel({ step }: { step: number }) {
  const label = step < 2 ? "Konteks pelatihan" : step < 4 ? "Ketidakpastian pengajar" : step < 6 ? "Penilaian risiko" : step < 8 ? "Rencana penanganan" : step === 8 ? "Pemantauan" : "Pelaporan";
  return <div style={{ position: "absolute", bottom: 18, right: 18, padding: "5px 10px", borderRadius: 6, background: "#f8fafce6", color: "#435369", fontSize: 12, fontWeight: 600, pointerEvents: "none" }} aria-hidden="true">{label}</div>;
}
