import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, delivery_order_id } = req.query;

      // Get list of approved/delivered delivery orders for customer (not yet converted to invoice)
      if (customer_id && !delivery_order_id) {
        const deliveryOrders = await query(
          `SELECT
            do.id,
            do.do_no,
            do.do_date,
            do.total_amount,
            do.status,
            do.converted_to_invoice_id
          FROM delivery_orders do
          WHERE do.customer_id = ?
            AND do.status IN ('approved', 'delivered')
            AND do.converted_to_invoice_id IS NULL
          ORDER BY do.do_date DESC`,
          [customer_id]
        );

        return res.status(200).json(deliveryOrders);
      }

      // Get delivery order details for transfer
      if (delivery_order_id) {
        const deliveryOrders: any = await query(
          'SELECT * FROM delivery_orders WHERE id = ?',
          [delivery_order_id]
        );

        if (deliveryOrders.length === 0) {
          return res.status(404).json({ error: 'Delivery order not found' });
        }

        const deliveryOrder = deliveryOrders[0];

        // Check if already converted
        if (deliveryOrder.converted_to_invoice_id) {
          return res.status(400).json({ error: 'This delivery order has already been converted to sales invoice' });
        }

        // Get line items
        const items = await query(
          'SELECT * FROM delivery_order_items WHERE delivery_order_id = ? ORDER BY line_no',
          [delivery_order_id]
        );

        return res.status(200).json({
          header: deliveryOrder,
          items
        });
      }

      return res.status(400).json({ error: 'Either customer_id or delivery_order_id is required' });
    } catch (error: any) {
      console.error('Get Delivery Order Details Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

