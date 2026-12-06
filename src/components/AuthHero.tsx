"use client";

export type Brand = { app_name: string; institute_name: string; institute_logo: string; allow_student_signup?: boolean };

/** Branded left half of the sign-in and sign-up pages (hidden on small screens). */
export function AuthHero({ brand }: { brand: Brand | null }) {
  return (
    <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-brand-700 via-brand-600 to-indigo-700 p-12 text-white lg:flex">
      <div className="flex items-center gap-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={brand?.institute_logo || "/icon.svg"} alt="" className="h-10 w-10 rounded-xl bg-white/10 object-contain" />
        <span className="text-xl font-bold">{brand?.app_name ?? "TypeMaster Pro"}</span>
      </div>
      <div>
        <h1 className="text-4xl leading-tight font-bold">Type faster.<br />Type better.<br /><span className="font-mangal">हिंदी भी।</span></h1>
        <p className="mt-4 max-w-md text-brand-100">Structured lessons, live finger guidance and exam-pattern tests in English, Hindi Mangal (InScript &amp; Remington GAIL) and Kruti Dev.</p>
        <div className="mt-8 grid max-w-md grid-cols-3 gap-3 text-center text-sm">
          {[["33+", "Lessons"], ["6", "Games"], ["7", "Layouts"]].map(([n, l]) => (
            <div key={l} className="rounded-xl bg-white/10 p-3"><div className="text-2xl font-bold">{n}</div>{l}</div>
          ))}
        </div>
      </div>
      <div className="text-sm text-brand-200">{brand?.institute_name}</div>
    </div>
  );
}
