import assert from "node:assert/strict";
import test from "node:test";
import { buildVoiceWavePath } from "./voice-wave";

test("voice rings remain closed and inside the SVG viewbox at full input level", () => {
  for (const radius of [116, 125, 134]) {
    const path = buildVoiceWavePath(radius, 2.5, 1, 2);
    assert.match(path, /^M /);
    assert.match(path, / Z$/);
    assert.equal((path.match(/ L /g) ?? []).length, 95);
    const values = [...path.matchAll(/[ML] ([\d.]+) ([\d.]+)/g)].flatMap((match) => [Number(match[1]), Number(match[2])]);
    assert.ok(values.every((value) => Number.isFinite(value) && value > 0 && value < 300));
  }
});
