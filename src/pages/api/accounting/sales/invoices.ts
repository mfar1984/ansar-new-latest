import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

// Helper function to update document number after creating a document
// Supports flexible prefix formats: SI-, ATSB-2025-, SI/2025/, etc.
async function updateDocumentNumber(module: string, type: string, usedNumber: string) {
  try {
    // Get current document number config
    const docConfig: any = await query(
      'SELECT prefix, padding FROM accounting_document_numbers WHERE module = ? AND type = ?',
      [module, type]
    );

    if (docConfig.length === 0) {
      console.error('Document number configuration not found for:', module, type);
      return;
    }

    const storedPrefix = docConfig[0].prefix;
    const storedPadding = docConfig[0].padding || 4;

    // Extract numeric part from used number
    // Format: prefix + number (e.g., "SI-" + "0001")
    if (!usedNumber.startsWith(storedPrefix)) {
      console.error(`Invalid document number format. Expected prefix: ${storedPrefix}, got: ${usedNumber}`);
      return;
    }

    const numericPart = usedNumber.substring(storedPrefix.length);

    // Validate numeric part contains only digits
    if (!/^\d+$/.test(numericPart)) {
      console.error('Invalid document number format. Number part must contain only digits:', numericPart);
      return;
    }

    const currentNumeric = parseInt(numericPart, 10);
    const nextNumeric = currentNumeric + 1;

    // Detect padding from current number
    const currentPadding = numericPart.length;

    // Calculate next padding:
    // - If next number has more digits, increase padding
    // - Otherwise keep current padding
    const nextNumericStr = String(nextNumeric);
    const nextPadding = Math.max(currentPadding, nextNumericStr.length);

    // Generate next number: prefix + padded number
    const nextNumber = storedPrefix + nextNumericStr.padStart(nextPadding, '0');

    // Update document numbers table
    await query(
      `UPDATE accounting_document_numbers
       SET last_number_used = ?, next_number = ?, padding = ?, updated_at = NOW()
       WHERE module = ? AND type = ?`,
      [usedNumber, nextNumber, nextPadding, module, type]
    );

    console.log(`Document number updated: ${usedNumber} (padding: ${currentPadding}) -> ${nextNumber} (padding: ${nextPadding})`);
  } catch (error) {
    console.error('Error updating document number:', error);
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { search, status, einvoice_status } = req.query;

      let sql = `
        SELECT 
          si.*,
          les.submission_uid,
          les.status as lhdn_status,
          les.qr_code as lhdn_qr_code,
          les.validation_link as lhdn_validation_link
        FROM sales_invoices si
        LEFT JOIN lhdn_einvoice_submissions les ON si.einvoice_submission_id = les.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search && typeof search === 'string') {
        sql += ` AND (si.invoice_no LIKE ? OR si.customer_name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status && status !== 'all') {
        sql += ` AND si.status = ?`;
        params.push(status);
      }

      if (einvoice_status && einvoice_status !== 'all') {
        sql += ` AND si.einvoice_status = ?`;
        params.push(einvoice_status);
      }

      sql += ` ORDER BY si.invoice_date DESC, si.id DESC`;

      const invoices: any = await query(sql, params);

      // Get line items for each invoice
      for (const invoice of invoices) {
        const items: any = await query(
          'SELECT * FROM sales_invoice_items WHERE invoice_id = ? ORDER BY line_no',
          [invoice.id]
        );
        invoice.items = items;
      }

      return res.status(200).json({
        success: true,
        invoices
      });
    } catch (error: any) {
      console.error('Fetch Sales Invoices Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        invoice_date,
        due_date,
        customer_id,
        contact_person,
        contact_phone,
        currency,
        exchange_rate,
        payment_term_id,
        location,
        salesperson,
        tags,
        remark,
        subtotal,
        tax_amount,
        total_amount,
        tax_mode,
        status,
        source_type,
        source_pre_quotation_id,
        source_quotation_id,
        source_sales_order_id,
        source_delivery_order_id,
        source_proforma_invoice_id,
        control_account_id,
        items,
        created_by
      } = req.body;

      if (!invoice_date || !customer_id) {
        return res.status(400).json({ error: 'Invoice date and customer are required' });
      }

      if (!items || items.length === 0) {
        return res.status(400).json({ error: 'At least one line item is required' });
      }

      // Get customer info
      const customers: any = await query('SELECT code, name FROM customers WHERE id = ?', [customer_id]);
      if (customers.length === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }
      const customer = customers[0];

      // Get customer billing address
      const addresses: any = await query(
        'SELECT address_line_1, address_line_2, city, state, postcode, country FROM customer_addresses WHERE customer_id = ? AND address_type = ? LIMIT 1',
        [customer_id, 'billing']
      );
      const customerAddress = addresses.length > 0
        ? `${addresses[0].address_line_1 || ''}\n${addresses[0].address_line_2 || ''}\n${addresses[0].city || ''} ${addresses[0].state || ''} ${addresses[0].postcode || ''}\n${addresses[0].country || ''}`.trim()
        : '';

      // Get payment term description
      let paymentTermDesc = '';
      if (payment_term_id) {
        const paymentTerms: any = await query('SELECT description FROM accounting_payment_terms WHERE id = ?', [payment_term_id]);
        if (paymentTerms.length > 0) {
          paymentTermDesc = paymentTerms[0].description;
        }
      }

      // Lock tables for atomic document number generation
      await query('LOCK TABLES accounting_document_numbers WRITE, sales_invoices WRITE, sales_invoice_items WRITE, sales_pre_quotations WRITE, sales_quotations WRITE, sales_orders WRITE, delivery_orders WRITE, proforma_invoices WRITE, customers READ, customer_addresses READ, accounting_payment_terms READ, products READ, accounting_tax READ');

      try {
        // Get next invoice number
        const docNumbers: any = await query(
          'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ? FOR UPDATE',
          ['SALES', 'Sales Invoice']
        );

        if (docNumbers.length === 0) {
          throw new Error('Document number configuration not found for Sales Invoice');
        }

        const invoice_no = docNumbers[0].next_number;

        // Insert header
        const headerResult: any = await query(
          `INSERT INTO sales_invoices (
            invoice_no, invoice_date, due_date, customer_id, customer_code, customer_name, customer_address,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, salesperson, tags, remark, subtotal, tax_amount, total_amount, tax_mode, status,
            source_type, source_pre_quotation_id, source_quotation_id, source_sales_order_id, 
            source_delivery_order_id, source_proforma_invoice_id,
            einvoice_status, einvoice_submission_id, einvoice_uuid, einvoice_qr_code, einvoice_validation_link,
            einvoice_submitted_at, einvoice_validated_at,
            control_account_id, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            invoice_no, invoice_date, due_date || null, customer_id, customer.code, customer.name, customerAddress,
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_term_id || null, paymentTermDesc,
            location || '', salesperson || '', tags || '', remark || '',
            subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
            source_type || 'direct', 
            source_pre_quotation_id || null, source_quotation_id || null, source_sales_order_id || null,
            source_delivery_order_id || null, source_proforma_invoice_id || null,
            'not_submitted', null, null, null, null, null, null,
            control_account_id || null, created_by || null
          ]
        );

        const invoice_id = headerResult.insertId;

        // Insert line items
        for (const item of items) {
          await query(
            `INSERT INTO sales_invoice_items (
              invoice_id, line_no, product_id, item_code, description, quantity, uom,
              unit_price, discount_percent, discount_amount, tax_code_id, tax_code, tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              invoice_id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
              item.quantity || 1, item.uom || '', item.unit_price || 0, item.discount_percent || 0,
              item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
              item.tax_amount || 0, item.line_total || 0
            ]
          );
        }

        // Update document number
        await updateDocumentNumber('SALES', 'Sales Invoice', invoice_no);

        // Update source documents conversion status
        if (source_pre_quotation_id) {
          await query(
            'UPDATE sales_pre_quotations SET converted_to_invoice_id = ?, conversion_status = ? WHERE id = ?',
            [invoice_id, 'converted_to_invoice', source_pre_quotation_id]
          );
        }
        if (source_quotation_id) {
          await query(
            'UPDATE sales_quotations SET converted_to_invoice_id = ?, conversion_status = ? WHERE id = ?',
            [invoice_id, 'converted_to_invoice', source_quotation_id]
          );
        }
        if (source_sales_order_id) {
          await query(
            'UPDATE sales_orders SET converted_to_invoice_id = ?, conversion_status = ? WHERE id = ?',
            [invoice_id, 'converted_to_invoice', source_sales_order_id]
          );
        }
        if (source_delivery_order_id) {
          await query(
            'UPDATE delivery_orders SET converted_to_invoice_id = ?, conversion_status = ? WHERE id = ?',
            [invoice_id, 'converted_to_invoice', source_delivery_order_id]
          );
        }
        if (source_proforma_invoice_id) {
          await query(
            'UPDATE proforma_invoices SET converted_to_invoice_id = ?, conversion_status = ? WHERE id = ?',
            [invoice_id, 'converted_to_invoice', source_proforma_invoice_id]
          );
        }

        await query('UNLOCK TABLES');

        return res.status(201).json({
          success: true,
          message: 'Sales invoice created successfully',
          invoice_id,
          invoice_no
        });
      } catch (error: any) {
        await query('UNLOCK TABLES');
        throw error;
      }
    } catch (error: any) {
      console.error('Create Sales Invoice Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        invoice_date,
        due_date,
        customer_id,
        contact_person,
        contact_phone,
        currency,
        exchange_rate,
        payment_term_id,
        location,
        salesperson,
        tags,
        remark,
        subtotal,
        tax_amount,
        total_amount,
        tax_mode,
        status,
        control_account_id,
        items
      } = req.body;

      if (!id || !invoice_date || !customer_id) {
        return res.status(400).json({ error: 'ID, invoice date, and customer are required' });
      }

      // Get customer info
      const customers: any = await query('SELECT code, name FROM customers WHERE id = ?', [customer_id]);
      if (customers.length === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }
      const customer = customers[0];

      // Get customer billing address
      const addresses: any = await query(
        'SELECT address_line_1, address_line_2, city, state, postcode, country FROM customer_addresses WHERE customer_id = ? AND address_type = ? LIMIT 1',
        [customer_id, 'billing']
      );
      const customerAddress = addresses.length > 0
        ? `${addresses[0].address_line_1 || ''}\n${addresses[0].address_line_2 || ''}\n${addresses[0].city || ''} ${addresses[0].state || ''} ${addresses[0].postcode || ''}\n${addresses[0].country || ''}`.trim()
        : '';

      // Get payment term description
      let paymentTermDesc = '';
      if (payment_term_id) {
        const paymentTerms: any = await query('SELECT description FROM accounting_payment_terms WHERE id = ?', [payment_term_id]);
        if (paymentTerms.length > 0) {
          paymentTermDesc = paymentTerms[0].description;
        }
      }

      // Update header (don't update LHDN fields in regular update)
      await query(
        `UPDATE sales_invoices SET
          invoice_date = ?, due_date = ?, customer_id = ?, customer_code = ?, customer_name = ?, customer_address = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?, payment_term_id = ?, payment_term_description = ?,
          location = ?, salesperson = ?, tags = ?, remark = ?, subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?, status = ?,
          control_account_id = ?
        WHERE id = ?`,
        [
          invoice_date, due_date || null, customer_id, customer.code, customer.name, customerAddress,
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_term_id || null, paymentTermDesc,
          location || '', salesperson || '', tags || '', remark || '',
          subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
          control_account_id || null, id
        ]
      );

      // Delete existing line items
      await query('DELETE FROM sales_invoice_items WHERE invoice_id = ?', [id]);

      // Insert new line items
      if (items && items.length > 0) {
        for (const item of items) {
          await query(
            `INSERT INTO sales_invoice_items (
              invoice_id, line_no, product_id, item_code, description, quantity, uom,
              unit_price, discount_percent, discount_amount, tax_code_id, tax_code, tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
              item.quantity || 1, item.uom || '', item.unit_price || 0, item.discount_percent || 0,
              item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
              item.tax_amount || 0, item.line_total || 0
            ]
          );
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Sales invoice updated successfully'
      });
    } catch (error: any) {
      console.error('Update Sales Invoice Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;

      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      // VALIDATION: Check for ANY Credit/Debit Notes (any status)
      // Cannot delete invoice if it has Credit/Debit Notes
      const creditNotes: any = await query(
        `SELECT credit_note_no, status, einvoice_status
         FROM sales_credit_notes
         WHERE original_invoice_id = ?`,
        [id]
      );

      const debitNotes: any = await query(
        `SELECT debit_note_no, status, einvoice_status
         FROM sales_debit_notes
         WHERE original_invoice_id = ?`,
        [id]
      );

      if (creditNotes.length > 0 || debitNotes.length > 0) {
        const allDocsList = [
          ...creditNotes.map((cn: any) => `Credit Note ${cn.credit_note_no} (${cn.einvoice_status})`),
          ...debitNotes.map((dn: any) => `Debit Note ${dn.debit_note_no} (${dn.einvoice_status})`)
        ];

        return res.status(400).json({
          error: 'Cannot delete invoice - Credit/Debit Notes found',
          details: `Please delete all Credit/Debit Notes first, then delete the invoice.\n\nFound documents:\n${allDocsList.join('\n')}`,
          relatedDocuments: allDocsList
        });
      }

      // Get the invoice to check source documents
      const invoices: any = await query(
        'SELECT source_pre_quotation_id, source_quotation_id, source_sales_order_id, source_delivery_order_id, source_proforma_invoice_id FROM sales_invoices WHERE id = ?',
        [id]
      );

      if (invoices.length > 0) {
        const invoice = invoices[0];

        // Clear conversion flags in source documents
        if (invoice.source_pre_quotation_id) {
          await query('UPDATE sales_pre_quotations SET converted_to_invoice_id = NULL, conversion_status = \'not_converted\' WHERE id = ?', [invoice.source_pre_quotation_id]);
        }
        if (invoice.source_quotation_id) {
          await query('UPDATE sales_quotations SET converted_to_invoice_id = NULL, conversion_status = \'not_converted\' WHERE id = ?', [invoice.source_quotation_id]);
        }
        if (invoice.source_sales_order_id) {
          await query('UPDATE sales_orders SET converted_to_invoice_id = NULL WHERE id = ?', [invoice.source_sales_order_id]);
        }
        if (invoice.source_delivery_order_id) {
          await query('UPDATE delivery_orders SET converted_to_invoice_id = NULL WHERE id = ?', [invoice.source_delivery_order_id]);
        }
        if (invoice.source_proforma_invoice_id) {
          await query('UPDATE proforma_invoices SET converted_to_invoice_id = NULL WHERE id = ?', [invoice.source_proforma_invoice_id]);
        }
      }

      // Delete the invoice
      await query('DELETE FROM sales_invoices WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Sales invoice deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Sales Invoice Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

