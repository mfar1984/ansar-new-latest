import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

// Helper function to update document number after creating a document
// Supports flexible prefix formats: CS-, ATSB-2025-, CS/2025/, etc.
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
    // Format: prefix + number (e.g., "CS-" + "0001")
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
          cs.*,
          les.submission_uid,
          les.status as lhdn_status,
          les.qr_code as lhdn_qr_code,
          les.validation_link as lhdn_validation_link
        FROM cash_sales cs
        LEFT JOIN lhdn_einvoice_submissions les ON cs.einvoice_submission_id = les.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search && typeof search === 'string') {
        sql += ` AND (cs.receipt_no LIKE ? OR cs.customer_name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status && status !== 'all') {
        sql += ` AND cs.status = ?`;
        params.push(status);
      }

      if (einvoice_status && einvoice_status !== 'all') {
        sql += ` AND cs.einvoice_status = ?`;
        params.push(einvoice_status);
      }

      sql += ` ORDER BY cs.receipt_date DESC, cs.id DESC`;

      const cashSales: any = await query(sql, params);

      // Get line items for each cash sale
      for (const cashSale of cashSales) {
        const items: any = await query(
          'SELECT * FROM cash_sales_items WHERE cash_sale_id = ? ORDER BY line_no',
          [cashSale.id]
        );
        cashSale.items = items;
      }

      return res.status(200).json({
        success: true,
        cashSales
      });
    } catch (error: any) {
      console.error('Fetch Cash Sales Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        receipt_date,
        customer_id,
        contact_person,
        contact_phone,
        currency,
        exchange_rate,
        payment_method,
        reference_no,
        deposit_to_account_id,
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
        source_quotation_id,
        source_sales_order_id,
        source_delivery_order_id,
        control_account_id,
        items,
        created_by
      } = req.body;

      if (!receipt_date || !customer_id) {
        return res.status(400).json({ error: 'Receipt date and customer are required' });
      }

      if (!payment_method) {
        return res.status(400).json({ error: 'Payment method is required' });
      }

      if (!deposit_to_account_id) {
        return res.status(400).json({ error: 'Deposit to account is required' });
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

      // Get deposit to account info
      const accounts: any = await query('SELECT code, name FROM chart_of_accounts WHERE id = ?', [deposit_to_account_id]);
      if (accounts.length === 0) {
        return res.status(404).json({ error: 'Deposit to account not found' });
      }
      const depositAccount = accounts[0];

      // Lock tables for atomic document number generation
      await query('LOCK TABLES accounting_document_numbers WRITE, cash_sales WRITE, cash_sales_items WRITE, sales_quotations WRITE, sales_orders WRITE, delivery_orders WRITE, customers READ, customer_addresses READ, chart_of_accounts READ, products READ, accounting_tax READ');

      try {
        // Get next receipt number
        const docNumbers: any = await query(
          'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ? FOR UPDATE',
          ['SALES', 'Cash Sales']
        );

        if (docNumbers.length === 0) {
          throw new Error('Document number configuration not found for Cash Sales');
        }

        const receipt_no = docNumbers[0].next_number;

        // Insert header
        const headerResult: any = await query(
          `INSERT INTO cash_sales (
            receipt_no, receipt_date, customer_id, customer_code, customer_name, customer_address,
            contact_person, contact_phone, currency, exchange_rate,
            payment_method, reference_no, deposit_to_account_id, deposit_to_account_code, deposit_to_account_name,
            location, salesperson, tags, remark, subtotal, tax_amount, total_amount, tax_mode, status,
            source_type, source_quotation_id, source_sales_order_id, source_delivery_order_id,
            einvoice_status, einvoice_submission_id, einvoice_uuid, einvoice_qr_code, einvoice_validation_link,
            einvoice_submitted_at, einvoice_validated_at,
            control_account_id, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            receipt_no, receipt_date, customer_id, customer.code, customer.name, customerAddress,
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_method, reference_no || '', deposit_to_account_id, depositAccount.code, depositAccount.name,
            location || '', salesperson || '', tags || '', remark || '',
            subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
            source_type || 'direct', 
            source_quotation_id || null, source_sales_order_id || null, source_delivery_order_id || null,
            'not_submitted', null, null, null, null, null, null,
            control_account_id || null, created_by || null
          ]
        );

        const cash_sale_id = headerResult.insertId;

        // Insert line items
        for (const item of items) {
          await query(
            `INSERT INTO cash_sales_items (
              cash_sale_id, line_no, product_id, item_code, description, quantity, uom,
              unit_price, discount_percent, discount_amount, tax_code_id, tax_code, tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              cash_sale_id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
              item.quantity || 1, item.uom || '', item.unit_price || 0, item.discount_percent || 0,
              item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
              item.tax_amount || 0, item.line_total || 0
            ]
          );
        }

        // Update document number
        await updateDocumentNumber('SALES', 'Cash Sales', receipt_no);

        // Update source documents conversion status
        if (source_quotation_id) {
          await query(
            'UPDATE sales_quotations SET converted_to_cash_sale_id = ?, conversion_status = ? WHERE id = ?',
            [cash_sale_id, 'converted_to_cash_sale', source_quotation_id]
          );
        }
        if (source_sales_order_id) {
          await query(
            'UPDATE sales_orders SET converted_to_cash_sale_id = ?, conversion_status = ? WHERE id = ?',
            [cash_sale_id, 'converted_to_cash_sale', source_sales_order_id]
          );
        }
        if (source_delivery_order_id) {
          await query(
            'UPDATE delivery_orders SET converted_to_cash_sale_id = ?, conversion_status = ? WHERE id = ?',
            [cash_sale_id, 'converted_to_cash_sale', source_delivery_order_id]
          );
        }

        await query('UNLOCK TABLES');

        return res.status(201).json({
          success: true,
          message: 'Cash sale created successfully',
          cash_sale_id,
          receipt_no
        });
      } catch (error: any) {
        await query('UNLOCK TABLES');
        throw error;
      }
    } catch (error: any) {
      console.error('Create Cash Sale Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        receipt_date,
        customer_id,
        contact_person,
        contact_phone,
        currency,
        exchange_rate,
        payment_method,
        reference_no,
        deposit_to_account_id,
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

      if (!id || !receipt_date || !customer_id) {
        return res.status(400).json({ error: 'ID, receipt date, and customer are required' });
      }

      if (!payment_method) {
        return res.status(400).json({ error: 'Payment method is required' });
      }

      if (!deposit_to_account_id) {
        return res.status(400).json({ error: 'Deposit to account is required' });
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

      // Get deposit to account info
      const accounts: any = await query('SELECT code, name FROM chart_of_accounts WHERE id = ?', [deposit_to_account_id]);
      if (accounts.length === 0) {
        return res.status(404).json({ error: 'Deposit to account not found' });
      }
      const depositAccount = accounts[0];

      // Update header (don't update LHDN fields in regular update)
      await query(
        `UPDATE cash_sales SET
          receipt_date = ?, customer_id = ?, customer_code = ?, customer_name = ?, customer_address = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?,
          payment_method = ?, reference_no = ?, deposit_to_account_id = ?, deposit_to_account_code = ?, deposit_to_account_name = ?,
          location = ?, salesperson = ?, tags = ?, remark = ?, subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?, status = ?,
          control_account_id = ?
        WHERE id = ?`,
        [
          receipt_date, customer_id, customer.code, customer.name, customerAddress,
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_method, reference_no || '', deposit_to_account_id, depositAccount.code, depositAccount.name,
          location || '', salesperson || '', tags || '', remark || '',
          subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
          control_account_id || null, id
        ]
      );

      // Delete existing line items
      await query('DELETE FROM cash_sales_items WHERE cash_sale_id = ?', [id]);

      // Insert new line items
      if (items && items.length > 0) {
        for (const item of items) {
          await query(
            `INSERT INTO cash_sales_items (
              cash_sale_id, line_no, product_id, item_code, description, quantity, uom,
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
        message: 'Cash sale updated successfully'
      });
    } catch (error: any) {
      console.error('Update Cash Sale Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;

      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      // Get the cash sale to check source documents
      const cashSales: any = await query(
        'SELECT source_quotation_id, source_sales_order_id, source_delivery_order_id FROM cash_sales WHERE id = ?',
        [id]
      );

      if (cashSales.length === 0) {
        return res.status(404).json({ error: 'Cash sale not found' });
      }

      const cashSale = cashSales[0];

      // Clear conversion flags on source documents
      if (cashSale.source_quotation_id) {
        await query('UPDATE sales_quotations SET converted_to_cash_sale_id = NULL, conversion_status = NULL WHERE id = ?', [cashSale.source_quotation_id]);
      }
      if (cashSale.source_sales_order_id) {
        await query('UPDATE sales_orders SET converted_to_cash_sale_id = NULL, conversion_status = NULL WHERE id = ?', [cashSale.source_sales_order_id]);
      }
      if (cashSale.source_delivery_order_id) {
        await query('UPDATE delivery_orders SET converted_to_cash_sale_id = NULL, conversion_status = NULL WHERE id = ?', [cashSale.source_delivery_order_id]);
      }

      // Delete the cash sale
      await query('DELETE FROM cash_sales WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Cash sale deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Cash Sale Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

