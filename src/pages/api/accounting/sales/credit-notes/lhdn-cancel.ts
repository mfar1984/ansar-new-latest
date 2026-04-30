import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';
import { cancelEInvoice } from '@/lib/lhdn-myinvois';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, reason } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'Credit Note ID is required' });
    }

    if (!reason) {
      return res.status(400).json({ error: 'Cancellation reason is required' });
    }

    // Get credit note with LHDN document UUID (REQUIRED for cancel API)
    const creditNotes: any = await query(
      `SELECT scn.*, les.status as lhdn_status
       FROM sales_credit_notes scn
       LEFT JOIN lhdn_einvoice_submissions les ON scn.einvoice_submission_id = les.id
       WHERE scn.id = ?`,
      [id]
    );

    if (creditNotes.length === 0) {
      return res.status(404).json({ error: 'Sales credit note not found' });
    }

    const creditNote = creditNotes[0];

    // LHDN cancel API requires Document UUID (einvoice_uuid), NOT submission_uid
    if (!creditNote.einvoice_uuid) {
      return res.status(400).json({ error: 'Credit Note has not been submitted to LHDN (missing einvoice_uuid)' });
    }

    // Check if can be cancelled (within 72 hours and status is submitted or validated)
    if (creditNote.lhdn_status !== 'submitted' && creditNote.lhdn_status !== 'validated') {
      return res.status(400).json({ error: `Cannot cancel credit note with LHDN status: ${creditNote.lhdn_status}` });
    }

    // Check if within 72 hours
    const submittedAt = creditNote.einvoice_submitted_at;
    if (submittedAt) {
      const submittedTime = new Date(submittedAt).getTime();
      const now = new Date().getTime();
      const hoursDiff = (now - submittedTime) / (1000 * 60 * 60);

      if (hoursDiff > 72) {
        return res.status(400).json({ error: 'Cannot cancel credit note after 72 hours from submission' });
      }
    }

    // VALIDATION: Check if original invoice is cancelled
    // Credit Note cannot exist without valid invoice reference
    if (creditNote.original_invoice_id) {
      const originalInvoices: any = await query(
        `SELECT invoice_no, einvoice_status
         FROM sales_invoices
         WHERE id = ?`,
        [creditNote.original_invoice_id]
      );

      if (originalInvoices.length > 0) {
        const originalInvoice = originalInvoices[0];

        if (originalInvoice.einvoice_status === 'cancelled') {
          return res.status(400).json({
            error: 'Cannot cancel Credit Note - Original invoice has been cancelled',
            details: `Original Invoice: ${originalInvoice.invoice_no} (Status: cancelled)\n\nA Credit Note cannot reference a cancelled invoice.\n\nRECOMMENDED ACTION: Delete this Credit Note instead (if status allows).`
          });
        }
      }
    }

    // Get LHDN integration config
    const configs: any = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1');
    if (configs.length === 0 || !configs[0].is_active) {
      return res.status(400).json({ error: 'LHDN MyInvois integration is not configured or inactive' });
    }

    const config = configs[0];

    // Cancel in LHDN using Document UUID (NOT submission_uid)
    const cancelResult = await cancelEInvoice(creditNote.einvoice_uuid, reason, {
      client_id: config.client_id,
      client_secret_1: config.client_secret_1,
      client_secret_2: config.client_secret_2
    });

    if (!cancelResult.success) {
      // Check if error is ActiveReferencingDocuments from LHDN
      if (cancelResult.error && cancelResult.error.includes('ActiveReferencingDocuments')) {
        return res.status(400).json({
          success: false,
          error: 'Cannot cancel credit note - LHDN detected active referencing documents',
          errorCode: 'ActiveReferencingDocuments',
          details: `LHDN MyInvois system has detected that this credit note is being referenced by other valid documents that are still active in their system.\n\nYou must cancel those documents first in LHDN before you can cancel this credit note.\n\nLHDN Error: ${cancelResult.error}`,
          lhdnError: cancelResult.error
        });
      }

      return res.status(400).json({
        success: false,
        error: cancelResult.error || 'Failed to cancel credit note in LHDN'
      });
    }

    // Update submission status
    await query(
      'UPDATE lhdn_einvoice_submissions SET status = ? WHERE id = ?',
      ['cancelled', creditNote.einvoice_submission_id]
    );

    // Update credit note status
    await query(
      'UPDATE sales_credit_notes SET einvoice_status = ? WHERE id = ?',
      ['cancelled', id]
    );

    return res.status(200).json({
      success: true,
      message: 'Credit Note cancelled in LHDN successfully'
    });
  } catch (error: any) {
    console.error('LHDN Cancel Credit Note Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

