import { Router, Request, Response } from 'express';
import { elasticsearchService } from '../services/elasticsearch';
import { vectorService } from '../services/vector';
import { logger } from '../utils/logger';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const esHealth = await elasticsearchService.healthCheck();
    const qdrantHealth = await vectorService.healthCheck();

    const status = esHealth && qdrantHealth ? 'healthy' : 'degraded';

    res.status(status === 'healthy' ? 200 : 503).json({
      status,
      services: {
        elasticsearch: esHealth ? 'up' : 'down',
        qdrant: qdrantHealth ? 'up' : 'down',
        api: 'up',
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    logger.error('Health check error:', error);
    res.status(503).json({
      status: 'unhealthy',
      error: 'Health check failed',
      timestamp: new Date().toISOString(),
    });
  }
});

export default router;
