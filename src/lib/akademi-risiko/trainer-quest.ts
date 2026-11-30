import { bpsRiskLevel, bpsRiskScore } from "./bps-risk-matrix";

export type TrainerControlId = "confirmation" | "substitute" | "facilitator" | "schedule";
export type TrainerQuestState = {
  step: number;
  goalSelected: boolean;
  incidentTriggered: boolean;
  likelihood: number;
  impact: number;
  selectedControls: TrainerControlId[];
  simulationRun: boolean;
  comparing: boolean;
  playing: boolean;
  speed: 0.5 | 1 | 2;
  budget: number;
};

export type TrainerQuestAction =
  | { type: "SELECT_GOAL" }
  | { type: "TRIGGER_INCIDENT" }
  | { type: "RATE"; field: "likelihood" | "impact"; value: number }
  | { type: "TOGGLE_CONTROL"; id: TrainerControlId }
  | { type: "RUN_SIMULATION" }
  | { type: "COMPARE" }
  | { type: "STEP"; step: number }
  | { type: "PLAY"; value: boolean }
  | { type: "SPEED"; value: 0.5 | 1 | 2 }
  | { type: "RESET" }
  | { type: "RESTORE"; value: Partial<TrainerQuestState> };

export const trainerControls: Record<TrainerControlId, {
  label: string;
  description: string;
  cost: number;
  likelihoodReduction: number;
  impactReduction: number;
}> = {
  confirmation: {
    label: "Konfirmasi pengajar H-3",
    description: "Mendeteksi kendala lebih awal sebelum hari pelatihan.",
    cost: 10,
    likelihoodReduction: 1,
    impactReduction: 0,
  },
  substitute: {
    label: "Pengajar cadangan",
    description: "Menjaga sesi tetap berlangsung ketika pengajar utama berhalangan.",
    cost: 35,
    likelihoodReduction: 0,
    impactReduction: 2,
  },
  facilitator: {
    label: "Fasilitator menguasai materi",
    description: "Memungkinkan sesi pengantar berjalan sambil menunggu keputusan lanjutan.",
    cost: 20,
    likelihoodReduction: 0,
    impactReduction: 1,
  },
  schedule: {
    label: "Slot jadwal cadangan",
    description: "Menyediakan waktu pengganti tanpa mengubah keseluruhan program.",
    cost: 15,
    likelihoodReduction: 0,
    impactReduction: 1,
  },
};

export const trainerControlOrder: TrainerControlId[] = [
  "confirmation",
  "substitute",
  "facilitator",
  "schedule",
];

export const initialTrainerQuest = (): TrainerQuestState => ({
  step: 0,
  goalSelected: false,
  incidentTriggered: false,
  likelihood: 0,
  impact: 0,
  selectedControls: [],
  simulationRun: false,
  comparing: false,
  playing: true,
  speed: 1,
  budget: 60,
});

export function trainerControlCost(state: TrainerQuestState) {
  return state.selectedControls.reduce((total, id) => total + trainerControls[id].cost, 0);
}

export function calculateTrainerOutcome(state: TrainerQuestState) {
  const likelihood = state.likelihood || 4;
  const impact = state.impact || 4;
  const mitigated = state.simulationRun;
  const likelihoodReduction = mitigated
    ? state.selectedControls.reduce((total, id) => total + trainerControls[id].likelihoodReduction, 0)
    : 0;
  const impactReduction = mitigated
    ? state.selectedControls.reduce((total, id) => total + trainerControls[id].impactReduction, 0)
    : 0;
  const residualLikelihood = Math.max(1, likelihood - likelihoodReduction);
  const residualImpact = Math.max(1, impact - impactReduction);
  const hasSubstitute = mitigated && state.selectedControls.includes("substitute");
  const hasFacilitator = mitigated && state.selectedControls.includes("facilitator");
  const hasSchedule = mitigated && state.selectedControls.includes("schedule");
  const hasConfirmation = mitigated && state.selectedControls.includes("confirmation");
  const delayMinutes = !state.incidentTriggered
    ? 0
    : hasSubstitute
      ? 5
      : hasFacilitator
        ? 25
        : hasSchedule
          ? 90
          : 240;
  const affectedParticipants = !state.incidentTriggered
    ? 0
    : hasSubstitute
      ? 0
      : hasFacilitator
        ? 8
        : hasSchedule
          ? 18
          : 40;

  return {
    inherentScore: bpsRiskScore(likelihood, impact),
    inherentLevel: bpsRiskLevel(bpsRiskScore(likelihood, impact)),
    residualScore: bpsRiskScore(residualLikelihood, residualImpact),
    residualLevel: bpsRiskLevel(bpsRiskScore(residualLikelihood, residualImpact)),
    residualLikelihood,
    residualImpact,
    delayMinutes,
    affectedParticipants,
    detection: hasConfirmation ? "H-3" : "Hari H",
    continuity: hasSubstitute ? "Berjalan sesuai jadwal" : hasFacilitator ? "Berjalan terbatas" : hasSchedule ? "Dijadwalkan ulang" : "Terhenti",
    usedBudget: trainerControlCost(state),
  };
}

export function canAdvanceTrainerQuest(state: TrainerQuestState) {
  if (state.step === 0) return state.goalSelected;
  if (state.step === 1 || state.step === 2) return state.incidentTriggered;
  if (state.step === 3) return state.likelihood > 0 && state.impact > 0;
  if (state.step === 4) return state.selectedControls.length > 0;
  if (state.step === 5) return state.simulationRun;
  return true;
}

export function trainerQuestReducer(state: TrainerQuestState, action: TrainerQuestAction): TrainerQuestState {
  switch (action.type) {
    case "SELECT_GOAL":
      return { ...state, goalSelected: true };
    case "TRIGGER_INCIDENT":
      return { ...state, incidentTriggered: true, playing: true };
    case "RATE":
      return { ...state, [action.field]: Math.max(1, Math.min(5, action.value)) };
    case "TOGGLE_CONTROL": {
      const next = state.selectedControls.includes(action.id)
        ? state.selectedControls.filter((id) => id !== action.id)
        : [...state.selectedControls, action.id];
      const cost = next.reduce((total, id) => total + trainerControls[id].cost, 0);
      return cost <= state.budget
        ? { ...state, selectedControls: next, simulationRun: false, comparing: false }
        : state;
    }
    case "RUN_SIMULATION":
      return state.selectedControls.length
        ? { ...state, simulationRun: true, playing: true }
        : state;
    case "COMPARE":
      return { ...state, comparing: !state.comparing };
    case "STEP":
      return { ...state, step: Math.max(0, Math.min(6, action.step)), playing: true };
    case "PLAY":
      return { ...state, playing: action.value };
    case "SPEED":
      return { ...state, speed: action.value };
    case "RESET":
      return initialTrainerQuest();
    case "RESTORE": {
      const value = action.value;
      const selected = Array.isArray(value.selectedControls)
        ? value.selectedControls.filter((id): id is TrainerControlId => typeof id === "string" && id in trainerControls)
        : [];
      const safeSelected = selected.reduce((total, id) => total + trainerControls[id].cost, 0) <= 60 ? selected : [];
      return {
        ...initialTrainerQuest(),
        step: Number.isInteger(value.step) ? Math.max(0, Math.min(6, value.step!)) : 0,
        goalSelected: Boolean(value.goalSelected),
        incidentTriggered: Boolean(value.incidentTriggered),
        likelihood: Number.isInteger(value.likelihood) ? Math.max(0, Math.min(5, value.likelihood!)) : 0,
        impact: Number.isInteger(value.impact) ? Math.max(0, Math.min(5, value.impact!)) : 0,
        selectedControls: safeSelected,
        simulationRun: Boolean(value.simulationRun) && safeSelected.length > 0,
        comparing: Boolean(value.comparing),
        playing: false,
        speed: value.speed === 0.5 || value.speed === 2 ? value.speed : 1,
      };
    }
  }
}
