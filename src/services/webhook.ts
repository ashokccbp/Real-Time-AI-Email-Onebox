import { config } from '../config';
import { EmailDocument } from '../types';
import { logger } from '../utils/logger';
import { supabaseService } from './supabase';

export class WebhookService {
  async triggerInterestedWebhooks(email: EmailDocument): Promise<void> {
    await Promise.all([
      this.sendSlackNotification(email),
      this.sendGenericWebhook(email),
    ]);
  }

  private async sendSlackNotification(email: EmailDocument): Promise<void> {
    if (!config.slack.webhookUrl) {
      logger.warn('Slack webhook URL not configured');
      return;
    }

    try {
      const payload = {
        text: '🎯 New Interested Lead!',
        blocks: [
          {
            type: 'header',
            text: {
              type: 'plain_text',
              text: '🎯 New Interested Lead Detected',
            },
          },
          {
            type: 'section',
            fields: [
              {
                type: 'mrkdwn',
                text: `*From:*\n${email.from_address}`,
              },
              {
                type: 'mrkdwn',
                text: `*Subject:*\n${email.subject}`,
              },
              {
                type: 'mrkdwn',
                text: `*Date:*\n${new Date(email.date).toLocaleString()}`,
              },
              {
                type: 'mrkdwn',
                text: `*Folder:*\n${email.folder}`,
              },
            ],
          },
          {
            type: 'section',
            text: {
              type: 'mrkdwn',
              text: `*Preview:*\n${email.body_preview.substring(0, 200)}...`,
            },
          },
        ],
      };

      const response = await fetch(config.slack.webhookUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      await supabaseService.createWebhookLog({
        email_id: email.id,
        webhook_type: 'slack',
        payload,
        response_status: response.status,
        response_body: await response.text(),
      });

      if (!response.ok) {
        throw new Error(`Slack webhook failed: ${response.status}`);
      }

      logger.info(`Slack notification sent for email ${email.id}`);
    } catch (error) {
      logger.error('Error sending Slack notification:', error);
    }
  }

  private async sendGenericWebhook(email: EmailDocument): Promise<void> {
    if (!config.webhook.url) {
      logger.warn('Generic webhook URL not configured');
      return;
    }

    try {
      const payload = {
        event: 'InterestedLead',
        timestamp: new Date().toISOString(),
        email: {
          id: email.id,
          from: email.from_address,
          to: email.to_addresses,
          subject: email.subject,
          date: email.date,
          folder: email.folder,
          category: email.ai_category,
          preview: email.body_preview,
        },
      };

      const response = await fetch(config.webhook.url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
      });

      await supabaseService.createWebhookLog({
        email_id: email.id,
        webhook_type: 'webhook',
        payload,
        response_status: response.status,
        response_body: await response.text(),
      });

      if (!response.ok) {
        throw new Error(`Generic webhook failed: ${response.status}`);
      }

      logger.info(`Generic webhook sent for email ${email.id}`);
    } catch (error) {
      logger.error('Error sending generic webhook:', error);
    }
  }
}

export const webhookService = new WebhookService();
