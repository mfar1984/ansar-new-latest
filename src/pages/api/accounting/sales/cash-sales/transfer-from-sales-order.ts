import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { customer_id, sales_order_id } = req.query;

      // Get list of approved sales orders for customer
      // Note: Cash Sales can be created from already-converted documents (for partial payments, installments, etc)
      if (customer_id && !sales_order_id) {
        const salesOrders = await query(
          `SELECT
            so.id,
            so.order_no,
            so.order_date,
            so.total_amount,
            so.status,
            so.converted_to_cash_sale_id,
            so.conversion_status
          FROM sales_orders so
          WHERE so.customer_id = ?
            AND so.status = 'approved'
          ORDER BY so.order_date DESC`,
          [customer_id]
        );

        return res.status(200).json(salesOrders);
      }

      // Get specific sales order details with line items
      if (sales_order_id) {
        const salesOrders: any = await query(
          `SELECT
            so.*,
            c.code as customer_code,
            c.name as customer_name,
            ca.address_line_1,
            ca.address_line_2,
            ca.city,
            ca.state,
            ca.postcode,
            ca.country
          FROM sales_orders so
          LEFT JOIN customers c ON so.customer_id = c.id
          LEFT JOIN customer_addresses ca ON c.id = ca.customer_id AND ca.address_type = 'billing'
          WHERE so.id = ?`,
          [sales_order_id]
        );

        if (salesOrders.length === 0) {
          return res.status(404).json({ error: 'Sales order not found' });
        }

        const salesOrder = salesOrders[0];

        // Get line items
        const items: any = await query(
          'SELECT * FROM sales_order_items WHERE order_id = ? ORDER BY line_no',
          [sales_order_id]
        );

        salesOrder.items = items;

        return res.status(200).json(salesOrder);
      }

      return res.status(400).json({ error: 'customer_id or sales_order_id is required' });
    } catch (error: any) {
      console.error('Transfer from Sales Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

