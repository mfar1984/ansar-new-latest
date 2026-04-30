import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
  }

  const { id, action, rejection_reason, user_id } = req.body;

  // Validation
  if (!id || !action || !user_id) {
    return res.status(400).json({ error: 'ID, action, and user_id are required' });
  }

  if (action !== 'approve' && action !== 'reject') {
    return res.status(400).json({ error: 'Action must be either approve or reject' });
  }

  if (action === 'reject' && !rejection_reason) {
    return res.status(400).json({ error: 'Rejection reason is required' });
  }

  try {
    // Check if invoice exists
    const invoices: any = await query('SELECT * FROM supplier_invoices WHERE id = ?', [id]);
    if (invoices.length === 0) {
      return res.status(404).json({ error: 'Supplier invoice not found' });
    }

    const invoice = invoices[0];

    // Check if already approved or rejected
    if (invoice.status === 'approved') {
      return res.status(400).json({ error: 'Supplier invoice is already approved' });
    }
    if (invoice.status === 'rejected') {
      return res.status(400).json({ error: 'Supplier invoice is already rejected' });
    }

    if (action === 'approve') {
      // Approve invoice
      await query(
        `UPDATE supplier_invoices 
         SET status = 'approved', approved_by = ?, approved_at = NOW()
         WHERE id = ?`,
        [user_id, id]
      );

      return res.status(200).json({
        success: true,
        message: 'Supplier invoice approved successfully'
      });
    } else {
      // Reject invoice
      await query(
        `UPDATE supplier_invoices 
         SET status = 'rejected', rejected_by = ?, rejected_at = NOW(), rejection_reason = ?
         WHERE id = ?`,
        [user_id, rejection_reason, id]
      );

      return res.status(200).json({
        success: true,
        message: 'Supplier invoice rejected successfully'
      });
    }
  } catch (error) {
    console.error('Error approving/rejecting supplier invoice:', error);
    return res.status(500).json({ error: 'Internal server error' });
  }
}

