import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/db";
import { APP_URL } from "@/lib/env";
import { sendEmail, escapeHtml } from "@/lib/email";
import { parisClock } from "@/lib/reminders";
import { DISAPPOINTMENT } from "@/lib/survey";

/**
 * Point hebdo du lundi 8 h (heure de Paris), envoyé à COACH_CONTACT_EMAIL.
 * Que des compteurs, les avis et les réponses au questionnaire : aucune adresse email,
 * aucun contenu de conversation ni donnée de santé. Les testeurs y sont désignés par un code court.
 * Ce mail sert aussi de source au point hebdo rédigé par Claude dans le projet.
 */
export const WEEKLY_SUBJECT_PREFIX = "GritGrove : point hebdo";

type Row = Record<string, number>;
const one = async (q: ReturnType<typeof sql>) => [...(await db.execute<Row>(q))][0];

export async function buildWeeklyReport(now = new Date()) {
  const counts = await one(sql`
    select
      (select count(*)::int from users) as comptes,
      (select count(*)::int from users where created_at > now() - interval '7 days') as inscrits7,
      (select count(*)::int from users where created_at between now() - interval '14 days' and now() - interval '7 days') as inscrits_prec,
      (select count(*)::int from profiles where onboarded_at is not null) as profils,
      (select count(*)::int from intervals_connections where status = 'ok') as relies,
      (select count(*)::int from intervals_connections where status <> 'ok') as connexions_expirees,
      (select count(*)::int from users where last_active_at > now() - interval '7 days') as actifs7,
      (select count(distinct user_id)::int from messages where role = 'user' and content not like '[%' and created_at > now() - interval '7 days') as ecrivants7,
      (select count(distinct user_id)::int from messages where role = 'user' and content not like '[%' and created_at between now() - interval '14 days' and now() - interval '7 days') as ecrivants_prec,
      (select count(*)::int from messages where role = 'user' and content not like '[%' and created_at > now() - interval '7 days') as messages7,
      (select count(*)::int from messages where role = 'user' and content not like '[%' and created_at between now() - interval '14 days' and now() - interval '7 days') as messages_prec,
      (select count(*)::int from plan_proposals where created_at > now() - interval '7 days') as propositions7,
      (select count(*)::int from plan_proposals where status = 'accepted' and accepted_at > now() - interval '7 days') as validees7,
      (select count(*)::int from plan_proposals where status = 'discarded' and updated_at > now() - interval '7 days') as ecartees7,
      (select count(*)::int from session_feedback where not skipped and created_at > now() - interval '7 days') as ressentis7,
      (select count(*)::int from session_feedback where skipped and created_at > now() - interval '7 days') as ressentis_passes7,
      (select count(*)::int from zone_tests where created_at > now() - interval '7 days') as tests_prevus7,
      (select count(*)::int from zone_tests where status = 'done' and updated_at > now() - interval '7 days') as tests_faits7,
      (select count(*)::int from coach_contact_requests where created_at > now() - interval '7 days') as demandes_alexis7,
      (select coalesce(sum(cost_micro_usd), 0)::bigint from ai_usage where paid_by = 'app' and created_at > now() - interval '7 days') as cout_app7,
      (select count(*)::int from users where blocked_at is not null) as bloques,
      (select count(*)::int from beta_feedback where status in ('nouveau', 'en_cours')) as avis_ouverts
  `);
  // Où les comptes restent bloqués (tous comptes confondus).
  const stuck = await one(sql`
    select
      count(*) filter (where p.onboarded_at is null and u.created_at < now() - interval '2 days')::int as sans_profil,
      count(*) filter (where p.onboarded_at is not null and c.user_id is null)::int as profil_sans_intervals,
      count(*) filter (where c.user_id is not null and not exists (select 1 from messages m where m.user_id = u.id and m.role = 'user' and m.content not like '[%'))::int as relie_sans_message,
      count(*) filter (where p.onboarded_at is not null and not exists (select 1 from plan_proposals pp where pp.user_id = u.id and pp.status = 'accepted'))::int as sans_semaine_validee,
      count(*) filter (where p.onboarded_at is not null and u.last_active_at < now() - interval '7 days')::int as decroches
    from users u
    left join profiles p on p.user_id = u.id
    left join intervals_connections c on c.user_id = u.id and c.status = 'ok'
  `);
  const avis = [...await db.execute<{ code: string; source: string; page: string | null; message: string; status: string }>(sql`
    select coalesce(left(user_id::text, 4), source) as code, source, page, message, status from beta_feedback
    where created_at > now() - interval '7 days' order by created_at`)];
  const survey = [...await db.execute<{ code: string; disappointment: string | null; helps: string | null; missing: string | null }>(sql`
    select left(user_id::text, 4) as code, disappointment, helps, missing from survey_responses
    where answered_at > now() - interval '7 days' and disappointment is not null order by answered_at`)];
  const pmf = await one(sql`
    select count(*)::int as total, count(*) filter (where disappointment = 'tres')::int as tres
    from survey_responses where disappointment is not null`);

  const date = now.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
  const usd = (micro: number) => `${(Number(micro) / 1e6).toFixed(2)} $`;
  const evo = (a: number, b: number) => `${a} (semaine d'avant : ${b})`;

  const sections: [string, string[]][] = [
    ["Chiffres de la semaine", [
      `Nouveaux comptes : ${evo(counts.inscrits7, counts.inscrits_prec)}`,
      `Comptes venus dans l'app : ${counts.actifs7} sur ${counts.comptes}`,
      `Testeurs qui ont écrit au coach : ${evo(counts.ecrivants7, counts.ecrivants_prec)}`,
      `Messages envoyés au coach : ${evo(counts.messages7, counts.messages_prec)}`,
      `Propositions de semaine : ${counts.propositions7} faites, ${counts.validees7} validées, ${counts.ecartees7} écartées`,
      `Ressentis après séance : ${counts.ressentis7} notés, ${counts.ressentis_passes7} passés`,
      `Tests de zones : ${counts.tests_prevus7} programmés, ${counts.tests_faits7} faits`,
      `Demandes « Échanger avec Alexis » : ${counts.demandes_alexis7}`,
      `Coût IA offert : ${usd(counts.cout_app7)}`,
    ]],
    ["Où ça coince (tous comptes)", [
      `Inscrits depuis plus de 2 jours sans profil rempli : ${stuck.sans_profil}`,
      `Profil rempli mais intervals.icu pas relié : ${stuck.profil_sans_intervals}`,
      `intervals.icu relié mais aucun message au coach : ${stuck.relie_sans_message}`,
      `Profil rempli mais aucune semaine validée : ${stuck.sans_semaine_validee}`,
      `Pas revenus depuis 7 jours : ${stuck.decroches}`,
      `Connexions intervals.icu expirées : ${counts.connexions_expirees}`,
      `Comptes bloqués : ${counts.bloques}`,
    ]],
    [`Avis et suggestions des agents reçus cette semaine (${avis.length}, ${counts.avis_ouverts} à traiter au total)`,
      avis.length ? avis.map((a) => `[${a.source === "agent_testeur" ? "agent testeur" : a.source === "veille" ? "veille" : `testeur ${a.code}`}] ${a.page ?? "Général"} (${a.status}) : ${a.message.replace(/\s+/g, " ").slice(0, 600)}`) : ["Aucun."]],
    [`Questionnaire des deux semaines (${survey.length} réponses cette semaine ; ${pmf.tres} « très déçu » sur ${pmf.total} au total)`,
      survey.length ? survey.map((s) => `[testeur ${s.code}] ${DISAPPOINTMENT[s.disappointment ?? ""] ?? "?"}. Aide : ${(s.helps ?? "rien d'écrit").slice(0, 400)}. Freine : ${(s.missing ?? "rien d'écrit").slice(0, 400)}`) : ["Aucune."]],
  ];

  const subject = `${WEEKLY_SUBJECT_PREFIX} du ${date}`;
  const text = `Point hebdo GritGrove, semaine se terminant le ${date}.\n\n${sections.map(([t, l]) => `${t}\n${l.map((x) => `- ${x}`).join("\n")}`).join("\n\n")}\n\nTraiter les avis : ${APP_URL}/admin/avis\nTableau de bord : ${APP_URL}/admin`;
  const html = `<div style="font-family:Inter,Arial,sans-serif;color:#2A1A14;max-width:640px;margin:auto;padding:24px;background:#FFF8F1">
<h1 style="font-size:20px">Point hebdo GritGrove, ${escapeHtml(date)}</h1>
${sections.map(([t, l]) => `<h2 style="font-size:15px;margin-top:22px">${escapeHtml(t)}</h2><ul>${l.map((x) => `<li style="margin:4px 0">${escapeHtml(x)}</li>`).join("")}</ul>`).join("\n")}
<p style="margin-top:24px"><a href="${APP_URL}/admin/avis" style="color:#8C2E13">Traiter les avis</a> · <a href="${APP_URL}/admin" style="color:#8C2E13">Tableau de bord</a></p>
</div>`;
  return { subject, text, html };
}

/** Sans `force`, ne fait rien en dehors du lundi 8 h à Paris (le cron passe à 6 h et 7 h UTC). */
export async function sendWeeklyReport({ now = new Date(), force = false } = {}) {
  const clock = parisClock(now);
  if (!force && !(clock.weekday === 1 && clock.hour === 8)) return { skipped: true as const };
  const to = process.env.COACH_CONTACT_EMAIL;
  if (!to) return { skipped: true as const, reason: "COACH_CONTACT_EMAIL absent" };
  await sendEmail({ to, ...(await buildWeeklyReport(now)) });
  return { skipped: false as const, sent: true };
}
