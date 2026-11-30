import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";

// Options for the Training / Location filters on the applicants page.
// Includes inactive trainings and locations too, so older registrations can still be found.
export async function GET() {
  if (!(await isAdminAuthenticated())) return NextResponse.json({ message: "Unauthorized" }, { status: 401 });

  const [trainings, locations] = await Promise.all([
    prisma.training.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        id: true,
        name: true,
        locations: {
          orderBy: { location: { sortOrder: "asc" } },
          select: { location: { select: { id: true, name: true } } },
        },
      },
    }),
    prisma.location.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true },
    }),
  ]);

  return NextResponse.json({
    trainings: trainings.map((t) => ({ id: t.id, name: t.name, locations: t.locations.map((l) => l.location) })),
    locations,
  });
}
