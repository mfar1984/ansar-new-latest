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

      // Check if pre-quotation exists and is in draft status
      const quotations: any = await query(
        'SELECT id, quotation_no, status FROM sales_pre_quotations WHERE id = ?',
        [id]
      );

      if (quotations.length === 0) {
        return res.status(404).json({ error: 'Pre-quotation not found' });
      }

      const quotation = quotations[0];

      if (quotation.status !== 'draft') {
        return res.status(400).json({ error: `Cannot ${action} pre-quotation with status: ${quotation.status}` });
      }

      // Update status based on action
      const newStatus = action === 'approve' ? 'sent' : 'rejected';

      // Check if review_remarks column exists, if not just update status
      await query(
        'UPDATE sales_pre_quotations SET status = ?, updated_at = NOW() WHERE id = ?',
        [newStatus, id]
      );

      return res.status(200).json({
        success: true,
        message: `Pre-quotation ${action}d successfully`,
        quotation_no: quotation.quotation_no,
        new_status: newStatus
      });
    } catch (error: any) {
      console.error('Approve/Reject Pre-Quotation Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

