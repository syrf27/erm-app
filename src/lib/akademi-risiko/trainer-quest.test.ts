import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTrainerOutcome,
  canAdvanceTrainerQuest,
  initialTrainerQuest,
  trainerControlCost,
  trainerQuestReducer,
} from "./trainer-quest";

test("trainer quest blocks progress until the required interaction is complete", () => {
  let state = initialTrainerQuest();
  assert.equal(canAdvanceTrainerQuest(state), false);
  state = trainerQuestReducer(state, { type: "SELECT_GOAL" });
  assert.equal(canAdvanceTrainerQuest(state), true);
  state = trainerQuestReducer(state, { type: "STEP", step: 3 });
  assert.equal(canAdvanceTrainerQuest(state), false);
  state = trainerQuestReducer(state, { type: "RATE", field: "likelihood", value: 4 });
  state = trainerQuestReducer(state, { type: "RATE", field: "impact", value: 4 });
  assert.equal(canAdvanceTrainerQuest(state), true);
});

test("mitigation selection respects the learning budget", () => {
  let state = initialTrainerQuest();
  state = trainerQuestReducer(state, { type: "TOGGLE_CONTROL", id: "substitute" });
  state = trainerQuestReducer(state, { type: "TOGGLE_CONTROL", id: "facilitator" });
  assert.equal(trainerControlCost(state), 55);
  const rejected = trainerQuestReducer(state, { type: "TOGGLE_CONTROL", id: "confirmation" });
  assert.deepEqual(rejected, state);
});

test("the same controls always produce the same residual outcome", () => {
  let state = {
    ...initialTrainerQuest(),
    incidentTriggered: true,
    likelihood: 4,
    impact: 4,
    selectedControls: ["confirmation", "substitute"] as const,
    simulationRun: true,
  };
  const first = calculateTrainerOutcome({ ...state, selectedControls: [...state.selectedControls] });
  const second = calculateTrainerOutcome({ ...state, selectedControls: [...state.selectedControls] });
  assert.deepEqual(first, second);
  assert.equal(first.inherentScore, 19);
  assert.equal(first.residualScore, 10);
  assert.equal(first.affectedParticipants, 0);
  assert.equal(first.continuity, "Berjalan sesuai jadwal");
});

test("restored progress rejects controls over budget and pauses animation", () => {
  const state = trainerQuestReducer(initialTrainerQuest(), {
    type: "RESTORE",
    value: {
      step: 5,
      selectedControls: ["substitute", "facilitator", "confirmation"],
      simulationRun: true,
      playing: true,
    },
  });
  assert.deepEqual(state.selectedControls, []);
  assert.equal(state.simulationRun, false);
  assert.equal(state.playing, false);
});
