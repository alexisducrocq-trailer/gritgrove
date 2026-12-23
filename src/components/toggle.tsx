/** Volet dépliable. À l'impression, tous les volets s'ouvrent (voir PrintOpenAll). */
export function Toggle({ title, hint, id, children }: { title: string; hint?: string; id?: string; children: React.ReactNode }) {
  return (
    <details id={id} className="group break-inside-avoid rounded-[18px] border border-line bg-white print:rounded-lg">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-4 sm:px-5 [&::-webkit-details-marker]:hidden print:px-3 print:py-2">
        <span>
          <span className="block font-semibold text-ink print:text-[13px]">{title.replace(/ ([?!:;])/g, "\u00a0$1")}</span>
          {hint && <span className="mt-0.5 block text-sm text-muted print:text-[11px]">{hint}</span>}
        </span>
        <span aria-hidden="true" className="text-2xl leading-none text-rust transition-transform group-open:rotate-45 print:hidden">+</span>
      </summary>
      <div className="space-y-3 border-t border-line p-4 leading-relaxed text-ink/85 sm:px-5 print:space-y-1.5 print:px-3 print:py-2 print:text-[11.5px] print:leading-snug">{children}</div>
    </details>
  );
}
