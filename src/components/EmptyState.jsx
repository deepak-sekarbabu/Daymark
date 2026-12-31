export default function EmptyState({ icon: Icon, title, description, action, tone = 'sun' }) {
  return (
    <div className="flex flex-col items-center justify-center px-5 py-11 text-center">
      <div
        className="mb-4 flex h-14 w-14 -rotate-3 items-center justify-center rounded-2xl border-2 border-line text-on-accent shadow-pop-sm"
        style={{ background: `var(--color-${tone})` }}
      >
        <Icon size={26} strokeWidth={2.3} aria-hidden="true" />
      </div>
      <h3 className="text-balance text-lg font-extrabold tracking-[-0.015em]">{title}</h3>
      <p className="mt-1.5 max-w-sm text-pretty text-sm leading-relaxed text-soft">
        {description}
      </p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
