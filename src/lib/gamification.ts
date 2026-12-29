import { exec, newId, query, queryOne } from "./db";
import { AchievementDef } from "./types";
import { levelFromXp, todayIsoDate } from "./utils";

export const ACHIEVEMENTS: AchievementDef[] = [
  { slug: "first-blood", title: "First Execution", description: "Pass your first Python coding challenge or exercise.", icon: "Terminal", rarity: "Common", xpBonus: 50 },
  { slug: "lesson-pioneer", title: "Foundations Forged", description: "Pass your first Boss Test and master a full 10-step lesson.", icon: "Award", rarity: "Common", xpBonus: 100 },
  { slug: "bug-hunter", title: "Pipeline Medic", description: "Debug and fix 3 intentionally broken Python scripts.", icon: "Bug", rarity: "Rare", xpBonus: 150 },
  { slug: "streak-3", title: "Consistency Protocol", description: "Maintain a 3-day active learning streak.", icon: "Flame", rarity: "Rare", xpBonus: 120 },
  { slug: "streak-7", title: "Iron Discipline", description: "Maintain a 7-day active learning streak.", icon: "Zap", rarity: "Epic", xpBonus: 250 },
  { slug: "interview-ready", title: "Bar Raiser", description: "Score 75%+ on 3 Interview Arena questions.", icon: "Mic", rarity: "Rare", xpBonus: 180 },
  { slug: "lab-builder", title: "Data Foundry", description: "Pass a real-world Data Engineering Lab validation suite.", icon: "Database", rarity: "Epic", xpBonus: 200 },
  { slug: "project-shipper", title: "Production Shipper", description: "Complete and pass an end-to-end Portfolio Project.", icon: "Rocket", rarity: "Legendary", xpBonus: 400 },
  { slug: "arena-grinder", title: "Algorithm Gladiator", description: "Solve 5 Coding Arena problems with all test cases green.", icon: "Swords", rarity: "Epic", xpBonus: 250 },
  { slug: "xp-1000", title: "Kilobyte Legend", description: "Earn 1,000 verified XP through real engineering work.", icon: "Trophy", rarity: "Rare", xpBonus: 150 },
];

export interface XpAwardResult {
  awarded: boolean;
  amount: number;
  newXp: number;
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  newAchievements: AchievementDef[];
}

export async function touchStreak(userId: string): Promise<{ currentStreak: number; longestStreak: number }> {
  const today = todayIsoDate();
  const profile = await queryOne<{
    current_streak: number;
    longest_streak: number;
    last_active_date: string | null;
  }>(
    "SELECT current_streak, longest_streak, last_active_date FROM user_profiles WHERE user_id = $1",
    [userId]
  );

  if (!profile) return { currentStreak: 0, longestStreak: 0 };
  if (profile.last_active_date === today) {
    return {
      currentStreak: Number(profile.current_streak),
      longestStreak: Number(profile.longest_streak),
    };
  }

  let nextStreak = 1;
  if (profile.last_active_date) {
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (profile.last_active_date === yesterday) {
      nextStreak = Number(profile.current_streak) + 1;
    }
  }
  const longest = Math.max(Number(profile.longest_streak), nextStreak);
  await exec(
    "UPDATE user_profiles SET current_streak = $1, longest_streak = $2, last_active_date = $3, updated_at = $4 WHERE user_id = $5",
    [nextStreak, longest, today, new Date().toISOString(), userId]
  );

  return { currentStreak: nextStreak, longestStreak: longest };
}

export async function awardXp(
  userId: string,
  sourceType: string,
  sourceId: string,
  amount: number,
  reason: string
): Promise<XpAwardResult> {
  const now = new Date().toISOString();
  const profileBefore = await queryOne<{ xp: number }>(
    "SELECT xp FROM user_profiles WHERE user_id = $1",
    [userId]
  );

  const oldXp = Number(profileBefore?.xp ?? 0);
  const oldLevel = levelFromXp(oldXp).level;

  if (amount <= 0) {
    return {
      awarded: false,
      amount: 0,
      newXp: oldXp,
      oldLevel,
      newLevel: oldLevel,
      leveledUp: false,
      newAchievements: [],
    };
  }

  const changes = await exec(
    `INSERT INTO xp_transactions (id, user_id, source_type, source_id, amount, reason, created_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     ON CONFLICT (user_id, source_type, source_id) DO NOTHING`,
    [newId("xp"), userId, sourceType, sourceId, amount, reason, now]
  );
  const awarded = changes > 0;

  let newXp = oldXp;
  if (awarded) {
    newXp = oldXp + amount;
    const newLevel = levelFromXp(newXp).level;
    const spGain = Math.max(0, newLevel - oldLevel);
    await exec(
      "UPDATE user_profiles SET xp = $1, level = $2, skill_points = skill_points + $3, updated_at = $4 WHERE user_id = $5",
      [newXp, newLevel, spGain, now, userId]
    );
    await touchStreak(userId);
  }

  const newAchievements = await checkAndUnlockAchievements(userId);
  const finalProfile = await queryOne<{ xp: number }>(
    "SELECT xp FROM user_profiles WHERE user_id = $1",
    [userId]
  );
  const finalXp = Number(finalProfile?.xp ?? newXp);
  const finalLevel = levelFromXp(finalXp).level;
  if (finalLevel > oldLevel) {
    await exec("UPDATE user_profiles SET level = $1 WHERE user_id = $2", [finalLevel, userId]);
  }

  return {
    awarded,
    amount: awarded ? amount : 0,
    newXp: finalXp,
    oldLevel,
    newLevel: finalLevel,
    leveledUp: finalLevel > oldLevel,
    newAchievements,
  };
}

export async function checkAndUnlockAchievements(userId: string): Promise<AchievementDef[]> {
  const existingRows = await query<{ achievement_slug: string }>(
    "SELECT achievement_slug FROM user_achievements WHERE user_id = $1",
    [userId]
  );
  const existing = new Set(existingRows.map((r) => r.achievement_slug));

  const profile = await queryOne<{ xp: number; current_streak: number }>(
    "SELECT xp, current_streak FROM user_profiles WHERE user_id = $1",
    [userId]
  );
  const xp = Number(profile?.xp ?? 0);
  const streak = Number(profile?.current_streak ?? 0);

  const [passedSubsR, arenaPassedR, bossPassedR, debugPassedR, goodInterviewsR, labsPassedR, projectsPassedR] =
    await Promise.all([
      queryOne<{ c: string }>("SELECT COUNT(DISTINCT target_slug) as c FROM submissions WHERE user_id = $1 AND status = 'passed'", [userId]),
      queryOne<{ c: string }>("SELECT COUNT(DISTINCT target_slug) as c FROM submissions WHERE user_id = $1 AND target_type = 'challenge' AND status = 'passed'", [userId]),
      queryOne<{ c: string }>("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = $1 AND boss_passed = 1", [userId]),
      queryOne<{ c: string }>("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = $1 AND debug_passed = 1", [userId]),
      queryOne<{ c: string }>("SELECT COUNT(*) as c FROM interview_attempts WHERE user_id = $1 AND score >= 75", [userId]),
      queryOne<{ c: string }>("SELECT COUNT(*) as c FROM lab_progress WHERE user_id = $1 AND passed = 1", [userId]),
      queryOne<{ c: string }>("SELECT COUNT(*) as c FROM project_submissions WHERE user_id = $1 AND passed = 1", [userId]),
    ]);

  const qualifies: Record<string, boolean> = {
    "first-blood": Number(passedSubsR?.c ?? 0) >= 1,
    "lesson-pioneer": Number(bossPassedR?.c ?? 0) >= 1,
    "bug-hunter": Number(debugPassedR?.c ?? 0) >= 3,
    "streak-3": streak >= 3,
    "streak-7": streak >= 7,
    "interview-ready": Number(goodInterviewsR?.c ?? 0) >= 3,
    "lab-builder": Number(labsPassedR?.c ?? 0) >= 1,
    "project-shipper": Number(projectsPassedR?.c ?? 0) >= 1,
    "arena-grinder": Number(arenaPassedR?.c ?? 0) >= 5,
    "xp-1000": xp >= 1000,
  };

  const unlocked: AchievementDef[] = [];
  const now = new Date().toISOString();

  for (const ach of ACHIEVEMENTS) {
    if (existing.has(ach.slug) || !qualifies[ach.slug]) continue;
    const changes = await exec(
      "INSERT INTO user_achievements (user_id, achievement_slug, unlocked_at) VALUES ($1, $2, $3) ON CONFLICT (user_id, achievement_slug) DO NOTHING",
      [userId, ach.slug, now]
    );
    if (changes > 0) {
      unlocked.push(ach);
      await exec(
        "INSERT INTO xp_transactions (id, user_id, source_type, source_id, amount, reason, created_at) VALUES ($1, $2, 'achievement', $3, $4, $5, $6) ON CONFLICT (user_id, source_type, source_id) DO NOTHING",
        [newId("xp"), userId, ach.slug, ach.xpBonus, `Badge unlocked: ${ach.title}`, now]
      );
      await exec(
        "UPDATE user_profiles SET xp = xp + $1, updated_at = $2 WHERE user_id = $3",
        [ach.xpBonus, now, userId]
      );
    }
  }
  return unlocked;
}

export async function updateSkillMastery(
  userId: string,
  topicKey: string,
  worldSlug: string,
  field: "lesson_score" | "coding_score" | "interview_score",
  score: number
) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const existing = await queryOne<{
    lesson_score: number;
    coding_score: number;
    interview_score: number;
    attempts: number;
  }>(
    "SELECT lesson_score, coding_score, interview_score, attempts FROM skill_mastery WHERE user_id = $1 AND topic_key = $2",
    [userId, topicKey]
  );

  const lessonScore = field === "lesson_score" ? Math.max(Number(existing?.lesson_score ?? 0), clamped) : Number(existing?.lesson_score ?? 0);
  const codingScore = field === "coding_score" ? Math.max(Number(existing?.coding_score ?? 0), clamped) : Number(existing?.coding_score ?? 0);
  const interviewScore = field === "interview_score" ? Math.max(Number(existing?.interview_score ?? 0), clamped) : Number(existing?.interview_score ?? 0);

  const weights: number[] = [];
  if (lessonScore > 0) weights.push(lessonScore);
  if (codingScore > 0) weights.push(codingScore);
  if (interviewScore > 0) weights.push(interviewScore);
  const overall = weights.length
    ? Math.round(weights.reduce((a, b) => a + b, 0) / weights.length)
    : 0;
  const attempts = Number(existing?.attempts ?? 0) + 1;
  const now = new Date().toISOString();

  await exec(
    `INSERT INTO skill_mastery (user_id, topic_key, world_slug, lesson_score, coding_score, interview_score, overall_mastery, attempts, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
     ON CONFLICT(user_id, topic_key) DO UPDATE SET
       lesson_score = EXCLUDED.lesson_score,
       coding_score = EXCLUDED.coding_score,
       interview_score = EXCLUDED.interview_score,
       overall_mastery = EXCLUDED.overall_mastery,
       attempts = EXCLUDED.attempts,
       updated_at = EXCLUDED.updated_at`,
    [userId, topicKey, worldSlug, lessonScore, codingScore, interviewScore, overall, attempts, now]
  );
}

export async function enqueueRevisionItem(
  userId: string,
  itemType: "flashcard" | "interview" | "coding" | "lesson",
  itemRef: string,
  title: string,
  prompt: string,
  answer: string,
  worldSlug: string
) {
  await exec(
    `INSERT INTO revision_items
      (id, user_id, item_type, item_ref, title, prompt, answer, world_slug, ease_factor, interval_days, repetitions, due_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, 2.5, 1, 0, $9)
     ON CONFLICT (user_id, item_type, item_ref) DO NOTHING`,
    [newId("rev"), userId, itemType, itemRef, title, prompt, answer, worldSlug, new Date().toISOString()]
  );
}

export async function ensureDailyMissions(userId: string) {
  const today = todayIsoDate();
  const countRow = await queryOne<{ c: string }>(
    "SELECT COUNT(*) as c FROM daily_missions WHERE user_id = $1 AND mission_date = $2",
    [userId, today]
  );
  if (Number(countRow?.c ?? 0) >= 7) {
    return query(
      "SELECT * FROM daily_missions WHERE user_id = $1 AND mission_date = $2 ORDER BY slot_index ASC",
      [userId, today]
    );
  }

  const weakest = await queryOne<{ world_slug: string }>(
    "SELECT world_slug FROM skill_mastery WHERE user_id = $1 ORDER BY overall_mastery ASC LIMIT 1",
    [userId]
  );
  const focusWorld = weakest?.world_slug || "world-1-foundations";

  const templates = [
    { title: "Detect Duplicate Records", description: "Solve a Coding Arena challenge to sharpen hash-set deduplication.", mission_type: "coding", target_ref: "find-duplicate-records", xp_reward: 100 },
    { title: "Process Nested JSON Payload", description: "Practice extracting clean fields from deeply nested API responses.", mission_type: "coding", target_ref: "flatten-nested-orders", xp_reward: 120 },
    { title: "Debug a Broken Pipeline Script", description: "Complete a lesson Debug step to eliminate a silent data bug.", mission_type: "debug", target_ref: focusWorld, xp_reward: 150 },
    { title: "Explain Lists vs Generators", description: "Articulate memory trade-offs clearly in the Interview Arena.", mission_type: "interview", target_ref: "list-vs-generator", xp_reward: 90 },
    { title: "Advance Your Learning Path", description: "Complete a lesson Boss Test with 70%+ accuracy.", mission_type: "lesson", target_ref: focusWorld, xp_reward: 120 },
    { title: "Complete a Data Engineering Lab", description: "Run and pass validation tests inside any practical Data Lab.", mission_type: "lab", target_ref: "csv-processing", xp_reward: 200 },
    { title: "Clear Your Revision Queue", description: "Review at least 1 spaced-repetition card in the Revision Center.", mission_type: "revision", target_ref: "daily-review", xp_reward: 75 },
  ];

  for (let idx = 0; idx < templates.length; idx++) {
    const tpl = templates[idx];
    await exec(
      `INSERT INTO daily_missions
        (id, user_id, mission_date, slot_index, title, description, mission_type, target_ref, xp_reward, completed)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 0)
       ON CONFLICT (user_id, mission_date, slot_index) DO NOTHING`,
      [newId("mis"), userId, today, idx + 1, tpl.title, tpl.description, tpl.mission_type, tpl.target_ref, tpl.xp_reward]
    );
  }

  return query(
    "SELECT * FROM daily_missions WHERE user_id = $1 AND mission_date = $2 ORDER BY slot_index ASC",
    [userId, today]
  );
}

export async function completeMissionByType(userId: string, missionType: string, targetRef?: string) {
  const today = todayIsoDate();
  await ensureDailyMissions(userId);
  const rows = await query<{
    id: string;
    target_ref: string;
    xp_reward: number;
    title: string;
  }>(
    "SELECT id, target_ref, xp_reward, title FROM daily_missions WHERE user_id = $1 AND mission_date = $2 AND completed = 0 AND mission_type = $3",
    [userId, today, missionType]
  );

  const target = rows.find((r) => targetRef && r.target_ref === targetRef) || rows[0];
  if (!target) return null;

  await exec("UPDATE daily_missions SET completed = 1, completed_at = $1 WHERE id = $2", [
    new Date().toISOString(),
    target.id,
  ]);
  await awardXp(
    userId,
    "daily_mission",
    target.id,
    Number(target.xp_reward),
    `Daily Mission completed: ${target.title}`
  );
  return target;
}
