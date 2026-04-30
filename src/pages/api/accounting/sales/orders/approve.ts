import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'POST') {
    try {
      const { id, action } = req.body;

      if (!id || !action) {
        return res.status(400).json({ error: 'ID and action are required' });
      }

      if (!['approve', 'reject'].includes(action)) {
        return res.status(400).json({ error: 'Invalid action. Must be "approve" or "reject"' });
      }

      // Check if order exists and is in draft status
      const orders: any = await query(
        'SELECT id, order_no, status FROM sales_orders WHERE id = ?',
        [id]
      );

      if (orders.length === 0) {
        return res.status(404).json({ error: 'Sales order not found' });
      }

      const order = orders[0];

      if (order.status !== 'draft') {
        return res.status(400).json({ error: `Cannot ${action} order with status: ${order.status}` });
      }

      // Update status based on action
      const newStatus = action === 'approve' ? 'approved' : 'cancelled';

      await query(
        'UPDATE sales_orders SET status = ?, updated_at = NOW() WHERE id = ?',
        [newStatus, id]
      );

      return res.status(200).json({
        success: true,
        message: `Sales order ${action}d successfully`,
        order_no: order.order_no,
        new_status: newStatus
      });
    } catch (error: any) {
      console.error('Approve/Reject Sales Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

