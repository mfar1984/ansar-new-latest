import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const msicCodes = await query('SELECT * FROM msic_codes ORDER BY code ASC');
      return res.status(200).json(msicCodes);
    } catch (error: any) {
      console.error('Error fetching MSIC codes:', error);
      return res.status(500).json({ error: 'Failed to fetch MSIC codes', details: error.message });
    }
  } else {
    return res.status(405).json({ error: 'Method not allowed' });
  }
}

