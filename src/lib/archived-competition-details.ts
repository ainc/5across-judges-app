import type { ArchivedCompetitionDetails } from "@/components/admin/types";
import { buildRankings, countPublishedJudges, highestScoringCompanies, scoresFromFinalJudges } from "@/lib/competition-results";
import { prisma } from "@/lib/prisma";

export async function getArchivedCompetitionDetails(id: string): Promise<ArchivedCompetitionDetails | null> {
  const competition = await prisma.competition.findUnique({
    where: { id },
    include: {
      companies: { orderBy: { createdAt: "asc" } },
      judges: { orderBy: { name: "asc" } },
      categories: { orderBy: { createdAt: "asc" } },
      sessions: true,
      scores: {
        include: { category: true, judge: true },
      },
    },
  });

  if (!competition) return null;

  const finalScores = scoresFromFinalJudges(competition.scores);
  const rankings = buildRankings(
    competition.companies,
    competition.judges,
    competition.categories,
    finalScores,
  );

  return {
    competition: {
      id: competition.id,
      name: competition.name,
      eventDate: competition.eventDate.toISOString(),
      isActive: competition.isActive,
      judgeMessage: competition.judgeMessage,
      resultsSummary: competition.resultsSummary,
    },
    judges: competition.judges.map((judge) => ({
      id: judge.id,
      name: judge.name,
    })),
    companies: competition.companies.map((company, index) => ({
      name: company.name,
      pitch: index + 1,
      presenter: company.presenter,
    })),
    categories: competition.categories.map((category) => ({
      name: category.name,
      description: category.description,
      weight: category.weight,
    })),
    highestScores: highestScoringCompanies(rankings),
    finalSubmissionCount: countPublishedJudges(competition.scores),
    rankings: rankings.map(({ companyId, companyName, pitch, finalScore, judgeCount, byJudge }) => ({
      companyId,
      companyName,
      pitch,
      finalScore,
      judgeCount,
      byJudge,
    })),
  };
}
