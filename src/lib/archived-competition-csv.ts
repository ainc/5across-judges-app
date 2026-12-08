import type { ArchivedCompetitionDetails } from "@/components/admin/types";
import { formatEventDate } from "@/lib/competition-results";
import { formatWeightedTotal } from "@/lib/judging-format";
import { zipStoredFiles } from "@/lib/stored-zip";

const COLUMNS = [
  "competition",
  "date",
  "judge",
  "pitch",
  "company",
  "category",
  "description",
  "weight",
  "score",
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

function competitionRows(details: ArchivedCompetitionDetails): CsvRow[] {
  const shared = {
    competition: details.competition.name,
    date: formatEventDate(details.competition.eventDate),
  };
  const companiesByPitch = [...details.rankings].sort((a, b) => a.pitch - b.pitch);
  const rows: CsvRow[] = [];

  for (const judge of details.judges) {
    for (const company of companiesByPitch) {
      const judgeScore = company.byJudge.find((item) => item.judgeId === judge.id);
      for (const category of details.categories) {
        const score = judgeScore?.categories[category.name];
        rows.push({
          ...shared,
          judge: judge.name,
          pitch: company.pitch,
          company: company.companyName,
          category: category.name,
          description: category.description,
          weight: category.weight,
          score: scoreCell(score),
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

const DOWNLOAD_FOLDER = "archived-competitions";

export function archivedCompetitionsZip(competitions: ArchivedCompetitionDetails[]) {
  const used = new Map<string, number>();
  const encoder = new TextEncoder();
  const folder = competitions.length > 1 ? `${DOWNLOAD_FOLDER}/` : "";
  const files = competitions.map((details) => ({
    name: `${folder}${archivedCompetitionFileName(details, used)}`,
    data: encoder.encode(archivedCompetitionCsv(details)),
  }));
  if (folder) {
    files.unshift({ name: folder, data: new Uint8Array() });
  }
  return zipStoredFiles(files);
}
