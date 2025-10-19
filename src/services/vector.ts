import axios from 'axios';
import { config } from '../config';
import { ProductKnowledge, SuggestedReply } from '../types';
import { logger } from '../utils/logger';
import { aiService } from './ai';
import { supabaseService } from './supabase';

interface QdrantPoint {
  id: string;
  vector: number[];
  payload: {
    title: string;
    content: string;
    category: string;
  };
}

interface QdrantSearchResult {
  id: string;
  score: number;
  payload: {
    title: string;
    content: string;
    category: string;
  };
}

export class VectorService {
  private baseUrl: string;
  private collectionName = 'product_knowledge';

  constructor() {
    this.baseUrl = config.qdrant.url;
  }

  async initialize(): Promise<void> {
    try {
      const response = await axios.get(`${this.baseUrl}/collections/${this.collectionName}`);
      logger.info('Qdrant collection already exists');
    } catch (error: any) {
      if (error.response?.status === 404) {
        await this.createCollection();
      } else {
        logger.error('Error checking Qdrant collection:', error);
        throw error;
      }
    }
  }

  private async createCollection(): Promise<void> {
    try {
      await axios.put(`${this.baseUrl}/collections/${this.collectionName}`, {
        vectors: {
          size: 768,
          distance: 'Cosine',
        },
      });
      logger.info('Qdrant collection created successfully');
    } catch (error) {
      logger.error('Error creating Qdrant collection:', error);
      throw error;
    }
  }

  async indexProductKnowledge(knowledge: ProductKnowledge, embedding: number[]): Promise<void> {
    try {
      const point: QdrantPoint = {
        id: knowledge.id,
        vector: embedding,
        payload: {
          title: knowledge.title,
          content: knowledge.content,
          category: knowledge.category,
        },
      };

      await axios.put(`${this.baseUrl}/collections/${this.collectionName}/points`, {
        points: [point],
      });

      logger.info(`Product knowledge indexed: ${knowledge.id}`);
    } catch (error) {
      logger.error('Error indexing product knowledge:', error);
      throw error;
    }
  }

  async searchSimilar(queryVector: number[], limit: number = 3): Promise<string[]> {
    try {
      const response = await axios.post(
        `${this.baseUrl}/collections/${this.collectionName}/points/search`,
        {
          vector: queryVector,
          limit,
          with_payload: true,
        }
      );

      const results: QdrantSearchResult[] = response.data.result || [];
      return results.map((result) => result.payload.content);
    } catch (error) {
      logger.error('Error searching vectors:', error);
      throw error;
    }
  }

  async generateSuggestedReply(emailId: string, emailBody: string): Promise<SuggestedReply> {
    try {
      const queryEmbedding = await aiService.generateEmbedding(emailBody);

      const contextChunks = await this.searchSimilar(queryEmbedding, 3);

      const reply = await aiService.generateReply(emailBody, contextChunks);

      logger.info(`Generated suggested reply for email ${emailId}`);

      return {
        reply,
        context: contextChunks,
      };
    } catch (error) {
      logger.error('Error generating suggested reply:', error);
      throw error;
    }
  }

  async seedProductKnowledge(): Promise<void> {
    const sampleKnowledge = [
      {
        title: 'Product Overview',
        content: 'Our AI-powered email management platform helps businesses automate email categorization, integrate with CRM systems, and respond faster to leads. Key features include real-time IMAP synchronization, AI-based categorization, and intelligent reply suggestions.',
        category: 'product',
      },
      {
        title: 'Pricing Information',
        content: 'We offer three pricing tiers: Starter ($29/month) for up to 5 email accounts, Professional ($99/month) for up to 20 accounts with priority support, and Enterprise (custom pricing) with unlimited accounts and dedicated account management.',
        category: 'pricing',
      },
      {
        title: 'Meeting Scheduling',
        content: 'To schedule a demo or consultation, please visit our calendar at https://calendly.com/reachinbox-demo or reply with your preferred time slots. We offer 30-minute product demos and 60-minute consultation sessions.',
        category: 'meeting',
      },
      {
        title: 'Integration Capabilities',
        content: 'Our platform integrates seamlessly with Slack, Zapier, Salesforce, HubSpot, and custom webhooks. We provide REST APIs and webhooks for real-time event notifications. All integrations are secure and GDPR-compliant.',
        category: 'product',
      },
      {
        title: 'Getting Started',
        content: 'Getting started is simple: 1) Sign up for a free trial, 2) Connect your email accounts via secure OAuth or IMAP credentials, 3) Configure your AI categorization rules, 4) Set up integrations with your existing tools. Our onboarding takes less than 10 minutes.',
        category: 'onboarding',
      },
    ];

    for (const item of sampleKnowledge) {
      try {
        const { data: existing } = await supabaseService.supabase
          .from('product_knowledge')
          .select('id')
          .eq('title', item.title)
          .maybeSingle();

        if (!existing) {
          const { data: inserted } = await supabaseService.supabase
            .from('product_knowledge')
            .insert(item)
            .select()
            .single();

          if (inserted) {
            const embedding = await aiService.generateEmbedding(item.content);
            await this.indexProductKnowledge(inserted, embedding);
            logger.info(`Seeded product knowledge: ${item.title}`);
          }
        }
      } catch (error) {
        logger.error(`Error seeding knowledge "${item.title}":`, error);
      }
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      await axios.get(`${this.baseUrl}/collections/${this.collectionName}`);
      return true;
    } catch (error) {
      logger.error('Qdrant health check failed:', error);
      return false;
    }
  }
}

export const vectorService = new VectorService();
