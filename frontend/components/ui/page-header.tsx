import { ReactNode } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
      <div className="max-w-3xl space-y-3">
        <div className="status-pill inline-flex rounded-full px-3 py-1 text-[11px] uppercase tracking-[0.34em] text-sky-200/80">
          {eyebrow}
        </div>
        <div>
          <h2 className="text-4xl font-semibold tracking-tight text-white md:text-5xl">{title}</h2>
          <p className="mt-3 max-w-2xl text-base leading-7 text-slate-400 md:text-lg">{description}</p>
        </div>
      </div>
      {actions ? <div>{actions}</div> : null}
    </div>
  );
}
