import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, pre_quotation_id } = req.query;

      // Get list of sent pre-quotations for customer (not yet converted to invoice)
      if (customer_id && !pre_quotation_id) {
        const preQuotations = await query(
          `SELECT
            pq.id,
            pq.quotation_no,
            pq.quotation_date,
            pq.total_amount,
            pq.status,
            pq.converted_to_invoice_id
          FROM sales_pre_quotations pq
          WHERE pq.customer_id = ?
            AND pq.status = 'sent'
            AND pq.converted_to_invoice_id IS NULL
          ORDER BY pq.quotation_date DESC`,
          [customer_id]
        );

        return res.status(200).json(preQuotations);
      }

      // Get pre-quotation details for transfer
      if (pre_quotation_id) {
        const preQuotations: any = await query(
          'SELECT * FROM sales_pre_quotations WHERE id = ?',
          [pre_quotation_id]
        );

        if (preQuotations.length === 0) {
          return res.status(404).json({ error: 'Pre-quotation not found' });
        }

        const preQuotation = preQuotations[0];

        // Check if already converted
        if (preQuotation.converted_to_invoice_id) {
          return res.status(400).json({ error: 'This pre-quotation has already been converted to sales invoice' });
        }

        // Get line items
        const items = await query(
          'SELECT * FROM sales_pre_quotation_items WHERE pre_quotation_id = ? ORDER BY line_no',
          [pre_quotation_id]
        );

        return res.status(200).json({
          header: preQuotation,
          items
        });
      }

      return res.status(400).json({ error: 'Either customer_id or pre_quotation_id is required' });
    } catch (error: any) {
      console.error('Get Pre-Quotation Details Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

