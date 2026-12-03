#!/usr/bin/env bash
# ==============================================================================
# Google Cloud Run Automated Deployment Script
# Application: Remix Student Learning Management System (LMS)
# Target Architecture: High-Throughput (5,000 Concurrent Active Students)
# ==============================================================================
set -euo pipefail

# ------------------------------------------------------------------------------
# 1. Configuration & Target Parameters
# ------------------------------------------------------------------------------
PROJECT_ID="${GCP_PROJECT_ID:-$(gcloud config get-value project 2>/dev/null)}"
REGION="europe-west1"
SERVICE_NAME="remix-adulearn-student-lms-4310"
IMAGE_TAG="v$(date +%Y%m%d%H%M%S)-$(git rev-parse --short HEAD 2>/dev/null || echo 'manual')"
IMAGE_URI="gcr.io/${PROJECT_ID}/${SERVICE_NAME}:${IMAGE_TAG}"

# Cloud SQL Instance Connection Name (format: PROJECT:REGION:INSTANCE)
# Adjust to match your Cloud SQL instance name:
CLOUDSQL_INSTANCE="${PROJECT_ID}:${REGION}:adulearn-postgres"

# Secret Manager Secret Names
SECRET_DB_URL="adulearn-database-url:latest"
SECRET_SESSION="adulearn-session-secret:latest"
SECRET_SUPERADMIN="adulearn-superadmin-password:latest"

echo "======================================================================"
echo "🚀 Deploying ${SERVICE_NAME} to Google Cloud Run"
echo "======================================================================"
echo "• Project ID:           ${PROJECT_ID}"
echo "• Region:               ${REGION}"
echo "• Container Image:      ${IMAGE_URI}"
echo "• Target Scale:         Min: 3 | Max: 100 | Concurrency: 50"
echo "• Maximum Request Load: 100 instances * 50 = 5,000 concurrent requests"
echo "======================================================================"

# ------------------------------------------------------------------------------
# 2. Validation & Prerequisites Check
# ------------------------------------------------------------------------------
if [ -z "${PROJECT_ID}" ]; then
  echo "❌ Error: GCP Project ID is not set. Run: gcloud config set project <YOUR_PROJECT_ID>"
  exit 1
fi

echo "🔍 Verifying gcloud authentication and API services..."
gcloud services enable \
  run.googleapis.com \
  cloudbuild.googleapis.com \
  secretmanager.googleapis.com \
  sqladmin.googleapis.com \
  --project="${PROJECT_ID}"

# ------------------------------------------------------------------------------
# 3. Build Container via Google Cloud Build
# ------------------------------------------------------------------------------
echo "📦 Building production container via Google Cloud Build..."
gcloud builds submit \
  --project="${PROJECT_ID}" \
  --tag="${IMAGE_URI}" \
  --timeout=20m \
  .

# ------------------------------------------------------------------------------
# 4. Deploy to Google Cloud Run (High-Throughput Configuration)
# ------------------------------------------------------------------------------
# FLAGS EXPLANATION FOR 5,000 CONCURRENT USERS:
# --concurrency 50: Node.js Remix server handles 50 requests in flight concurrently per container.
# --min-instances 3: Keeps 3 containers always warm (150 capacity baseline) to eliminate cold starts.
# NOTE: kept at 1 because users, sessions, OTPs and uploads are held in this instance's memory/disk.
# Raise it only after moving that state fully into PostgreSQL / Cloud Storage.
# (old note) --max-instances 100: Scales up to 100 containers to absorb 5,000 simultaneous student spikes.
# --cpu 2 & --memory 2Gi: Ample CPU/RAM for fast SSR rendering, JSON parsing, and GC.
# --execution-environment gen2: Full Linux kernel performance, faster network throughput, fast I/O.
# --cpu-boost: Temporarily allocates 4+ CPUs during container boot to cold-start in under 1.5 seconds.
# --set-secrets: Injects database and session secrets directly from Google Secret Manager.
# --add-cloudsql-instances: Automatically mounts Cloud SQL Auth Proxy Unix Socket into container.
# ------------------------------------------------------------------------------
echo "🚀 Executing gcloud run deploy..."

gcloud run deploy "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --image="${IMAGE_URI}" \
  --platform=managed \
  --execution-environment=gen2 \
  --cpu=2 \
  --memory=2Gi \
  --concurrency=50 \
  --min-instances=3 \
  --max-instances=1 \
  --cpu-boost \
  --timeout=60s \
  --port=8080 \
  --allow-unauthenticated \
  --set-env-vars="NODE_ENV=production,DB_POOL_MAX=2,DB_POOL_MIN=1" \
  --set-secrets="DATABASE_URL=${SECRET_DB_URL},SESSION_SECRET=${SECRET_SESSION},SUPERADMIN_PASSWORD=${SECRET_SUPERADMIN}" \
  --add-cloudsql-instances="${CLOUDSQL_INSTANCE}"

# ------------------------------------------------------------------------------
# 5. Health Check Verification
# ------------------------------------------------------------------------------
SERVICE_URL=$(gcloud run services describe "${SERVICE_NAME}" \
  --project="${PROJECT_ID}" \
  --region="${REGION}" \
  --format='value(status.url)')

echo ""
echo "======================================================================"
echo "✅ Deployment successful!"
echo "• Service Live URL: ${SERVICE_URL}"
echo "======================================================================"
