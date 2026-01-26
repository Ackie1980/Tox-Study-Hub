#!/bin/bash
# =============================================================================
# Claude Desktop Start Script
# =============================================================================

set -e

echo "Starting Claude Desktop..."

# Check if Claude Desktop is installed
if command -v claude-desktop &> /dev/null; then
    exec claude-desktop "$@"
elif [ -f /opt/claude-desktop/claude-desktop ]; then
    exec /opt/claude-desktop/claude-desktop "$@"
elif [ -f /usr/bin/claude ]; then
    # Claude Code CLI fallback
    echo "Claude Desktop not found, using Claude Code CLI..."
    exec /usr/bin/claude "$@"
else
    echo "Claude Desktop not found. Please run install-claude.sh first."
    echo "Alternatively, you can use Claude Code CLI by running: npx @anthropics/claude-code"
    echo ""
    echo "Opening Claude web interface as fallback..."
    xdg-open "https://claude.ai" 2>/dev/null &

    # Keep a terminal open for Claude Code CLI
    echo ""
    echo "=== Claude Code CLI is available ==="
    echo "Run 'claude' to start the CLI interface"
    echo ""
    exec bash
fi
