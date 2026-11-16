export function AuthOrDivider({ label = 'Hoặc' }: { label?: string }) {
  return (
    <div className="relative py-1">
      <div className="absolute inset-0 flex items-center" aria-hidden>
        <span className="w-full border-t border-slate-200" />
      </div>
      <div className="relative flex justify-center text-xs font-medium uppercase tracking-wide text-slate-400">
        <span className="bg-white px-3">{label}</span>
      </div>
    </div>
  );
}
