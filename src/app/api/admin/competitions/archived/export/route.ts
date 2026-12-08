import { NextResponse } from "next/server";
import { getArchivedCompetitionDetails } from "@/lib/archived-competition-details";
import {
  archivedCompetitionCsv,
  archivedCompetitionFileName,
  archivedCompetitionsZip,
} from "@/lib/archived-competition-csv";
import { requireAdmin } from "@/lib/require-auth";

const MAX_EXPORT = 50;

export async function POST(request: Request) {
  const authResult = await requireAdmin();
  if (authResult.response) {
    return authResult.response;
  }

  const payload = await request.json().catch(() => null);
  const rawIds: unknown[] = Array.isArray(payload?.ids) ? payload.ids : [];
  const ids = [...new Set(rawIds.filter((id): id is string => typeof id === "string" && id.trim().length > 0))];

  if (ids.length === 0) {
    return NextResponse.json({ error: "Select at least one archived competition." }, { status: 400 });
  }

  if (ids.length > MAX_EXPORT) {
    return NextResponse.json({ error: `Select at most ${MAX_EXPORT} competitions at a time.` }, { status: 400 });
  }

  const details = [];
  for (const id of ids) {
    const competition = await getArchivedCompetitionDetails(id);
    if (!competition) {
      return NextResponse.json({ error: "One of the selected competitions was not found." }, { status: 404 });
    }
    if (competition.competition.isActive) {
      return NextResponse.json({ error: "Only archived competitions can be downloaded." }, { status: 400 });
    }
    details.push(competition);
  }

  if (details.length === 1) {
    const filename = archivedCompetitionFileName(details[0], new Map());
    return new NextResponse(archivedCompetitionCsv(details[0]), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Cache-Control": "no-store",
      },
    });
  }

  const zip = archivedCompetitionsZip(details);
  return new NextResponse(Buffer.from(zip), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="archived-competitions.zip"',
      "Cache-Control": "no-store",
    },
  });
}
