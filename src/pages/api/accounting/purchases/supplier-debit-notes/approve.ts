import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, approved_by } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'Debit note ID is required' });
    }

    // Check if debit note exists
    const debitNotes: any = await query(
      'SELECT status FROM supplier_debit_notes WHERE id = ?',
      [id]
    );

    if (debitNotes.length === 0) {
      return res.status(404).json({ error: 'Debit note not found' });
    }

    if (debitNotes[0].status === 'approved') {
      return res.status(400).json({ error: 'Debit note is already approved' });
    }

    // Approve debit note
    await query(
      `UPDATE supplier_debit_notes SET
        status = 'approved',
        approved_by = ?,
        approved_at = NOW(),
        rejected_by = NULL,
        rejected_at = NULL,
        rejection_reason = NULL,
        updated_at = NOW()
      WHERE id = ?`,
      [approved_by || null, id]
    );

    return res.status(200).json({
      success: true,
      message: 'Debit note approved successfully'
    });
  } catch (error: any) {
    console.error('Approve Debit Note Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

