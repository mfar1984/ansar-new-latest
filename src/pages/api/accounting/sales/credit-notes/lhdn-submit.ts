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
      return res.status(400).json({ error: 'Credit Note ID is required' });
    }

    // Get credit note data with original invoice UUID (REQUIRED for LHDN BillingReference - DR328 validation)
    const creditNotes: any = await query(
      `SELECT scn.*,
              c.tin, c.registration_no, c.registration_no_type,
              c.phone_no_1 AS customer_phone, c.email AS customer_email, c.sst_no AS customer_sst_no,
              si.einvoice_uuid AS original_invoice_uuid
       FROM sales_credit_notes scn
       LEFT JOIN customers c ON scn.customer_id = c.id
       LEFT JOIN sales_invoices si ON scn.original_invoice_id = si.id
       WHERE scn.id = ?`,
      [id]
    );

    if (creditNotes.length === 0) {
      return res.status(404).json({ error: 'Credit Note not found' });
    }

    const creditNote = creditNotes[0];

    // Validate original invoice reference (REQUIRED for Credit Note - DR328)
    if (!creditNote.original_invoice_no) {
      return res.status(400).json({ error: 'Credit Note must reference an original invoice (original_invoice_no is required for LHDN submission)' });
    }

    // FALLBACK: If original_invoice_uuid is NULL (because original_invoice_id is NULL),
    // try to fetch UUID using original_invoice_no
    if (!creditNote.original_invoice_uuid && creditNote.original_invoice_no) {
      const invoices: any = await query(
        'SELECT einvoice_uuid FROM sales_invoices WHERE invoice_no = ? AND einvoice_uuid IS NOT NULL LIMIT 1',
        [creditNote.original_invoice_no]
      );

      if (invoices.length > 0) {
        creditNote.original_invoice_uuid = invoices[0].einvoice_uuid;
      }
    }

    // Validate that we have the original invoice UUID (CRITICAL for DR319/DR313 validation)
    if (!creditNote.original_invoice_uuid) {
      return res.status(400).json({
        error: `Original invoice "${creditNote.original_invoice_no}" has not been submitted to LHDN or UUID not found. Credit Note cannot be submitted without valid invoice reference.`
      });
    }

    // Validate status
    if (creditNote.status !== 'approved') {
      return res.status(400).json({ error: 'Only approved credit notes can be submitted to LHDN' });
    }

    if (creditNote.einvoice_status === 'submitted' || creditNote.einvoice_status === 'validated') {
      return res.status(400).json({ error: 'Credit Note has already been submitted to LHDN' });
    }

    // Get credit note items with tax type code (SAME AS SALES INVOICE)
    const items: any = await query(
      `SELECT
        scni.*,
        at.tax_type_code
      FROM sales_credit_note_items scni
      LEFT JOIN accounting_tax at ON scni.tax_code = at.tax_code
      WHERE scni.credit_note_id = ?
      ORDER BY scni.line_no`,
      [id]
    );

    if (items.length === 0) {
      return res.status(400).json({ error: 'Credit note must have at least one line item' });
    }

    // Get system settings (company info)
    const systemSettings: any = await query('SELECT * FROM system_settings LIMIT 1');
    if (systemSettings.length === 0) {
      return res.status(500).json({ error: 'System settings not found' });
    }
    const settings = systemSettings[0];

    // Get LHDN integration config (use same table as Sales Invoice)
    const configs: any = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1');
    if (configs.length === 0 || !configs[0].is_active) {
      return res.status(400).json({ error: 'LHDN MyInvois integration is not configured or inactive' });
    }
    const config = configs[0];

    // Get customer address (use same query pattern as Sales Invoice)
    const customerAddressRows: any = await query(
      `SELECT address_line_1, address_line_2, NULL as address_line_3, city, state, postcode, country
       FROM customer_addresses
       WHERE customer_id = ?
       ORDER BY (is_default = 1) DESC, id ASC
       LIMIT 1`,
      [creditNote.customer_id]
    );
    const customerAddress = customerAddressRows[0];

    // Validate customer TIN
    if (!creditNote.tin) {
      return res.status(400).json({ error: 'Customer TIN is required for LHDN submission' });
    }
    if (!isValidTINFormat(String(creditNote.tin))) {
      return res.status(400).json({ error: 'Customer TIN format is invalid. In SANDBOX use a valid test TIN (e.g., IG23518996000).' });
    }

    if (!creditNote.customer_name) {
      return res.status(400).json({ error: 'Customer name is required for LHDN submission' });
    }

    if (!creditNote.customer_address) {
      return res.status(400).json({ error: 'Customer address is required for LHDN submission' });
    }

    // Pre-validate Supplier TIN + ID with LHDN (SAME AS SALES INVOICE)
    {
      const supplierIdCandidates: Array<{ type: string; value: string }> = [];
      const supplierAuthType = (settings.company_auth_id_type || 'NRIC').toUpperCase();
      const supplierAuthValue = (settings.company_auth_id_value || '').toString().trim();
      if (supplierAuthValue) {
        if ((supplierAuthType === 'NRIC' && isValidNRIC(supplierAuthValue))
          || (supplierAuthType === 'PASSPORT' && supplierAuthValue.length > 0)
          || (supplierAuthType === 'ARMY' && supplierAuthValue.length > 0)) {
          supplierIdCandidates.push({ type: supplierAuthType, value: supplierAuthValue });
        }
      }
      if (settings.company_brn && isValidBRNFormat(settings.company_brn)) {
        supplierIdCandidates.push({ type: 'BRN', value: String(settings.company_brn) });
      } else if (settings.company_ssm_no && isValidBRNFormat(settings.company_ssm_no)) {
        supplierIdCandidates.push({ type: 'BRN', value: String(settings.company_ssm_no) });
      }
      if (supplierIdCandidates.length === 0) {
        return res.status(400).json({ error: 'Supplier identification (NRIC/BRN/PASSPORT) is required for TIN validation. Please set Company Auth ID or BRN in Global Configuration.' });
      }
      const supplierId = supplierIdCandidates[0];
      const supplierTinValidation = await validateTIN(
        String(settings.company_tin),
        supplierId.type,
        supplierId.value,
        {
          client_id: config.client_id,
          client_secret_1: config.client_secret_1,
          client_secret_2: config.client_secret_2
        }
      );
      if (!supplierTinValidation.valid) {
        return res.status(400).json({ error: `Supplier TIN validation failed: ${supplierTinValidation.message || 'Invalid TIN/ID combination'}` });
      }
    }

    // Pre-validate Customer TIN + ID with LHDN (SAME AS SALES INVOICE)
    {
      const customerIdCandidates: Array<{ type: string; value: string }> = [];
      const custType = (creditNote.registration_no_type || 'BRN').toUpperCase();
      const custValue = (creditNote.registration_no || '').toString().trim();
      if (custValue) {
        if ((custType === 'NRIC' && isValidNRIC(custValue))
          || (custType === 'BRN' && isValidBRNFormat(custValue))
          || (custType === 'PASSPORT' && custValue.length > 0)
          || (custType === 'ARMY' && custValue.length > 0)) {
          customerIdCandidates.push({ type: custType, value: custValue });
        }
      }
      if (customerIdCandidates.length === 0) {
        return res.status(400).json({ error: 'Customer identification (NRIC/BRN/PASSPORT) is required and must be valid to validate TIN with LHDN.' });
      }
      const customerId = customerIdCandidates[0];
      const customerTinValidation = await validateTIN(
        String(creditNote.tin),
        customerId.type,
        customerId.value,
        {
          client_id: config.client_id,
          client_secret_1: config.client_secret_1,
          client_secret_2: config.client_secret_2
        }
      );
      if (!customerTinValidation.valid) {
        return res.status(400).json({ error: `Customer TIN validation failed: ${customerTinValidation.message || 'Invalid TIN/ID combination'}` });
      }
    }

    // Build customer address lines
    const customerAddressLines = customerAddress
      ? [
          customerAddress.address_line_1,
          customerAddress.address_line_2,
          customerAddress.address_line_3
        ].filter((line): line is string => !!line && line.trim().length > 0)
      : [];

    // Build e-Invoice JSON with BillingReference (REQUIRED for Credit Note - DR328 validation)
    const einvoiceData = {
      documentType: '02' as const, // Credit Note
      invoiceNo: creditNote.credit_note_no,
      invoiceDate: creditNote.credit_note_date,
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
        tin: creditNote.tin,
        name: creditNote.customer_name,
        registrationNo: creditNote.registration_no,
        addressLines: customerAddressLines,
        city: customerAddress?.city,
        state: customerAddress?.state,
        postcode: customerAddress?.postcode,
        country: customerAddress?.country || 'MYS',
        countrySubentityCode: customerAddress?.country_subentity_code,
        phone: creditNote.customer_phone,
        email: creditNote.customer_email,
        sstNumber: creditNote.customer_sst_no,
        idType: creditNote.registration_no_type || 'BRN',
        idValue: creditNote.registration_no
      },
      lineItems: items.map((item: any) => ({
        description: item.description || 'Item',
        quantity: parseFloat(String(item.quantity)) || 1,
        unitPrice: parseFloat(String(item.unit_price)) || 0,
        taxCode: item.tax_type_code || '01', // Use LHDN tax type code from database (SAME AS SALES INVOICE)
        taxRate: parseFloat(String(item.tax_rate)) || 0,
        lineTotal: parseFloat(String(item.line_total)) || 0,
        taxAmount: parseFloat(String(item.tax_amount)) || 0
      })),
      subtotal: parseFloat(creditNote.subtotal),
      taxAmount: parseFloat(creditNote.tax_amount),
      totalAmount: parseFloat(creditNote.total_amount),
      currency: creditNote.currency || 'MYR',
      // BillingReference (REQUIRED for Credit Note - DR328 validation)
      billingReference: {
        invoiceId: creditNote.original_invoice_no,
        invoiceUuid: creditNote.original_invoice_uuid || undefined
      }
    };

    // Build UBL 2.1 XML
    const einvoiceJSON = buildEInvoiceJSON(einvoiceData);

    // Submit to LHDN
    const submitResult = await submitEInvoice(einvoiceJSON, {
      client_id: config.client_id,
      client_secret_1: config.client_secret_1,
      client_secret_2: config.client_secret_2
    });

    if (!submitResult.success) {
      // Save failed submission (SAME AS SALES INVOICE)
      const submissionResult: any = await query(
        `INSERT INTO lhdn_einvoice_submissions (
          document_type, document_version, source_type, source_id, status,
          error_code, error_message, request_json, response_json, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          '02', '1.1', 'credit_note', id, 'failed',
          submitResult.errorCode || 'UNKNOWN', submitResult.error || 'Submission failed',
          JSON.stringify(einvoiceJSON),
          JSON.stringify(submitResult.errorDetails || {}),
          null
        ]
      );

      // Update credit note with failed status
      await query(
        'UPDATE sales_credit_notes SET einvoice_status = ?, einvoice_submission_id = ? WHERE id = ?',
        ['failed', submissionResult.insertId, id]
      );

      return res.status(400).json({
        success: false,
        error: submitResult.error || 'Failed to submit to LHDN',
        submission_id: submissionResult.insertId,
        details: submitResult.errorDetails || null
      });
    }

    // Save successful submission (SAME AS SALES INVOICE)
    const submissionResult: any = await query(
      `INSERT INTO lhdn_einvoice_submissions (
        document_type, document_version, source_type, source_id,
        submission_uid, lhdn_document_id, qr_code, validation_link,
        status, submitted_at, validated_at, request_json, response_json, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?, ?, ?)`,
      [
        '02', '1.0', 'credit_note', id,
        submitResult.submissionUid || null,
        submitResult.documentId || null,
        submitResult.qrCode || null,
        submitResult.validationLink || null,
        'validated', // Status is 'validated' when accepted by LHDN (SAME AS SALES INVOICE)
        JSON.stringify(einvoiceJSON),
        JSON.stringify(submitResult),
        null
      ]
    );

    // Update credit note with LHDN data (SAME AS SALES INVOICE)
    await query(
      `UPDATE sales_credit_notes SET
        einvoice_status = ?,
        einvoice_submission_id = ?,
        einvoice_uuid = ?,
        einvoice_qr_code = ?,
        einvoice_validation_link = ?,
        einvoice_submitted_at = NOW(),
        einvoice_validated_at = NOW()
      WHERE id = ?`,
      [
        'validated', // Status is 'validated' when accepted by LHDN (SAME AS SALES INVOICE)
        submissionResult.insertId,
        submitResult.documentId || null, // This is the UUID from acceptedDocuments
        submitResult.qrCode || null,
        submitResult.validationLink || null,
        id
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Credit note submitted to LHDN successfully',
      submission_uid: submitResult.submissionUid,
      document_uuid: submitResult.documentId,
      invoice_code_number: submitResult.invoiceCodeNumber,
      qr_code: submitResult.qrCode,
      validation_link: submitResult.validationLink,
      status: 'validated'
    });

  } catch (error: any) {
    console.error('LHDN Submit Credit Note Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

