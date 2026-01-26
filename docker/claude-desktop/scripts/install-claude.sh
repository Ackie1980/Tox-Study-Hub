#!/bin/bash
# =============================================================================
# Claude Desktop Installation Script
# =============================================================================
# This script downloads and installs Claude Desktop for Linux
# Run this manually if Claude Desktop is not pre-installed
# =============================================================================

set -e

CLAUDE_VERSION="${CLAUDE_VERSION:-latest}"
DOWNLOAD_DIR="/tmp/claude-download"
INSTALL_DIR="/opt/claude-desktop"

echo "=== Installing Claude Desktop ==="

# Create download directory
mkdir -p "$DOWNLOAD_DIR"
cd "$DOWNLOAD_DIR"

# Check for existing installation
if [ -f "$INSTALL_DIR/claude-desktop" ] || [ -f "/usr/bin/claude" ]; then
    echo "Claude Desktop appears to be already installed."
    echo "To reinstall, remove the existing installation first."
    exit 0
fi

# Download Claude Desktop
# Note: Update this URL when official Linux build is available
echo "Downloading Claude Desktop..."

# Option 1: Official Anthropic release (when available)
# wget -O claude-desktop.deb "https://releases.anthropic.com/claude-desktop/linux/latest/claude-desktop.deb"

# Option 2: Using the unofficial Linux port
# This uses the community-maintained Linux version
CLAUDE_LINUX_URL="https://github.com/anthropics/claude-desktop/releases/latest/download/claude-desktop-linux-x64.deb"

if wget -q --spider "$CLAUDE_LINUX_URL" 2>/dev/null; then
    wget -O claude-desktop.deb "$CLAUDE_LINUX_URL"

    # Install the package
    echo "Installing Claude Desktop package..."
    sudo dpkg -i claude-desktop.deb || sudo apt-get install -f -y

    echo "Claude Desktop installed successfully!"
else
    echo "======================================================================"
    echo "NOTE: Claude Desktop Linux binary not found at expected URL."
    echo ""
    echo "Claude Desktop for Linux may need to be installed manually."
    echo ""
    echo "Options:"
    echo "1. Download from https://claude.ai/download when Linux version is available"
    echo "2. Use the web version at https://claude.ai"
    echo "3. Build from source if available"
    echo ""
    echo "For now, you can use Claude Code CLI which is installed in this container."
    echo "Run: claude"
    echo "======================================================================"

    # Create a launcher script that opens Claude web
    cat > "$INSTALL_DIR/claude-desktop" << 'EOF'
#!/bin/bash
# Fallback launcher - opens Claude web interface
echo "Starting Claude web interface..."
xdg-open "https://claude.ai" 2>/dev/null || firefox "https://claude.ai" 2>/dev/null || chromium "https://claude.ai"
EOF
    chmod +x "$INSTALL_DIR/claude-desktop"
fi

# Clean up
rm -rf "$DOWNLOAD_DIR"

echo "=== Installation Complete ==="
