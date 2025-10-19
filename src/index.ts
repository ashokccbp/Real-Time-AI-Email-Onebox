import { startServer } from './app';
import { logger } from './utils/logger';

startServer().catch((error) => {
  logger.error('Fatal error starting server:', error);
  process.exit(1);
});
