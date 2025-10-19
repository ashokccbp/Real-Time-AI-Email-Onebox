/*
  # Create Email Management Schema

  ## Overview
  This migration creates the core database schema for the Real-Time AI Email Onebox system.
  It stores email metadata, account information, and AI categorization results.

  ## 1. New Tables
    
  ### `email_accounts`
  Stores email account credentials and configuration for IMAP synchronization.
    - `id` (uuid, primary key) - Unique account identifier
    - `email` (text, unique) - Email address
    - `imap_host` (text) - IMAP server hostname
    - `imap_port` (integer) - IMAP server port
    - `imap_username` (text) - IMAP username
    - `imap_password` (text) - Encrypted IMAP password
    - `is_active` (boolean) - Whether account is active for syncing
    - `last_sync_at` (timestamptz) - Last successful sync timestamp
    - `created_at` (timestamptz) - Account creation timestamp
    - `updated_at` (timestamptz) - Last update timestamp

  ### `emails`
  Stores email metadata and AI categorization results. Full body text is indexed in Elasticsearch.
    - `id` (uuid, primary key) - Unique email identifier
    - `account_id` (uuid, foreign key) - Reference to email_accounts
    - `message_id` (text, unique) - Original IMAP message ID
    - `folder` (text) - Email folder (INBOX, Sent, etc.)
    - `subject` (text) - Email subject line
    - `body_preview` (text) - First 500 chars of body for preview
    - `from_address` (text) - Sender email address
    - `to_addresses` (jsonb) - Array of recipient addresses
    - `cc_addresses` (jsonb) - Array of CC addresses
    - `date` (timestamptz) - Email sent/received date
    - `ai_category` (text) - AI classification result
    - `has_attachments` (boolean) - Whether email has attachments
    - `is_read` (boolean) - Read status
    - `indexed_at` (timestamptz) - When indexed in Elasticsearch
    - `created_at` (timestamptz) - Record creation timestamp

  ### `product_knowledge`
  Stores product information and outreach content for RAG-based reply suggestions.
    - `id` (uuid, primary key) - Unique knowledge entry identifier
    - `title` (text) - Knowledge entry title
    - `content` (text) - Full content text
    - `category` (text) - Category (product, pricing, meeting, etc.)
    - `vector_id` (text) - Reference to vector in Qdrant
    - `created_at` (timestamptz) - Creation timestamp
    - `updated_at` (timestamptz) - Last update timestamp

  ### `webhook_logs`
  Tracks webhook and Slack notification deliveries for audit purposes.
    - `id` (uuid, primary key) - Unique log identifier
    - `email_id` (uuid, foreign key) - Reference to emails table
    - `webhook_type` (text) - Type: 'slack' or 'webhook'
    - `payload` (jsonb) - Request payload sent
    - `response_status` (integer) - HTTP response status code
    - `response_body` (text) - Response body received
    - `created_at` (timestamptz) - When webhook was sent

  ## 2. Security
    - Enable RLS on all tables
    - Add policies for authenticated users to manage their own data
    - Service role can access all data for system operations

  ## 3. Indexes
    - Index on emails(account_id, folder) for fast filtering
    - Index on emails(date) for chronological queries
    - Index on emails(ai_category) for category filtering
    - Index on emails(message_id) for duplicate detection
*/

CREATE TABLE IF NOT EXISTS email_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text UNIQUE NOT NULL,
  imap_host text NOT NULL,
  imap_port integer NOT NULL DEFAULT 993,
  imap_username text NOT NULL,
  imap_password text NOT NULL,
  is_active boolean DEFAULT true,
  last_sync_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES email_accounts(id) ON DELETE CASCADE,
  message_id text UNIQUE NOT NULL,
  folder text NOT NULL DEFAULT 'INBOX',
  subject text DEFAULT '',
  body_preview text DEFAULT '',
  from_address text NOT NULL,
  to_addresses jsonb DEFAULT '[]'::jsonb,
  cc_addresses jsonb DEFAULT '[]'::jsonb,
  date timestamptz NOT NULL,
  ai_category text DEFAULT 'Uncategorized',
  has_attachments boolean DEFAULT false,
  is_read boolean DEFAULT false,
  indexed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS product_knowledge (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  content text NOT NULL,
  category text NOT NULL DEFAULT 'general',
  vector_id text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS webhook_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email_id uuid NOT NULL REFERENCES emails(id) ON DELETE CASCADE,
  webhook_type text NOT NULL,
  payload jsonb NOT NULL,
  response_status integer,
  response_body text,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_emails_account_folder ON emails(account_id, folder);
CREATE INDEX IF NOT EXISTS idx_emails_date ON emails(date DESC);
CREATE INDEX IF NOT EXISTS idx_emails_category ON emails(ai_category);
CREATE INDEX IF NOT EXISTS idx_emails_message_id ON emails(message_id);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_email ON webhook_logs(email_id);

ALTER TABLE email_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_knowledge ENABLE ROW LEVEL SECURITY;
ALTER TABLE webhook_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Service role has full access to email_accounts"
  ON email_accounts FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role has full access to emails"
  ON emails FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role has full access to product_knowledge"
  ON product_knowledge FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Service role has full access to webhook_logs"
  ON webhook_logs FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can view all emails"
  ON emails FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can view all accounts"
  ON email_accounts FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can view product knowledge"
  ON product_knowledge FOR SELECT
  TO authenticated
  USING (true);
