import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader } from 'mysql2';
import { query } from '@/lib/db';
import { buildEInvoiceJSON, submitEInvoice, isValidTINFormat, validateTIN, isValidBRNFormat, isValidNRIC } from '@/lib/lhdn-myinvois';

interface SalesInvoiceRow {
  id: number;
  customer_id: number;
  invoice_no: string;
  invoice_date: string;
  status: string;
  einvoice_status: string | null;
  tin: string | null;
  registration_no: string | null;
  registration_no_type: 'NRIC' | 'PASSPORT' | 'BRN' | 'ARMY' | null;
  customer_name: string | null;
  customer_address: string | null;
  customer_phone?: string | null;
  customer_email?: string | null;
  customer_sst_no?: string | null;
  subtotal: string | number;
  tax_amount: string | number;
  total_amount: string | number;
  currency: string | null;
}

interface SalesInvoiceItemRow {
  description: string | null;
  quantity: string | number;
  unit_price: string | number;
  tax_code: string | null;
  tax_type_code: string | null;
  tax_rate: string | number;
  line_total: string | number;
  tax_amount: string | number;
}

interface SystemSettingsRow {
  company_name: string;
  company_tin: string;
  company_auth_id_type: string | null;
  company_auth_id_value: string | null;
  company_brn: string | null;
  company_ssm_no: string | null;
  company_sst_registration_no: string | null;
  company_ttx_number: string | null;
  company_msic: string | null;
  company_address_line1: string;
  company_address_line2: string | null;
  company_address_line3: string | null;
  company_city: string | null;
  company_state: string | null;
  company_postcode: string | null;
  company_country: string | null;
  company_country_subentity_code: string | null;
  company_phone: string | null;
  company_phone_alt: string | null;
  company_email: string | null;
  company_additional_account_id: string | null;
}

interface MyInvoisIntegrationRow {
  client_id: string;
  client_secret_1: string;
  client_secret_2: string;
  is_active: 0 | 1;
}

interface CustomerAddressRow {
  address_line_1: string | null;
  address_line_2: string | null;
  address_line_3: string | null;
  city: string | null;
  state: string | null;
  postcode: string | null;
  country: string | null;
  country_subentity_code?: string | null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  try {
    const { id } = req.body;

    if (!id) {
      return res.status(400).json({ error: 'Invoice ID is required' });
    }

    // Get invoice data
    const invoices = await query(
      `SELECT si.*, c.tin, c.registration_no, c.registration_no_type, c.phone_no_1 AS customer_phone, c.email AS customer_email, c.sst_no AS customer_sst_no
       FROM sales_invoices si
       LEFT JOIN customers c ON si.customer_id = c.id
       WHERE si.id = ?`,
      [id]
    ) as SalesInvoiceRow[];

    if (invoices.length === 0) {
      return res.status(404).json({ error: 'Sales invoice not found' });
    }

    const invoice = invoices[0];

    // Check if invoice is approved
    if (invoice.status !== 'approved') {
      return res.status(400).json({ error: 'Only approved invoices can be submitted to LHDN' });
    }

    // Check if already submitted
    if (invoice.einvoice_status === 'submitted' || invoice.einvoice_status === 'validated') {
      return res.status(400).json({ error: 'Invoice already submitted to LHDN' });
    }

    // Check customer TIN
    if (!invoice.tin) {
      return res.status(400).json({ error: 'Customer TIN is required for LHDN submission' });
    }
    if (!isValidTINFormat(String(invoice.tin))) {
      return res.status(400).json({ error: 'Customer TIN format is invalid. In SANDBOX use a valid test TIN (e.g., IG23518996000).' });
    }

    if (!invoice.customer_name) {
      return res.status(400).json({ error: 'Customer name is required for LHDN submission' });
    }

    if (!invoice.customer_address) {
      return res.status(400).json({ error: 'Customer address is required for LHDN submission' });
    }

    // Get invoice items with tax type code
    const items = await query(
      `SELECT
        sii.*,
        at.tax_type_code
      FROM sales_invoice_items sii
      LEFT JOIN accounting_tax at ON sii.tax_code = at.tax_code
      WHERE sii.invoice_id = ?
      ORDER BY sii.line_no`,
      [id]
    ) as SalesInvoiceItemRow[];

    if (items.length === 0) {
      return res.status(400).json({ error: 'Invoice must have at least one line item' });
    }

    // Get company (supplier) information from system settings
    const systemSettings = await query(
      `SELECT
        company_name,
        company_tin,
        company_auth_id_type,
        company_auth_id_value,
        company_brn,
        company_ssm_no,
        company_sst_registration_no,
        company_ttx_number,
        company_msic,
        company_address_line1,
        company_address_line2,
        company_address_line3,
        company_city,
        company_state,
        company_postcode,
        company_country,
        company_country_subentity_code,
        company_phone,
        company_phone_alt,
        company_email,
        company_additional_account_id
      FROM system_settings
      WHERE id = 1`
    ) as SystemSettingsRow[];

    if (systemSettings.length === 0) {
      return res.status(400).json({ error: 'System settings not configured' });
    }

    const company = systemSettings[0];

    if (!company.company_tin || !company.company_name || !company.company_address_line1) {
      return res.status(400).json({ error: 'Company TIN, name, and address are required in Global Config for LHDN submission' });
    }

    // Get LHDN integration config
    const configs = await query('SELECT * FROM erp_myinvoice_integration WHERE id = 1') as MyInvoisIntegrationRow[];
    if (configs.length === 0 || !configs[0].is_active) {
      return res.status(400).json({ error: 'LHDN MyInvois integration is not configured or inactive' });
    }

    const config = configs[0];
    // Pre-validate Supplier TIN + ID with LHDN
    {
      const supplierIdCandidates: Array<{ type: string; value: string }> = [];
      const supplierAuthType = (company.company_auth_id_type || 'NRIC').toUpperCase();
      const supplierAuthValue = (company.company_auth_id_value || '').toString().trim();
      if (supplierAuthValue) {
        if ((supplierAuthType === 'NRIC' && isValidNRIC(supplierAuthValue))
          || (supplierAuthType === 'PASSPORT' && supplierAuthValue.length > 0)
          || (supplierAuthType === 'ARMY' && supplierAuthValue.length > 0)) {
          supplierIdCandidates.push({ type: supplierAuthType, value: supplierAuthValue });
        }
      }
      if (company.company_brn && isValidBRNFormat(company.company_brn)) {
        supplierIdCandidates.push({ type: 'BRN', value: String(company.company_brn) });
      } else if (company.company_ssm_no && isValidBRNFormat(company.company_ssm_no)) {
        supplierIdCandidates.push({ type: 'BRN', value: String(company.company_ssm_no) });
      }
      if (supplierIdCandidates.length === 0) {
        return res.status(400).json({ error: 'Supplier identification (NRIC/BRN/PASSPORT) is required for TIN validation. Please set Company Auth ID or BRN in Global Configuration.' });
      }
      const supplierId = supplierIdCandidates[0];
      const supplierTinValidation = await validateTIN(
        String(company.company_tin),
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

    // Pre-validate Customer TIN + ID with LHDN
    {
      const customerIdCandidates: Array<{ type: string; value: string }> = [];
      const custType = (invoice.registration_no_type || 'BRN').toUpperCase();
      const custValue = (invoice.registration_no || '').toString().trim();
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
        String(invoice.tin),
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


    const customerAddressRows = await query(
      `SELECT address_line_1, address_line_2, NULL as address_line_3, city, state, postcode, country
       FROM customer_addresses
       WHERE customer_id = ?
       ORDER BY (is_default = 1) DESC, id ASC
       LIMIT 1`,
      [invoice.customer_id]
    ) as CustomerAddressRow[];

    const customerAddress = customerAddressRows[0];
    const customerAddressLines = customerAddress
      ? [
          customerAddress.address_line_1,
          customerAddress.address_line_2,
          customerAddress.address_line_3
        ].filter((line): line is string => !!line && line.trim().length > 0)
      : [];

    // Build e-Invoice JSON
    const einvoiceData = {
      invoiceNo: invoice.invoice_no,
      invoiceDate: invoice.invoice_date,
      supplier: {
        name: company.company_name,
        tin: company.company_tin,
        authIdType: company.company_auth_id_type || 'NRIC',
        authIdValue: company.company_auth_id_value,
        brn: company.company_brn,
        ssmNo: company.company_ssm_no,
        sstRegistrationNo: company.company_sst_registration_no,
        ttxNumber: company.company_ttx_number,
        additionalAccountId: company.company_additional_account_id,
        msic: company.company_msic,
        addressLine1: company.company_address_line1,
        addressLine2: company.company_address_line2,
        addressLine3: company.company_address_line3,
        city: company.company_city,
        state: company.company_state,
        postcode: company.company_postcode,
        country: company.company_country,
        countrySubentityCode: company.company_country_subentity_code,
        email: company.company_email,
        phone: company.company_phone,
        phoneAlt: company.company_phone_alt
      },
      customer: {
        tin: invoice.tin,
        name: invoice.customer_name,
        registrationNo: invoice.registration_no || '',
        address: invoice.customer_address || '',
        addressLines: customerAddressLines,
        city: customerAddress?.city || null,
        state: customerAddress?.state || null,
        postcode: customerAddress?.postcode || null,
        country: customerAddress?.country || 'Malaysia',
        countrySubentityCode: customerAddress?.country_subentity_code || null,
        phone: invoice.customer_phone || null,
        email: invoice.customer_email || null,
        sstNumber: invoice.customer_sst_no || null,
        idType: (invoice.registration_no_type || 'BRN') as 'NRIC' | 'PASSPORT' | 'BRN' | 'ARMY',
        idValue: invoice.registration_no || ''
      },
      lineItems: items.map((item) => ({
        description: item.description || '',
        quantity: parseFloat(String(item.quantity)) || 1,
        unitPrice: parseFloat(String(item.unit_price)) || 0,
        taxCode: item.tax_type_code || '01', // Use LHDN tax type code from database
        taxRate: parseFloat(String(item.tax_rate)) || 0,
        lineTotal: parseFloat(String(item.line_total)) || 0,
        taxAmount: parseFloat(String(item.tax_amount)) || 0
      })),
      subtotal: parseFloat(String(invoice.subtotal)) || 0,
      taxAmount: parseFloat(String(invoice.tax_amount)) || 0,
      totalAmount: parseFloat(String(invoice.total_amount)) || 0,
      currency: invoice.currency || 'MYR'
    };

    const einvoiceJSON = buildEInvoiceJSON(einvoiceData);

    // Submit to LHDN
    const submitResult = await submitEInvoice(einvoiceJSON, {
      client_id: config.client_id,
      client_secret_1: config.client_secret_1,
      client_secret_2: config.client_secret_2
    });

    if (!submitResult.success) {
      // Save failed submission (store full response for diagnostics)
      const submissionResult = await query(
        `INSERT INTO lhdn_einvoice_submissions (
          document_type, document_version, source_type, source_id, status,
          error_code, error_message, request_json, response_json, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          '01', '1.1', 'sales_invoice', id, 'failed',
          submitResult.errorCode || 'UNKNOWN', submitResult.error || 'Submission failed',
          JSON.stringify(einvoiceJSON),
          JSON.stringify(submitResult.errorDetails || {}),
          null
        ]
      ) as ResultSetHeader;

      // Update invoice with failed status
      await query(
        'UPDATE sales_invoices SET einvoice_status = ?, einvoice_submission_id = ? WHERE id = ?',
        ['failed', submissionResult.insertId, id]
      );

      return res.status(400).json({
        success: false,
        error: submitResult.error || 'Failed to submit to LHDN',
        submission_id: submissionResult.insertId,
        details: submitResult.errorDetails || null
      });
    }

    // Save successful submission
    const submissionResult = await query(
      `INSERT INTO lhdn_einvoice_submissions (
        document_type, document_version, source_type, source_id,
        submission_uid, lhdn_document_id, qr_code, validation_link,
        status, submitted_at, validated_at, request_json, response_json, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, NOW(), NOW(), ?, ?, ?)`,
      [
        '01', '1.0', 'sales_invoice', id,
        submitResult.submissionUid || null,
        submitResult.documentId || null,
        submitResult.qrCode || null,
        submitResult.validationLink || null,
        'validated', // Status is 'validated' when accepted by LHDN
        JSON.stringify(einvoiceJSON),
        JSON.stringify(submitResult),
        null
      ]
    ) as ResultSetHeader;

    // Update invoice with LHDN data
    await query(
      `UPDATE sales_invoices SET
        einvoice_status = ?,
        einvoice_submission_id = ?,
        einvoice_uuid = ?,
        einvoice_qr_code = ?,
        einvoice_validation_link = ?,
        einvoice_submitted_at = NOW(),
        einvoice_validated_at = NOW()
      WHERE id = ?`,
      [
        'validated', // Status is 'validated' when accepted by LHDN
        submissionResult.insertId,
        submitResult.documentId || null, // This is the UUID from acceptedDocuments
        submitResult.qrCode || null,
        submitResult.validationLink || null,
        id
      ]
    );

    return res.status(200).json({
      success: true,
      message: 'Invoice submitted to LHDN successfully',
      submission_uid: submitResult.submissionUid,
      document_uuid: submitResult.documentId,
      invoice_code_number: submitResult.invoiceCodeNumber,
      qr_code: submitResult.qrCode,
      validation_link: submitResult.validationLink,
      status: 'validated'
    });
  } catch (error: unknown) {
    console.error('LHDN Submit Error:', error);
    const message = error instanceof Error ? error.message : 'Unexpected error during LHDN submission';
    return res.status(500).json({ error: message });
  }
}

