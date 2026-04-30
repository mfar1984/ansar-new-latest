import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, action, review_remarks } = req.body;

    if (!id || !action) {
      return res.status(400).json({ error: 'ID and action are required' });
    }

    if (action !== 'approve' && action !== 'reject') {
      return res.status(400).json({ error: 'Action must be approve or reject' });
    }

    // Get current credit note
    const creditNotes: any = await query('SELECT status, einvoice_status FROM sales_credit_notes WHERE id = ?', [id]);
    if (creditNotes.length === 0) {
      return res.status(404).json({ error: 'Sales credit note not found' });
    }

    const currentStatus = creditNotes[0].status;
    if (currentStatus !== 'draft') {
      return res.status(400).json({ error: `Cannot ${action} credit note with status: ${currentStatus}` });
    }

    const newStatus = action === 'approve' ? 'approved' : 'cancelled';
    
    // If approving, update inventory (increase stock for returned items)
    if (action === 'approve') {
      // Get credit note items
      const items: any = await query(
        'SELECT product_id, quantity FROM sales_credit_note_items WHERE credit_note_id = ? AND product_id IS NOT NULL',
        [id]
      );

      // Update inventory for each item (increase stock)
      for (const item of items) {
        await query(
          'UPDATE products SET current_stock = current_stock + ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }
    }

    await query(
      'UPDATE sales_credit_notes SET status = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, id]
    );

    return res.status(200).json({
      success: true,
      message: `Sales credit note ${action}d successfully`,
      status: newStatus
    });
  } catch (error: any) {
    console.error('Approve/Reject Sales Credit Note Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

