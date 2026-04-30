import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader } from 'mysql2';
import { query } from '@/lib/db';
import { buildEInvoiceJSON, submitEInvoice, isValidTINFormat, validateTIN, isValidBRNFormat, isValidNRIC } from '@/lib/lhdn-myinvois';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'Debit Note ID is required' });
    }

    // Get debit note data with original invoice UUID (REQUIRED for LHDN BillingReference - DR328 validation)
    const debitNotes: any = await query(
      `SELECT sdn.*,
              c.tin, c.registration_no, c.registration_no_type,
              c.phone_no_1 AS customer_phone, c.email AS customer_email, c.sst_no AS customer_sst_no,
              si.einvoice_uuid AS original_invoice_uuid
       FROM sales_debit_notes sdn
       LEFT JOIN customers c ON sdn.customer_id = c.id
       LEFT JOIN sales_invoices si ON sdn.original_invoice_id = si.id
       WHERE sdn.id = ?`,
      [id]
    );

    if (debitNotes.length === 0) {
      return res.status(404).json({ error: 'Debit Note not found' });
    }

    const debitNote = debitNotes[0];

    // Validate original invoice reference (REQUIRED for Debit Note - DR328)
    if (!debitNote.original_invoice_no) {
      return res.status(400).json({ error: 'Debit Note must reference an original invoice (original_invoice_no is required for LHDN submission)' });
    }

    // FALLBACK: If original_invoice_uuid is NULL (because original_invoice_id is NULL),
    // try to fetch UUID using original_invoice_no
    if (!debitNote.original_invoice_uuid && debitNote.original_invoice_no) {
      const invoices: any = await query(
        'SELECT einvoice_uuid FROM sales_invoices WHERE invoice_no = ? AND einvoice_uuid IS NOT NULL LIMIT 1',
        [debitNote.original_invoice_no]
      );

      if (invoices.length > 0) {
        debitNote.original_invoice_uuid = invoices[0].einvoice_uuid;
      }
    }

    // Validate that we have the original invoice UUID (CRITICAL for DR319/DR313 validation)
    if (!debitNote.original_invoice_uuid) {
      return res.status(400).json({
        error: `Original invoice "${debitNote.original_invoice_no}" has not been submitted to LHDN or UUID not found. Debit Note cannot be submitted without valid invoice reference.`
      });
    }

    // Validate status
    if (debitNote.status !== 'approved') {
      return res.status(400).json({ error: 'Only approved debit notes can be submitted to LHDN' });
    }

    if (debitNote.einvoice_status === 'submitted' || debitNote.einvoice_status === 'validated') {
      return res.status(400).json({ error: 'Debit Note has already been submitted to LHDN' });
    }

    // Get debit note items
    const items: any = await query(
      `SELECT sdni.*, t.tax_type_code
       FROM sales_debit_note_items sdni
       LEFT JOIN accounting_tax t ON sdni.tax_code_id = t.id
       WHERE sdni.debit_note_id = ?
       ORDER BY sdni.line_no`,
      [id]
    );

    if (items.length === 0) {
      return res.status(400).json({ error: 'Debit Note has no line items' });
    }

    // Get system settings (company info)
    const systemSettings: any = await query('SELECT * FROM system_settings LIMIT 1');
    if (systemSettings.length === 0) {
      return res.status(500).json({ error: 'System settings not found' });
    }
    const settings = systemSettings[0];

    // Get MyInvois integration config
    const integrations: any = await query('SELECT * FROM erp_myinvoice_integration WHERE is_active = 1 LIMIT 1');
    if (integrations.length === 0) {
      return res.status(500).json({ error: 'MyInvois integration not configured' });
    }
    const integration = integrations[0];

    // Get customer address
    const customerAddresses: any = await query(
      'SELECT * FROM customer_addresses WHERE customer_id = ? AND address_type = ? LIMIT 1',
      [debitNote.customer_id, 'billing']
    );
    const customerAddress = customerAddresses.length > 0 ? customerAddresses[0] : null;

    // Validate customer TIN
    if (!debitNote.tin || !isValidTINFormat(debitNote.tin)) {
      return res.status(400).json({ error: 'Customer TIN is invalid or missing' });
    }

    // Validate TIN with LHDN
    const tinValidation = await validateTIN(
      debitNote.tin,
      debitNote.registration_no_type || 'BRN',
      debitNote.registration_no || '',
      {
        client_id: integration.client_id,
        client_secret_1: integration.client_secret_1,
        client_secret_2: integration.client_secret_2
      }
    );

    if (!tinValidation.valid) {
      return res.status(400).json({ error: `Customer TIN validation failed: ${tinValidation.message}` });
    }

    // Build customer address lines
    const customerAddressLines = customerAddress
      ? [
          customerAddress.address_line_1,
          customerAddress.address_line_2,
          customerAddress.address_line_3
        ].filter((line): line is string => !!line && line.trim().length > 0)
      : [];

    // Build e-Invoice JSON
    const einvoiceData = {
      documentType: '03' as const, // Debit Note
      invoiceNo: debitNote.debit_note_no,
      invoiceDate: debitNote.debit_note_date,
      supplier: {
        name: settings.company_name,
        tin: settings.company_tin,
        authIdType: settings.company_auth_id_type || 'NRIC',
        authIdValue: settings.company_auth_id_value,
        brn: settings.company_brn,
        ssmNo: settings.company_ssm_no,
        sstRegistrationNo: settings.company_sst_registration_no,
        ttxNumber: settings.company_ttx_number,
        additionalAccountId: settings.company_additional_account_id,
        msic: settings.company_msic,
        addressLine1: settings.company_address_line1,
        addressLine2: settings.company_address_line2,
        addressLine3: settings.company_address_line3,
        city: settings.company_city,
        state: settings.company_state,
        postcode: settings.company_postcode,
        country: settings.company_country || 'MYS',
        countrySubentityCode: settings.company_country_subentity_code,
        email: settings.company_email,
        phone: settings.company_phone,
        phoneAlt: settings.company_phone_alt
      },
      customer: {
        tin: debitNote.tin,
        name: debitNote.customer_name,
        registrationNo: debitNote.registration_no,
        addressLines: customerAddressLines,
        city: customerAddress?.city,
        state: customerAddress?.state,
        postcode: customerAddress?.postcode,
        country: customerAddress?.country || 'MYS',
        countrySubentityCode: customerAddress?.country_subentity_code,
        phone: debitNote.customer_phone,
        email: debitNote.customer_email,
        sstNumber: debitNote.customer_sst_no,
        idType: debitNote.registration_no_type || 'BRN',
        idValue: debitNote.registration_no
      },
      lineItems: items.map((item: any) => ({
        description: item.description || 'Item',
        quantity: parseFloat(item.quantity),
        unitPrice: parseFloat(item.unit_price),
        taxCode: item.tax_code,
        taxRate: parseFloat(item.tax_rate),
        lineTotal: parseFloat(item.line_total),
        taxAmount: parseFloat(item.tax_amount)
      })),
      subtotal: parseFloat(debitNote.subtotal),
      taxAmount: parseFloat(debitNote.tax_amount),
      totalAmount: parseFloat(debitNote.total_amount),
      currency: debitNote.currency || 'MYR',
      // BillingReference (REQUIRED for Debit Note - DR328 validation)
      billingReference: {
        invoiceId: debitNote.original_invoice_no,
        invoiceUuid: debitNote.original_invoice_uuid || undefined
      }
    };

    // Build UBL 2.1 XML
    const einvoiceJSON = buildEInvoiceJSON(einvoiceData);

    // Submit to LHDN
    const submissionResult = await submitEInvoice(einvoiceJSON, {
      client_id: integration.client_id,
      client_secret_1: integration.client_secret_1,
      client_secret_2: integration.client_secret_2
    });

    if (!submissionResult.success) {
      // Update status to failed
      await query(
        'UPDATE sales_debit_notes SET einvoice_status = ?, updated_at = NOW() WHERE id = ?',
        ['failed', id]
      );

      return res.status(400).json({ 
        error: 'LHDN submission failed', 
        details: submissionResult.error 
      });
    }

    // Save submission record (SAME AS CREDIT NOTES)
    const submissionRecord: any = await query(
      `INSERT INTO lhdn_einvoice_submissions (
        document_type, document_version, source_type, source_id,
        submission_uid, lhdn_document_id, qr_code, validation_link,
        status, submitted_at, validated_at, request_json, response_json, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?, ?, ?)`,
      [
        '03', '1.0', 'debit_note', id,
        submissionResult.submissionUid || null,
        submissionResult.documentId || null,
        submissionResult.qrCode || null,
        submissionResult.validationLink || null,
        'validated', // Status is 'validated' when accepted by LHDN (SAME AS CREDIT NOTES)
        JSON.stringify(einvoiceJSON),
        JSON.stringify(submissionResult),
        null
      ]
    );

    const submission_id = submissionRecord.insertId;

    // Update debit note with submission info (SAME AS CREDIT NOTES)
    await query(
      `UPDATE sales_debit_notes SET
        einvoice_status = ?,
        einvoice_submission_id = ?,
        einvoice_uuid = ?,
        einvoice_qr_code = ?,
        einvoice_validation_link = ?,
        einvoice_submitted_at = NOW(),
        einvoice_validated_at = NOW(),
        updated_at = NOW()
      WHERE id = ?`,
      [
        'validated', // Status is 'validated' when accepted by LHDN (SAME AS CREDIT NOTES)
        submission_id,
        submissionResult.documentId || null, // ✅ This is the UUID from acceptedDocuments (NOT submissionUid)
        submissionResult.qrCode || null,
        submissionResult.validationLink || null,
        id
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Debit Note submitted to LHDN successfully',
      submissionUid: submissionResult.submissionUid,
      qrCode: submissionResult.qrCode,
      validationLink: submissionResult.validationLink
    });

  } catch (error: any) {
    console.error('LHDN Submit Debit Note Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

