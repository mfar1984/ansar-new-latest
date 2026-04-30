import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, action, review_remarks } = req.body;

    if (!id || !action) {
      return res.status(400).json({ error: 'Purchase order ID and action are required' });
    }

    if (action !== 'approve' && action !== 'reject') {
      return res.status(400).json({ error: 'Invalid action. Must be "approve" or "reject"' });
    }

    // Check if purchase order exists
    const orders: any = await query(
      'SELECT id, order_no, status FROM purchase_orders WHERE id = ?',
      [id]
    );

    if (orders.length === 0) {
      return res.status(404).json({ error: 'Purchase order not found' });
    }

    const order = orders[0];

    // Check if already processed
    if (order.status === 'approved') {
      return res.status(400).json({ error: 'Purchase order is already approved' });
    }

    if (order.status === 'rejected') {
      return res.status(400).json({ error: 'Purchase order is already rejected' });
    }

    // Update status
    const newStatus = action === 'approve' ? 'approved' : 'rejected';
    const approved_by = 1; // TODO: Get from session

    if (action === 'approve') {
      await query(
        `UPDATE purchase_orders 
         SET status = ?, approved_by = ?, approved_at = NOW(), review_remarks = ?
         WHERE id = ?`,
        [newStatus, approved_by, review_remarks || '', id]
      );
    } else {
      await query(
        `UPDATE purchase_orders 
         SET status = ?, rejection_reason = ?
         WHERE id = ?`,
        [newStatus, review_remarks || '', id]
      );
    }

    return res.status(200).json({
      success: true,
      message: `Purchase order ${action}d successfully`,
      order_no: order.order_no,
      status: newStatus
    });
  } catch (error: any) {
    console.error('Approve/Reject Purchase Order Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

