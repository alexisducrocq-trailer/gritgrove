#! /bin/bash -l
# Point hebdo du lundi 8 h (heure de Paris), envoyé par email à COACH_CONTACT_EMAIL.
# Lancé à 6 h et 7 h UTC : l'app n'envoie qu'à 8 h à Paris, été comme hiver. Seule la première instance l'exécute.
if [ "${INSTANCE_NUMBER:-0}" != "0" ]; then exit 0; fi
curl -fsS -X POST -H "x-cron-secret: ${CRON_SECRET}" "http://127.0.0.1:${PORT:-8080}/api/cron/point-hebdo"
