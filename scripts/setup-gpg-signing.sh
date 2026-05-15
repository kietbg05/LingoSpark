#!/bin/bash
# GPG Commit Signing Setup for LingoSpark
# Copyright (c) 2024-2026 Gia-Kiet Bui. All Rights Reserved.
# Run this script once: bash scripts/setup-gpg-signing.sh

set -e

# Use gpg from homebrew path if available
export PATH="/opt/homebrew/bin:$PATH"

NAME="Gia-Kiet Bui"
EMAIL="buigiakiet0202@gmail.com"

echo "=== LingoSpark GPG Commit Signing Setup ==="
echo ""

# 1. Install GPG if not present
if ! command -v gpg &>/dev/null; then
  echo "[1/5] Installing GPG via Homebrew..."
  if ! command -v brew &>/dev/null; then
    echo "    Homebrew not found. Installing Homebrew first..."
    /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"
    # Add brew to PATH for Apple Silicon
    eval "$(/opt/homebrew/bin/brew shellenv)" 2>/dev/null || true
  fi
  brew install gnupg pinentry-mac
else
  echo "[1/5] GPG already installed: $(gpg --version | head -1)"
fi

# 2. Fix permissions + Configure pinentry for macOS GUI passphrase prompt
echo "[2/5] Configuring pinentry-mac..."
mkdir -p ~/.gnupg
chmod 700 ~/.gnupg
cat > ~/.gnupg/gpg-agent.conf << 'AGENTEOF'
pinentry-program /opt/homebrew/bin/pinentry-mac
AGENTEOF
chmod 600 ~/.gnupg/gpg-agent.conf
# Restart GPG agent
gpgconf --kill gpg-agent 2>/dev/null || true

# 3. Generate GPG key (batch mode — compatible with GPG 2.5+)
echo "[3/5] Generating GPG key for $NAME <$EMAIL>..."
EXISTING_KEY=$(gpg --list-secret-keys --keyid-format LONG "$EMAIL" 2>/dev/null | grep "sec" | awk '{print $2}' | cut -d'/' -f2 | head -1)

if [ -n "$EXISTING_KEY" ]; then
  echo "    Key already exists: $EXISTING_KEY"
  KEY_ID="$EXISTING_KEY"
else
  # GPG 2.5+ uses %no-protection instead of %no-passphrase, and RSA for wider compatibility
  gpg --batch --gen-key <<KEYEOF
Key-Type: RSA
Key-Length: 4096
Key-Usage: sign
Name-Real: $NAME
Name-Email: $EMAIL
Expire-Date: 0
%no-protection
%commit
KEYEOF
  KEY_ID=$(gpg --list-secret-keys --keyid-format LONG "$EMAIL" 2>/dev/null | grep "sec" | awk '{print $2}' | cut -d'/' -f2 | head -1)
  echo "    New key generated: $KEY_ID"
fi

# 4. Configure git to use this key
echo "[4/5] Configuring git to auto-sign all commits..."
git config --global user.signingkey "$KEY_ID"
git config --global commit.gpgsign true
git config --global tag.gpgsign true
git config --global gpg.program /opt/homebrew/bin/gpg

echo ""
echo "[5/5] Your public key (copy this to GitHub Settings > SSH & GPG keys):"
echo "-------------------------------------------------------------------"
gpg --armor --export "$EMAIL"
echo "-------------------------------------------------------------------"
echo ""
echo "=== DONE ==="
echo ""
echo "Next steps:"
echo "  1. Copy the public key above"
echo "  2. Go to: https://github.com/settings/gpg/new"
echo "  3. Paste and save"
echo "  4. From now on, all your commits will show a green 'Verified' badge!"
echo ""
echo "Test with:  git commit --allow-empty -m 'test: verify GPG signing'"
echo "            git log --show-signature -1"
