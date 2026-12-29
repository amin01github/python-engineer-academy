import { getDb } from "./db";
import { WORLDS, findModuleBySlug } from "@/data/curriculum-worlds";
import { DATA_LABS } from "@/data/labs";
import { PROJECTS } from "@/data/projects";

export interface GateStatus {
  unlocked: boolean;
  reason: string;
  requiredSlug?: string;
  requiredTitle?: string;
}

export function getPassedLessonSet(userId: string): Set<string> {
  const rows = getDb()
    .prepare("SELECT lesson_slug FROM lesson_progress WHERE user_id = ? AND boss_passed = 1")
    .all(userId) as { lesson_slug: string }[];
  return new Set(rows.map((r) => r.lesson_slug));
}

export function getPassedLabSet(userId: string): Set<string> {
  const rows = getDb()
    .prepare("SELECT lab_slug FROM lab_progress WHERE user_id = ? AND passed = 1")
    .all(userId) as { lab_slug: string }[];
  return new Set(rows.map((r) => r.lab_slug));
}

export function getPassedProjectSet(userId: string): Set<string> {
  const rows = getDb()
    .prepare("SELECT project_slug FROM project_submissions WHERE user_id = ? AND passed = 1")
    .all(userId) as { project_slug: string }[];
  return new Set(rows.map((r) => r.project_slug));
}

/**
 * Strict world-by-world gating:
 * World 1 is open. World N requires 100% of modules in World N-1 to pass their Boss Test.
 */
export function checkWorldGate(worldSlug: string, passedLessons: Set<string>): GateStatus {
  const worldIdx = WORLDS.findIndex((w) => w.slug === worldSlug);
  if (worldIdx <= 0) return { unlocked: true, reason: "" };

  const prevWorld = WORLDS[worldIdx - 1];
  const prevMastered = prevWorld.modules.filter((m) => passedLessons.has(m.slug)).length;
  const required = prevWorld.modules.length;
  if (prevMastered < required) {
    const firstMissing = prevWorld.modules.find((m) => !passedLessons.has(m.slug));
    return {
      unlocked: false,
      reason: `Complete all ${required} modules in ${prevWorld.shortTitle} (${prevMastered}/${required}) to unlock this World.`,
      requiredSlug: firstMissing?.slug,
      requiredTitle: firstMissing?.title,
    };
  }
  return { unlocked: true, reason: "" };
}

/**
 * Strict stage-by-stage module gating:
 * Module M in World W requires:
 *  1. World W is unlocked (100% of World W-1 completed), AND
 *  2. Previous module (M-1) in World W has boss_passed = 1.
 */
export function checkModuleGate(moduleSlug: string, passedLessons: Set<string>): GateStatus {
  const found = findModuleBySlug(moduleSlug);
  if (!found) return { unlocked: false, reason: "Module not found." };

  const { world, module: mod } = found;
  const worldGate = checkWorldGate(world.slug, passedLessons);
  if (!worldGate.unlocked) return worldGate;

  const idx = world.modules.findIndex((m) => m.slug === mod.slug);
  if (idx > 0) {
    const prevMod = world.modules[idx - 1];
    if (!passedLessons.has(prevMod.slug)) {
      return {
        unlocked: false,
        reason: `Complete the previous stage "${prevMod.title}" (pass its Boss Test) before opening this module.`,
        requiredSlug: prevMod.slug,
        requiredTitle: prevMod.title,
      };
    }
  }
  return { unlocked: true, reason: "" };
}

/**
 * Strict sequential Lab gating:
 * Lab 1 is open. Lab N requires Lab N-1 passed = 1.
 */
export function checkLabGate(labSlug: string, passedLabs: Set<string>): GateStatus {
  const idx = DATA_LABS.findIndex((l) => l.slug === labSlug);
  if (idx < 0) return { unlocked: false, reason: "Lab not found." };
  if (idx === 0) return { unlocked: true, reason: "" };
  const prev = DATA_LABS[idx - 1];
  if (!passedLabs.has(prev.slug)) {
    return {
      unlocked: false,
      reason: `Complete ${prev.title} first to unlock this lab.`,
      requiredSlug: prev.slug,
      requiredTitle: prev.title,
    };
  }
  return { unlocked: true, reason: "" };
}

/**
 * Strict sequential Project gating:
 * Project 1 is open. Project N requires Project N-1 passed = 1.
 */
export function checkProjectGate(projectSlug: string, passedProjects: Set<string>): GateStatus {
  const idx = PROJECTS.findIndex((p) => p.slug === projectSlug);
  if (idx < 0) return { unlocked: false, reason: "Project not found." };
  if (idx === 0) return { unlocked: true, reason: "" };
  const prev = PROJECTS[idx - 1];
  if (!passedProjects.has(prev.slug)) {
    return {
      unlocked: false,
      reason: `Complete "${prev.title}" first to unlock this project.`,
      requiredSlug: prev.slug,
      requiredTitle: prev.title,
    };
  }
  return { unlocked: true, reason: "" };
}

/**
 * Exact 10-step sequential lesson progression inside a module.
 */
export const LESSON_STEP_ORDER = [
  "story",
  "understand",
  "visualize",
  "code",
  "experiment",
  "challenge",
  "debug",
  "interview",
  "explain",
  "boss",
] as const;

export function isLessonStepUnlocked(
  stepId: string,
  progress: {
    completedSteps: string[];
    easyPassed: boolean;
    mediumPassed: boolean;
    hardPassed: boolean;
    debugPassed: boolean;
    explainScore: number;
    bossPassed: boolean;
  }
): boolean {
  const idx = LESSON_STEP_ORDER.indexOf(stepId as (typeof LESSON_STEP_ORDER)[number]);
  if (idx <= 0) return true; // Step 1 ("story") is always open in an unlocked module
  const done = new Set(progress.completedSteps);

  for (let i = 0; i < idx; i++) {
    const prev = LESSON_STEP_ORDER[i];
    if (prev === "challenge") {
      if (!(progress.easyPassed && progress.mediumPassed && progress.hardPassed)) return false;
    } else if (prev === "debug") {
      if (!progress.debugPassed) return false;
    } else if (prev === "explain") {
      if (progress.explainScore < 55 && !done.has("explain")) return false;
    } else if (prev === "boss") {
      if (!progress.bossPassed) return false;
    } else {
      if (!done.has(prev)) return false;
    }
  }
  return true;
}
