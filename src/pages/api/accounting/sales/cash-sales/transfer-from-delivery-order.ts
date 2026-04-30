import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, delivery_order_id } = req.query;

      // Get list of approved/delivered delivery orders for customer
      // Note: Cash Sales can be created from already-converted documents (for partial payments, installments, etc)
      if (customer_id && !delivery_order_id) {
        const deliveryOrders = await query(
          `SELECT
            do.id,
            do.do_no,
            do.do_date,
            do.total_amount,
            do.status,
            do.converted_to_cash_sale_id,
            do.conversion_status
          FROM delivery_orders do
          WHERE do.customer_id = ?
            AND do.status IN ('approved', 'delivered')
          ORDER BY do.do_date DESC`,
          [customer_id]
        );

        return res.status(200).json(deliveryOrders);
      }

      // Get specific delivery order details with line items
      if (delivery_order_id) {
        const deliveryOrders: any = await query(
          `SELECT
            do.*,
            c.code as customer_code,
            c.name as customer_name,
            ca.address_line_1,
            ca.address_line_2,
            ca.city,
            ca.state,
            ca.postcode,
            ca.country
          FROM delivery_orders do
          LEFT JOIN customers c ON do.customer_id = c.id
          LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.address_type = 'billing'
          WHERE do.id = ?`,
          [delivery_order_id]
        );

        if (deliveryOrders.length === 0) {
          return res.status(404).json({ error: 'Delivery order not found' });
        }

        const deliveryOrder = deliveryOrders[0];

        // Get line items
        const items: any = await query(
          'SELECT * FROM delivery_order_items WHERE delivery_order_id = ? ORDER BY line_no',
          [delivery_order_id]
        );

        deliveryOrder.items = items;

        return res.status(200).json(deliveryOrder);
      }

      return res.status(400).json({ error: 'customer_id or delivery_order_id is required' });
    } catch (error: any) {
      console.error('Transfer from Delivery Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

