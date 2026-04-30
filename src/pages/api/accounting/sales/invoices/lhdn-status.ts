import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';
import { getEInvoiceStatus } from '@/lib/lhdn-myinvois';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id } = req.query;

    if (!id) {
      return res.status(400).json({ error: 'Invoice ID is required' });
    }

    // Get invoice with submission data
    const invoices: any = await query(
      `SELECT si.*, les.submission_uid, les.status as lhdn_status
       FROM sales_invoices si
       LEFT JOIN lhdn_einvoice_submissions les ON si.einvoice_submission_id = les.id
       WHERE si.id = ?`,
      [id]
    );

    if (invoices.length === 0) {
      return res.status(404).json({ error: 'Sales invoice not found' });
    }

    const invoice = invoices[0];

    if (!invoice.submission_uid) {
      return res.status(400).json({ error: 'Invoice has not been submitted to LHDN' });
    }

    // Get LHDN integration config
    const configs: any = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1');
    if (configs.length === 0 || !configs[0].is_active) {
      return res.status(400).json({ error: 'LHDN MyInvois integration is not configured or inactive' });
    }

    const config = configs[0];

    // Get status from LHDN
    const statusResult = await getEInvoiceStatus(invoice.submission_uid, {
      client_id: config.client_id,
      client_secret_1: config.client_secret_1,
      client_secret_2: config.client_secret_2
    });

    if (!statusResult.success) {
      return res.status(400).json({
        success: false,
        error: statusResult.error || 'Failed to get status from LHDN'
      });
    }

    // Update submission status if changed
    if (statusResult.status && statusResult.status !== invoice.lhdn_status) {
      await query(
        `UPDATE lhdn_einvoice_submissions SET 
          status = ?,
          validated_at = ${statusResult.status === 'validated' ? 'NOW()' : 'validated_at'},
          qr_code = ?,
          validation_link = ?
        WHERE id = ?`,
        [
          statusResult.status,
          statusResult.qrCode || null,
          statusResult.validationLink || null,
          invoice.einvoice_submission_id
        ]
      );

      // Update invoice status
      const einvoiceStatusMap: Record<string, string> = {
        'submitted': 'submitted',
        'validated': 'validated',
        'cancelled': 'cancelled',
        'rejected': 'rejected',
        'failed': 'failed'
      };

      if (einvoiceStatusMap[statusResult.status]) {
        await query(
          `UPDATE sales_invoices SET 
            einvoice_status = ?,
            einvoice_validated_at = ${statusResult.status === 'validated' ? 'NOW()' : 'einvoice_validated_at'},
            einvoice_qr_code = ?,
            einvoice_validation_link = ?
          WHERE id = ?`,
          [
            einvoiceStatusMap[statusResult.status],
            statusResult.qrCode || null,
            statusResult.validationLink || null,
            id
          ]
        );
      }
    }

    return res.status(200).json({
      success: true,
      status: statusResult.status,
      qr_code: statusResult.qrCode,
      validation_link: statusResult.validationLink
    });
  } catch (error: any) {
    console.error('LHDN Status Check Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

