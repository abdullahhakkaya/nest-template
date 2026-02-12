#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SECRETS_DIR="${ROOT_DIR}/secrets"

mkdir -p "${SECRETS_DIR}"

openssl genpkey -algorithm RSA -out "${SECRETS_DIR}/jwtRS256.key" -pkeyopt rsa_keygen_bits:4096
openssl rsa -pubout -in "${SECRETS_DIR}/jwtRS256.key" -out "${SECRETS_DIR}/jwtRS256.key.pub"

chmod 600 "${SECRETS_DIR}/jwtRS256.key"
chmod 644 "${SECRETS_DIR}/jwtRS256.key.pub"

echo "Generated:"
echo "  ${SECRETS_DIR}/jwtRS256.key"
echo "  ${SECRETS_DIR}/jwtRS256.key.pub"
