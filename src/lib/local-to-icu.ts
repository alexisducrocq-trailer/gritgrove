import type { IcuEvent } from "./intervals";

type LocalRow = { externalId: string; date: string; sport: string; name: string; description: string; durationMinutes: number; doneAt: Date | null };

/** Séances gardées dans GritGrove encore à faire (à partir de `today`), au format d'un événement intervals.icu. */
export function localToIcuEvents(rows: LocalRow[], today: string): Partial<IcuEvent>[] {
  return rows
    .filter((r) => !r.doneAt && r.date >= today)
    .map((r) => ({
      category: "WORKOUT",
      start_date_local: `${r.date}T00:00:00`,
      type: r.sport,
      name: r.name,
      description: r.description,
      moving_time: r.durationMinutes * 60,
      external_id: r.externalId,
    }));
}
