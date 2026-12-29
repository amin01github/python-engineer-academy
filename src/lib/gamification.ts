import { getDb, newId } from "./db";
import { AchievementDef } from "./types";
import { levelFromXp, todayIsoDate } from "./utils";

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    slug: "first-blood",
    title: "First Execution",
    description: "Pass your first Python coding challenge or exercise.",
    icon: "Terminal",
    rarity: "Common",
    xpBonus: 50,
  },
  {
    slug: "lesson-pioneer",
    title: "Foundations Forged",
    description: "Pass your first Boss Test and master a full 10-step lesson.",
    icon: "Award",
    rarity: "Common",
    xpBonus: 100,
  },
  {
    slug: "bug-hunter",
    title: "Pipeline Medic",
    description: "Debug and fix 3 intentionally broken Python scripts.",
    icon: "Bug",
    rarity: "Rare",
    xpBonus: 150,
  },
  {
    slug: "streak-3",
    title: "Consistency Protocol",
    description: "Maintain a 3-day active learning streak.",
    icon: "Flame",
    rarity: "Rare",
    xpBonus: 120,
  },
  {
    slug: "streak-7",
    title: "Iron Discipline",
    description: "Maintain a 7-day active learning streak.",
    icon: "Zap",
    rarity: "Epic",
    xpBonus: 250,
  },
  {
    slug: "interview-ready",
    title: "Bar Raiser",
    description: "Score 75%+ on 3 Interview Arena questions.",
    icon: "Mic",
    rarity: "Rare",
    xpBonus: 180,
  },
  {
    slug: "lab-builder",
    title: "Data Foundry",
    description: "Pass a real-world Data Engineering Lab validation suite.",
    icon: "Database",
    rarity: "Epic",
    xpBonus: 200,
  },
  {
    slug: "project-shipper",
    title: "Production Shipper",
    description: "Complete and pass an end-to-end Portfolio Project.",
    icon: "Rocket",
    rarity: "Legendary",
    xpBonus: 400,
  },
  {
    slug: "arena-grinder",
    title: "Algorithm Gladiator",
    description: "Solve 5 Coding Arena problems with all test cases green.",
    icon: "Swords",
    rarity: "Epic",
    xpBonus: 250,
  },
  {
    slug: "xp-1000",
    title: "Kilobyte Legend",
    description: "Earn 1,000 verified XP through real engineering work.",
    icon: "Trophy",
    rarity: "Rare",
    xpBonus: 150,
  },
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

export function touchStreak(userId: string): { currentStreak: number; longestStreak: number } {
  const db = getDb();
  const today = todayIsoDate();
  const profile = db
    .prepare(
      "SELECT current_streak, longest_streak, last_active_date FROM user_profiles WHERE user_id = ?"
    )
    .get(userId) as
    | { current_streak: number; longest_streak: number; last_active_date: string | null }
    | undefined;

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
  db.prepare(
    "UPDATE user_profiles SET current_streak = ?, longest_streak = ?, last_active_date = ?, updated_at = ? WHERE user_id = ?"
  ).run(nextStreak, longest, today, new Date().toISOString(), userId);

  return { currentStreak: nextStreak, longestStreak: longest };
}

/**
 * Awards XP idempotently for verified engineering actions.
 * Duplicate (user_id, source_type, source_id) pairs are ignored so XP cannot be farmed.
 */
export function awardXp(
  userId: string,
  sourceType: string,
  sourceId: string,
  amount: number,
  reason: string
): XpAwardResult {
  const db = getDb();
  const now = new Date().toISOString();
  const profileBefore = db
    .prepare("SELECT xp FROM user_profiles WHERE user_id = ?")
    .get(userId) as { xp: number } | undefined;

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

  const insert = db.prepare(
    `INSERT OR IGNORE INTO xp_transactions (id, user_id, source_type, source_id, amount, reason, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  );
  const info = insert.run(newId("xp"), userId, sourceType, sourceId, amount, reason, now);
  const awarded = Number(info.changes) > 0;

  let newXp = oldXp;
  if (awarded) {
    newXp = oldXp + amount;
    const newLevel = levelFromXp(newXp).level;
    const spGain = Math.max(0, newLevel - oldLevel);
    db.prepare(
      "UPDATE user_profiles SET xp = ?, level = ?, skill_points = skill_points + ?, updated_at = ? WHERE user_id = ?"
    ).run(newXp, newLevel, spGain, now, userId);
    touchStreak(userId);
  }

  const newAchievements = checkAndUnlockAchievements(userId);
  const finalProfile = db
    .prepare("SELECT xp FROM user_profiles WHERE user_id = ?")
    .get(userId) as { xp: number } | undefined;
  const finalXp = Number(finalProfile?.xp ?? newXp);
  const finalLevel = levelFromXp(finalXp).level;
  if (finalLevel > oldLevel) {
    db.prepare("UPDATE user_profiles SET level = ? WHERE user_id = ?").run(finalLevel, userId);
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

export function checkAndUnlockAchievements(userId: string): AchievementDef[] {
  const db = getDb();
  const existingRows = db
    .prepare("SELECT achievement_slug FROM user_achievements WHERE user_id = ?")
    .all(userId) as { achievement_slug: string }[];
  const existing = new Set(existingRows.map((r) => r.achievement_slug));

  const profile = db
    .prepare("SELECT xp, current_streak FROM user_profiles WHERE user_id = ?")
    .get(userId) as { xp: number; current_streak: number } | undefined;
  const xp = Number(profile?.xp ?? 0);
  const streak = Number(profile?.current_streak ?? 0);

  const passedSubs = Number(
    (
      db
        .prepare("SELECT COUNT(DISTINCT target_slug) as c FROM submissions WHERE user_id = ? AND status = 'passed'")
        .get(userId) as { c: number }
    ).c
  );
  const arenaPassed = Number(
    (
      db
        .prepare(
          "SELECT COUNT(DISTINCT target_slug) as c FROM submissions WHERE user_id = ? AND target_type = 'challenge' AND status = 'passed'"
        )
        .get(userId) as { c: number }
    ).c
  );
  const bossPassed = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = ? AND boss_passed = 1")
        .get(userId) as { c: number }
    ).c
  );
  const debugPassed = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM lesson_progress WHERE user_id = ? AND debug_passed = 1")
        .get(userId) as { c: number }
    ).c
  );
  const goodInterviews = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM interview_attempts WHERE user_id = ? AND score >= 75")
        .get(userId) as { c: number }
    ).c
  );
  const labsPassed = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM lab_progress WHERE user_id = ? AND passed = 1")
        .get(userId) as { c: number }
    ).c
  );
  const projectsPassed = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM project_submissions WHERE user_id = ? AND passed = 1")
        .get(userId) as { c: number }
    ).c
  );

  const qualifies: Record<string, boolean> = {
    "first-blood": passedSubs >= 1,
    "lesson-pioneer": bossPassed >= 1,
    "bug-hunter": debugPassed >= 3,
    "streak-3": streak >= 3,
    "streak-7": streak >= 7,
    "interview-ready": goodInterviews >= 3,
    "lab-builder": labsPassed >= 1,
    "project-shipper": projectsPassed >= 1,
    "arena-grinder": arenaPassed >= 5,
    "xp-1000": xp >= 1000,
  };

  const unlocked: AchievementDef[] = [];
  const now = new Date().toISOString();

  for (const ach of ACHIEVEMENTS) {
    if (existing.has(ach.slug) || !qualifies[ach.slug]) continue;
    const info = db
      .prepare(
        "INSERT OR IGNORE INTO user_achievements (user_id, achievement_slug, unlocked_at) VALUES (?, ?, ?)"
      )
      .run(userId, ach.slug, now);
    if (Number(info.changes) > 0) {
      unlocked.push(ach);
      db.prepare(
        "INSERT OR IGNORE INTO xp_transactions (id, user_id, source_type, source_id, amount, reason, created_at) VALUES (?, ?, 'achievement', ?, ?, ?, ?)"
      ).run(newId("xp"), userId, ach.slug, ach.xpBonus, `Badge unlocked: ${ach.title}`, now);
      db.prepare(
        "UPDATE user_profiles SET xp = xp + ?, updated_at = ? WHERE user_id = ?"
      ).run(ach.xpBonus, now, userId);
    }
  }
  return unlocked;
}

export function updateSkillMastery(
  userId: string,
  topicKey: string,
  worldSlug: string,
  field: "lesson_score" | "coding_score" | "interview_score",
  score: number
) {
  const db = getDb();
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const existing = db
    .prepare(
      "SELECT lesson_score, coding_score, interview_score, attempts FROM skill_mastery WHERE user_id = ? AND topic_key = ?"
    )
    .get(userId, topicKey) as
    | { lesson_score: number; coding_score: number; interview_score: number; attempts: number }
    | undefined;

  const lessonScore = field === "lesson_score" ? Math.max(existing?.lesson_score ?? 0, clamped) : (existing?.lesson_score ?? 0);
  const codingScore = field === "coding_score" ? Math.max(existing?.coding_score ?? 0, clamped) : (existing?.coding_score ?? 0);
  const interviewScore = field === "interview_score" ? Math.max(existing?.interview_score ?? 0, clamped) : (existing?.interview_score ?? 0);

  const weights: number[] = [];
  if (lessonScore > 0) weights.push(lessonScore);
  if (codingScore > 0) weights.push(codingScore);
  if (interviewScore > 0) weights.push(interviewScore);
  const overall = weights.length
    ? Math.round(weights.reduce((a, b) => a + b, 0) / weights.length)
    : 0;
  const attempts = (existing?.attempts ?? 0) + 1;
  const now = new Date().toISOString();

  db.prepare(
    `INSERT INTO skill_mastery (user_id, topic_key, world_slug, lesson_score, coding_score, interview_score, overall_mastery, attempts, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, topic_key) DO UPDATE SET
       lesson_score = excluded.lesson_score,
       coding_score = excluded.coding_score,
       interview_score = excluded.interview_score,
       overall_mastery = excluded.overall_mastery,
       attempts = excluded.attempts,
       updated_at = excluded.updated_at`
  ).run(userId, topicKey, worldSlug, lessonScore, codingScore, interviewScore, overall, attempts, now);
}

export function enqueueRevisionItem(
  userId: string,
  itemType: "flashcard" | "interview" | "coding" | "lesson",
  itemRef: string,
  title: string,
  prompt: string,
  answer: string,
  worldSlug: string
) {
  const db = getDb();
  const dueAt = new Date().toISOString();
  db.prepare(
    `INSERT OR IGNORE INTO revision_items
      (id, user_id, item_type, item_ref, title, prompt, answer, world_slug, ease_factor, interval_days, repetitions, due_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 2.5, 1, 0, ?)`
  ).run(newId("rev"), userId, itemType, itemRef, title, prompt, answer, worldSlug, dueAt);
}

export function ensureDailyMissions(userId: string) {
  const db = getDb();
  const today = todayIsoDate();
  const count = Number(
    (
      db
        .prepare("SELECT COUNT(*) as c FROM daily_missions WHERE user_id = ? AND mission_date = ?")
        .get(userId, today) as { c: number }
    ).c
  );
  if (count >= 7) {
    return db
      .prepare(
        "SELECT * FROM daily_missions WHERE user_id = ? AND mission_date = ? ORDER BY slot_index ASC"
      )
      .all(userId, today);
  }

  // Adaptive weak-area detection
  const weakest = db
    .prepare(
      "SELECT world_slug FROM skill_mastery WHERE user_id = ? ORDER BY overall_mastery ASC LIMIT 1"
    )
    .get(userId) as { world_slug: string } | undefined;

  const focusWorld = weakest?.world_slug || "world-1-foundations";

  const templates = [
    {
      title: "Detect Duplicate Records",
      description: "Solve a Coding Arena challenge to sharpen hash-set deduplication.",
      mission_type: "coding",
      target_ref: "find-duplicate-records",
      xp_reward: 100,
    },
    {
      title: "Process Nested JSON Payload",
      description: "Practice extracting clean fields from deeply nested API responses.",
      mission_type: "coding",
      target_ref: "flatten-nested-orders",
      xp_reward: 120,
    },
    {
      title: "Debug a Broken Pipeline Script",
      description: "Complete a lesson Debug step to eliminate a silent data bug.",
      mission_type: "debug",
      target_ref: focusWorld,
      xp_reward: 150,
    },
    {
      title: "Explain Lists vs Generators",
      description: "Articulate memory trade-offs clearly in the Interview Arena.",
      mission_type: "interview",
      target_ref: "list-vs-generator",
      xp_reward: 90,
    },
    {
      title: "Advance Your Learning Path",
      description: "Complete a lesson Boss Test with 70%+ accuracy.",
      mission_type: "lesson",
      target_ref: focusWorld,
      xp_reward: 120,
    },
    {
      title: "Complete a Data Engineering Lab",
      description: "Run and pass validation tests inside any practical Data Lab.",
      mission_type: "lab",
      target_ref: "csv-processing",
      xp_reward: 200,
    },
    {
      title: "Clear Your Revision Queue",
      description: "Review at least 1 spaced-repetition card in the Revision Center.",
      mission_type: "revision",
      target_ref: "daily-review",
      xp_reward: 75,
    },
  ];

  const insert = db.prepare(
    `INSERT OR IGNORE INTO daily_missions
      (id, user_id, mission_date, slot_index, title, description, mission_type, target_ref, xp_reward, completed)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
  );
  templates.forEach((tpl, idx) => {
    insert.run(
      newId("mis"),
      userId,
      today,
      idx + 1,
      tpl.title,
      tpl.description,
      tpl.mission_type,
      tpl.target_ref,
      tpl.xp_reward
    );
  });

  return db
    .prepare(
      "SELECT * FROM daily_missions WHERE user_id = ? AND mission_date = ? ORDER BY slot_index ASC"
    )
    .all(userId, today);
}

export function completeMissionByType(userId: string, missionType: string, targetRef?: string) {
  const db = getDb();
  const today = todayIsoDate();
  ensureDailyMissions(userId);
  const rows = db
    .prepare(
      "SELECT * FROM daily_missions WHERE user_id = ? AND mission_date = ? AND completed = 0 AND mission_type = ?"
    )
    .all(userId, today, missionType) as Array<{
    id: string;
    target_ref: string;
    xp_reward: number;
    title: string;
  }>;

  const target = rows.find((r) => targetRef && r.target_ref === targetRef) || rows[0];
  if (!target) return null;

  const now = new Date().toISOString();
  db.prepare("UPDATE daily_missions SET completed = 1, completed_at = ? WHERE id = ?").run(
    now,
    target.id
  );
  awardXp(
    userId,
    "daily_mission",
    target.id,
    Number(target.xp_reward),
    `Daily Mission completed: ${target.title}`
  );
  return target;
}
