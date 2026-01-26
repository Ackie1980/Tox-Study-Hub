# =============================================================================
# Claude Desktop Docker Image for Unraid
# =============================================================================
# Based on KasmVNC for web-based desktop access
# Includes Node.js for MCP servers and Python for additional tools
# =============================================================================

FROM kasmweb/core-ubuntu-jammy:1.14.0

USER root

# Environment variables
ENV HOME=/home/claude \
    STARTUPDIR=/dockerstartup \
    INST_SCRIPTS=/dockerstartup/install \
    DEBIAN_FRONTEND=noninteractive

# Install dependencies
RUN apt-get update && apt-get install -y --no-install-recommends \
    # Basic utilities
    wget \
    curl \
    gnupg2 \
    ca-certificates \
    apt-transport-https \
    software-properties-common \
    # Desktop dependencies
    libgtk-3-0 \
    libnotify4 \
    libnss3 \
    libxss1 \
    libxtst6 \
    xdg-utils \
    libatspi2.0-0 \
    libdrm2 \
    libgbm1 \
    libasound2 \
    # Database clients
    postgresql-client \
    redis-tools \
    # Build tools
    build-essential \
    git \
    # Python (for MCP servers)
    python3 \
    python3-pip \
    python3-venv \
    && rm -rf /var/lib/apt/lists/*

# Install Node.js 20 LTS
RUN curl -fsSL https://deb.nodesource.com/setup_20.x | bash - \
    && apt-get install -y nodejs \
    && npm install -g npm@latest

# Install uv (fast Python package manager for MCP)
RUN curl -LsSf https://astral.sh/uv/install.sh | sh

# Create claude user
RUN useradd -m -s /bin/bash claude \
    && usermod -aG sudo claude \
    && echo "claude ALL=(ALL) NOPASSWD:ALL" >> /etc/sudoers

# Create necessary directories
RUN mkdir -p /home/claude/.config/Claude \
    && mkdir -p /home/claude/.local/share/Claude \
    && mkdir -p /home/claude/mcp-servers \
    && mkdir -p /shared

# Download and install Claude Desktop
# Note: Replace with actual download URL when available
# For now, we create a placeholder script
RUN mkdir -p /opt/claude-desktop

# Copy the Claude Desktop installer script
COPY scripts/install-claude.sh /opt/claude-desktop/
COPY scripts/start-claude.sh /opt/claude-desktop/
RUN chmod +x /opt/claude-desktop/*.sh

# Install common MCP server dependencies
RUN npm install -g \
    @modelcontextprotocol/server-filesystem \
    @modelcontextprotocol/server-github \
    @modelcontextprotocol/server-postgres \
    @modelcontextprotocol/server-sqlite \
    @modelcontextprotocol/server-memory \
    @modelcontextprotocol/server-brave-search \
    @modelcontextprotocol/server-puppeteer \
    @anthropics/claude-code

# Create Python virtual environment for MCP servers
RUN python3 -m venv /home/claude/mcp-venv \
    && /home/claude/mcp-venv/bin/pip install --upgrade pip \
    && /home/claude/mcp-venv/bin/pip install \
    mcp \
    httpx \
    aiohttp \
    psycopg2-binary \
    redis \
    sqlalchemy

# Copy custom startup script
COPY scripts/startup.sh $STARTUPDIR/
RUN chmod +x $STARTUPDIR/startup.sh

# Set ownership
RUN chown -R claude:claude /home/claude \
    && chown -R claude:claude /shared

USER claude
WORKDIR /home/claude

# Add local bin to PATH
ENV PATH="/home/claude/.local/bin:/home/claude/mcp-venv/bin:$PATH"

# Expose ports
EXPOSE 3000 5900

# Start script
ENTRYPOINT ["/dockerstartup/startup.sh"]
