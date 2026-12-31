#!/usr/bin/env bash
set -euo pipefail
umask 077
if [ "$(getconf PAGESIZE)" -gt 4096 ]; then
  echo 'The pinned standalone runtime requires a kernel with 4 KiB pages.' >&2
  exit 1
fi
: "${CELLD_BUCKET:?Provide a dedicated bucket}"
: "${AWS_REGION:?Set the storage region}"
: "${AWS_ACCESS_KEY_ID:?Set the storage access key}"
: "${AWS_SECRET_ACCESS_KEY:?Set the storage secret}"
node /opt/standalone/configure.mjs

# Only initialize the private store in the supplied Compose stack.
if [ "${S3_ENDPOINT:-}" = "http://storage:9000" ] && [ "$CELLD_BUCKET" = openranklab ]; then
  empty_sha=e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
  status=$(printf 'user = "%s:%s"\n' "$AWS_ACCESS_KEY_ID" "$AWS_SECRET_ACCESS_KEY" |
    curl --config - -sS -o /dev/null -w '%{http_code}' --aws-sigv4 "aws:amz:${AWS_REGION}:s3" \
      -H "x-amz-content-sha256: $empty_sha" -X PUT "$S3_ENDPOINT/$CELLD_BUCKET")
  case "$status" in 200|409) ;; *) echo "Bucket initialization failed (HTTP $status)" >&2; exit 1;; esac
elif [ -n "${S3_ENDPOINT:-}" ] && [[ "$S3_ENDPOINT" != https://* ]]; then
  echo 'Use HTTPS for external storage.' >&2
  exit 1
fi

# Both private ports stay on this container's loopback interface.
env -i PATH="$PATH" CRAWL_GATEWAY_SECRET="$CRAWL_GATEWAY_SECRET" node /opt/standalone/crawl-gateway.mjs &
gateway=$!
unset OWNER_DIGEST MCP_DIGEST BETTER_AUTH_SECRET CRAWL_GATEWAY_SECRET CRAWLER_ACCESS_SECRET OPENSEO_OPERATOR_SECRET
celld --listen 0.0.0.0:8080 --internal-listen 127.0.0.1:8081 &
runtime=$!
trap 'kill -TERM "$runtime" "$gateway" 2>/dev/null || true; wait || true' EXIT
trap 'exit 0' TERM INT
sh /opt/standalone/init.sh
wait -n "$gateway" "$runtime"
echo 'A required process exited.' >&2
exit 1
