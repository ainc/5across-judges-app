"use client";

import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";
import Tooltip from "@mui/material/Tooltip";
import { StyledTable, tdClass, thClass } from "@/components/StyledTable";
import { formatWeightedTotal } from "@/lib/judging-format";

type CategoryRef = { name: string; description?: string | null; weight: number };
type JudgeScore = {
  judgeId: string;
  judgeName: string;
  categories: Record<string, number>;
  judgeTotal: number | null;
};
type CompanyRanking = {
  companyId: string;
  companyName: string;
  pitch: number;
  finalScore: number;
  byJudge: JudgeScore[];
};

const TOTAL_ROW_LABEL = "Overall Score";

function labelColumnWidth(categories: CategoryRef[]) {
  const labels = [
    "Category",
    TOTAL_ROW_LABEL,
    ...categories.map((category) => `${category.name} (${category.weight}%)`),
  ];
  const longest = labels.reduce((max, label) => Math.max(max, label.length), 0);
  const capped = Math.min(Math.max(longest, 12), 48);
  return `max(12rem, calc(${capped}ch + 2.75rem))`;
}

function averageCategoryScore(judges: JudgeScore[], categoryName: string) {
  const scores = judges.flatMap((judge) => {
    const score = judge.categories[categoryName];
    return score === undefined ? [] : [score];
  });
  if (scores.length === 0) return null;
  return scores.reduce((sum, value) => sum + value, 0) / scores.length;
}

function judgeFor(company: CompanyRanking, judgeId: string) {
  return company.byJudge.find((judge) => judge.judgeId === judgeId);
}

export function CompanyResultsTables({
  rankings,
  categories,
  selectedCompanyId,
  judgeId,
}: {
  rankings: CompanyRanking[];
  categories: CategoryRef[];
  selectedCompanyId: string;
  judgeId?: string;
}) {
  const companies = [...rankings].sort((a, b) => a.pitch - b.pitch);
  if (companies.length === 0) {
    return <p className="text-sm text-muted">No results yet.</p>;
  }

  const labelWidth = labelColumnWidth(categories);

  return (
    <section className="space-y-8">
      <StyledTable tableClassName="company-results-table text-sm">
        <colgroup>
          <col style={{ width: labelWidth }} />
          {companies.map((company) => (
            <col key={company.companyId} />
          ))}
        </colgroup>
        <thead>
          <tr>
            <th className={`${thClass} results-header-fill font-bold`}>Category</th>
            {companies.map((company) => (
              <th
                key={company.companyId}
                className="border-r border-b results-header-fill p-2 break-words text-center font-bold"
              >
                Pitch {company.pitch} - {company.companyName}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {categories.map((category) => (
            <tr key={category.name}>
              <td className={`${tdClass} results-header-fill font-bold`}>
                <span className="inline-flex items-center gap-1">
                  {category.name}
                  {category.description?.trim() ? (
                    <Tooltip
                      title={category.description}
                      arrow
                      slotProps={{ tooltip: { sx: { fontSize: 15, lineHeight: 1.4 } } }}
                    >
                      <button
                        type="button"
                        aria-label={`Full description: ${category.description}`}
                        className="inline-flex h-6 w-6 items-center justify-center rounded-full text-muted hover:text-foreground"
                      >
                        <InfoOutlinedIcon sx={{ fontSize: 20 }} />
                      </button>
                    </Tooltip>
                  ) : null}
                  <span className="text-xs text-muted">({category.weight}%)</span>
                </span>
              </td>
              {companies.map((company) => {
                const selected = company.companyId === selectedCompanyId;
                const score = judgeId
                  ? (judgeFor(company, judgeId)?.categories[category.name] ?? null)
                  : averageCategoryScore(company.byJudge, category.name);
                return (
                  <td
                    key={company.companyId}
                    className={`${tdClass} text-center ${selected ? "font-bold" : ""}`}
                  >
                    {score === null ? "" : formatWeightedTotal(score)}
                  </td>
                );
              })}
            </tr>
          ))}
          <tr>
            <td className={`${tdClass} results-header-fill font-bold`}>{TOTAL_ROW_LABEL}</td>
            {companies.map((company) => {
              const total = judgeId ? (judgeFor(company, judgeId)?.judgeTotal ?? null) : company.finalScore;
              return (
                <td key={company.companyId} className={`${tdClass} results-header-fill text-center font-bold`}>
                  {total === null ? "" : formatWeightedTotal(total)}
                </td>
              );
            })}
          </tr>
        </tbody>
      </StyledTable>
    </section>
  );
}
