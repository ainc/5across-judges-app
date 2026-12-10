import { NextResponse } from "next/server";
import { archivedCompetitionMatchesActive } from "@/lib/competition-snapshot";
import { ensureJudgeLogins, JudgeLoginError } from "@/lib/judge-logins";
import { getArchivedCompetitionDetails } from "@/lib/archived-competition-details";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/require-auth";

type RouteContext = {
  params: Promise<{ id: string }>;
};

export async function GET(_request: Request, context: RouteContext) {
  const authResult = await requireAdmin();
  if (authResult.response) {
    return authResult.response;
  }

  const { id } = await context.params;

  const details = await getArchivedCompetitionDetails(id);
  if (!details) {
    return NextResponse.json({ error: "Competition not found." }, { status: 404 });
  }

  return NextResponse.json(details);
}

export async function DELETE(_request: Request, context: RouteContext) {
  const authResult = await requireAdmin();
  if (authResult.response) {
    return authResult.response;
  }

  const { id } = await context.params;

  const competition = await prisma.competition.findUnique({
    where: { id },
    select: { id: true, name: true, isActive: true },
  });

  if (!competition) {
    return NextResponse.json({ error: "Competition not found." }, { status: 404 });
  }

  if (competition.isActive) {
    return NextResponse.json({ error: "The active competition cannot be deleted." }, { status: 400 });
  }

  await prisma.competition.delete({
    where: { id },
  });

  return NextResponse.json({ ok: true, deletedCompetitionId: id, deletedCompetitionName: competition.name });
}

export async function POST(_request: Request, context: RouteContext) {
  const authResult = await requireAdmin();
  if (authResult.response) {
    return authResult.response;
  }

  const { id } = await context.params;

  const competition = await prisma.competition.findUnique({
    where: { id },
    select: { id: true, name: true, isActive: true },
  });

  if (!competition) {
    return NextResponse.json({ error: "Competition not found." }, { status: 404 });
  }

  if (!competition.isActive) {
    if (await archivedCompetitionMatchesActive(id)) {
      return NextResponse.json({ error: "This competition cannot be made live due to current active competition sharing identical name." }, { status: 409 });
    }

    await prisma.$transaction([
      prisma.competition.updateMany({
        where: { isActive: true },
        data: { isActive: false },
      }),
      prisma.competition.update({
        where: { id },
        data: { isActive: true },
      }),
    ]);
  }

  const judges = await prisma.judge.findMany({
    where: { competitionId: id },
    select: { username: true },
  });
  try {
    await ensureJudgeLogins(judges.map((judge) => judge.username));
  } catch (error) {
    if (error instanceof JudgeLoginError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    throw error;
  }

  return NextResponse.json({
    ok: true,
    activatedCompetitionId: id,
    activatedCompetitionName: competition.name,
  });
}
