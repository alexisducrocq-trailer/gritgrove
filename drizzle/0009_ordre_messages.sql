-- Remet chaque réponse du coach après sa question : les anciens messages étaient datés par deux horloges différentes.
UPDATE "messages" AS a
SET "created_at" = u."created_at" + interval '1 millisecond'
FROM "messages" AS u
WHERE a."role" = 'assistant' AND u."role" = 'user'
  AND u."user_id" = a."user_id"
  AND u."content" NOT LIKE '[%'
  AND u."created_at" > a."created_at"
  AND u."created_at" - a."created_at" < interval '5 seconds';
