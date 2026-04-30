import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';
import { getDocumentDetails } from '@/lib/lhdn-myinvois';

/**
 * LHDN e-Invoice Validation API for Supplier Invoices
 * POST /api/accounting/purchases/supplier-invoices/lhdn-validate
 * 
 * Purpose: Validate supplier's e-Invoice with LHDN
 * - Get document details from LHDN by document UUID
 * - Verify document exists and is valid
 * - Store validation data in supplier_invoices table
 */
export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id, lhdn_document_id } = req.body;

    // Validation
    if (!id) {
      return res.status(400).json({ error: 'Supplier invoice ID is required' });
    }

    if (!lhdn_document_id || !lhdn_document_id.trim()) {
      return res.status(400).json({ error: 'LHDN Document ID is required' });
    }

    // Get LHDN integration config
    const configs: any = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1');
    if (configs.length === 0 || !configs[0].is_active) {
      return res.status(400).json({ 
        error: 'LHDN MyInvois integration is not configured or inactive',
        details: 'Please configure LHDN integration in Settings > Integrations > ERP MyInvoice'
      });
    }

    const config = configs[0];

    // Get document details from LHDN
    const result = await getDocumentDetails(lhdn_document_id.trim(), {
      client_id: config.client_id,
      client_secret_1: config.client_secret_1,
      client_secret_2: config.client_secret_2
    });

    if (!result.success) {
      // Update invoice with failed validation
      await query(
        `UPDATE supplier_invoices SET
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

    // Update invoice with LHDN data
    await query(
      `UPDATE supplier_invoices SET
        lhdn_document_id = ?,
        lhdn_submission_uid = ?,
        lhdn_long_id = ?,
        lhdn_qr_code = ?,
        lhdn_validation_link = ?,
        lhdn_status = 'validated',
        lhdn_validated_at = NOW(),
        lhdn_error_message = NULL,
        supplier_invoice_no = COALESCE(supplier_invoice_no, ?),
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
      message: 'Document validated successfully with LHDN',
      lhdn_status: 'validated',
      document: {
        uuid: doc.uuid,
        documentNumber: doc.documentNumber,
        issueDate: doc.issueDate,
        supplierTin: doc.supplierTin,
        supplierName: doc.supplierName,
        totalAmount: doc.totalAmount,
        status: doc.status,
        qrCode: doc.qrCode,
        validationLink: doc.validationLink
      }
    });
  } catch (error: any) {
    console.error('LHDN Validation Error:', error);
    return res.status(500).json({ 
      error: error.message || 'Internal server error',
      details: 'Failed to validate document with LHDN'
    });
  }
}

