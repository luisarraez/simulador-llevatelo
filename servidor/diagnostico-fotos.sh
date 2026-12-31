#!/bin/bash
# Diagnóstico de la carga de archivos de Alquiler (solo lectura). Desde Cloud Shell: bash servidor/diagnostico-fotos.sh
P=llevatelo-aliados; B=$P.firebasestorage.app; T=$(gcloud auth print-access-token); H="Authorization: Bearer $T"; U="x-goog-user-project: $P"
echo "== permiso de las reglas de archivos para leer perfiles (firebaserules.firestoreServiceAgent)"
gcloud projects get-iam-policy $P --flatten=bindings[].members --filter="bindings.members~gcp-sa-firebasestorage" --format="value(bindings.role,bindings.members)"
echo "== App Check"; curl -s -H "$H" -H "$U" "https://firebaseappcheck.googleapis.com/v1/projects/$P/services" | grep -E '"name"|enforcementMode'
echo "== archivos de alquiler"; gcloud storage ls -l -r "gs://$B/alquiler/**" 2>&1 | tail -8
echo "== reglas publicadas"; curl -s -H "$H" -H "$U" "https://firebaserules.googleapis.com/v1/projects/$P/releases" | grep -E '"name"|updateTime'
