import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id } = req.query;

      if (!customer_id) {
        return res.status(400).json({ error: 'Customer ID is required' });
      }

      // Get approved pre-quotations for this customer that haven't been converted yet
      const preQuotations = await query(
        `SELECT 
          pq.id,
          pq.quotation_no,
          pq.quotation_date,
          pq.customer_id,
          pq.customer_code,
          pq.customer_name,
          pq.customer_address,
          pq.contact_person,
          pq.contact_phone,
          pq.currency,
          pq.exchange_rate,
          pq.payment_term_id,
          pq.payment_term_description,
          pq.location,
          pq.salesperson,
          pq.tags,
          pq.remark,
          pq.subtotal,
          pq.tax_amount,
          pq.total_amount,
          pq.tax_mode,
          pt.code as payment_term_code
        FROM sales_pre_quotations pq
        LEFT JOIN accounting_payment_terms pt ON pq.payment_term_id = pt.id
        WHERE pq.customer_id = ? 
        AND pq.status = 'sent'
        AND pq.id NOT IN (
          SELECT source_pre_quotation_id 
          FROM sales_quotations 
          WHERE source_pre_quotation_id IS NOT NULL
        )
        ORDER BY pq.quotation_date DESC`,
        [customer_id]
      );

      return res.status(200).json(preQuotations);
    } catch (error: any) {
      console.error('Get Pre-Quotations for Transfer Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const { pre_quotation_id } = req.body;

      if (!pre_quotation_id) {
        return res.status(400).json({ error: 'Pre-quotation ID is required' });
      }

      // Get pre-quotation details
      const preQuotations: any = await query(
        'SELECT * FROM sales_pre_quotations WHERE id = ? AND status = ?',
        [pre_quotation_id, 'sent']
      );

      if (preQuotations.length === 0) {
        return res.status(404).json({ error: 'Approved pre-quotation not found' });
      }

      const preQuotation = preQuotations[0];

      // Check if already converted
      const existing: any = await query(
        'SELECT id FROM sales_quotations WHERE source_pre_quotation_id = ?',
        [pre_quotation_id]
      );

      if (existing.length > 0) {
        return res.status(400).json({ error: 'This pre-quotation has already been converted to quotation' });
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
    } catch (error: any) {
      console.error('Get Pre-Quotation Details Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

