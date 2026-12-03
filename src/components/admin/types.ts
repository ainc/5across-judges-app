export type Judge = {
  id: string;
  name: string;
  username: string;
  message: string | null;
  /** Username imported from Previous Judges. Saving may reuse that login. */
  reusedUsername?: string;
};
export type Company = { id: string; name: string; presenter: string | null };
export type Category = { id: string; name: string; description: string; weight: number; maxScore: number };

export type PendingConfirm =
  | { type: "end-current" }
  | { type: "save-results" }
  | { type: "save-details" }
  | { type: "activate"; id: string; name: string }
  | { type: "delete"; id: string; name: string }
  | { type: "remove-category"; id: string; name: string }
  | { type: "remove-judge"; id: string; name: string }
  | { type: "delete-message"; id: string; name: string }
  | null;

export type PendingPrompt =
  | {
      type: "create-archived";
      templateId: string;
      templateName: string;
      defaultValue: string;
    }
  | { type: "reset" }
  | null;

export type SectionModal = "judges" | "companies" | "categories" | null;

export type ArchivedJudgeScore = {
  judgeId: string;
  judgeName: string;
  categories: Record<string, number>;
  judgeTotal: number | null;
};

export type ArchivedRanking = {
  companyId: string;
  companyName: string;
  pitch: number;
  finalScore: number;
  judgeCount: number;
  byJudge: ArchivedJudgeScore[];
};

export type ArchivedCompetitionDetails = {
  competition: {
    id: string;
    name: string;
    eventDate: string;
    isActive: boolean;
    judgeMessage: string | null;
    resultsSummary: string | null;
  };
  judges: Array<{ id: string; name: string }>;
  companies: Array<{ name: string; pitch: number; presenter: string | null }>;
  categories: Array<{ name: string; description: string; weight: number }>;
  highestScores: Array<{ companyName: string; pitch: number; finalScore: number }>;
  finalSubmissionCount: number;
  rankings: ArchivedRanking[];
};
