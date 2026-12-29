export interface LessonExercise {
  tier: "easy" | "medium" | "hard" | "debug";
  title: string;
  prompt: string;
  starterCode: string;
  solutionCode: string;
  hints: string[];
  testHarness: string;
}

export interface LessonInterviewQ {
  question: string;
  difficulty: "Junior" | "Mid" | "Senior (4+ yr)";
  expectedPoints: string[];
  modelAnswer: string;
}

export interface BossQuestion {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface LessonContent {
  slug: string;
  worldSlug: string;
  moduleSlug: string;
  orderIndex: number;
  title: string;
  subtitle: string;
  estimatedMinutes: number;
  story: {
    title: string;
    scenario: string;
    stakes: string;
  };
  understand: {
    beginnerSummary: string;
    deepTechnical: string[];
    keyRules: string[];
    realWorldExamples: { title: string; detail: string }[];
    dataEngineeringConnection: string;
    commonMistakes: { mistake: string; fix: string }[];
  };
  visualize: {
    title: string;
    caption: string;
    kind: "flow" | "memory" | "table" | "pipeline";
    nodes: { label: string; sub?: string; tone?: "blue" | "purple" | "cyan" | "emerald" | "amber" }[];
    diagramAscii?: string;
  };
  codeExample: {
    title: string;
    explanation: string;
    code: string;
    expectedOutput: string;
  };
  experiment: {
    prompt: string;
    starterCode: string;
    checkpoints: string[];
  };
  challenges: LessonExercise[]; // easy, medium, hard
  debugExercise: LessonExercise;
  interviewQuestions: LessonInterviewQ[];
  explainPrompt: {
    question: string;
    keyConcepts: string[];
    sampleStrongExplanation: string;
  };
  bossTest: BossQuestion[];
  revisionNotes: string[];
}

export interface ModuleDef {
  slug: string;
  orderIndex: number;
  title: string;
  summary: string;
  estimatedMinutes: number;
  keyTopics: string[];
}

export interface WorldDef {
  slug: string;
  orderIndex: number;
  title: string;
  shortTitle: string;
  subtitle: string;
  accent: "blue" | "cyan" | "purple" | "emerald" | "amber" | "rose";
  icon: string;
  unlockWorldSlug: string | null;
  bossXp: number;
  modules: ModuleDef[];
}

export interface CodingTestCase {
  name: string;
  inputHint: string;
  assertCode: string;
  expectedDisplay: string;
}

export interface CodingChallenge {
  slug: string;
  worldSlug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  category: string;
  xpReward: number;
  prompt: string;
  constraints: string[];
  examples: { input: string; output: string; explanation: string }[];
  starterCode: string;
  hints: string[];
  solutionCode: string;
  explanation: string;
  testHarness: string;
}

export interface InterviewQuestion {
  slug: string;
  category:
    | "Python Fundamentals"
    | "Data Structures"
    | "Functions"
    | "OOP"
    | "Advanced Python"
    | "Algorithms"
    | "Python for Data Engineering"
    | "PySpark"
    | "Performance Optimization"
    | "Production Debugging"
    | "System Design Scenarios";
  difficulty: "Beginner" | "Intermediate" | "Senior (4+ yr)";
  modes: ("quick" | "technical" | "experienced")[];
  question: string;
  expectedAnswer: string;
  explanation: string;
  codeExample: string;
  followUps: string[];
  commonMistakes: string[];
  seniorSignals: string[];
  rubricKeywords: string[];
  xpReward: number;
}

export interface DataLab {
  slug: string;
  orderIndex: number;
  title: string;
  category: string;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  xpReward: number;
  brief: string;
  requirements: string[];
  starterFiles: Record<string, string>;
  starterCode: string;
  validatorHarness: string;
  solutionCode: string;
  expectedSummary: string;
  hints: string[];
}

export interface ProjectDef {
  slug: string;
  tier: "Beginner" | "Intermediate" | "Advanced";
  title: string;
  xpReward: number;
  estimatedHours: number;
  businessReq: string;
  techReq: string[];
  architecture: string;
  folderStructure: string;
  tasks: string[];
  starterFiles: Record<string, string>;
  starterCode: string;
  testHarness: string;
  debugScenario: {
    symptom: string;
    brokenCode: string;
    rootCause: string;
  };
  documentation: string;
  interviewQuestions: string[];
  solutionCode: string;
}

export interface AchievementDef {
  slug: string;
  title: string;
  description: string;
  icon: string;
  rarity: "Common" | "Rare" | "Epic" | "Legendary";
  xpBonus: number;
}
