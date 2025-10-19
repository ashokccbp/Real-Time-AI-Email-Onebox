export type AICategory = 'Interested' | 'Meeting Booked' | 'Not Interested' | 'Spam' | 'Out of Office' | 'Uncategorized';

export interface EmailAccount {
  id: string;
  email: string;
  imap_host: string;
  imap_port: number;
  imap_username: string;
  imap_password: string;
  is_active: boolean;
  last_sync_at?: Date;
  created_at: Date;
  updated_at: Date;
}

export interface EmailDocument {
  id: string;
  account_id: string;
  message_id: string;
  folder: string;
  subject: string;
  body_preview: string;
  body?: string;
  from_address: string;
  to_addresses: string[];
  cc_addresses: string[];
  date: Date;
  ai_category: AICategory;
  has_attachments: boolean;
  is_read: boolean;
  indexed_at?: Date;
  created_at: Date;
}

export interface ProductKnowledge {
  id: string;
  title: string;
  content: string;
  category: string;
  vector_id?: string;
  created_at: Date;
  updated_at: Date;
}

export interface WebhookLog {
  id: string;
  email_id: string;
  webhook_type: 'slack' | 'webhook';
  payload: any;
  response_status?: number;
  response_body?: string;
  created_at: Date;
}

export interface SearchFilters {
  accountId?: string;
  folder?: string;
  category?: AICategory;
  from?: Date;
  to?: Date;
}

export interface SearchResult {
  emails: EmailDocument[];
  total: number;
  page: number;
  pageSize: number;
}

export interface AICategoryResponse {
  category: AICategory;
}

export interface SuggestedReply {
  reply: string;
  context: string[];
}
