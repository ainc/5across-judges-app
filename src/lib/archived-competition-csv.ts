import type { ArchivedCompetitionDetails, ArchivedRanking } from "@/components/admin/types";
import { formatEventDate } from "@/lib/competition-results";
import { formatWeightedTotal } from "@/lib/judging-format";
import { zipStoredFiles } from "@/lib/stored-zip";

const COLUMNS = [
  "competition",
  "date",
  "finalSubmissions",
  "row",
  "judge",
  "pitch",
  "company",
  "presenter",
  "category",
  "description",
  "weight",
  "score",
  "overallScore",
] as const;

type CsvRow = Partial<Record<(typeof COLUMNS)[number], string | number | null>>;

function csvCell(value: string | number | null | undefined) {
  if (value === null || value === undefined) return "";
  const text = String(value);
  if (/[",\n\r]/.test(text)) return `"${text.replaceAll('"', '""')}"`;
  return text;
}

function scoreCell(value: number | null | undefined) {
  return value === null || value === undefined ? "" : formatWeightedTotal(value);
}

function averageCategoryScore(company: ArchivedRanking, categoryName: string) {
  const scores = company.byJudge.flatMap((judge) => {
    const score = judge.categories[categoryName];
    return score === undefined ? [] : [score];
  });
  if (scores.length === 0) return null;
  return scores.reduce((sum, value) => sum + value, 0) / scores.length;
}

function competitionRows(details: ArchivedCompetitionDetails): CsvRow[] {
  const shared = {
    competition: details.competition.name,
    date: formatEventDate(details.competition.eventDate),
    finalSubmissions: details.finalSubmissionCount,
  };
  const companiesByPitch = [...details.rankings].sort((a, b) => a.pitch - b.pitch);
  const rows: CsvRow[] = [];

  if (details.highestScores.length === 0) {
    rows.push({ ...shared, row: "highest", company: "TBD" });
  } else {
    for (const score of details.highestScores) {
      rows.push({
        ...shared,
        row: "highest",
        pitch: score.pitch,
        company: score.companyName,
        overallScore: scoreCell(score.finalScore),
      });
    }
  }

  for (const judge of details.judges) {
    rows.push({ ...shared, row: "judge", judge: judge.name });
  }

  for (const company of details.companies) {
    rows.push({
      ...shared,
      row: "company",
      pitch: company.pitch,
      company: company.name,
      presenter: company.presenter?.trim() ?? "",
    });
  }

  for (const category of details.categories) {
    rows.push({
      ...shared,
      row: "criterion",
      category: category.name,
      description: category.description,
      weight: category.weight,
    });
  }

  for (const company of companiesByPitch) {
    const presenter = details.companies.find((item) => item.pitch === company.pitch)?.presenter?.trim() ?? "";
    for (const category of details.categories) {
      rows.push({
        ...shared,
        row: "cumulative",
        pitch: company.pitch,
        company: company.companyName,
        presenter,
        category: category.name,
        description: category.description,
        weight: category.weight,
        score: scoreCell(averageCategoryScore(company, category.name)),
        overallScore: scoreCell(company.finalScore),
      });
    }
  }

  for (const judge of details.judges) {
    for (const company of companiesByPitch) {
      const judgeScore = company.byJudge.find((item) => item.judgeId === judge.id);
      const presenter = details.companies.find((item) => item.pitch === company.pitch)?.presenter?.trim() ?? "";
      for (const category of details.categories) {
        const score = judgeScore?.categories[category.name];
        rows.push({
          ...shared,
          row: "judge score",
          judge: judge.name,
          pitch: company.pitch,
          company: company.companyName,
          presenter,
          category: category.name,
          description: category.description,
          weight: category.weight,
          score: scoreCell(score),
          overallScore: scoreCell(judgeScore?.judgeTotal),
        });
      }
    }
  }

  return rows;
}

export function archivedCompetitionCsv(details: ArchivedCompetitionDetails) {
  const lines = [
    COLUMNS.join(","),
    ...competitionRows(details).map((row) => COLUMNS.map((column) => csvCell(row[column])).join(",")),
  ];
  return `\uFEFF${lines.join("\r\n")}\r\n`;
}

export function archivedCompetitionFileName(details: ArchivedCompetitionDetails, used: Map<string, number>) {
  const date = formatEventDate(details.competition.eventDate).replaceAll("/", "-") || "undated";
  const slug = details.competition.name
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "competition";
  const stem = `${slug}-${date}`;
  const count = used.get(stem) ?? 0;
  used.set(stem, count + 1);
  return count === 0 ? `${stem}.csv` : `${stem}-${count + 1}.csv`;
}

export function archivedCompetitionsZip(competitions: ArchivedCompetitionDetails[]) {
  const used = new Map<string, number>();
  const encoder = new TextEncoder();
  return zipStoredFiles(
    competitions.map((details) => ({
      name: archivedCompetitionFileName(details, used),
      data: encoder.encode(archivedCompetitionCsv(details)),
    })),
  );
}
