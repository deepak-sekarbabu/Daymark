export default function PageHeader({ title, subtitle, actions, children }) {
  return (
    <header className="mb-6 sm:mb-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-balance text-[2.2rem] font-extrabold leading-[0.98] tracking-[-0.035em] sm:text-5xl">
            {title}
          </h1>
          {subtitle ? (
            <p className="mt-2.5 max-w-2xl text-pretty text-[0.98rem] leading-relaxed text-soft sm:text-base">
              {subtitle}
            </p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>
        ) : null}
      </div>
      {children}
    </header>
  );
}
