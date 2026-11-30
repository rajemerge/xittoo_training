"use client";

import { useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";

import provincesData from "@/app/data/provinces.json";
import districtsData from "@/app/data/districts.json";
import municipalitiesData from "@/app/data/municipalities.json";
import {
  EDUCATION_LEVELS,
  registrationSchema,
  toFieldErrors,
} from "@/lib/validation";
import { Turnstile, type TurnstileInstance } from "@marsidev/react-turnstile";
import type { TrainingOption } from "@/lib/training-types";
import { FaFacebookF, FaInstagram, FaTiktok, FaYoutube } from "react-icons/fa";

type Errors = Record<string, string>;

type Province = {
  code: string;
  name_en: string;
  name_ne: string;
};

type District = {
  code: string;
  name_en: string;
  name_ne: string;
  province_code: string;
};

type LocalLevel = {
  code: string;
  name_en: string;
  name_ne: string;
  district_code: string;
  province_code: string;
  type_en: string;
  type_ne: string;
};

const provinces = provincesData as Province[];
const districtsDataList = districtsData as District[];
const localLevels = municipalitiesData as LocalLevel[];

// Move keyboard focus to the error that appears first on the page
function focusFirstError(keys: string[]) {
  const els = keys
    .map((key) => document.getElementById(key))
    .filter((el): el is HTMLElement => !!el);

  els.sort((a, b) =>
    a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
  );

  els[0]?.focus();
}

export default function RegistrationForm({
  trainings,
}: {
  trainings: TrainingOption[];
}) {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;

  if (!siteKey) {
    throw new Error("Missing NEXT_PUBLIC_TURNSTILE_SITE_KEY");
  }
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneId, setDoneId] = useState<string | null>(null);

  const [hasExperience, setHasExperience] = useState(false);

  const [selectedProvince, setSelectedProvince] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState("");

  const [selectedMunicipality, setSelectedMunicipality] = useState("");

  const [token, setToken] = useState("");
  const turnstileRef = useRef<TurnstileInstance>(null);

  // trainingId -> chosen locationId. A key that exists means the training is ticked;
  // an empty string means ticked but no location chosen yet. Each training keeps its own choice.
  const [selection, setSelection] = useState<Record<string, string>>(() => {
    // Only one training on offer: start with it ticked (and its location, if it has just one)
    if (trainings.length === 1) {
      const only = trainings[0];
      return {
        [only.id]: only.locations.length === 1 ? only.locations[0].id : "",
      };
    }
    return {};
  });

  const districts = useMemo(
    () =>
      districtsDataList.filter(
        (district) => district.province_code === selectedProvince,
      ),
    [selectedProvince],
  );

  const municipalities = useMemo(
    () =>
      localLevels.filter(
        (item) =>
          item.district_code === selectedDistrict &&
          item.province_code === selectedProvince,
      ),
    [selectedDistrict, selectedProvince],
  );

  const inputClass = (name: string) =>
    `h-11 w-full min-w-0 rounded-xl border bg-[#f9fcff] px-3.5 text-sm text-[#0c1b33] outline-none transition placeholder:text-slate-400 focus:border-[#0a4da3] focus:ring-2 focus:ring-[#0a4da3]/10 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 ${
      errors[name] ? "border-red-500 bg-red-50" : "border-[#c8d7e9]"
    }`;

  const labelClass = "mb-1.5 block text-[13px] font-semibold text-[#173c70]";

  const err = (name: string) =>
    errors[name] ? (
      <p className="mt-1 text-xs font-medium text-red-600" id={`${name}-error`}>
        {errors[name]}
      </p>
    ) : null;

  const a11y = (name: string) => ({
    "aria-invalid": errors[name] ? true : undefined,
    "aria-describedby": errors[name] ? `${name}-error` : undefined,
  });

  function clearError(key: string) {
    setErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function toggleTraining(training: TrainingOption) {
    setSelection((prev) => {
      const next = { ...prev };
      if (training.id in next) delete next[training.id];
      else
        next[training.id] =
          training.locations.length === 1 ? training.locations[0].id : "";
      return next;
    });
    clearError("trainings");
    clearError(`training-${training.id}`);
  }

  function chooseLocation(trainingId: string, locationId: string) {
    setSelection((prev) => ({ ...prev, [trainingId]: locationId }));
    clearError(`training-${trainingId}`);
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");

    if (!token) {
      setFormError("Please complete the CAPTCHA before registering.");
      return;
    }
    const fd = new FormData(e.currentTarget);

    // Every ticked training needs exactly one location
    const ticked = trainings.filter((t) => t.id in selection);
    const pairs = ticked
      .filter((t) => selection[t.id])
      .map((t) => ({ training_id: t.id, location_id: selection[t.id] }));

    const payload = {
      fullName: fd.get("fullName"),
      phone: fd.get("phone"),
      email: fd.get("email") ?? "",
      age: fd.get("age"),
      gender: fd.get("gender") ?? undefined,

      province:
        provinces.find((item) => item.code === String(fd.get("province") ?? ""))
          ?.name_en ?? "",
      district:
        districtsDataList.find(
          (item) =>
            item.code === String(fd.get("district") ?? "") &&
            item.province_code === String(fd.get("province") ?? ""),
        )?.name_en ?? "",
      municipality: fd.get("municipality") ?? "",
      address: fd.get("streetAddress"),
      education: fd.get("education"),
      referralSource: fd.get("referralSource") ?? "",
      trainings: pairs,

      hasExperience,
      experienceNote: hasExperience
        ? (fd.get("experienceNote") ?? "")
        : undefined,

      consent: fd.get("consent") === "on",
      website: fd.get("website") ?? "",
      captchaToken: token,
    };

    const check = registrationSchema.safeParse(payload);

    const fieldErrors: Errors = check.success ? {} : toFieldErrors(check.error);

    // Per-training messages replace the generic "select at least one" when something is ticked
    if (ticked.length > 0) delete fieldErrors.trainings;
    for (const t of ticked) {
      if (!selection[t.id])
        fieldErrors[`training-${t.id}`] = `Choose one location for ${t.name}`;
    }

    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      focusFirstError(Object.keys(fieldErrors));
      return;
    }

    if (!check.success) return; // not reachable, narrows the type

    setErrors({});
    setSubmitting(true);

    try {
      const res = await fetch("/api/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(check.data),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.errors) {
          setErrors(data.errors);
        }

        setFormError(data.message ?? "Something went wrong. Please try again.");

        return;
      }

      console.log(data);

      setDoneId(data.registrationNo);
    } catch {
      setFormError(
        "Could not reach the server. Check your internet connection and try again.",
      );
    } finally {
      // A captcha token works only once, so ask for a fresh one after every attempt
      turnstileRef.current?.reset();
      setToken("");
      setSubmitting(false);
    }
  }

  if (trainings.length === 0) {
    return (
      <div
        className="rounded-2xl border border-[#d6e3f3] border-t-[7px] border-t-[#ffd60a] bg-white p-6 shadow-xl shadow-blue-900/10"
        role="status"
      >
        <h2 className="text-2xl font-bold text-[#052f6b]">
          Registration is closed
        </h2>
        <p className="mt-2 text-sm text-[#3a4d6b]">
          There are no trainings open for registration right now. Please check
          back soon.
        </p>
      </div>
    );
  }

  if (doneId !== null) {
    return (
      <div
        className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-[#dce7f5] border-t-[6px] border-t-[#ffd60a] bg-white shadow-xl shadow-blue-900/10"
        role="status"
      >
        {/* Success Header */}
        <div className="px-6 pb-7 pt-9 text-center sm:px-9">
          <div className="mx-auto mb-5 flex h-19 w-19 items-center justify-center rounded-full bg-green-50 ring-8 ring-green-50/50">
            <span className="text-5xl font-bold text-green-600">✓</span>
          </div>

          <span className="inline-flex items-center gap-2 rounded-full bg-green-50 px-3 py-1.5 text-[11px] font-bold uppercase tracking-wider text-green-700">
            <span className="h-1.5 w-1.5 rounded-full bg-green-500" />
            Registration Successful
          </span>

          <h2 className="mt-4 text-2xl font-extrabold tracking-tight text-[#073b82] sm:text-3xl">
            Thank You for Registering!
          </h2>

          <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-[#64748b]">
            Thank you for downloading the Xittoo Sewa app and registering for
            our Free Technician Training Program. Your application has been
            successfully submitted!
          </p>
        </div>

        {/* Registration Number */}
        <div className="mx-6 rounded-2xl border border-blue-100 bg-linear-to-br from-[#edf6ff] to-[#f8fbff] p-6 text-center sm:mx-9">
          <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-[#64748b]">
            Your Registration Number
          </p>

          <p className="mt-3 text-3xl font-black tracking-normal text-[#073b82]">
            {String(doneId).padStart(4, "0")}
          </p>

          <div className="mx-auto mt-3 h-1 w-10 rounded-full bg-[#ffd60a]" />

          <p className="mt-3 text-xs text-slate-500">
            Keep this number safe for future reference.
          </p>
        </div>

        <div className="mx-6 mt-5 rounded-2xl border border-amber-200 bg-[#fffbea] p-5 sm:mx-9">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-xl">
              📢
            </div>

            <h3 className="text-sm font-extrabold text-[#073b82]">
              Stay Updated on Selection Results!
            </h3>
          </div>

          <p className="mt-3 text-sm leading-6 text-slate-600">
            Our team will review your application. Selection results and further
            training updates will be announced through the Xittoo Sewa app and
            our official social media pages.
          </p>

          <p className="mt-3 text-xs leading-5 text-[#64748b]">
            <span className="font-bold text-[#173c70]">
              Selection Criteria:
            </span>{" "}
            Please download the Xittoo Sewa app and follow at least one of our
            official social media pages to stay eligible for selection.
          </p>
        </div>

        {/* Social Media Links */}
        <div className="px-6 pb-7 pt-7 sm:px-9">
          <h3 className="mb-2 text-center text-base font-extrabold text-[#073b82]">
            Follow Xittoo Sewa
          </h3>

          <p className="mb-5 text-center text-xs text-slate-500">
            Stay connected for announcements and updates.
          </p>

          <div className="flex items-center justify-center gap-4">
            <a
              href="https://www.facebook.com/xittootech"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Facebook"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1877F2] text-xl text-white shadow-md transition hover:-translate-y-1 hover:shadow-lg"
            >
              <FaFacebookF />
            </a>

            <a
              href="https://www.instagram.com/xittoo"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Instagram"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-linear-to-tr from-yellow-400 via-pink-500 to-purple-600 text-xl text-white shadow-md transition hover:-translate-y-1 hover:shadow-lg"
            >
              <FaInstagram />
            </a>

            <a
              href="https://www.tiktok.com/@xittootech"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="TikTok"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-black text-xl text-white shadow-md transition hover:-translate-y-1 hover:shadow-lg"
            >
              <FaTiktok />
            </a>

            <a
              href="https://www.youtube.com/@xittootech"
              target="_blank"
              rel="noopener noreferrer"
              aria-label="YouTube"
              className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FF0000] text-xl text-white shadow-md transition hover:-translate-y-1 hover:shadow-lg"
            >
              <FaYoutube />
            </a>
          </div>

          {/* Footer */}
          <div className="mt-7 border-t border-slate-100 pt-6 text-center">
            <p className="text-sm font-extrabold text-[#0a4da3]">Team Xittoo</p>

            <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">
              Skills • Services • Opportunities
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="w-full min-w-0 overflow-hidden rounded-2xl border border-[#d6e3f3] border-t-[7px] border-t-[#ffd60a] bg-white shadow-xl shadow-blue-900/10"
    >
      <div className="m-4">
        <h2
          id="form-title"
          className="text-3xl font-bold leading-tight text-[#052f6b] sm:text-4xl"
        >
          Register for the training
        </h2>

        <p className="mt-1 ml-1 text-sm leading-relaxed text-[#3a4d6b]">
          It takes about few second. Fields marked{" "}
          <span className="font-bold text-red-600">*</span> are required.
        </p>
      </div>

      <div className="space-y-5 p-4 sm:p-6">
        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="fullName" className={labelClass}>
              Full name <span className="text-red-600">*</span>
            </label>

            <input
              id="fullName"
              name="fullName"
              autoComplete="name"
              placeholder="Enter your full name"
              className={inputClass("fullName")}
              {...a11y("fullName")}
            />

            {err("fullName")}
          </div>

          <div>
            <label htmlFor="phone" className={labelClass}>
              Mobile number <span className="text-red-600">*</span>
            </label>

            <input
              id="phone"
              name="phone"
              inputMode="numeric"
              maxLength={10}
              placeholder="98XXXXXXXX"
              autoComplete="tel"
              className={inputClass("phone")}
              {...a11y("phone")}
            />

            {err("phone")}
          </div>

          <div>
            <label htmlFor="age" className={labelClass}>
              Age <span className="text-red-600">*</span>
            </label>

            <input
              id="age"
              name="age"
              type="number"
              inputMode="numeric"
              min={16}
              max={60}
              placeholder="Enter your age"
              className={inputClass("age")}
              {...a11y("age")}
            />

            {err("age")}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="email" className={labelClass}>
              Email{" "}
              {/* <span className="font-normal text-slate-400">(Optional)</span> */}
            </label>

            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="yourname@example.com"
              className={inputClass("email")}
              {...a11y("email")}
            />

            {err("email")}
          </div>

          <fieldset className="min-w-0 sm:col-span-2" id="gender" tabIndex={-1}>
            <legend className={labelClass}>
              Gender <span className="text-red-600">*</span>
            </legend>

            <div className="grid grid-cols-3 gap-2">
              {[
                ["MALE", "Male"],
                ["FEMALE", "Female"],
                ["OTHER", "Other"],
              ].map(([value, label]) => (
                <label key={value} className="cursor-pointer">
                  <input
                    type="radio"
                    name="gender"
                    value={value}
                    className="peer sr-only"
                  />

                  <span className="flex h-11 items-center justify-center rounded-xl border border-[#c8d7e9] bg-[#f9fcff] text-sm font-semibold text-[#52647f] transition peer-checked:border-[#0a4da3] peer-checked:bg-[#0a4da3] peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#ffd60a]">
                    {label}
                  </span>
                </label>
              ))}
            </div>

            {err("gender")}
          </fieldset>
        </div>

        <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="province" className={labelClass}>
              Province <span className="text-red-600">*</span>
            </label>

            <select
              id="province"
              name="province"
              value={selectedProvince}
              onChange={(e) => {
                setSelectedProvince(e.target.value);
                setSelectedDistrict("");
                setSelectedMunicipality("");
              }}
              className={inputClass("province")}
              {...a11y("province")}
            >
              <option value="">Select province</option>

              {provinces.map((province) => (
                <option key={province.code} value={province.code}>
                  {province.name_en}
                </option>
              ))}
            </select>

            {err("province")}
          </div>

          <div>
            <label htmlFor="district" className={labelClass}>
              District <span className="text-red-600">*</span>
            </label>

            <select
              id="district"
              name="district"
              value={selectedDistrict}
              disabled={!selectedProvince}
              onChange={(e) => {
                setSelectedDistrict(e.target.value);
                setSelectedMunicipality("");
              }}
              className={inputClass("district")}
              {...a11y("district")}
            >
              <option value="">Select district</option>

              {districts.map((district) => (
                <option key={district.code} value={district.code}>
                  {district.name_en}
                </option>
              ))}
            </select>

            {err("district")}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="municipality" className={labelClass}>
              Municipality / Rural Municipality{" "}
              <span className="text-red-600">*</span>
            </label>

            <select
              id="municipality"
              name="municipality"
              value={selectedMunicipality}
              disabled={!selectedDistrict}
              onChange={(e) => setSelectedMunicipality(e.target.value)}
              className={inputClass("municipality")}
              {...a11y("municipality")}
            >
              <option value="">Select municipality</option>

              {municipalities.map((municipality) => (
                <option key={municipality.name_en} value={municipality.name_en}>
                  {municipality.name_en}
                </option>
              ))}
            </select>

            {err("municipality")}
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="streetAddress" className={labelClass}>
              Street / Tole / Ward
              {/* <span className="text-red-600">*</span> */}
            </label>

            <input
              id="streetAddress"
              name="streetAddress"
              autoComplete="street-address"
              placeholder="e.g. Ward 5, Banepa, near bus park"
              className={inputClass("streetAddress")}
              {...a11y("streetAddress")}
            />

            {err("streetAddress")}
          </div>
        </div>

        <fieldset id="trainings" tabIndex={-1} className="min-w-0 outline-none">
          <legend className={labelClass}>
            Training programs <span className="text-red-600">*</span>
          </legend>

          {/* <p className="-mt-0.5 mb-2.5 text-xs leading-5 text-[#52647f]">
            Tick one or more. For each one, choose the single location where you
            will attend.
          </p> */}

          <div className="space-y-2.5">
            {trainings.map((training) => {
              const ticked = training.id in selection;
              const key = `training-${training.id}`;

              return (
                <div
                  key={training.id}
                  id={key}
                  tabIndex={-1}
                  className={`rounded-xl border outline-none transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#ffd60a] ${
                    ticked
                      ? "border-[#0a4da3] bg-[#eef5ff]"
                      : "border-[#c8d7e9] bg-[#f9fcff]"
                  }`}
                >
                  <label className="flex cursor-pointer items-start gap-3 p-3.5">
                    <input
                      type="checkbox"
                      checked={ticked}
                      onChange={() => toggleTraining(training)}
                      className="peer sr-only"
                    />

                    <span
                      aria-hidden="true"
                      className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 border-[#c8d7e9] bg-white text-transparent transition peer-checked:border-[#0a4da3] peer-checked:bg-[#0a4da3] peer-checked:text-[#ffd60a] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#ffd60a]"
                    >
                      <svg
                        viewBox="0 0 24 24"
                        className="h-3.5 w-3.5"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M5 12.5l4.5 4.5L19 7" />
                      </svg>
                    </span>

                    <span className="min-w-0">
                      <span className="block text-sm font-bold leading-snug text-[#052f6b]">
                        {training.name}
                      </span>

                      {(training.duration || training.description) && (
                        <span className="mt-0.5 block text-xs leading-5 text-[#52647f]">
                          {[training.duration, training.description]
                            .filter(Boolean)
                            .join(" · ")}
                        </span>
                      )}
                    </span>
                  </label>

                  {ticked && (
                    <fieldset
                      className="min-w-0 px-3.5 pb-3.5 sm:pl-11"
                      aria-describedby={
                        errors[key] ? `${key}-error` : undefined
                      }
                    >
                      <legend className="mb-2 text-xs font-semibold text-[#173c70]">
                        Location for this training
                        {training.locations.length > 1 ? " (choose one)" : ""}
                      </legend>

                      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                        {training.locations.map((location) => (
                          <label key={location.id} className="cursor-pointer">
                            <input
                              type="radio"
                              name={`location-${training.id}`}
                              value={location.id}
                              checked={selection[training.id] === location.id}
                              onChange={() =>
                                chooseLocation(training.id, location.id)
                              }
                              className="peer sr-only"
                            />

                            <span className="relative flex min-h-11 flex-col justify-center rounded-lg border border-[#c8d7e9] bg-white py-2 pl-10 pr-3 text-sm font-semibold text-[#173c70] transition before:absolute before:left-3 before:top-1/2 before:h-4 before:w-4 before:-translate-y-1/2 before:rounded-full before:border-2 before:border-[#c8d7e9] before:bg-white peer-checked:border-[#0a4da3] peer-checked:bg-[#e6f0ff] peer-checked:before:border-[5px] peer-checked:before:border-[#0a4da3] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#ffd60a]">
                              {location.name}

                              {location.address && (
                                <span className="text-xs font-normal text-[#52647f]">
                                  {location.address}
                                </span>
                              )}
                            </span>
                          </label>
                        ))}
                      </div>

                      {err(key)}
                    </fieldset>
                  )}
                </div>
              );
            })}
          </div>

          {err("trainings")}
        </fieldset>

        <div>
          <label htmlFor="education" className={labelClass}>
            Education <span className="text-red-600">*</span>
          </label>

          <select
            id="education"
            name="education"
            defaultValue=""
            className={inputClass("education")}
            {...a11y("education")}
          >
            <option value="" disabled>
              Select education
            </option>

            {EDUCATION_LEVELS.map((level) => (
              <option key={level} value={level}>
                {level}
              </option>
            ))}
          </select>

          {err("education")}
        </div>

        <div>
          <label htmlFor="referralSource" className={labelClass}>
            How did you hear about this training program?
          </label>

          <input
            id="referralSource"
            name="referralSource"
            type="text"
            maxLength={150}
            placeholder="e.g. Facebook, local cooperative, friends, community..."
            className={inputClass("referralSource")}
            {...a11y("referralSource")}
          />

          {err("referralSource")}
        </div>

        <div className="">
          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={hasExperience}
              onChange={(e) => setHasExperience(e.target.checked)}
              className="h-4 w-4 shrink-0 accent-[#0a4da3]"
            />

            <span className="text-sm font-medium text-[#173c70]">
              I have worked on appliance repair before
            </span>
          </label>

          {hasExperience && (
            <div className="mt-3">
              <label htmlFor="experienceNote" className={labelClass}>
                Describe your experience
              </label>

              <textarea
                id="experienceNote"
                name="experienceNote"
                rows={2}
                maxLength={500}
                placeholder="Example: AC servicing, fridge repair..."
                className={`${inputClass("experienceNote")} h-auto min-h-20 resize-y py-3`}
                {...a11y("experienceNote")}
              />

              {err("experienceNote")}
            </div>
          )}
        </div>

        <section className="">
          <label className="flex cursor-pointer items-start gap-3 rounded-xl">
            <input
              id="consent"
              type="checkbox"
              name="consent"
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#0a4da3]"
              {...a11y("consent")}
            />

            <span className="text-xs font-semibold text-[#52647f]">
              I confirm that the information provided above is correct and I can
              attend each selected training at the location I chose.{" "}
              {/* <span className="font-bold text-red-600">*</span> */}
            </span>
          </label>

          {err("consent")}
        </section>

        {formError && (
          <p
            className="rounded-lg border-l-4 border-red-600 bg-red-50 px-4 py-3 text-sm font-medium leading-relaxed text-red-700"
            role="alert"
          >
            {formError}
          </p>
        )}

        <Turnstile
          ref={turnstileRef}
          className="w-full"
          siteKey={siteKey}
          options={{
            size: "flexible",
            theme: "auto",
          }}
          onSuccess={(token) => {
            setToken(token);
            setFormError("");
          }}
          onError={() => {
            setToken("");
            setFormError(
              "CAPTCHA failed to load. Please refresh and try again.",
            );
          }}
          onExpire={() => {
            setToken("");
            setFormError("CAPTCHA expired. Please verify again.");
          }}
        />

        <div className="border-t border-[#e5edf7] pt-5">
          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#ffd60a] px-5 py-3 text-sm font-bold text-[#052f6b] shadow-[0_3px_0_#052f6b] transition hover:bg-[#ffca05] active:translate-y-0.5 active:shadow-none disabled:cursor-wait disabled:opacity-60"
          >
            {submitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-[#052f6b]/30 border-t-[#052f6b]" />
                Registering...
              </>
            ) : (
              <>
                Register now
                <span aria-hidden="true">→</span>
              </>
            )}
          </button>

          <p className="mt-3 text-center text-[11px] leading-relaxed text-slate-500">
            By registering, you agree to be contacted by the Xittoo Sewa team
            regarding the training program.
          </p>
        </div>
      </div>
    </form>
  );
}
