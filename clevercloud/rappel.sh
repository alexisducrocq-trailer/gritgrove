#! /bin/bash -l
# Rappel du vendredi 16 h (heure de Paris). Lancé à 14 h et 15 h UTC : l'app ne fait quelque chose
# qu'à 16 h à Paris, donc un seul des deux passages envoie des emails selon l'heure d'été ou d'hiver.
# Le cron tourne sur chaque instance : seule la première l'exécute.
if [ "${INSTANCE_NUMBER:-0}" != "0" ]; then exit 0; fi
curl -fsS -X POST -H "x-cron-secret: ${CRON_SECRET}" "http://127.0.0.1:${PORT:-8080}/api/cron/rappel-vendredi"
