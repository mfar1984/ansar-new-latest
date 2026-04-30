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
      return res.status(400).json({ error: 'Invoice ID is required' });
    }

    if (!reason) {
      return res.status(400).json({ error: 'Cancellation reason is required' });
    }

    // Get invoice with LHDN document UUID (REQUIRED for cancel API)
    const invoices: any = await query(
      `SELECT si.*
       FROM sales_invoices si
       WHERE si.id = ?`,
      [id]
    );

    if (invoices.length === 0) {
      return res.status(404).json({ error: 'Sales invoice not found' });
    }

    const invoice = invoices[0];

    // LHDN cancel API requires Document UUID (einvoice_uuid), NOT submission_uid
    if (!invoice.einvoice_uuid) {
      return res.status(400).json({ error: 'Invoice has not been submitted to LHDN (missing einvoice_uuid)' });
    }

    // Check if can be cancelled (within 72 hours and status is submitted or validated)
    // Use einvoice_status from sales_invoices table (NOT lhdn_status from JOIN)
    if (invoice.einvoice_status !== 'submitted' && invoice.einvoice_status !== 'validated') {
      return res.status(400).json({ error: `Cannot cancel invoice with e-Invoice status: ${invoice.einvoice_status}` });
    }

    // Check if within 72 hours
    const submittedAt = invoice.einvoice_submitted_at;
    if (submittedAt) {
      const submittedTime = new Date(submittedAt).getTime();
      const now = new Date().getTime();
      const hoursDiff = (now - submittedTime) / (1000 * 60 * 60);

      if (hoursDiff > 72) {
        return res.status(400).json({ error: 'Cannot cancel invoice after 72 hours from submission' });
      }
    }

    // VALIDATION: Check for active Credit/Debit Notes (LHDN Rule: ActiveReferencingDocuments)
    // Cannot cancel invoice if it has active Credit/Debit Notes that reference it
    const activeCreditNotes: any = await query(
      `SELECT credit_note_no, einvoice_status
       FROM sales_credit_notes
       WHERE original_invoice_id = ?
         AND einvoice_status IN ('submitted', 'validated')`,
      [id]
    );

    const activeDebitNotes: any = await query(
      `SELECT debit_note_no, einvoice_status
       FROM sales_debit_notes
       WHERE original_invoice_id = ?
         AND einvoice_status IN ('submitted', 'validated')`,
      [id]
    );

    if (activeCreditNotes.length > 0 || activeDebitNotes.length > 0) {
      const activeDocsList = [
        ...activeCreditNotes.map((cn: any) => `Credit Note ${cn.credit_note_no} (${cn.einvoice_status})`),
        ...activeDebitNotes.map((dn: any) => `Debit Note ${dn.debit_note_no} (${dn.einvoice_status})`)
      ];

      return res.status(400).json({
        error: 'Cannot cancel invoice - Active Credit/Debit Notes found',
        errorCode: 'ActiveReferencingDocuments',
        details: `LHDN requires you to cancel all Credit/Debit Notes first, then you can cancel the invoice.\n\nActive documents:\n${activeDocsList.join('\n')}`,
        activeDocuments: activeDocsList
      });
    }

    // Get LHDN integration config
    const configs: any = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1');
    if (configs.length === 0 || !configs[0].is_active) {
      return res.status(400).json({ error: 'LHDN MyInvois integration is not configured or inactive' });
    }

    const config = configs[0];

    // Cancel in LHDN using Document UUID (NOT submission_uid)
    const cancelResult = await cancelEInvoice(invoice.einvoice_uuid, reason, {
      client_id: config.client_id,
      client_secret_1: config.client_secret_1,
      client_secret_2: config.client_secret_2
    });

    if (!cancelResult.success) {
      // Check if error is ActiveReferencingDocuments from LHDN
      if (cancelResult.error && cancelResult.error.includes('ActiveReferencingDocuments')) {
        return res.status(400).json({
          success: false,
          error: 'Cannot cancel invoice - LHDN detected active referencing documents',
          errorCode: 'ActiveReferencingDocuments',
          details: `LHDN MyInvois system has detected that this invoice is being referenced by other valid documents (Credit Notes or Debit Notes) that are still active in their system.\n\nYou must cancel those documents first in LHDN before you can cancel this invoice.\n\nLHDN Error: ${cancelResult.error}`,
          lhdnError: cancelResult.error
        });
      }

      return res.status(400).json({
        success: false,
        error: cancelResult.error || 'Failed to cancel invoice in LHDN'
      });
    }

    // Update submission status
    await query(
      'UPDATE lhdn_einvoice_submissions SET status = ? WHERE id = ?',
      ['cancelled', invoice.einvoice_submission_id]
    );

    // Update invoice status
    await query(
      'UPDATE sales_invoices SET einvoice_status = ? WHERE id = ?',
      ['cancelled', id]
    );

    return res.status(200).json({
      success: true,
      message: 'Invoice cancelled in LHDN successfully'
    });
  } catch (error: any) {
    console.error('LHDN Cancel Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

