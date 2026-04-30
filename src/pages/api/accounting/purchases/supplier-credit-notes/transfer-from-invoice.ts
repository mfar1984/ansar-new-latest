import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { invoice_no } = req.query;

    if (!invoice_no) {
      return res.status(400).json({ error: 'Invoice number is required' });
    }

    // Get supplier invoice data by invoice number
    const invoices: any = await query(
      'SELECT * FROM supplier_invoices WHERE invoice_no = ?',
      [invoice_no]
    );

    if (invoices.length === 0) {
      return res.status(404).json({ error: 'Supplier invoice not found' });
    }

    const invoice = invoices[0];

    // Get invoice items with product details
    const items: any = await query(
      `SELECT sii.*,
              COALESCE(p.standard_cost, p.cost_price, 0) as unit_cost
       FROM supplier_invoice_items sii
       LEFT JOIN products p ON sii.product_id = p.id
       WHERE sii.invoice_id = ?
       ORDER BY sii.line_no`,
      [invoice.id]
    );

    return res.status(200).json({
      success: true,
      invoice_date: invoice.invoice_date,
      currency: invoice.currency,
      invoice_id: invoice.id,
      invoice_no: invoice.invoice_no,
      items
    });
  } catch (error: any) {
    console.error('Transfer From Invoice Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

