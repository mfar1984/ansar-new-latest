import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

// Helper function to update document number after creating a document
async function updateDocumentNumber(module: string, type: string, usedNumber: string) {
  try {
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

    if (!usedNumber.startsWith(storedPrefix)) {
      console.error(`Invalid document number format. Expected prefix: ${storedPrefix}, got: ${usedNumber}`);
      return;
    }

    const numericPart = usedNumber.substring(storedPrefix.length);

    if (!/^\d+$/.test(numericPart)) {
      console.error('Invalid document number format. Number part must contain only digits:', numericPart);
      return;
    }

    const currentNumeric = parseInt(numericPart, 10);
    const nextNumeric = currentNumeric + 1;
    const currentPadding = numericPart.length;
    const nextNumericStr = String(nextNumeric);
    const nextPadding = Math.max(currentPadding, nextNumericStr.length);
    const nextNumber = storedPrefix + nextNumericStr.padStart(nextPadding, '0');

    await query(
      `UPDATE accounting_document_numbers
       SET last_number_used = ?, next_number = ?, padding = ?, updated_at = NOW()
       WHERE module = ? AND type = ?`,
      [usedNumber, nextNumber, nextPadding, module, type]
    );

    console.log(`Document number updated: ${usedNumber} -> ${nextNumber}`);
  } catch (error) {
    console.error('Error updating document number:', error);
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { id, search, status, einvoice_status } = req.query;

      // If ID is provided, fetch single credit note
      if (id) {
        const creditNotes: any = await query(
          `SELECT
            scn.*,
            les.submission_uid,
            les.status as lhdn_status,
            les.qr_code as lhdn_qr_code,
            les.validation_link as lhdn_validation_link
          FROM sales_credit_notes scn
          LEFT JOIN lhdn_einvoice_submissions les ON scn.einvoice_submission_id = les.id
          WHERE scn.id = ?`,
          [id]
        );

        if (creditNotes.length === 0) {
          return res.status(404).json({ error: 'Credit note not found' });
        }

        const creditNote = creditNotes[0];

        // Get line items
        const items: any = await query(
          'SELECT * FROM sales_credit_note_items WHERE credit_note_id = ? ORDER BY line_no',
          [creditNote.id]
        );

        return res.status(200).json({
          success: true,
          creditNote,
          items
        });
      }

      // Otherwise, fetch list of credit notes
      let sql = `
        SELECT
          scn.*,
          les.submission_uid,
          les.status as lhdn_status,
          les.qr_code as lhdn_qr_code,
          les.validation_link as lhdn_validation_link
        FROM sales_credit_notes scn
        LEFT JOIN lhdn_einvoice_submissions les ON scn.einvoice_submission_id = les.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search && typeof search === 'string') {
        sql += ` AND (scn.credit_note_no LIKE ? OR scn.customer_name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status && status !== 'all') {
        sql += ` AND scn.status = ?`;
        params.push(status);
      }

      if (einvoice_status && einvoice_status !== 'all') {
        sql += ` AND scn.einvoice_status = ?`;
        params.push(einvoice_status);
      }

      sql += ` ORDER BY scn.credit_note_date DESC, scn.id DESC`;

      const creditNotes: any = await query(sql, params);

      // Get line items for each credit note
      for (const creditNote of creditNotes) {
        const items: any = await query(
          'SELECT * FROM sales_credit_note_items WHERE credit_note_id = ? ORDER BY line_no',
          [creditNote.id]
        );
        creditNote.items = items;
      }

      return res.status(200).json({
        success: true,
        creditNotes
      });
    } catch (error: any) {
      console.error('Fetch Sales Credit Notes Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        credit_note_date,
        customer_id,
        original_invoice_id,
        original_invoice_no,
        reason,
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
        items,
        created_by
      } = req.body;

      if (!credit_note_date || !customer_id) {
        return res.status(400).json({ error: 'Credit note date and customer are required' });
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
      await query('LOCK TABLES accounting_document_numbers WRITE, sales_credit_notes WRITE, sales_credit_note_items WRITE, customers READ, customer_addresses READ, accounting_payment_terms READ, products READ, accounting_tax READ');

      try {
        // Get next credit note number
        const docNumbers: any = await query(
          'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ? FOR UPDATE',
          ['SALES', 'Sales Credit Note']
        );

        if (docNumbers.length === 0) {
          throw new Error('Document number configuration not found for Sales Credit Note');
        }

        const credit_note_no = docNumbers[0].next_number;

        // Insert header
        const headerResult: any = await query(
          `INSERT INTO sales_credit_notes (
            credit_note_no, credit_note_date, customer_id, customer_code, customer_name, customer_address,
            original_invoice_id, original_invoice_no, reason,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, salesperson, tags, remark, subtotal, tax_amount, total_amount, tax_mode, status,
            einvoice_status, control_account_id, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            credit_note_no, credit_note_date, customer_id, customer.code, customer.name, customerAddress,
            original_invoice_id || null, original_invoice_no || '', reason || '',
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_term_id || null, paymentTermDesc,
            location || '', salesperson || '', tags || '', remark || '',
            subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'tax_exclusive', status || 'draft',
            'not_submitted', control_account_id || null, created_by || null
          ]
        );

        const credit_note_id = headerResult.insertId;

        // Insert line items
        for (const item of items) {
          await query(
            `INSERT INTO sales_credit_note_items (
              credit_note_id, line_no, product_id, item_code, description, quantity, uom,
              unit_price, unit_cost, discount_percent, discount_amount, tax_code_id, tax_code, tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              credit_note_id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
              item.quantity || 1, item.uom || '', item.unit_price || 0, item.unit_cost || 0, item.discount_percent || 0,
              item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
              item.tax_amount || 0, item.line_total || 0
            ]
          );
        }

        // Update document number
        await updateDocumentNumber('SALES', 'Sales Credit Note', credit_note_no);

        await query('UNLOCK TABLES');

        return res.status(201).json({
          success: true,
          message: 'Sales Credit Note created successfully',
          credit_note_id,
          credit_note_no
        });
      } catch (error) {
        await query('UNLOCK TABLES');
        throw error;
      }
    } catch (error: any) {
      console.error('Create Sales Credit Note Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        credit_note_date,
        customer_id,
        original_invoice_id,
        original_invoice_no,
        reason,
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

      if (!id) {
        return res.status(400).json({ error: 'Credit Note ID is required' });
      }

      // Check if credit note exists and is editable
      const existing: any = await query('SELECT status, einvoice_status FROM sales_credit_notes WHERE id = ?', [id]);
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Credit Note not found' });
      }

      if (existing[0].status === 'approved') {
        return res.status(400).json({ error: 'Cannot edit approved credit note' });
      }

      if (existing[0].einvoice_status !== 'not_submitted') {
        return res.status(400).json({ error: 'Cannot edit credit note that has been submitted to LHDN' });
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

      // Update header
      await query(
        `UPDATE sales_credit_notes SET
          credit_note_date = ?, customer_id = ?, customer_code = ?, customer_name = ?, customer_address = ?,
          original_invoice_id = ?, original_invoice_no = ?, reason = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?, payment_term_id = ?, payment_term_description = ?,
          location = ?, salesperson = ?, tags = ?, remark = ?, subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?, status = ?,
          control_account_id = ?, updated_at = NOW()
        WHERE id = ?`,
        [
          credit_note_date, customer_id, customer.code, customer.name, customerAddress,
          original_invoice_id || null, original_invoice_no || '', reason || '',
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_term_id || null, paymentTermDesc,
          location || '', salesperson || '', tags || '', remark || '',
          subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'tax_exclusive', status || 'draft',
          control_account_id || null, id
        ]
      );

      // Delete existing line items
      await query('DELETE FROM sales_credit_note_items WHERE credit_note_id = ?', [id]);

      // Insert new line items
      for (const item of items) {
        await query(
          `INSERT INTO sales_credit_note_items (
            credit_note_id, line_no, product_id, item_code, description, quantity, uom,
            unit_price, unit_cost, discount_percent, discount_amount, tax_code_id, tax_code, tax_rate, tax_amount, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
            item.quantity || 1, item.uom || '', item.unit_price || 0, item.unit_cost || 0, item.discount_percent || 0,
            item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
            item.tax_amount || 0, item.line_total || 0
          ]
        );
      }

      return res.status(200).json({
        success: true,
        message: 'Sales Credit Note updated successfully'
      });
    } catch (error: any) {
      console.error('Update Sales Credit Note Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;

      if (!id) {
        return res.status(400).json({ error: 'Credit Note ID is required' });
      }

      // Check if credit note exists and is deletable
      const existing: any = await query('SELECT status, einvoice_status FROM sales_credit_notes WHERE id = ?', [id]);
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Credit Note not found' });
      }

      if (existing[0].status === 'approved') {
        return res.status(400).json({ error: 'Cannot delete approved credit note' });
      }

      if (existing[0].einvoice_status !== 'not_submitted') {
        return res.status(400).json({ error: 'Cannot delete credit note that has been submitted to LHDN' });
      }

      // Delete credit note (line items will be deleted automatically due to CASCADE)
      await query('DELETE FROM sales_credit_notes WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Sales Credit Note deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Sales Credit Note Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

