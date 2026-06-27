#!/usr/bin/env bash
# Daily encrypted backup: postgres dump → GPG → Backblaze B2
# Run via cron or BullMQ scheduler at 2am daily.
set -euo pipefail

TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="/tmp/cfo_backup_${TIMESTAMP}.sql.gz"
ENCRYPTED_FILE="${BACKUP_FILE}.gpg"

echo "Starting backup ${TIMESTAMP}"

# Dump and compress
pg_dump "${DATABASE_URL}" | gzip > "${BACKUP_FILE}"
echo "Dump complete: $(du -sh "${BACKUP_FILE}" | cut -f1)"

# Encrypt with GPG
if [ -z "${BACKUP_GPG_KEY_ID:-}" ]; then
  echo "ERROR: BACKUP_GPG_KEY_ID not set" >&2
  exit 1
fi
gpg --batch --yes --recipient "${BACKUP_GPG_KEY_ID}" \
    --encrypt --output "${ENCRYPTED_FILE}" "${BACKUP_FILE}"
rm "${BACKUP_FILE}"
echo "Encrypted: ${ENCRYPTED_FILE}"

# Upload to B2
if [ -z "${B2_KEY_ID:-}" ] || [ -z "${B2_APPLICATION_KEY:-}" ]; then
  echo "ERROR: B2 credentials not set" >&2
  exit 1
fi

aws s3 cp "${ENCRYPTED_FILE}" \
    "s3://${B2_BUCKET_NAME}/backups/$(basename "${ENCRYPTED_FILE}")" \
    --endpoint-url "${B2_ENDPOINT}" \
    --checksum-algorithm SHA256

rm "${ENCRYPTED_FILE}"
echo "Backup uploaded successfully: ${TIMESTAMP}"
