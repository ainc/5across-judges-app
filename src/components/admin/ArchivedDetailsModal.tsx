"use client";

import { CompanyResultsTables } from "@/components/CompanyResultsTables";
import { FormDialog } from "@/components/FormDialog";
import type { ArchivedCompetitionDetails } from "@/components/admin/types";
import { formatEventDate } from "@/lib/competition-results";
import { formatWeightedTotal } from "@/lib/judging-format";

type ArchivedDetailsModalProps = {
  details: ArchivedCompetitionDetails | null;
  onClose: () => void;
};

function highestScoreLabel(score: { companyName: string; pitch: number; finalScore: number }) {
  return `Pitch ${score.pitch} — ${score.companyName} (${formatWeightedTotal(score.finalScore)})`;
}

export function ArchivedDetailsModal({ details, onClose }: ArchivedDetailsModalProps) {
  const highestScores = details?.highestScores ?? [];

  return (
    <FormDialog
      open={details !== null}
      title={details ? details.competition.name : "Archived competition"}
      onClose={onClose}
      panelClassName="max-h-[90vh] max-w-6xl overflow-y-auto"
    >
      {details && (
        <div className="space-y-4 text-sm">
          <p>
            <span className="font-semibold">Event Date:</span> {formatEventDate(details.competition.eventDate)}
          </p>
          <div>
            <p className="font-semibold">Highest Score</p>
            {highestScores.length === 0 ? (
              <p className="mt-1">TBD</p>
            ) : (
              <ul className="mt-1 list-disc pl-5">
                {highestScores.map((score) => (
                  <li key={`${score.pitch}-${score.companyName}`}>{highestScoreLabel(score)}</li>
                ))}
              </ul>
            )}
          </div>
          <p>
            <span className="font-semibold">Final Submissions:</span> {details.finalSubmissionCount}
          </p>
          <div>
            <p className="font-semibold">Judges</p>
            <ul className="mt-1 list-disc pl-5">
              {details.judges.map((judge) => (
                <li key={judge.id}>{judge.name}</li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold">Companies</p>
            <ul className="mt-1 list-disc pl-5">
              {details.companies.map((company) => (
                <li key={`${company.pitch}-${company.name}`}>
                  Pitch {company.pitch} — {company.name}
                  {company.presenter?.trim() ? ` — Presenter(s): ${company.presenter.trim()}` : ""}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="font-semibold">Scoring Criteria</p>
            <ul className="mt-1 space-y-2">
              {details.categories.map((category) => (
                <li key={category.name}>
                  <p>
                    {category.name} <span className="text-xs text-muted">({category.weight}%)</span>
                  </p>
                  {category.description.trim() ? (
                    <p className="mt-0.5 whitespace-pre-wrap text-muted">{category.description}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-2">
            <p className="font-semibold">Cumulative Scores</p>
            <CompanyResultsTables
              rankings={details.rankings}
              categories={details.categories}
              selectedCompanyId=""
            />
          </div>
          {details.judges.map((judge) => (
            <div key={judge.id} className="space-y-2">
              <p className="font-semibold">{judge.name}</p>
              <CompanyResultsTables
                rankings={details.rankings}
                categories={details.categories}
                selectedCompanyId=""
                judgeId={judge.id}
              />
            </div>
          ))}
          {details.competition.judgeMessage && (
            <div>
              <p className="font-semibold">Judge Message</p>
              <p className="mt-1 whitespace-pre-wrap">{details.competition.judgeMessage}</p>
            </div>
          )}
        </div>
      )}
    </FormDialog>
  );
}
