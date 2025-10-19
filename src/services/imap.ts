import Imap from 'node-imap';
import { simpleParser } from 'mailparser';
import { EventEmitter } from 'events';
import { EmailAccount, EmailDocument } from '../types';
import { logger } from '../utils/logger';
import { supabaseService } from './supabase';
import { elasticsearchService } from './elasticsearch';
import { aiService } from './ai';
import { webhookService } from './webhook';

export class ImapService extends EventEmitter {
  private connections: Map<string, Imap> = new Map();
  private reconnectTimers: Map<string, NodeJS.Timeout> = new Map();
  private idleTimers: Map<string, NodeJS.Timeout> = new Map();

  async startSyncForAccount(account: EmailAccount): Promise<void> {
    if (this.connections.has(account.id)) {
      logger.warn(`IMAP connection already exists for account ${account.email}`);
      return;
    }

    try {
      const imap = new Imap({
        user: account.imap_username,
        password: account.imap_password,
        host: account.imap_host,
        port: account.imap_port,
        tls: true,
        tlsOptions: { rejectUnauthorized: false },
        keepalive: {
          interval: 10000,
          idleInterval: 300000,
          forceNoop: true,
        },
      });

      this.connections.set(account.id, imap);

      imap.once('ready', async () => {
        logger.info(`IMAP connection ready for ${account.email}`);
        await this.performInitialSync(imap, account);
        await this.startIdleMode(imap, account);
      });

      imap.on('mail', async () => {
        logger.info(`New mail notification for ${account.email}`);
        await this.fetchNewEmails(imap, account);
      });

      imap.on('error', (err: Error) => {
        logger.error(`IMAP error for ${account.email}:`, err);
        this.scheduleReconnect(account);
      });

      imap.on('end', () => {
        logger.info(`IMAP connection ended for ${account.email}`);
        this.scheduleReconnect(account);
      });

      imap.connect();
    } catch (error) {
      logger.error(`Error starting IMAP sync for ${account.email}:`, error);
      throw error;
    }
  }

  private async performInitialSync(imap: Imap, account: EmailAccount): Promise<void> {
    try {
      imap.openBox('INBOX', false, async (err, box) => {
        if (err) {
          logger.error(`Error opening INBOX for ${account.email}:`, err);
          return;
        }

        logger.info(`Performing initial sync for ${account.email}`);

        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const searchCriteria = [['SINCE', thirtyDaysAgo]];

        imap.search(searchCriteria, async (err, results) => {
          if (err) {
            logger.error(`Error searching emails for ${account.email}:`, err);
            return;
          }

          if (!results || results.length === 0) {
            logger.info(`No emails found for initial sync: ${account.email}`);
            await supabaseService.updateLastSyncTime(account.id);
            return;
          }

          logger.info(`Found ${results.length} emails for initial sync: ${account.email}`);

          const batchSize = 10;
          for (let i = 0; i < results.length; i += batchSize) {
            const batch = results.slice(i, i + batchSize);
            await this.fetchAndProcessEmails(imap, batch, account, 'INBOX');
          }

          await supabaseService.updateLastSyncTime(account.id);
          logger.info(`Initial sync completed for ${account.email}`);
        });
      });
    } catch (error) {
      logger.error(`Error in initial sync for ${account.email}:`, error);
    }
  }

  private async startIdleMode(imap: Imap, account: EmailAccount): Promise<void> {
    try {
      imap.openBox('INBOX', false, (err) => {
        if (err) {
          logger.error(`Error opening INBOX for IDLE mode: ${account.email}`, err);
          return;
        }

        const startIdle = () => {
          if ((imap as any).state === 'authenticated') {
            (imap as any).idle((idleErr: any) => {
              if (idleErr) {
                logger.error(`IDLE error for ${account.email}:`, idleErr);
                return;
              }
              logger.info(`IDLE mode started for ${account.email}`);
            });

            const timer = setTimeout(() => {
              (imap as any).idle((doneErr: any) => {
                if (doneErr) {
                  logger.error(`Error stopping IDLE for ${account.email}:`, doneErr);
                }
                startIdle();
              });
            }, 29 * 60 * 1000);

            this.idleTimers.set(account.id, timer);
          }
        };

        startIdle();
      });
    } catch (error) {
      logger.error(`Error starting IDLE mode for ${account.email}:`, error);
    }
  }

  private async fetchNewEmails(imap: Imap, account: EmailAccount): Promise<void> {
    try {
      imap.search(['UNSEEN'], async (err, results) => {
        if (err) {
          logger.error(`Error searching new emails for ${account.email}:`, err);
          return;
        }

        if (!results || results.length === 0) {
          return;
        }

        logger.info(`Fetching ${results.length} new emails for ${account.email}`);
        await this.fetchAndProcessEmails(imap, results, account, 'INBOX');
      });
    } catch (error) {
      logger.error(`Error fetching new emails for ${account.email}:`, error);
    }
  }

  private async fetchAndProcessEmails(
    imap: Imap,
    uids: number[],
    account: EmailAccount,
    folder: string
  ): Promise<void> {
    if (!uids || uids.length === 0) return;

    const fetch = imap.fetch(uids, { bodies: '', struct: true });

    fetch.on('message', (msg: any) => {
      msg.on('body', async (stream: any) => {
        try {
          const parsed: any = await simpleParser(stream);

          const messageId = parsed.messageId || `${account.id}-${Date.now()}-${Math.random()}`;

          const existing = await supabaseService.getEmailByMessageId(messageId);
          if (existing) {
            logger.debug(`Email already exists: ${messageId}`);
            return;
          }

          const bodyText = parsed.text || parsed.html || '';
          const bodyPreview = bodyText.substring(0, 500);

          const emailDoc: Partial<EmailDocument> = {
            account_id: account.id,
            message_id: messageId,
            folder,
            subject: parsed.subject || '(No Subject)',
            body_preview: bodyPreview,
            from_address: parsed.from?.value[0]?.address || '',
            to_addresses: parsed.to?.value.map((addr) => addr.address || '') || [],
            cc_addresses: parsed.cc?.value.map((addr) => addr.address || '') || [],
            date: parsed.date || new Date(),
            has_attachments: (parsed.attachments?.length || 0) > 0,
            is_read: false,
            ai_category: 'Uncategorized',
          };

          const savedEmail = await supabaseService.upsertEmail(emailDoc);

          await elasticsearchService.indexEmail({
            ...savedEmail,
            body: bodyText,
          });

          const category = await aiService.categorizeEmail(
            savedEmail.subject,
            bodyText,
            savedEmail.from_address
          );

          await supabaseService.updateEmailCategory(savedEmail.id, category);

          logger.info(`Email processed: ${savedEmail.id} - Category: ${category}`);

          if (category === 'Interested') {
            await webhookService.triggerInterestedWebhooks(savedEmail);
          }
        } catch (error) {
          logger.error('Error processing email message:', error);
        }
      });
    });

    fetch.once('error', (err) => {
      logger.error('Fetch error:', err);
    });
  }

  private scheduleReconnect(account: EmailAccount): void {
    const timer = this.reconnectTimers.get(account.id);
    if (timer) {
      clearTimeout(timer);
    }

    this.connections.delete(account.id);

    const idleTimer = this.idleTimers.get(account.id);
    if (idleTimer) {
      clearTimeout(idleTimer);
      this.idleTimers.delete(account.id);
    }

    const reconnectTimer = setTimeout(() => {
      logger.info(`Attempting to reconnect for ${account.email}`);
      this.startSyncForAccount(account);
    }, 30000);

    this.reconnectTimers.set(account.id, reconnectTimer);
  }

  async startSyncForAllAccounts(): Promise<void> {
    try {
      const accounts = await supabaseService.getEmailAccounts();
      logger.info(`Starting IMAP sync for ${accounts.length} accounts`);

      for (const account of accounts) {
        await this.startSyncForAccount(account);
      }
    } catch (error) {
      logger.error('Error starting sync for all accounts:', error);
      throw error;
    }
  }

  stopSync(accountId: string): void {
    const imap = this.connections.get(accountId);
    if (imap) {
      imap.end();
      this.connections.delete(accountId);
    }

    const timer = this.reconnectTimers.get(accountId);
    if (timer) {
      clearTimeout(timer);
      this.reconnectTimers.delete(accountId);
    }

    const idleTimer = this.idleTimers.get(accountId);
    if (idleTimer) {
      clearTimeout(idleTimer);
      this.idleTimers.delete(accountId);
    }

    logger.info(`IMAP sync stopped for account ${accountId}`);
  }

  stopAllSync(): void {
    this.connections.forEach((_, accountId) => {
      this.stopSync(accountId);
    });
    logger.info('All IMAP sync stopped');
  }
}

export const imapService = new ImapService();
