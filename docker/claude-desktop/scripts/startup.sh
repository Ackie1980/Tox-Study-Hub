#!/bin/bash
# =============================================================================
# Claude Desktop Startup Script
# =============================================================================

set -e

echo "=== Claude Desktop Container Starting ==="

# Wait for dependencies
echo "Waiting for PostgreSQL..."
until pg_isready -h postgres -U claude -d claude_data -q; do
    sleep 2
done
echo "PostgreSQL is ready!"

echo "Waiting for Redis..."
until redis-cli -h redis ping > /dev/null 2>&1; do
    sleep 2
done
echo "Redis is ready!"

echo "Waiting for MCP Proxy..."
until curl -s http://mcp-proxy:8080/health > /dev/null 2>&1; do
    sleep 2
done
echo "MCP Proxy is ready!"

# Initialize database if needed
echo "Checking database initialization..."
PGPASSWORD="${POSTGRES_PASSWORD:-claudedb}" psql -h postgres -U claude -d claude_data -c "
    SELECT 1 FROM information_schema.tables WHERE table_name = 'mcp_cache';
" | grep -q 1 || {
    echo "Initializing database tables..."
    PGPASSWORD="${POSTGRES_PASSWORD:-claudedb}" psql -h postgres -U claude -d claude_data -f /home/claude/init-db.sql
}

# Start the VNC/Web server (inherited from base image)
echo "Starting desktop environment..."
/dockerstartup/kasm_default_profile.sh
/dockerstartup/vnc_startup.sh &

# Wait for desktop to be ready
sleep 5

# Start Claude Desktop
echo "Starting Claude Desktop..."
/opt/claude-desktop/start-claude.sh &

# Keep container running
echo "=== Claude Desktop Container Ready ==="
echo "Access via web browser: http://localhost:3000"
echo "Access via VNC client: localhost:5900"

# Wait for any process to exit
wait -n

# Exit with status of process that exited first
exit $?
