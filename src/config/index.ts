import dotenv from 'dotenv';

dotenv.config();

export const config = {
  supabase: {
    url: process.env.VITE_SUPABASE_URL || '',
    anonKey: process.env.VITE_SUPABASE_ANON_KEY || '',
  },
  elasticsearch: {
    node: process.env.ELASTICSEARCH_URL || 'http://localhost:9200',
  },
  qdrant: {
    url: process.env.QDRANT_URL || 'http://localhost:6333',
  },
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
  },
  slack: {
    webhookUrl: process.env.SLACK_WEBHOOK_URL || '',
  },
  webhook: {
    url: process.env.WEBHOOK_URL || '',
  },
  server: {
    port: parseInt(process.env.PORT || '3000', 10),
  },
};
