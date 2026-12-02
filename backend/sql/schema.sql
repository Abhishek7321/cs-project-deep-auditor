-- Neon Serverless PostgreSQL Schema for CS Report Analyser
-- Run this script in the Neon SQL Editor.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS projects (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    file_hash TEXT UNIQUE NOT NULL,
    title TEXT NOT NULL,
    domain_archetype TEXT NOT NULL,
    page_count INT NOT NULL,
    pages_index JSONB NOT NULL,
    blueprint JSONB NOT NULL,
    domain_analysis JSONB NOT NULL,
    academic_critique JSONB NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS agent_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    agent_name TEXT NOT NULL,
    provider_used TEXT NOT NULL,
    action_summary TEXT NOT NULL,
    duration_ms INT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS generated_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    cs_pillar TEXT NOT NULL,
    difficulty TEXT NOT NULL,
    question TEXT NOT NULL,
    report_anchor TEXT NOT NULL,
    ideal_answer TEXT NOT NULL,
    red_flag_answer TEXT NOT NULL,
    follow_up_trap TEXT NOT NULL,
    critic_score INT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_projects_created_at ON projects (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_agent_logs_project_id ON agent_logs (project_id, created_at ASC);
CREATE INDEX IF NOT EXISTS idx_generated_questions_project_id ON generated_questions (project_id);
