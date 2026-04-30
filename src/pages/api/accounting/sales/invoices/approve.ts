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

    // Get current invoice
    const invoices: any = await query('SELECT status FROM sales_invoices WHERE id = ?', [id]);
    if (invoices.length === 0) {
      return res.status(404).json({ error: 'Sales invoice not found' });
    }

    const currentStatus = invoices[0].status;
    if (currentStatus !== 'draft') {
      return res.status(400).json({ error: `Cannot ${action} invoice with status: ${currentStatus}` });
    }

    const newStatus = action === 'approve' ? 'approved' : 'cancelled';
    
    await query(
      'UPDATE sales_invoices SET status = ?, updated_at = NOW() WHERE id = ?',
      [newStatus, id]
    );

    return res.status(200).json({
      success: true,
      message: `Sales invoice ${action}d successfully`,
      status: newStatus
    });
  } catch (error: any) {
    console.error('Approve/Reject Sales Invoice Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

