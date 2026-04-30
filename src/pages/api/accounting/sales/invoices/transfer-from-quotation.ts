import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, quotation_id } = req.query;

      // Get list of approved quotations for customer (not yet converted to invoice)
      if (customer_id && !quotation_id) {
        const quotations = await query(
          `SELECT
            q.id,
            q.quotation_no,
            q.quotation_date,
            q.total_amount,
            q.status,
            q.converted_to_invoice_id,
            q.conversion_status
          FROM sales_quotations q
          WHERE q.customer_id = ?
            AND q.status = 'approved'
            AND q.converted_to_invoice_id IS NULL
            AND (q.conversion_status IS NULL OR q.conversion_status = '')
          ORDER BY q.quotation_date DESC`,
          [customer_id]
        );

        return res.status(200).json(quotations);
      }

      // Get quotation details for transfer
      if (quotation_id) {
        const quotations: any = await query(
          'SELECT * FROM sales_quotations WHERE id = ?',
          [quotation_id]
        );

        if (quotations.length === 0) {
          return res.status(404).json({ error: 'Quotation not found' });
        }

        const quotation = quotations[0];

        // Check if already converted
        if (quotation.converted_to_invoice_id) {
          return res.status(400).json({ error: 'This quotation has already been converted to sales invoice' });
        }

        // Get line items
        const items = await query(
          'SELECT * FROM sales_quotation_items WHERE quotation_id = ? ORDER BY line_no',
          [quotation_id]
        );

        return res.status(200).json({
          header: quotation,
          items
        });
      }

      return res.status(400).json({ error: 'Either customer_id or quotation_id is required' });
    } catch (error: any) {
      console.error('Get Quotation Details Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

