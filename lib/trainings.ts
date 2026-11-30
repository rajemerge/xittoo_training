import { prisma } from "@/lib/prisma";
import type { TrainingOption } from "@/lib/training-types";

export async function getTrainingOptions(): Promise<TrainingOption[]> {
  const activeLink = { isActive: true, location: { isActive: true } };

  const rows = await prisma.training.findMany({
    where: { isActive: true, locations: { some: activeLink } },
    orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
    select: {
      id: true,
      name: true,
      description: true,
      duration: true,
      locations: {
        where: activeLink,
        orderBy: { location: { sortOrder: "asc" } },
        select: {
          location: { select: { id: true, name: true, address: true } },
        },
      },
    },
  });

  return rows.map((t) => ({
    id: t.id,
    name: t.name,
    description: t.description,
    duration: t.duration,
    locations: t.locations.map((l) => l.location),
  }));
}
