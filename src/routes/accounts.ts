import { Router, Request, Response } from 'express';
import { supabaseService } from '../services/supabase';
import { logger } from '../utils/logger';

const router = Router();

router.get('/', async (req: Request, res: Response) => {
  try {
    const accounts = await supabaseService.getEmailAccounts();

    const sanitizedAccounts = accounts.map((account) => ({
      id: account.id,
      email: account.email,
      imap_host: account.imap_host,
      imap_port: account.imap_port,
      is_active: account.is_active,
      last_sync_at: account.last_sync_at,
      created_at: account.created_at,
    }));

    res.json({
      success: true,
      data: sanitizedAccounts,
      count: sanitizedAccounts.length,
    });
  } catch (error) {
    logger.error('Error fetching accounts:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch accounts',
    });
  }
});

router.get('/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const account = await supabaseService.getEmailAccount(id);

    if (!account) {
      return res.status(404).json({
        success: false,
        error: 'Account not found',
      });
    }

    const sanitizedAccount = {
      id: account.id,
      email: account.email,
      imap_host: account.imap_host,
      imap_port: account.imap_port,
      is_active: account.is_active,
      last_sync_at: account.last_sync_at,
      created_at: account.created_at,
    };

    res.json({
      success: true,
      data: sanitizedAccount,
    });
  } catch (error) {
    logger.error('Error fetching account:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch account',
    });
  }
});

export default router;
