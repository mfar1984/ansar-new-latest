import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const result = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1') as any[];
      
      if (result.length === 0) {
        return res.status(404).json({ success: false, error: 'ERP MyInvoice integration not found' });
      }

      return res.status(200).json({ 
        success: true, 
        data: result[0] 
      });
    } catch (error) {
      console.error('Error fetching ERP MyInvoice integration:', error);
      return res.status(500).json({ success: false, error: 'Failed to fetch ERP MyInvoice integration' });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        client_id,
        client_secret_1,
        client_secret_2,
        expiry_period,
        start_date,
        end_date,
        is_active
      } = req.body;

      if (!client_id || !client_secret_1 || !client_secret_2 || !expiry_period || !start_date || !end_date) {
        return res.status(400).json({ 
          success: false, 
          error: 'All fields are required' 
        });
      }

      // Validate expiry_period
      const validPeriods = ['1 YEAR', '2 YEARS', '3 YEARS'];
      if (!validPeriods.includes(expiry_period)) {
        return res.status(400).json({ 
          success: false, 
          error: 'Invalid expiry period. Must be 1 YEAR, 2 YEARS, or 3 YEARS' 
        });
      }

      await query(
        `UPDATE erp_myinvoice_integration 
         SET client_id = ?, client_secret_1 = ?, client_secret_2 = ?, 
             expiry_period = ?, start_date = ?, end_date = ?, is_active = ?
         WHERE id = 1`,
        [client_id, client_secret_1, client_secret_2, expiry_period, start_date, end_date, is_active !== false]
      );

      return res.status(200).json({ 
        success: true, 
        message: 'ERP MyInvoice integration updated successfully' 
      });
    } catch (error) {
      console.error('Error updating ERP MyInvoice integration:', error);
      return res.status(500).json({ success: false, error: 'Failed to update ERP MyInvoice integration' });
    }
  }

  return res.status(405).json({ success: false, error: 'Method not allowed' });
}

