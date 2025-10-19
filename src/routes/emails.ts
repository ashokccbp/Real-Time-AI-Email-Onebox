import { Router, Request, Response } from 'express';
import { supabaseService } from '../services/supabase';
import { elasticsearchService } from '../services/elasticsearch';
import { vectorService } from '../services/vector';
import { logger } from '../utils/logger';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const {
      accountId,
      folder,
      category,
      limit = '20',
      offset = '0',
    } = req.query;

    const emails = await supabaseService.getEmails({
      accountId: accountId as string,
      folder: folder as string,
      category: category as string,
      limit: parseInt(limit as string, 10),
      offset: parseInt(offset as string, 10),
    });

    res.json({
      success: true,
      data: emails,
      count: emails.length,
    });
  } catch (error) {
    logger.error('Error fetching emails:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch emails',
    });
  }
});

router.get('/search', async (req: Request, res: Response) => {
  try {
    const {
      q = '',
      accountId,
      folder,
      category,
      from,
      to,
      page = '1',
      pageSize = '20',
    } = req.query;

    const filters: any = {};
    if (accountId) filters.accountId = accountId as string;
    if (folder) filters.folder = folder as string;
    if (category) filters.category = category as string;
    if (from) filters.from = new Date(from as string);
    if (to) filters.to = new Date(to as string);

    const result = await elasticsearchService.searchEmails(
      q as string,
      filters,
      parseInt(page as string, 10),
      parseInt(pageSize as string, 10)
    );

    res.json({
      success: true,
      data: result.emails,
      pagination: {
        total: result.total,
        page: result.page,
        pageSize: result.pageSize,
        totalPages: Math.ceil(result.total / result.pageSize),
      },
    });
  } catch (error) {
    logger.error('Error searching emails:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to search emails',
    });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const email = await supabaseService.getEmail(id);

    if (!email) {
      return res.status(404).json({
        success: false,
        error: 'Email not found',
      });
    }

    res.json({
      success: true,
      data: email,
    });
  } catch (error) {
    logger.error('Error fetching email:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch email',
    });
  }
});

router.post('/:id/suggest-reply', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const email = await supabaseService.getEmail(id);

    if (!email) {
      return res.status(404).json({
        success: false,
        error: 'Email not found',
      });
    }

    const emailBody = email.body_preview || email.subject;
    const suggestedReply = await vectorService.generateSuggestedReply(id, emailBody);

    res.json({
      success: true,
      data: suggestedReply,
    });
  } catch (error) {
    logger.error('Error generating suggested reply:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate suggested reply',
    });
  }
});

export default router;
