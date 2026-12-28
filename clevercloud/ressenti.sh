#! /bin/bash -l
# Email du lendemain d'une séance arrivée de la montre sans ressenti, 9 h (heure de Paris).
# Lancé à 7 h et 8 h UTC : l'app n'envoie qu'à 9 h à Paris, été comme hiver. Seule la première instance l'exécute.
if [ "${INSTANCE_NUMBER:-0}" != "0" ]; then exit 0; fi
curl -fsS -X POST -H "x-cron-secret: ${CRON_SECRET}" "http://127.0.0.1:${PORT:-8080}/api/cron/ressenti"
