export type LocationOption = {
  id: number;
  name: string;
  address: string | null;
};

export type TrainingOption = {
  id: number;
  name: string;
  description: string | null;
  duration: string | null;
  locations: LocationOption[];
};
