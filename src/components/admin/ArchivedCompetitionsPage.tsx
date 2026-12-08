"use client";

import { useState } from "react";
import { AdminConfirmDialogs } from "@/components/admin/AdminConfirmDialogs";
import { AdminPromptDialogs } from "@/components/admin/AdminPromptDialogs";
import { ArchivedDetailsModal } from "@/components/admin/ArchivedDetailsModal";
import { DashboardTextActions, DashboardTextButton } from "@/components/admin/DashboardTextButton";
import { useAdminDashboard } from "@/hooks/useAdminDashboard";
import { formatEventDate } from "@/lib/competition-results";
import { AppHeader } from "./AppHeader";

function attachmentName(response: Response) {
  const header = response.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/i.exec(header);
  return match?.[1] ?? "archived-competitions.zip";
}

export function ArchivedCompetitionsPage() {
  const {
    data,
    archived,
    pendingConfirm,
    pendingPrompt,
    viewingArchived,
    isReady,
    isDeletingArchived,
    isActivatingArchived,
    isCreatingArchived,
    isLoadingArchivedDetails,
    setPendingConfirm,
    setPendingPrompt,
    openArchivedDetails,
    closeArchivedDetails,
    createArchivedCompetition,
    makeArchivedCompetitionLive,
    deletePastCompetition,
    handleConfirmDialog,
    handlePromptSubmit,
  } = useAdminDashboard();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [isDownloading, setIsDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState<string | null>(null);
  const selected = selectedIds.filter((id) => archived.some((item) => item.id === id));

  function toggleSelected(id: string) {
    setDownloadError(null);
    setSelectedIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]));
  }

  async function downloadSelected() {
    if (selected.length === 0 || isDownloading) return;
    setIsDownloading(true);
    setDownloadError(null);
    try {
      const response = await fetch("/api/admin/competitions/archived/export", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids: selected }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as { error?: string } | null;
        setDownloadError(payload?.error ?? "Unable to download the selected competitions.");
        return;
      }
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = attachmentName(response);
      link.click();
      URL.revokeObjectURL(url);
      setSelectedIds([]);
    } catch {
      setDownloadError("Unable to download the selected competitions.");
    } finally {
      setIsDownloading(false);
    }
  }

  if (!isReady) return null;

  return (
    <>
      <AppHeader showAdminLink={true} />
      <main className="flex flex-col gap-10 px-4 pb-6 lg:px-6">
        <section className="overflow-hidden rounded border p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="text-left text-2xl font-bold leading-tight text-foreground">Archived Competitions</h2>
            <div className="flex shrink-0 flex-wrap items-center justify-end gap-3">
            <button
              type="button"
              onClick={() => void downloadSelected()}
              disabled={selected.length === 0 || isDownloading}
              className="dark-button shrink-0 rounded border-0 bg-gray-900 px-3 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              {isDownloading ? "Downloading..." : `Download Selected${selected.length > 0 ? ` (${selected.length})` : ""}`}
            </button>
            <button
              type="button"
              onClick={() => {
                if (!data) return;
                createArchivedCompetition(data.competition.id, data.competition.name);
              }}
              disabled={
                !data ||
                isCreatingArchived !== null ||
                isActivatingArchived !== null ||
                isDeletingArchived !== null
              }
              className="dark-button shrink-0 rounded border-0 bg-gray-900 px-3 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"
            >
              Create New Archived Competition
            </button>
            </div>
          </div>
          {downloadError ? <p className="text-sm text-danger">{downloadError}</p> : null}
          {archived.length === 0 ? (
            <p className="text-sm text-muted">No competitions in archive.</p>
          ) : (
            <p className="text-sm text-muted">Select competitions to download their information. One downloads as a CSV. More than one is saved as a folder of CSV files in a single zip.</p>
          )}
        </section>
        {archived.map((item) => (
          <section key={item.id} className="overflow-hidden rounded border p-4 space-y-3">
            <div className="flex items-start gap-3">
              <input
                type="checkbox"
                checked={selected.includes(item.id)}
                onChange={() => toggleSelected(item.id)}
                aria-label={`Select ${item.name} for download`}
                className="mt-2 h-4 w-4 shrink-0"
              />
              <div className="min-w-0">
              <h2 className="text-left text-2xl font-bold leading-tight text-foreground">{item.name}</h2>
              <p className="mt-1 text-sm text-muted">
                {formatEventDate(item.eventDate)} · Highest Score: {item.winner ?? "TBD"} ·{" "}
                {item.finalSubmissionCount} final submission
                {item.finalSubmissionCount === 1 ? "" : "s"}
              </p>
              </div>
            </div>
            <DashboardTextActions>
              <DashboardTextButton
                onClick={() => void openArchivedDetails(item.id)}
                disabled={isLoadingArchivedDetails}
              >
                View Competition Details
              </DashboardTextButton>
            </DashboardTextActions>
            <div className="flex flex-wrap items-center justify-start gap-3">
              <button
                type="button"
                onClick={() => void deletePastCompetition(item.id, item.name)}
                disabled={isDeletingArchived === item.id}
                className="rounded border-0 px-3 py-2 disabled:cursor-not-allowed disabled:opacity-50"
                style={{ backgroundColor: "#EC3641", color: "#000000" }}
              >
                Delete Competition
              </button>
              <button
                type="button"
                onClick={() => void makeArchivedCompetitionLive(item.id, item.name)}
                disabled={
                  isActivatingArchived === item.id ||
                  isDeletingArchived === item.id ||
                  isCreatingArchived === item.id
                }
                className="dark-button rounded border-0 bg-gray-900 px-3 py-2 text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                Make Competition Live
              </button>
            </div>
          </section>
        ))}
      </main>
      <ArchivedDetailsModal details={viewingArchived} onClose={closeArchivedDetails} />
      <AdminConfirmDialogs
        pendingConfirm={pendingConfirm}
        onConfirm={handleConfirmDialog}
        onCancel={() => setPendingConfirm(null)}
      />
      <AdminPromptDialogs
        pendingPrompt={pendingPrompt}
        onSubmit={handlePromptSubmit}
        onCancel={() => setPendingPrompt(null)}
      />
    </>
  );
}
