import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const classifications = await query(`
        SELECT * FROM classifications
        WHERE is_active = 1
        ORDER BY code ASC
      `);

      return res.status(200).json(classifications);
    } catch (error) {
      console.error('Error fetching product classifications:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch product classifications',
      });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}

