import test from "node:test";
import assert from "node:assert/strict";
import {
  calculateTrainerOutcome,
  canAdvanceTrainerQuest,
  initialTrainerQuest,
  trainerControlCost,
  trainerGoals,
  trainerQuestReducer,
} from "./trainer-quest";

test("trainer quest blocks progress until the required interaction is complete", () => {
  let state = initialTrainerQuest();
  assert.equal(canAdvanceTrainerQuest(state), false);
  state = trainerQuestReducer(state, { type: "SELECT_GOAL", goal: "competency" });
  assert.equal(canAdvanceTrainerQuest(state), true);
  state = trainerQuestReducer(state, { type: "STEP", step: 4 });
  assert.equal(canAdvanceTrainerQuest(state), false);
  state = trainerQuestReducer(state, { type: "RATE", field: "likelihood", value: 4 });
  state = trainerQuestReducer(state, { type: "RATE", field: "impact", value: 4 });
  assert.equal(canAdvanceTrainerQuest(state), true);
});

test("the quest exposes only the two official Pusdiklat objectives", () => {
  assert.deepEqual(Object.keys(trainerGoals), ["competency", "management"]);
  assert.equal(
    trainerGoals.competency.title,
    "Terwujudnya Pengembangan Kompetensi Aparatur, Kebijakan, dan Inovasi Pembelajaran"
  );
  assert.equal(
    trainerGoals.management.title,
    "Terwujudnya Dukungan Manajemen pada Pusat Pendidikan dan Pelatihan BPS yang Efektif dan Efisien"
  );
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

test("monitoring and reporting follow a completed treatment simulation", () => {
  let state = {
    ...initialTrainerQuest(),
    step: 8,
    goalSelected: "competency" as const,
    contextMapped: true,
    incidentTriggered: true,
    chainConfirmed: true,
    likelihood: 4,
    impact: 4,
    evaluationConfirmed: true,
    selectedControls: ["confirmation", "substitute"] as const,
    simulationRun: true,
  };
  const monitored = trainerQuestReducer({ ...state, selectedControls: [...state.selectedControls] }, { type: "REVIEW_MONITORING" });
  assert.equal(monitored.monitoringReviewed, true);
  assert.equal(canAdvanceTrainerQuest(monitored), true);
  const reported = trainerQuestReducer(monitored, { type: "GENERATE_REPORT" });
  assert.equal(reported.reportGenerated, true);
});
