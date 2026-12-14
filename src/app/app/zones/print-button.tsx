"use client";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn-bark px-4 py-2 text-sm">
      Télécharger en PDF
    </button>
  );
}
