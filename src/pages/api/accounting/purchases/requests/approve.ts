import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, action, review_remarks, rejection_reason, approved_by } = req.body;

    if (!id || !action) {
      return res.status(400).json({ error: 'ID and action are required' });
    }

    if (action !== 'approve' && action !== 'reject') {
      return res.status(400).json({ error: 'Invalid action. Must be "approve" or "reject"' });
    }

    // Check if purchase request exists and is in draft status
    const requests: any = await query(
      'SELECT id, status FROM purchase_requests WHERE id = ?',
      [id]
    );

    if (requests.length === 0) {
      return res.status(404).json({ error: 'Purchase request not found' });
    }

    if (requests[0].status !== 'draft') {
      return res.status(400).json({ error: 'Only draft purchase requests can be approved/rejected' });
    }

    if (action === 'approve') {
      // Approve purchase request
      await query(
        `UPDATE purchase_requests 
         SET status = 'approved', 
             approved_by = ?, 
             approved_at = NOW(), 
             review_remarks = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [approved_by || 1, review_remarks || null, id]
      );

      return res.status(200).json({
        success: true,
        message: 'Purchase request approved successfully'
      });
    } else {
      // Reject purchase request
      await query(
        `UPDATE purchase_requests 
         SET status = 'rejected', 
             rejected_by = ?, 
             rejected_at = NOW(), 
             rejection_reason = ?,
             review_remarks = ?,
             updated_at = NOW()
         WHERE id = ?`,
        [approved_by || 1, rejection_reason || null, review_remarks || null, id]
      );

      return res.status(200).json({
        success: true,
        message: 'Purchase request rejected successfully'
      });
    }
  } catch (error: any) {
    console.error('Approve/Reject Purchase Request Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

