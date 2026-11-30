import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { isAdminAuthenticated } from "@/lib/admin-auth";
import {
  flattenTrainings,
  registrationTrainingsInclude,
} from "@/lib/registration-trainings";

export async function GET(req: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);

  const q = searchParams.get("q")?.trim() ?? "";
  const status = searchParams.get("status") ?? "ALL";

  // URL parameters are strings, convert database IDs to numbers.
  const trainingParam = searchParams.get("training")?.trim();
  const locationParam = searchParams.get("location")?.trim();

  const trainingId =
    trainingParam && trainingParam !== "ALL"
      ? Number(trainingParam)
      : undefined;

  const locationId =
    locationParam && locationParam !== "ALL"
      ? Number(locationParam)
      : undefined;

  const validStatuses = [
    "PENDING",
    "SHORTLISTED",
    "SELECTED",
    "REJECTED",
  ] as const;

  // Validate numeric IDs before querying Prisma.
  if (
    (trainingParam &&
      trainingParam !== "ALL" &&
      (!Number.isSafeInteger(trainingId) || trainingId! <= 0)) ||
    (locationParam &&
      locationParam !== "ALL" &&
      (!Number.isSafeInteger(locationId) || locationId! <= 0))
  ) {
    return NextResponse.json(
      { message: "Invalid training or location ID" },
      { status: 400 },
    );
  }

  const rows = await prisma.registration.findMany({
    where: {
      ...(validStatuses.includes(status as (typeof validStatuses)[number])
        ? {
            status: status as (typeof validStatuses)[number],
          }
        : {}),

      // Match training and location on the SAME relationship row.
      ...(trainingId !== undefined || locationId !== undefined
        ? {
            trainings: {
              some: {
                ...(trainingId !== undefined ? { trainingId } : {}),
                ...(locationId !== undefined ? { locationId } : {}),
              },
            },
          }
        : {}),

      // Search registrations.
      ...(q
        ? {
            OR: [
              { fullName: { contains: q } },
              { phone: { contains: q } },
              { registrationNo: { contains: q } },
              { district: { contains: q } },
            ],
          }
        : {}),
    },

    orderBy: {
      createdAt: "desc",
    },

    select: {
      id: true,
      registrationNo: true,
      fullName: true,
      phone: true,
      email: true,
      district: true,
      municipality: true,
      status: true,
      createdAt: true,
      trainings: registrationTrainingsInclude,
    },
  });

  return NextResponse.json(
    rows.map(({ trainings, ...row }) => ({
      ...row,
      trainings: flattenTrainings(trainings),
    })),
  );
}
