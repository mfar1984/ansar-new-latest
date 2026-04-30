import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, action } = req.body;

    if (!id || !action) {
      return res.status(400).json({ error: 'ID and action are required' });
    }

    if (action !== 'approve' && action !== 'reject') {
      return res.status(400).json({ error: 'Action must be approve or reject' });
    }

    // Get current debit note
    const debitNotes: any = await query('SELECT status, einvoice_status FROM sales_debit_notes WHERE id = ?', [id]);
    if (debitNotes.length === 0) {
      return res.status(404).json({ error: 'Sales debit note not found' });
    }

    const currentStatus = debitNotes[0].status;
    if (currentStatus !== 'draft') {
      return res.status(400).json({ error: `Cannot ${action} debit note with status: ${currentStatus}` });
    }

    const newStatus = action === 'approve' ? 'approved' : 'cancelled';
    
    // Debit notes do NOT affect inventory (they are additional charges)
    // So no inventory update needed

    await query(
      'UPDATE sales_debit_notes SET status = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, id]
    );

    return res.status(200).json({
      success: true,
      message: `Sales debit note ${action}d successfully`,
      status: newStatus
    });
  } catch (error: any) {
    console.error('Approve/Reject Sales Debit Note Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

