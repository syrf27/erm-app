import { bpsRiskLevel, bpsRiskScore } from "./bps-risk-matrix";

export type TrainerGoalId = "competency" | "management";
export type TrainerControlId = "confirmation" | "substitute" | "facilitator" | "schedule";

export type TrainerQuestState = {
  step: number;
  goalSelected: TrainerGoalId | null;
  contextMapped: boolean;
  incidentTriggered: boolean;
  chainConfirmed: boolean;
  likelihood: number;
  impact: number;
  evaluationConfirmed: boolean;
  selectedControls: TrainerControlId[];
  simulationRun: boolean;
  monitoringReviewed: boolean;
  reportGenerated: boolean;
  comparing: boolean;
  playing: boolean;
  speed: 0.5 | 1 | 2;
  budget: number;
};

export type TrainerQuestAction =
  | { type: "SELECT_GOAL"; goal: TrainerGoalId }
  | { type: "MAP_CONTEXT" }
  | { type: "TRIGGER_INCIDENT" }
  | { type: "CONFIRM_CHAIN" }
  | { type: "RATE"; field: "likelihood" | "impact"; value: number }
  | { type: "CONFIRM_EVALUATION" }
  | { type: "TOGGLE_CONTROL"; id: TrainerControlId }
  | { type: "RUN_SIMULATION" }
  | { type: "REVIEW_MONITORING" }
  | { type: "GENERATE_REPORT" }
  | { type: "COMPARE" }
  | { type: "STEP"; step: number }
  | { type: "PLAY"; value: boolean }
  | { type: "SPEED"; value: 0.5 | 1 | 2 }
  | { type: "RESET" }
  | { type: "RESTORE"; value: Omit<Partial<TrainerQuestState>, "goalSelected"> & { goalSelected?: TrainerGoalId | boolean | null } };

export const trainerGoals: Record<TrainerGoalId, { title: string; shortTitle: string; relevance: string }> = {
  competency: {
    title: "Terwujudnya Pengembangan Kompetensi Aparatur, Kebijakan, dan Inovasi Pembelajaran",
    shortTitle: "Pengembangan kompetensi dan inovasi pembelajaran",
    relevance: "Paling langsung terkait dengan keberlangsungan dan hasil program pelatihan.",
  },
  management: {
    title: "Terwujudnya Dukungan Manajemen pada Pusat Pendidikan dan Pelatihan BPS yang Efektif dan Efisien",
    shortTitle: "Dukungan manajemen yang efektif dan efisien",
    relevance: "Terkait secara tidak langsung melalui kesiapan sumber daya dan pengelolaan kegiatan.",
  },
};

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

export const trainerControlOrder: TrainerControlId[] = ["confirmation", "substitute", "facilitator", "schedule"];
export const TRAINER_QUEST_LAST_STEP = 9;

export const initialTrainerQuest = (): TrainerQuestState => ({
  step: 0,
  goalSelected: null,
  contextMapped: false,
  incidentTriggered: false,
  chainConfirmed: false,
  likelihood: 0,
  impact: 0,
  evaluationConfirmed: false,
  selectedControls: [],
  simulationRun: false,
  monitoringReviewed: false,
  reportGenerated: false,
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
  const likelihoodReduction = mitigated ? state.selectedControls.reduce((total, id) => total + trainerControls[id].likelihoodReduction, 0) : 0;
  const impactReduction = mitigated ? state.selectedControls.reduce((total, id) => total + trainerControls[id].impactReduction, 0) : 0;
  const residualLikelihood = Math.max(1, likelihood - likelihoodReduction);
  const residualImpact = Math.max(1, impact - impactReduction);
  const hasSubstitute = mitigated && state.selectedControls.includes("substitute");
  const hasFacilitator = mitigated && state.selectedControls.includes("facilitator");
  const hasSchedule = mitigated && state.selectedControls.includes("schedule");
  const hasConfirmation = mitigated && state.selectedControls.includes("confirmation");
  const delayMinutes = !state.incidentTriggered ? 0 : hasSubstitute ? 5 : hasFacilitator ? 25 : hasSchedule ? 90 : 240;
  const affectedParticipants = !state.incidentTriggered ? 0 : hasSubstitute ? 0 : hasFacilitator ? 8 : hasSchedule ? 18 : 40;
  const evidenceStatus = !state.simulationRun ? "Belum tersedia" : state.monitoringReviewed ? "2 bukti diverifikasi" : "Menunggu telaah";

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
    evidenceStatus,
    effectiveness: !state.simulationRun ? 0 : Math.max(0, Math.min(100, Math.round(100 - affectedParticipants * 2 - delayMinutes / 3))),
  };
}

export function canAdvanceTrainerQuest(state: TrainerQuestState) {
  if (state.step === 0) return Boolean(state.goalSelected);
  if (state.step === 1) return state.contextMapped;
  if (state.step === 2) return state.incidentTriggered;
  if (state.step === 3) return state.chainConfirmed;
  if (state.step === 4) return state.likelihood > 0 && state.impact > 0;
  if (state.step === 5) return state.evaluationConfirmed;
  if (state.step === 6) return state.selectedControls.length > 0;
  if (state.step === 7) return state.simulationRun;
  if (state.step === 8) return state.monitoringReviewed;
  return true;
}

export function trainerQuestReducer(state: TrainerQuestState, action: TrainerQuestAction): TrainerQuestState {
  switch (action.type) {
    case "SELECT_GOAL": return { ...state, goalSelected: action.goal };
    case "MAP_CONTEXT": return { ...state, contextMapped: true, playing: true };
    case "TRIGGER_INCIDENT": return { ...state, incidentTriggered: true, playing: true };
    case "CONFIRM_CHAIN": return { ...state, chainConfirmed: true };
    case "RATE": return { ...state, [action.field]: Math.max(1, Math.min(5, action.value)), evaluationConfirmed: false };
    case "CONFIRM_EVALUATION": return state.likelihood && state.impact ? { ...state, evaluationConfirmed: true } : state;
    case "TOGGLE_CONTROL": {
      const next = state.selectedControls.includes(action.id) ? state.selectedControls.filter((id) => id !== action.id) : [...state.selectedControls, action.id];
      const cost = next.reduce((total, id) => total + trainerControls[id].cost, 0);
      return cost <= state.budget ? { ...state, selectedControls: next, simulationRun: false, monitoringReviewed: false, reportGenerated: false, comparing: false } : state;
    }
    case "RUN_SIMULATION": return state.selectedControls.length ? { ...state, simulationRun: true, monitoringReviewed: false, reportGenerated: false, playing: true } : state;
    case "REVIEW_MONITORING": return state.simulationRun ? { ...state, monitoringReviewed: true, comparing: true } : state;
    case "GENERATE_REPORT": return state.monitoringReviewed ? { ...state, reportGenerated: true, comparing: true } : state;
    case "COMPARE": return { ...state, comparing: !state.comparing };
    case "STEP": return { ...state, step: Math.max(0, Math.min(TRAINER_QUEST_LAST_STEP, action.step)), playing: true };
    case "PLAY": return { ...state, playing: action.value };
    case "SPEED": return { ...state, speed: action.value };
    case "RESET": return initialTrainerQuest();
    case "RESTORE": {
      const value = action.value;
      const selected = Array.isArray(value.selectedControls) ? value.selectedControls.filter((id): id is TrainerControlId => typeof id === "string" && id in trainerControls) : [];
      const safeSelected = selected.reduce((total, id) => total + trainerControls[id].cost, 0) <= 60 ? selected : [];
      const restoredGoal = value.goalSelected === true ? "competency" : value.goalSelected === "competency" || value.goalSelected === "management" ? value.goalSelected : null;
      const simulationRun = Boolean(value.simulationRun) && safeSelected.length > 0;
      const monitoringReviewed = Boolean(value.monitoringReviewed) && simulationRun;
      return {
        ...initialTrainerQuest(),
        step: Number.isInteger(value.step) ? Math.max(0, Math.min(TRAINER_QUEST_LAST_STEP, value.step!)) : 0,
        goalSelected: restoredGoal,
        contextMapped: Boolean(value.contextMapped),
        incidentTriggered: Boolean(value.incidentTriggered),
        chainConfirmed: Boolean(value.chainConfirmed),
        likelihood: Number.isInteger(value.likelihood) ? Math.max(0, Math.min(5, value.likelihood!)) : 0,
        impact: Number.isInteger(value.impact) ? Math.max(0, Math.min(5, value.impact!)) : 0,
        evaluationConfirmed: Boolean(value.evaluationConfirmed),
        selectedControls: safeSelected,
        simulationRun,
        monitoringReviewed,
        reportGenerated: Boolean(value.reportGenerated) && monitoringReviewed,
        comparing: Boolean(value.comparing),
        playing: false,
        speed: value.speed === 0.5 || value.speed === 2 ? value.speed : 1,
      };
    }
  }
}
