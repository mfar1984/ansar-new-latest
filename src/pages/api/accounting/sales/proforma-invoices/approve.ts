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

      // Check if proforma invoice exists and is in draft status
      const invoices: any = await query(
        'SELECT id, proforma_no, status FROM proforma_invoices WHERE id = ?',
        [id]
      );

      if (invoices.length === 0) {
        return res.status(404).json({ error: 'Proforma invoice not found' });
      }

      const invoice = invoices[0];

      if (invoice.status !== 'draft') {
        return res.status(400).json({ error: `Cannot ${action} proforma invoice with status: ${invoice.status}` });
      }

      // Update status based on action
      const newStatus = action === 'approve' ? 'approved' : 'cancelled';

      await query(
        'UPDATE proforma_invoices SET status = ?, updated_at = NOW() WHERE id = ?',
        [newStatus, id]
      );

      return res.status(200).json({
        success: true,
        message: `Proforma invoice ${action}d successfully`,
        proforma_no: invoice.proforma_no,
        new_status: newStatus
      });
    } catch (error: any) {
      console.error('Approve/Reject Proforma Invoice Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

