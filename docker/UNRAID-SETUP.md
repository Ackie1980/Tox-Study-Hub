# Claude Desktop on Unraid with Local Database

This guide explains how to deploy Claude Desktop on your Unraid server with a local database for persistent storage and an MCP caching proxy to reduce resource usage.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Unraid Server                                  │
│                                                                          │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────────────────┐  │
│  │    Claude    │    │  MCP Proxy   │    │    MCP Servers           │  │
│  │   Desktop    │───▶│  (Caching &  │───▶│  • Filesystem            │  │
│  │  (Web VNC)   │    │  Deduplication)   │  • PostgreSQL            │  │
│  └──────────────┘    └──────────────┘    │  • GitHub                │  │
│         │                   │            │  • Brave Search          │  │
│         │                   │            │  • Memory                │  │
│         │                   │            │  • And more...           │  │
│         │                   ▼            └──────────────────────────┘  │
│         │            ┌──────────────┐                                   │
│         │            │    Redis     │  Fast caching layer              │
│         │            │  (In-Memory) │                                   │
│         │            └──────────────┘                                   │
│         │                   │                                           │
│         ▼                   ▼                                           │
│  ┌─────────────────────────────────────────┐                           │
│  │              PostgreSQL                  │                           │
│  │  • MCP Response Cache (persistent)       │                           │
│  │  • Conversation History                  │                           │
│  │  • Knowledge Base                        │                           │
│  │  • Metrics & Analytics                   │                           │
│  └─────────────────────────────────────────┘                           │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

## Benefits

### 1. **Reduced Resource Usage**
- **MCP Caching**: Responses from MCP servers are cached to avoid repeated queries
- **Request Deduplication**: Simultaneous identical requests are merged into one
- **Concurrent Limiting**: Max 5 concurrent MCP requests prevent resource exhaustion

### 2. **Persistent Data Storage**
- **Conversation History**: Store all your chats locally
- **Knowledge Base**: Claude can remember information between sessions
- **Metrics**: Track MCP performance and usage patterns

### 3. **Centralized Access**
- Access Claude Desktop from any device via web browser
- VNC support for native client connections
- Shared file directory for easy file access

## Installation

### Prerequisites

- Unraid 6.9 or later
- Docker and Docker Compose support
- At least 8GB RAM allocated to Docker
- 50GB+ storage space for data

### Step 1: Create Directory Structure

SSH into your Unraid server and run:

```bash
mkdir -p /mnt/user/appdata/claude/docker
mkdir -p /mnt/user/appdata/claude/shared
cd /mnt/user/appdata/claude/docker
```

### Step 2: Copy Configuration Files

Copy all files from the `docker/` directory in this repository to `/mnt/user/appdata/claude/docker/`.

```bash
# If using git
cd /mnt/user/appdata/claude
git clone https://github.com/your-repo/Tox-Study-Hub.git temp
cp -r temp/docker/* docker/
rm -rf temp
```

### Step 3: Configure Environment Variables

```bash
cd /mnt/user/appdata/claude/docker
cp .env.example .env
nano .env
```

Update the following values:

```env
# Set a strong VNC password
VNC_PASSWORD=your_secure_password

# Set a strong database password
POSTGRES_PASSWORD=your_database_password

# Set your timezone
TZ=Europe/Amsterdam

# Optional: Add API keys for MCP servers
GITHUB_TOKEN=ghp_your_github_token
BRAVE_API_KEY=your_brave_api_key
```

### Step 4: Build and Start Services

```bash
cd /mnt/user/appdata/claude/docker

# Build images
docker-compose build

# Start all services
docker-compose up -d

# View logs
docker-compose logs -f
```

### Step 5: Access Claude Desktop

Open your web browser and navigate to:

- **Web VNC**: `http://your-unraid-ip:3000`
- **Direct VNC**: `your-unraid-ip:5900` (using a VNC client)

## Service Ports

| Service | Port | Description |
|---------|------|-------------|
| Claude Desktop (Web) | 3000 | Web-based VNC access |
| Claude Desktop (VNC) | 5900 | Native VNC access |
| MCP Proxy | 8080 | MCP caching proxy API |
| PostgreSQL | 5432 | Database (internal) |
| Redis | 6379 | Cache (internal) |
| Adminer | 8081 | Database admin UI (optional) |
| Redis Commander | 8082 | Redis admin UI (optional) |

## Monitoring & Administration

### View MCP Metrics

```bash
# Get overall metrics
curl http://localhost:8080/metrics | jq

# Get cache statistics
curl http://localhost:8080/cache/stats | jq
```

### Enable Admin Tools

To enable the optional admin interfaces (Adminer and Redis Commander):

```bash
docker-compose --profile admin up -d
```

Then access:
- **Adminer** (Database): `http://your-unraid-ip:8081`
- **Redis Commander**: `http://your-unraid-ip:8082`

### Clear Cache

```bash
# Clear all cache
curl -X DELETE http://localhost:8080/cache

# Clear cache for specific MCP server
curl -X DELETE "http://localhost:8080/cache?server=filesystem"

# Clear cache for specific method
curl -X DELETE "http://localhost:8080/cache?server=github&method=search"
```

## Configuration

### Cache TTL Settings

Edit `docker-compose.yml` to adjust cache timeouts:

```yaml
mcp-proxy:
  environment:
    - CACHE_TTL_DEFAULT=300      # 5 minutes (default)
    - CACHE_TTL_FILESYSTEM=60    # 1 minute (files change often)
    - CACHE_TTL_DATABASE=120     # 2 minutes
    - CACHE_TTL_WEB=600          # 10 minutes (web results)
```

### Resource Limits

Adjust in `docker-compose.yml`:

```yaml
claude-desktop:
  deploy:
    resources:
      limits:
        cpus: '4'      # Max 4 CPU cores
        memory: 8G     # Max 8GB RAM
      reservations:
        cpus: '2'      # Min 2 CPU cores
        memory: 4G     # Min 4GB RAM
```

### Adding Custom MCP Servers

Edit `config/mcp-proxy-config.json` to add new MCP servers:

```json
{
  "servers": {
    "my-custom-mcp": {
      "command": "npx",
      "args": ["-y", "@my-org/my-mcp-server"],
      "env": {
        "API_KEY": "${MY_API_KEY}"
      },
      "cacheTtl": 300,
      "description": "My custom MCP server"
    }
  }
}
```

## Troubleshooting

### Services Won't Start

```bash
# Check service status
docker-compose ps

# View detailed logs
docker-compose logs claude-desktop
docker-compose logs mcp-proxy
docker-compose logs postgres
```

### Database Connection Issues

```bash
# Test database connectivity
docker-compose exec postgres pg_isready -U claude -d claude_data

# Connect to database directly
docker-compose exec postgres psql -U claude -d claude_data
```

### Cache Not Working

```bash
# Test Redis connectivity
docker-compose exec redis redis-cli ping

# Check Redis memory usage
docker-compose exec redis redis-cli info memory
```

### High Resource Usage

1. Reduce `MAX_CONCURRENT_REQUESTS` in docker-compose.yml
2. Increase cache TTL values for frequently accessed data
3. Check metrics to identify problematic MCP servers

```bash
# View MCP performance metrics
curl http://localhost:8080/metrics | jq '.byServer'
```

## Backup & Restore

### Backup Data

```bash
# Backup PostgreSQL
docker-compose exec postgres pg_dump -U claude claude_data > backup.sql

# Backup volumes
docker run --rm -v claude-postgres-data:/data -v $(pwd):/backup alpine \
  tar czf /backup/postgres-data.tar.gz /data
```

### Restore Data

```bash
# Restore PostgreSQL
cat backup.sql | docker-compose exec -T postgres psql -U claude claude_data

# Restore volumes
docker run --rm -v claude-postgres-data:/data -v $(pwd):/backup alpine \
  tar xzf /backup/postgres-data.tar.gz -C /
```

## Updating

```bash
cd /mnt/user/appdata/claude/docker

# Pull latest changes
git pull

# Rebuild and restart
docker-compose down
docker-compose build
docker-compose up -d
```

## Security Recommendations

1. **Change default passwords** in `.env` file
2. **Use a reverse proxy** (like Nginx Proxy Manager) for HTTPS
3. **Restrict port access** using Unraid's firewall rules
4. **Regular backups** of PostgreSQL data
5. **Keep images updated** with security patches

## Support

For issues and feature requests, please open an issue on GitHub.
