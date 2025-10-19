import express from 'express';
import cors from 'cors';
import rateLimit from 'express-rate-limit';
import path from 'path';
import { config } from './config';
import { logger } from './utils/logger';
import { elasticsearchService } from './services/elasticsearch';
import { vectorService } from './services/vector';
import { imapService } from './services/imap';

import accountsRouter from './routes/accounts';
import emailsRouter from './routes/emails';
import healthRouter from './routes/health';

const app = express();

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: 'Too many requests from this IP',
});

app.use(cors());
app.use(express.json());
app.use(limiter);

app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

app.use('/api/accounts', accountsRouter);
app.use('/api/emails', emailsRouter);
app.use('/api/health', healthRouter);

app.use(express.static(path.join(__dirname, '../public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  logger.error('Unhandled error:', err);
  res.status(500).json({
    success: false,
    error: 'Internal server error',
  });
});

export async function initializeServices(): Promise<void> {
  try {
    logger.info('Initializing services...');

    await elasticsearchService.initialize();
    logger.info('Elasticsearch initialized');

    await vectorService.initialize();
    logger.info('Qdrant initialized');

    await vectorService.seedProductKnowledge();
    logger.info('Product knowledge seeded');

    await imapService.startSyncForAllAccounts();
    logger.info('IMAP sync started');

    logger.info('All services initialized successfully');
  } catch (error) {
    logger.error('Error initializing services:', error);
    throw error;
  }
}

export async function startServer(): Promise<void> {
  try {
    await initializeServices();

    app.listen(config.server.port, () => {
      logger.info(`Server running on port ${config.server.port}`);
      logger.info(`Health check: http://localhost:${config.server.port}/api/health`);
    });
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  imapService.stopAllSync();
  process.exit(0);
});

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully');
  imapService.stopAllSync();
  process.exit(0);
});

export default app;
