"use client";
import { useState } from "react";

/** Champ mot de passe avec un bouton pour l'afficher (utile sur téléphone, où l'on tape à l'aveugle). */
export function PasswordField({ name, label, autoComplete, id }: { name: string; label: string; autoComplete: "current-password" | "new-password"; id?: string }) {
  const [visible, setVisible] = useState(false);
  const fieldId = id ?? name;
  return (
    <div>
      <label htmlFor={fieldId} className="label">{label}</label>
      <div className="relative">
        <input
          id={fieldId}
          name={name}
          type={visible ? "text" : "password"}
          required
          minLength={autoComplete === "new-password" ? 8 : undefined}
          maxLength={200}
          autoComplete={autoComplete}
          className="input pr-20"
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          className="absolute inset-y-0 right-0 px-4 text-sm text-ink/70 underline"
          aria-controls={fieldId}
          aria-pressed={visible}
        >
          {visible ? "Masquer" : "Afficher"}
        </button>
      </div>
      {autoComplete === "new-password" && <p className="mt-1 text-xs text-ink/60">Au moins 8 caractères.</p>}
    </div>
  );
}
