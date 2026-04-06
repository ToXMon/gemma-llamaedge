#!/usr/bin/env bash
#
# test-vision.sh — Send a base64-encoded image to MedGemma 4B Vision API
# Usage: ./test-vision.sh <image_path> [api_url] [prompt]
#
set -euo pipefail

IMAGE_PATH="${1:?Usage: $0 <image_path> [api_url] [prompt]}"
API_URL="${2:-http://localhost:8080}"
PROMPT="${3:-Describe what you see in this image.}"

if [ ! -f "$IMAGE_PATH" ]; then
    echo "ERROR: File not found: $IMAGE_PATH" >&2
    exit 1
fi

# Determine MIME type
MIME_TYPE=$(file -b --mime-type "$IMAGE_PATH")
if [[ ! "$MIME_TYPE" =~ ^image/ ]]; then
    echo "ERROR: Not an image file (detected: $MIME_TYPE)" >&2
    exit 1
fi

# Base64-encode the image
B64_DATA=$(base64 -w 0 "$IMAGE_PATH")
DATA_URI="data:${MIME_TYPE};base64,${B64_DATA}"

echo "=== MedGemma 4B Vision Test ==="
echo "Image: $IMAGE_PATH ($(du -h "$IMAGE_PATH" | cut -f1))"
echo "API:   $API_URL/v1/chat/completions"
echo "Prompt: $PROMPT"
echo ""

# Build JSON payload
PAYLOAD=$(cat <<EOF
{
  "model": "medgemma-4b",
  "messages": [
    {
      "role": "user",
      "content": [
        {"type": "text", "text": "${PROMPT}"},
        {"type": "image_url", "image_url": {"url": "${DATA_URI}"}}
      ]
    }
  ],
  "max_tokens": 512
}
EOF
)

echo "Sending request..."
RESPONSE=$(curl -s -w "\n%{http_code}" \
    -X POST "${API_URL}/v1/chat/completions" \
    -H "Content-Type: application/json" \
    -d "$PAYLOAD")

HTTP_CODE=$(echo "$RESPONSE" | tail -1)
BODY=$(echo "$RESPONSE" | sed '$d')

echo ""
echo "=== Response (HTTP $HTTP_CODE) ==="
if [ "$HTTP_CODE" -eq 200 ]; then
    echo "$BODY" | python3 -m json.tool 2>/dev/null || echo "$BODY"
else
    echo "ERROR: Request failed"
    echo "$BODY" | python3 -m json.tool 2>/dev/null || echo "$BODY"
    exit 1
fi
