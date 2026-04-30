import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, sales_order_id } = req.query;

      // Get list of approved/processing sales orders for customer (not yet converted to invoice)
      if (customer_id && !sales_order_id) {
        const salesOrders = await query(
          `SELECT
            so.id,
            so.order_no,
            so.order_date,
            so.po_no,
            so.total_amount,
            so.status,
            so.converted_to_invoice_id
          FROM sales_orders so
          WHERE so.customer_id = ?
            AND so.status IN ('approved', 'processing')
            AND so.converted_to_invoice_id IS NULL
          ORDER BY so.order_date DESC`,
          [customer_id]
        );

        return res.status(200).json(salesOrders);
      }

      // Get sales order details for transfer
      if (sales_order_id) {
        const salesOrders: any = await query(
          'SELECT * FROM sales_orders WHERE id = ?',
          [sales_order_id]
        );

        if (salesOrders.length === 0) {
          return res.status(404).json({ error: 'Sales order not found' });
        }

        const salesOrder = salesOrders[0];

        // Check if already converted
        if (salesOrder.converted_to_invoice_id) {
          return res.status(400).json({ error: 'This sales order has already been converted to sales invoice' });
        }

        // Get line items
        const items = await query(
          'SELECT * FROM sales_order_items WHERE order_id = ? ORDER BY line_no',
          [sales_order_id]
        );

        return res.status(200).json({
          header: salesOrder,
          items
        });
      }

      return res.status(400).json({ error: 'Either customer_id or sales_order_id is required' });
    } catch (error: any) {
      console.error('Get Sales Order Details Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

