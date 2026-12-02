const WAVE_POINTS = 96;

export function buildVoiceWavePath(radius: number, time: number, energy: number, ring: number): string {
  const amplitude = 1.4 + Math.max(0, Math.min(1, energy)) * 8;
  const points: string[] = [];

  for (let index = 0; index < WAVE_POINTS; index++) {
    const angle = (index / WAVE_POINTS) * Math.PI * 2;
    const ripple =
      Math.sin(angle * 3 + time * 1.35 + ring * 0.8) * 0.62 +
      Math.sin(angle * 5 - time * 1.9 + ring * 1.1) * 0.32 +
      Math.sin(angle * 8 + time * 0.75 + ring * 0.4) * 0.16;
    const distance = radius + ripple * amplitude;
    const x = 150 + Math.cos(angle) * distance;
    const y = 150 + Math.sin(angle) * distance;
    points.push(`${index === 0 ? "M" : "L"} ${x.toFixed(2)} ${y.toFixed(2)}`);
  }

  return `${points.join(" ")} Z`;
}
