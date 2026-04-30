import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, quotation_id } = req.query;

      // Get list of approved quotations for customer
      // Note: Cash Sales can be created from already-converted documents (for partial payments, installments, etc)
      if (customer_id && !quotation_id) {
        const quotations = await query(
          `SELECT
            q.id,
            q.quotation_no,
            q.quotation_date,
            q.total_amount,
            q.status,
            q.converted_to_cash_sale_id,
            q.conversion_status
          FROM sales_quotations q
          WHERE q.customer_id = ?
            AND q.status = 'approved'
          ORDER BY q.quotation_date DESC`,
          [customer_id]
        );

        return res.status(200).json(quotations);
      }

      // Get specific quotation details with line items
      if (quotation_id) {
        const quotations: any = await query(
          `SELECT
            q.*,
            c.code as customer_code,
            c.name as customer_name,
            ca.address_line_1,
            ca.address_line_2,
            ca.city,
            ca.state,
            ca.postcode,
            ca.country
          FROM sales_quotations q
          LEFT JOIN customers c ON q.customer_id = c.id
          LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.address_type = 'billing'
          WHERE q.id = ?`,
          [quotation_id]
        );

        if (quotations.length === 0) {
          return res.status(404).json({ error: 'Quotation not found' });
        }

        const quotation = quotations[0];

        // Get line items
        const items: any = await query(
          'SELECT * FROM sales_quotation_items WHERE quotation_id = ? ORDER BY line_no',
          [quotation_id]
        );

        quotation.items = items;

        return res.status(200).json(quotation);
      }

      return res.status(400).json({ error: 'customer_id or quotation_id is required' });
    } catch (error: any) {
      console.error('Transfer from Quotation Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

