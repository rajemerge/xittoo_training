import { Suspense } from "react";
import Image from "next/image";
import { connection } from "next/server";
import RegistrationForm from "./components/RegistrationForm";
import { getTrainingOptions } from "@/lib/trainings";

async function RegistrationFormLoader() {
  await connection();

  let trainings;

  try {
    trainings = await getTrainingOptions();
  } catch (err) {
    console.error("Loading trainings failed:", err);
  }

  if (trainings === undefined) {
    return (
      <div
        className="rounded-2xl border border-[#d6e3f3] border-t-[7px] border-t-[#ffd60a] bg-white p-6 shadow-xl shadow-blue-900/10"
        role="alert"
      >
        <h2 className="text-2xl font-bold text-[#052f6b]">Please try again</h2>
        <p className="mt-2 text-sm text-[#3a4d6b]">
          We could not load the training list right now. Refresh the page in a
          moment.
        </p>
      </div>
    );
  }

  return <RegistrationForm trainings={trainings} />;
}

function FormSkeleton() {
  return (
    <div className="space-y-4 rounded-2xl border border-[#d6e3f3] border-t-[7px] border-t-[#ffd60a] bg-white p-6 shadow-xl shadow-blue-900/10">
      <div className="h-9 w-3/4 animate-pulse rounded bg-blue-100" />

      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="h-11 animate-pulse rounded-xl bg-slate-100" />
      ))}
    </div>
  );
}

export default function Page() {
  return (
    <main className="min-h-screen bg-[#f3f8ff] px-3 py-5 sm:px-6 sm:py-8">
      <div className="mx-auto grid max-w-6xl grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(380px,0.9fr)] lg:gap-8">
        <section className="overflow-hidden rounded-2xl bg-white shadow-lg shadow-blue-900/5">
          <Image
            src="/xittootraining.png"
            alt="Xittoo Sewa Free Technician Training - Two months of home appliance repair and maintenance training in Banepa"
            width={1024}
            height={1536}
            priority
            sizes="(max-width: 1024px) 100vw, 55vw"
            className="hidden lg:block h-auto w-full"
          />
        </section>

        <section
          className="min-w-0 lg:sticky lg:top-6"
          aria-labelledby="form-title"
        >
          <Suspense fallback={<FormSkeleton />}>
            <RegistrationFormLoader />
          </Suspense>
        </section>
      </div>
    </main>
  );
}
