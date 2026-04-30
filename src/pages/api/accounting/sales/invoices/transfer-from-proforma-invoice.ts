import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, proforma_invoice_id } = req.query;

      // Get list of confirmed/paid proforma invoices for customer (not yet converted to invoice)
      if (customer_id && !proforma_invoice_id) {
        const proformaInvoices = await query(
          `SELECT
            pi.id,
            pi.proforma_no,
            pi.proforma_date,
            pi.total_amount,
            pi.status,
            pi.converted_to_invoice_id
          FROM proforma_invoices pi
          WHERE pi.customer_id = ?
            AND pi.status IN ('confirmed', 'paid')
            AND pi.converted_to_invoice_id IS NULL
          ORDER BY pi.proforma_date DESC`,
          [customer_id]
        );

        return res.status(200).json(proformaInvoices);
      }

      // Get proforma invoice details for transfer
      if (proforma_invoice_id) {
        const proformaInvoices: any = await query(
          'SELECT * FROM proforma_invoices WHERE id = ?',
          [proforma_invoice_id]
        );

        if (proformaInvoices.length === 0) {
          return res.status(404).json({ error: 'Proforma invoice not found' });
        }

        const proformaInvoice = proformaInvoices[0];

        // Check if already converted
        if (proformaInvoice.converted_to_invoice_id) {
          return res.status(400).json({ error: 'This proforma invoice has already been converted to sales invoice' });
        }

        // Get line items
        const items = await query(
          'SELECT * FROM proforma_invoice_items WHERE proforma_id = ? ORDER BY line_no',
          [proforma_invoice_id]
        );

        return res.status(200).json({
          header: proformaInvoice,
          items
        });
      }

      return res.status(400).json({ error: 'Either customer_id or proforma_invoice_id is required' });
    } catch (error: any) {
      console.error('Get Proforma Invoice Details Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

