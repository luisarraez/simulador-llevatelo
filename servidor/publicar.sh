#!/bin/bash
# El sitio se publica solo al subir a main (.github/workflows/publicar.yml). Este script queda para la función
# programada y como respaldo. Se corre desde Cloud Shell, con la cuenta dueña del proyecto:
#   bash servidor/publicar.sh          el sitio
#   bash servidor/publicar.sh todo     el sitio y la revisión contable programada
#   bash servidor/publicar.sh revision solo la revisión contable programada
set -e
cd "$(dirname "$0")/.."
git pull -q --ff-only || true
git log --oneline -1
command -v firebase >/dev/null || npm i -g firebase-tools
QUE=hosting
if [ "$1" = revision ]; then QUE=functions; fi
if [ "$1" = todo ]; then QUE=hosting,functions; fi
#   bash servidor/publicar.sh didit    solo los estados de Didit (pide la clave DIDIT_API_KEY la primera vez)
if [ "$1" = didit ]; then
  (cd servidor/didit && npm install --silent --no-audit --no-fund)
  firebase deploy --only functions:didit --project llevatelo-aliados --non-interactive --force
  echo PUBLICADO; exit 0
fi
if [ "$QUE" != hosting ]; then (cp alquiler/alq-core.js servidor/revision-drive/ && cd servidor/revision-drive && npm ci --silent --no-audit --no-fund); fi
firebase deploy --only "$QUE" --project llevatelo-aliados --non-interactive --force
echo PUBLICADO
