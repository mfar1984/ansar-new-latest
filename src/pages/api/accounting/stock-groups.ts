import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const stockGroups = await query(`
        SELECT * FROM stock_groups
        WHERE is_active = 1
        ORDER BY code ASC
      `);

      return res.status(200).json(stockGroups);
    } catch (error) {
      console.error('Error fetching stock groups:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch stock groups',
      });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}

