import { periodEnd, periodStart, stateName, totalMonths, type BoardStatus, type Profile } from "../profile";
import { holds, sameSpecialty } from "./text";
import type { GateResult, GateStatus, Job } from "./types";

// Choices Mohannad approved on PR 3 (option A each time): the board gate counts only boards in the
// job's specialty and treats a resident by their finish date; subspecialty names match when the
// physician's name contains the job's name as whole words; ECFMG plays no part in the visa gate.
//
// The gates (D-012, D-020): each is passed, partial (a gap the physician can fix, flat -10 points)
// or blocked (a dead end). Employment type is passed or blocked only.

function place(code: string): string {
  return stateName(code) ?? code;
}

function worst(a: GateStatus, b: GateStatus): GateStatus {
  const order: GateStatus[] = ["passed", "partial", "blocked"];
  return order[Math.max(order.indexOf(a), order.indexOf(b))];
}

function gate(gateId: GateResult["gate"], result: GateStatus, line: string): GateResult {
  return { gate: gateId, result, line };
}

export function specialtyGate(profile: Profile, job: Job): GateResult {
  const mine = profile.clinical.primarySpecialty.value ?? "";
  if (sameSpecialty(mine, job.specialty)) {
    return gate("specialty", "passed", `Your specialty, ${mine}, is what this job needs.`);
  }
  return gate("specialty", "blocked", `This job is in ${job.specialty}; your specialty is ${mine || "not set"}.`);
}

export function licenceGate(profile: Profile, job: Job): GateResult {
  if (job.requiredLicenses.length === 0) return gate("licence", "passed", "This job asks for no particular licence.");
  const held = profile.eligibility.licences.items.map((i) => i.value).filter((l) => l != null);
  const couldGet = (profile.eligibility.licencesICouldGet.value ?? []).map((s) => s.toUpperCase());
  let result: GateStatus = "passed";
  let line = "";
  for (const code of job.requiredLicenses) {
    const name = place(code);
    const licence = held.find((l) => l.state.toUpperCase() === code.toUpperCase());
    let r: GateStatus;
    let text: string;
    if (licence?.status === "active") {
      r = "passed";
      text = `You hold an active ${name} licence.`;
    } else if (job.licenceAcceptance === "eligible_to_obtain" && (licence || couldGet.includes(code.toUpperCase()))) {
      r = "passed";
      text = `This job accepts eligibility to obtain ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name} licence, and you could get one.`;
    } else if (licence) {
      r = "partial";
      text = `Your ${name} licence is still pending. This job asks for an active one.`;
    } else if (couldGet.includes(code.toUpperCase())) {
      r = "partial";
      text = `You could get ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name} licence, but this job asks for an active one.`;
    } else {
      r = "blocked";
      text = `You don't have ${/^[AEIOU]/.test(name) ? "an" : "a"} ${name} licence. Add ${name} under licences you could get to see this job.`;
    }
    if (worst(result, r) !== result || line === "") {
      result = worst(result, r);
      line = text;
    }
  }
  return gate("licence", result, line);
}

export function visaGate(profile: Profile, job: Job): GateResult {
  const auth = profile.eligibility.workAuthorisation.value;
  const s = job.visaSponsorship;
  switch (auth) {
    case "citizen_or_green_card":
      return gate("visa", "passed", "You can work in the US without sponsorship.");
    case "tn":
      return s.tn
        ? gate("visa", "passed", "This job sponsors TN status.")
        : gate("visa", "blocked", "You work under TN status, and this job doesn't sponsor TN.");
    case "needs_h1b":
      return s.h1b
        ? gate("visa", "passed", "This job sponsors an H-1B visa.")
        : gate("visa", "blocked", "You need an H-1B visa, and this job doesn't sponsor one.");
    case "needs_j1_waiver":
      return s.j1Waiver
        ? gate("visa", "passed", "This job sponsors a J-1 waiver.")
        : gate("visa", "blocked", "You need a J-1 waiver, and this job doesn't sponsor one.");
    default:
      return gate("visa", "blocked", "This job doesn't sponsor the work authorisation you need.");
  }
}

const BOARD_RANK: Record<BoardStatus, number> = { certified: 4, eligible_exam_pending: 3, eligible: 2, in_training: 1 };

/** Best status among the boards in the job's specialty; a resident counts as in training. */
function boardStatus(profile: Profile, job: Job): BoardStatus | null {
  const inTraining = profile.training.inTraining.value;
  let best: BoardStatus | null = null;
  for (const item of profile.clinical.boards.items) {
    const b = item.value;
    if (!b || !sameSpecialty(b.specialty, job.specialty)) continue;
    if (!best || BOARD_RANK[b.status] > BOARD_RANK[best]) best = b.status;
  }
  if (inTraining?.inTraining && (best === null || best === "in_training")) return "in_training";
  return best;
}

/** A resident who finishes on or before their earliest start date can take a job for board-eligible graduates. */
function finishesBeforeStart(profile: Profile): boolean {
  const finish = profile.training.inTraining.value?.expectedFinish ?? profile.training.residency.value?.end ?? null;
  const start = profile.preferences.earliestStartDate.value;
  if (!finish || !start) return false;
  return periodEnd(finish).getTime() <= periodStart(start).getTime();
}

export function boardGate(profile: Profile, job: Job): GateResult {
  const status = boardStatus(profile, job);
  const preferred = job.boardRequirementLevel === "preferred";

  if (job.boardRequirement === "certified") {
    if (status === "certified") return gate("board", "passed", "You are board certified, as this job asks.");
    if (preferred) {
      return gate("board", "partial", "Board certification is preferred for this job, and you aren't certified yet.");
    }
    if (status === "eligible_exam_pending") {
      return gate("board", "partial", "This job requires board certification, and your exam result is still pending.");
    }
    if (status === "eligible") {
      return gate("board", "blocked", "This job requires board certification. You haven't taken the exam yet.");
    }
    if (status === "in_training") {
      return gate("board", "blocked", "This job requires board certification, which you can't have before you finish training.");
    }
    return gate("board", "blocked", "This job requires board certification, and you don't have it.");
  }

  // The job takes board-eligible physicians.
  if (status === "certified" || status === "eligible_exam_pending" || status === "eligible") {
    return gate("board", "passed", "You are board certified or board eligible, as this job asks.");
  }
  if (status === "in_training") {
    return finishesBeforeStart(profile)
      ? gate("board", "passed", "You finish your residency before your start date, so you'll be board eligible.")
      : gate("board", "partial", "You finish your residency after your earliest start date.");
  }
  return preferred
    ? gate("board", "partial", "This job prefers board-eligible physicians, and you aren't yet.")
    : gate("board", "blocked", "This job requires you to be board eligible, and you aren't yet.");
}

export function requiredYearsGate(profile: Profile, job: Job): GateResult {
  const years = profile.experience.yearsInPractice;
  const months = years ? totalMonths(years) : 0;
  const min = job.minYearsExperience;
  if (min <= 0) return gate("requiredYears", "passed", "This job has no minimum years.");
  if (months >= min * 12) return gate("requiredYears", "passed", `You meet the ${min}-year minimum.`);
  if (job.minYearsLevel === "preferred") {
    return gate("requiredYears", "passed", `This job prefers at least ${min} year${min === 1 ? "" : "s"} of experience, but doesn't require it.`);
  }
  return gate("requiredYears", "blocked", `This job requires at least ${min} year${min === 1 ? "" : "s"} of experience.`);
}

export function subspecialtyGate(profile: Profile, job: Job): GateResult {
  const id = "subspecialtyBoardOrFellowship" as const;
  const needBoard = job.requiresSubspecialtyBoard;
  const needFellowship = job.requiresFellowship;
  if (!needBoard && !needFellowship) return gate(id, "passed", "This job needs no subspecialty board or fellowship.");
  if (needFellowship) {
    const has = (profile.training.fellowships.value ?? []).some((f) => holds(f.specialty, needFellowship));
    if (!has) return gate(id, "blocked", `This job requires ${needFellowship.toLowerCase()} fellowship training, which you don't have.`);
  }
  if (needBoard) {
    const has = profile.clinical.boards.items.some((i) => i.value?.status === "certified" && holds(i.value.specialty, needBoard));
    if (!has) return gate(id, "blocked", `This job requires board certification in ${needBoard.toLowerCase()}, which you don't have.`);
  }
  return gate(id, "passed", "You have the subspecialty board or fellowship this job requires.");
}

const TYPE_NAMES = { full_time: "full-time", locum_tenens: "locum", part_time: "part-time" } as const;

export function employmentGate(profile: Profile, job: Job): GateResult {
  const types = profile.preferences.employmentTypes.value ?? [];
  if (types.includes("open_to_any") || types.includes(job.employmentType)) {
    return gate("employmentType", "passed", `This is a ${TYPE_NAMES[job.employmentType]} job, which you're open to.`);
  }
  const wanted = types.map((t) => (t === "open_to_any" ? "any" : TYPE_NAMES[t]));
  return gate(
    "employmentType",
    "blocked",
    `You said ${wanted.join(" or ") || "no type"} only; this is a ${TYPE_NAMES[job.employmentType]} role.`,
  );
}

/** All seven gates, in the order the job card lists them. */
export function runGates(profile: Profile, job: Job): GateResult[] {
  return [
    licenceGate(profile, job),
    visaGate(profile, job),
    boardGate(profile, job),
    requiredYearsGate(profile, job),
    specialtyGate(profile, job),
    subspecialtyGate(profile, job),
    employmentGate(profile, job),
  ];
}
