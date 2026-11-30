// Shared by the admin APIs: loads each registration's trainings with the location chosen for each one.
export const registrationTrainingsInclude = {
  orderBy: { id: "asc" },
  select: {
    trainingLocation: {
      select: {
        training: { select: { id: true, name: true } },
        location: { select: { id: true, name: true } },
      },
    },
  },
} as const;

type TrainingRow = {
  trainingLocation: {
    training: { id: number; name: string };
    location: { id: number; name: string };
  };
};

export function flattenTrainings(rows: TrainingRow[]) {
  return rows.map((r) => ({
    trainingId: r.trainingLocation.training.id,
    training: r.trainingLocation.training.name,
    locationId: r.trainingLocation.location.id,
    location: r.trainingLocation.location.name,
  }));
}
