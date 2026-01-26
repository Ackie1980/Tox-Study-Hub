-- =============================================================================
-- Claude Desktop Local Database Initialization
-- =============================================================================
-- This script creates the necessary tables for:
-- 1. MCP response caching
-- 2. Conversation history
-- 3. User preferences and settings
-- 4. MCP server metrics and health
-- =============================================================================

-- Enable necessary extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm";  -- For text search

-- =============================================================================
-- MCP Cache Tables
-- =============================================================================

-- Main cache table for MCP responses
CREATE TABLE IF NOT EXISTS mcp_cache (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    cache_key VARCHAR(512) NOT NULL UNIQUE,
    mcp_server VARCHAR(255) NOT NULL,
    method VARCHAR(255) NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    response_data JSONB NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
    hit_count INTEGER DEFAULT 0,
    last_accessed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Index for fast cache lookups
CREATE INDEX IF NOT EXISTS idx_mcp_cache_key ON mcp_cache(cache_key);
CREATE INDEX IF NOT EXISTS idx_mcp_cache_server ON mcp_cache(mcp_server);
CREATE INDEX IF NOT EXISTS idx_mcp_cache_expires ON mcp_cache(expires_at);
CREATE INDEX IF NOT EXISTS idx_mcp_cache_method ON mcp_cache(method);

-- Table for tracking in-flight requests (deduplication)
CREATE TABLE IF NOT EXISTS mcp_inflight_requests (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    request_hash VARCHAR(64) NOT NULL UNIQUE,
    mcp_server VARCHAR(255) NOT NULL,
    method VARCHAR(255) NOT NULL,
    started_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    timeout_at TIMESTAMP WITH TIME ZONE NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mcp_inflight_hash ON mcp_inflight_requests(request_hash);

-- =============================================================================
-- Conversation Storage
-- =============================================================================

-- Conversations table
CREATE TABLE IF NOT EXISTS conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(500),
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    metadata JSONB DEFAULT '{}',
    is_archived BOOLEAN DEFAULT FALSE
);

-- Messages within conversations
CREATE TABLE IF NOT EXISTS messages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
    role VARCHAR(50) NOT NULL, -- 'user', 'assistant', 'system'
    content TEXT NOT NULL,
    metadata JSONB DEFAULT '{}',
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    token_count INTEGER
);

CREATE INDEX IF NOT EXISTS idx_messages_conversation ON messages(conversation_id);
CREATE INDEX IF NOT EXISTS idx_messages_created ON messages(created_at);

-- Full-text search on messages
CREATE INDEX IF NOT EXISTS idx_messages_content_search ON messages USING gin(to_tsvector('english', content));

-- =============================================================================
-- MCP Server Configuration & Health
-- =============================================================================

-- MCP server registry
CREATE TABLE IF NOT EXISTS mcp_servers (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(255) NOT NULL UNIQUE,
    server_type VARCHAR(100) NOT NULL, -- 'stdio', 'sse', 'http'
    command TEXT,
    args JSONB DEFAULT '[]',
    env JSONB DEFAULT '{}',
    is_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- MCP server health metrics
CREATE TABLE IF NOT EXISTS mcp_server_health (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    server_id UUID NOT NULL REFERENCES mcp_servers(id) ON DELETE CASCADE,
    status VARCHAR(50) NOT NULL, -- 'healthy', 'degraded', 'unhealthy', 'unknown'
    response_time_ms INTEGER,
    error_message TEXT,
    checked_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mcp_health_server ON mcp_server_health(server_id);
CREATE INDEX IF NOT EXISTS idx_mcp_health_checked ON mcp_server_health(checked_at);

-- MCP request metrics
CREATE TABLE IF NOT EXISTS mcp_request_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    server_name VARCHAR(255) NOT NULL,
    method VARCHAR(255) NOT NULL,
    response_time_ms INTEGER NOT NULL,
    cache_hit BOOLEAN DEFAULT FALSE,
    error_occurred BOOLEAN DEFAULT FALSE,
    error_message TEXT,
    request_size_bytes INTEGER,
    response_size_bytes INTEGER,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mcp_metrics_server ON mcp_request_metrics(server_name);
CREATE INDEX IF NOT EXISTS idx_mcp_metrics_created ON mcp_request_metrics(created_at);

-- =============================================================================
-- User Preferences & Settings
-- =============================================================================

CREATE TABLE IF NOT EXISTS user_settings (
    key VARCHAR(255) PRIMARY KEY,
    value JSONB NOT NULL,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =============================================================================
-- Knowledge Base / Saved Information
-- =============================================================================

-- For storing relevant data/information that Claude learns
CREATE TABLE IF NOT EXISTS knowledge_base (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    category VARCHAR(255) NOT NULL,
    title VARCHAR(500) NOT NULL,
    content TEXT NOT NULL,
    tags TEXT[] DEFAULT '{}',
    source VARCHAR(500),
    metadata JSONB DEFAULT '{}',
    embedding VECTOR(1536), -- For semantic search (requires pgvector extension)
    created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_knowledge_category ON knowledge_base(category);
CREATE INDEX IF NOT EXISTS idx_knowledge_tags ON knowledge_base USING gin(tags);
CREATE INDEX IF NOT EXISTS idx_knowledge_content_search ON knowledge_base USING gin(to_tsvector('english', content));

-- =============================================================================
-- Cleanup Functions
-- =============================================================================

-- Function to clean expired cache entries
CREATE OR REPLACE FUNCTION cleanup_expired_cache()
RETURNS INTEGER AS $$
DECLARE
    deleted_count INTEGER;
BEGIN
    DELETE FROM mcp_cache WHERE expires_at < NOW();
    GET DIAGNOSTICS deleted_count = ROW_COUNT;

    DELETE FROM mcp_inflight_requests WHERE timeout_at < NOW();

    RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- Function to update cache hit statistics
CREATE OR REPLACE FUNCTION update_cache_hit(p_cache_key VARCHAR)
RETURNS VOID AS $$
BEGIN
    UPDATE mcp_cache
    SET hit_count = hit_count + 1,
        last_accessed_at = NOW()
    WHERE cache_key = p_cache_key;
END;
$$ LANGUAGE plpgsql;

-- =============================================================================
-- Views for Analytics
-- =============================================================================

-- MCP performance overview
CREATE OR REPLACE VIEW mcp_performance_overview AS
SELECT
    server_name,
    method,
    COUNT(*) as total_requests,
    AVG(response_time_ms) as avg_response_time_ms,
    PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY response_time_ms) as p95_response_time_ms,
    SUM(CASE WHEN cache_hit THEN 1 ELSE 0 END)::FLOAT / COUNT(*) * 100 as cache_hit_rate,
    SUM(CASE WHEN error_occurred THEN 1 ELSE 0 END)::FLOAT / COUNT(*) * 100 as error_rate
FROM mcp_request_metrics
WHERE created_at > NOW() - INTERVAL '24 hours'
GROUP BY server_name, method
ORDER BY total_requests DESC;

-- Cache efficiency view
CREATE OR REPLACE VIEW cache_efficiency AS
SELECT
    mcp_server,
    COUNT(*) as cached_items,
    SUM(hit_count) as total_hits,
    AVG(hit_count) as avg_hits_per_item,
    SUM(CASE WHEN expires_at > NOW() THEN 1 ELSE 0 END) as active_items,
    pg_size_pretty(SUM(pg_column_size(response_data))) as total_cache_size
FROM mcp_cache
GROUP BY mcp_server
ORDER BY total_hits DESC;

-- =============================================================================
-- Initial Data
-- =============================================================================

-- Default settings
INSERT INTO user_settings (key, value) VALUES
    ('cache_ttl_default', '300'),
    ('cache_ttl_filesystem', '60'),
    ('cache_ttl_database', '120'),
    ('cache_ttl_web', '600'),
    ('max_concurrent_mcp_requests', '5'),
    ('dedup_window_ms', '5000')
ON CONFLICT (key) DO NOTHING;

-- =============================================================================
-- Scheduled Cleanup (run via pg_cron or external scheduler)
-- =============================================================================
-- Example: SELECT cleanup_expired_cache(); -- Run every 5 minutes
