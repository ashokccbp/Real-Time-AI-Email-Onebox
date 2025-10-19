import { createClient } from '@supabase/supabase-js';
import { config } from '../config';
import { EmailAccount, EmailDocument, ProductKnowledge, WebhookLog } from '../types';

export const supabase = createClient(config.supabase.url, config.supabase.anonKey);

export class SupabaseService {
  public supabase = supabase;

  async getEmailAccounts(): Promise<EmailAccount[]> {
    const { data, error } = await supabase
      .from('email_accounts')
      .select('*')
      .eq('is_active', true);

    if (error) throw error;
    return data || [];
  }

  async getEmailAccount(id: string): Promise<EmailAccount | null> {
    const { data, error } = await supabase
      .from('email_accounts')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async upsertEmail(email: Partial<EmailDocument>): Promise<EmailDocument> {
    const { data, error } = await supabase
      .from('emails')
      .upsert(email, { onConflict: 'message_id' })
      .select()
      .single();

    if (error) throw error;
    return data;
  }

  async getEmail(id: string): Promise<EmailDocument | null> {
    const { data, error } = await supabase
      .from('emails')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async getEmailByMessageId(messageId: string): Promise<EmailDocument | null> {
    const { data, error } = await supabase
      .from('emails')
      .select('*')
      .eq('message_id', messageId)
      .maybeSingle();

    if (error) throw error;
    return data;
  }

  async updateEmailCategory(id: string, category: string): Promise<void> {
    const { error } = await supabase
      .from('emails')
      .update({ ai_category: category })
      .eq('id', id);

    if (error) throw error;
  }

  async updateLastSyncTime(accountId: string): Promise<void> {
    const { error } = await supabase
      .from('email_accounts')
      .update({ last_sync_at: new Date().toISOString() })
      .eq('id', accountId);

    if (error) throw error;
  }

  async createWebhookLog(log: Omit<WebhookLog, 'id' | 'created_at'>): Promise<void> {
    const { error } = await supabase
      .from('webhook_logs')
      .insert(log);

    if (error) throw error;
  }

  async getProductKnowledge(): Promise<ProductKnowledge[]> {
    const { data, error } = await supabase
      .from('product_knowledge')
      .select('*');

    if (error) throw error;
    return data || [];
  }

  async getEmails(filters: {
    accountId?: string;
    folder?: string;
    category?: string;
    limit?: number;
    offset?: number;
  }): Promise<EmailDocument[]> {
    let query = supabase
      .from('emails')
      .select('*')
      .order('date', { ascending: false });

    if (filters.accountId) {
      query = query.eq('account_id', filters.accountId);
    }
    if (filters.folder) {
      query = query.eq('folder', filters.folder);
    }
    if (filters.category) {
      query = query.eq('ai_category', filters.category);
    }
    if (filters.limit) {
      query = query.limit(filters.limit);
    }
    if (filters.offset) {
      query = query.range(filters.offset, filters.offset + (filters.limit || 10) - 1);
    }

    const { data, error } = await query;

    if (error) throw error;
    return data || [];
  }
}

export const supabaseService = new SupabaseService();
