import { z } from "zod";

export const EDUCATION_LEVELS = [
  "Below SEE",
  "SEE passed",
  "+2 / Intermediate",
  "Diploma / Technical (CTEVT)",
  "Bachelor's or above",
] as const;

export const trainingChoiceSchema = z.object({
  training_id: z.coerce.number().int().positive("Missing training"),
  location_id: z.coerce.number().int().positive("Choose one location"),
});

export type TrainingChoice = z.infer<typeof trainingChoiceSchema>;

export const registrationSchema = z
  .object({
    fullName: z.string().trim().min(3, "Enter your full name").max(120),

    phone: z
      .string()
      .trim()
      .regex(
        /^9[78]\d{8}$/,
        "Enter a 10-digit mobile number starting with 97 or 98",
      ),

    email: z
      .string()
      .trim()
      .email("Enter a valid email address")
      .max(191)
      .optional()
      .or(z.literal("")),

    age: z.coerce
      .number({ invalid_type_error: "Enter your age" })
      .int("Enter a whole number")
      .min(16, "You must be at least 16 years old")
      .max(60, "Enter an age of 60 or below"),

    gender: z.enum(["MALE", "FEMALE", "OTHER"], {
      message: "Select your gender",
    }),

    province: z.string().min(1, "Select your province"),
    district: z.string().min(1, "Select your district"),
    municipality: z.string().min(1, "Select your municipality"),

    address: z.string().trim().max(255).optional(),

    trainings: z
      .array(trainingChoiceSchema)
      .min(1, "Select at least one training")
      .max(20, "Too many trainings selected"),

    education: z.enum(EDUCATION_LEVELS, {
      message: "Select your education level",
    }),

    referralSource: z.string().trim().max(150).optional(),

    hasExperience: z.boolean(),

    experienceNote: z
      .string()
      .trim()
      .max(500, "Keep this under 500 characters")
      .optional(),

    consent: z.literal(true, {
      message: "Confirm that your details are correct",
    }),

    website: z.string().max(0).optional(),
    captchaToken: z.string().min(1, "Please complete CAPTCHA"),
  })
  .superRefine((d, ctx) => {
    const ids = d.trainings.map((t) => t.training_id);
    if (new Set(ids).size !== ids.length) {
      ctx.addIssue({
        code: "custom",
        path: ["trainings"],
        message: "Each training can be selected only once",
      });
    }
  });

export type RegistrationInput = z.infer<typeof registrationSchema>;

export function toFieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};

  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }

  return out;
}
