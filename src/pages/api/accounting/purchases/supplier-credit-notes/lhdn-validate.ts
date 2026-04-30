import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';
import { getDocumentDetails } from '@/lib/lhdn-myinvois';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, lhdn_document_id } = req.body;

    if (!id || !lhdn_document_id) {
      return res.status(400).json({ error: 'Credit note ID and LHDN Document ID are required' });
    }

    // Get LHDN configuration
    const configs: any = await query(
      'SELECT * FROM erp_myinvoice_integration WHERE is_active = 1 LIMIT 1'
    );

    if (configs.length === 0) {
      return res.status(400).json({ error: 'LHDN MyInvois integration not configured' });
    }

    const config = configs[0];

    // Validate document with LHDN
    const result = await getDocumentDetails(lhdn_document_id, {
      client_id: config.client_id,
      client_secret_1: config.client_secret_1,
      client_secret_2: config.client_secret_2
    });

    if (!result.success) {
      // Update credit note with failed validation
      await query(
        `UPDATE supplier_credit_notes SET
          lhdn_status = 'invalid',
          lhdn_error_message = ?,
          lhdn_validated_at = NOW(),
          updated_at = NOW()
        WHERE id = ?`,
        [result.error || 'Failed to validate with LHDN', id]
      );

      return res.status(400).json({
        success: false,
        error: result.error || 'Failed to validate document with LHDN',
        lhdn_status: 'invalid'
      });
    }

    // Document found and valid
    const doc = result.document!;

    // Update credit note with LHDN data
    await query(
      `UPDATE supplier_credit_notes SET
        lhdn_document_id = ?,
        lhdn_submission_uid = ?,
        lhdn_long_id = ?,
        lhdn_qr_code = ?,
        lhdn_validation_link = ?,
        lhdn_status = 'validated',
        lhdn_validated_at = NOW(),
        lhdn_error_message = NULL,
        supplier_credit_note_no = COALESCE(supplier_credit_note_no, ?),
        updated_at = NOW()
      WHERE id = ?`,
      [
        doc.uuid,
        doc.submissionUid || null,
        doc.longId || null,
        doc.qrCode || null,
        doc.validationLink || null,
        doc.documentNumber || null,
        id
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Credit note validated with LHDN successfully',
      lhdn_status: 'validated',
      document: doc
    });
  } catch (error: any) {
    console.error('LHDN Validation Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

