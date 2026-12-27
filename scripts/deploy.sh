#!/usr/bin/env bash
# Deploys to Cloud Run in Europe and makes sure the Google sandbox for Python is on.
#   PROJECT=gdp-event-zmf53d bash scripts/deploy.sh
set -euo pipefail
gcloud() { command "$(command -v gcloud.cmd || command -v gcloud)" "$@"; }
export CLOUDSDK_CORE_DISABLE_PROMPTS=1
region=europe-west1
api="https://run.googleapis.com/v2/projects/$PROJECT/locations/$region/services/adsedit"

gcloud run deploy adsedit --source . --project "$PROJECT" --region "$region" --quiet

# The stable gcloud does not know the sandbox yet, so this one setting goes through the API.
token="$(gcloud auth print-access-token | tr -d '\r')"
curl -sf -H "authorization: Bearer $token" "$api" | node -e '
  const { template } = JSON.parse(require("fs").readFileSync(0, "utf8"));
  delete template.revision;
  template.containers[0].sandboxLauncher = true;
  console.log(JSON.stringify({ launchStage: "BETA", template }));' |
  curl -sf -X PATCH -H "authorization: Bearer $token" -H "content-type: application/json" "$api?updateMask=template,launchStage" -d @- >/dev/null
echo "Sandbox is on. The new version takes over in about a minute."
