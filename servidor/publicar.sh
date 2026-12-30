#!/bin/bash
# Publica el sitio en Firebase Hosting. Se corre desde Cloud Shell, con la cuenta dueña del proyecto:
#   bash servidor/publicar.sh
set -e
cd "$(dirname "$0")/.."
git pull -q --ff-only || true
git log --oneline -1
command -v firebase >/dev/null || npm i -g firebase-tools
firebase deploy --only hosting --project llevatelo-aliados --non-interactive
echo PUBLICADO
