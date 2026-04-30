import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, rejected_by, rejection_reason } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'Credit note ID is required' });
    }

    if (!rejection_reason) {
      return res.status(400).json({ error: 'Rejection reason is required' });
    }

    // Check if credit note exists
    const creditNotes: any = await query(
      'SELECT status FROM supplier_credit_notes WHERE id = ?',
      [id]
    );

    if (creditNotes.length === 0) {
      return res.status(404).json({ error: 'Credit note not found' });
    }

    if (creditNotes[0].status === 'approved') {
      return res.status(400).json({ error: 'Cannot reject approved credit note' });
    }

    // Reject credit note
    await query(
      `UPDATE supplier_credit_notes SET
        status = 'rejected',
        rejected_by = ?,
        rejected_at = NOW(),
        rejection_reason = ?,
        approved_by = NULL,
        approved_at = NULL,
        updated_at = NOW()
      WHERE id = ?`,
      [rejected_by || null, rejection_reason, id]
    );

    return res.status(200).json({
      success: true,
      message: 'Credit note rejected successfully'
    });
  } catch (error: any) {
    console.error('Reject Credit Note Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

