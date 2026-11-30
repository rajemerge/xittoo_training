import { NextResponse, connection } from "next/server";
import { getTrainingOptions } from "@/lib/trainings";

export async function GET() {
  await connection();
  try {
    const trainings = await getTrainingOptions();
    return NextResponse.json({ trainings });
  } catch (err) {
    console.error("Loading trainings failed:", err);
    return NextResponse.json(
      { message: "Could not load trainings." },
      { status: 500 },
    );
  }
}
