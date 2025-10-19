import { Client } from '@elastic/elasticsearch';
import { config } from '../config';
import { EmailDocument, SearchFilters, SearchResult } from '../types';
import { logger } from '../utils/logger';

export class ElasticsearchService {
  private client: Client;
  private indexName = 'emails';

  constructor() {
    this.client = new Client({ node: config.elasticsearch.node });
  }

  async initialize(): Promise<void> {
    try {
      const exists = await this.client.indices.exists({ index: this.indexName });

      if (!exists) {
        await this.client.indices.create({
          index: this.indexName,
          mappings: {
            properties: {
              id: { type: 'keyword' },
              account_id: { type: 'keyword' },
              message_id: { type: 'keyword' },
              folder: { type: 'keyword' },
              subject: { type: 'text' },
              body: { type: 'text' },
              body_preview: { type: 'text' },
              from_address: { type: 'keyword' },
              to_addresses: { type: 'keyword' },
              cc_addresses: { type: 'keyword' },
              date: { type: 'date' },
              ai_category: { type: 'keyword' },
              has_attachments: { type: 'boolean' },
              is_read: { type: 'boolean' },
              indexed_at: { type: 'date' },
              created_at: { type: 'date' },
            },
          } as any,
        });
        logger.info('Elasticsearch index created successfully');
      }
    } catch (error) {
      logger.error('Error initializing Elasticsearch:', error);
      throw error;
    }
  }

  async indexEmail(email: EmailDocument & { body?: string }): Promise<void> {
    try {
      await this.client.index({
        index: this.indexName,
        id: email.id,
        document: {
          ...email,
          indexed_at: new Date().toISOString(),
        },
      } as any);

      await this.client.indices.refresh({ index: this.indexName });
      logger.info(`Email indexed: ${email.id}`);
    } catch (error) {
      logger.error(`Error indexing email ${email.id}:`, error);
      throw error;
    }
  }

  async searchEmails(
    query: string,
    filters: SearchFilters,
    page: number = 1,
    pageSize: number = 20
  ): Promise<SearchResult> {
    try {
      const must: any[] = [];
      const filter: any[] = [];

      if (query && query.trim()) {
        must.push({
          multi_match: {
            query: query,
            fields: ['subject^2', 'body', 'from_address'],
            type: 'best_fields',
          },
        });
      }

      if (filters.accountId) {
        filter.push({ term: { account_id: filters.accountId } });
      }

      if (filters.folder) {
        filter.push({ term: { folder: filters.folder } });
      }

      if (filters.category) {
        filter.push({ term: { ai_category: filters.category } });
      }

      if (filters.from || filters.to) {
        const range: any = {};
        if (filters.from) range.gte = filters.from.toISOString();
        if (filters.to) range.lte = filters.to.toISOString();
        filter.push({ range: { date: range } });
      }

      const esQuery: any = {
        bool: {
          must: must.length > 0 ? must : [{ match_all: {} }],
          filter,
        },
      };

      const response = await this.client.search({
        index: this.indexName,
        query: esQuery,
        from: (page - 1) * pageSize,
        size: pageSize,
        sort: [{ date: { order: 'desc' } }],
      } as any);

      const emails = response.hits.hits.map((hit: any) => hit._source as EmailDocument);
      const total = typeof response.hits.total === 'number'
        ? response.hits.total
        : response.hits.total?.value || 0;

      return {
        emails,
        total,
        page,
        pageSize,
      };
    } catch (error) {
      logger.error('Error searching emails:', error);
      throw error;
    }
  }

  async deleteEmail(id: string): Promise<void> {
    try {
      await this.client.delete({
        index: this.indexName,
        id,
      });
      logger.info(`Email deleted from index: ${id}`);
    } catch (error) {
      logger.error(`Error deleting email ${id}:`, error);
      throw error;
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const health = await this.client.cluster.health();
      return health.status === 'green' || health.status === 'yellow';
    } catch (error) {
      logger.error('Elasticsearch health check failed:', error);
      return false;
    }
  }
}

export const elasticsearchService = new ElasticsearchService();
