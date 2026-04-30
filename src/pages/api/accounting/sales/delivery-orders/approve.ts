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

      // Check if delivery order exists and is in draft status
      const deliveryOrders: any = await query(
        'SELECT id, do_no, status FROM delivery_orders WHERE id = ?',
        [id]
      );

      if (deliveryOrders.length === 0) {
        return res.status(404).json({ error: 'Delivery order not found' });
      }

      const deliveryOrder = deliveryOrders[0];

      if (deliveryOrder.status !== 'draft') {
        return res.status(400).json({ error: `Cannot ${action} delivery order with status: ${deliveryOrder.status}` });
      }

      // Update status based on action
      const newStatus = action === 'approve' ? 'approved' : 'cancelled';

      await query(
        'UPDATE delivery_orders SET status = ?, updated_at = NOW() WHERE id = ?',
        [newStatus, id]
      );

      return res.status(200).json({
        success: true,
        message: `Delivery order ${action}d successfully`,
        do_no: deliveryOrder.do_no,
        new_status: newStatus
      });
    } catch (error: any) {
      console.error('Approve/Reject Delivery Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

