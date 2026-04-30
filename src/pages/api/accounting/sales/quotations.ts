import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

// Helper function to update document number
// Supports flexible prefix formats: SQ-, ATSB-2025-, SQ/2025/, etc.
async function updateDocumentNumber(module: string, type: string, currentNumber: string) {
  try {
    // Get current document number config
    const docConfig: any = await query(
      'SELECT prefix, padding FROM accounting_document_numbers WHERE module = ? AND type = ?',
      [module, type]
    );

    if (docConfig.length === 0) {
      throw new Error('Document number configuration not found');
    }

    const storedPrefix = docConfig[0].prefix;
    const storedPadding = docConfig[0].padding || 4;

    // Extract numeric part from current number
    // Format: prefix + number (e.g., "ATSB-2025-" + "0001")
    if (!currentNumber.startsWith(storedPrefix)) {
      throw new Error(`Invalid document number format. Expected prefix: ${storedPrefix}`);
    }

    const numericPart = currentNumber.substring(storedPrefix.length);

    // Validate numeric part contains only digits
    if (!/^\d+$/.test(numericPart)) {
      throw new Error('Invalid document number format. Number part must contain only digits.');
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

    // Update the document number
    await query(
      'UPDATE accounting_document_numbers SET last_number_used = ?, next_number = ?, padding = ? WHERE module = ? AND type = ?',
      [currentNumber, nextNumber, nextPadding, module, type]
    );

    console.log(`Document number updated: ${currentNumber} (padding: ${currentPadding}) -> ${nextNumber} (padding: ${nextPadding})`);

    return nextNumber;
  } catch (error) {
    console.error('Error updating document number:', error);
    throw error;
  }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { search, status, id } = req.query;

      // Get single quotation by ID
      if (id) {
        const quotations: any = await query(
          `SELECT 
            q.*,
            c.code as customer_code,
            c.name as customer_name,
            pt.description as payment_term_description
          FROM sales_quotations q
          LEFT JOIN customers c ON q.customer_id = c.id
          LEFT JOIN accounting_payment_terms pt ON q.payment_term_id = pt.id
          WHERE q.id = ?`,
          [id]
        );

        if (quotations.length === 0) {
          return res.status(404).json({ error: 'Quotation not found' });
        }

        // Get line items
        const items = await query(
          'SELECT * FROM sales_quotation_items WHERE quotation_id = ? ORDER BY line_no',
          [id]
        );

        return res.status(200).json({
          ...quotations[0],
          items
        });
      }

      // Get all quotations with filters
      let sql = `
        SELECT 
          q.*,
          c.code as customer_code,
          c.name as customer_name,
          pt.description as payment_term_description
        FROM sales_quotations q
        LEFT JOIN customers c ON q.customer_id = c.id
        LEFT JOIN accounting_payment_terms pt ON q.payment_term_id = pt.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search) {
        sql += ` AND (q.quotation_no LIKE ? OR c.name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status && status !== 'all') {
        sql += ` AND q.status = ?`;
        params.push(status);
      }

      sql += ` ORDER BY q.quotation_date DESC, q.quotation_no DESC`;

      const quotations = await query(sql, params);
      return res.status(200).json(quotations);
    } catch (error: any) {
      console.error('Get Quotations Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        quotation_date,
        valid_until,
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
        source_pre_quotation_id,
        items,
        created_by
      } = req.body;

      if (!quotation_date || !customer_id) {
        return res.status(400).json({ error: 'Quotation date and customer are required' });
      }

      // Auto-generate quotation number with database lock to prevent race condition
      let quotation_no = '';
      
      try {
        // Lock tables to prevent concurrent access
        await query('LOCK TABLES accounting_document_numbers WRITE, sales_quotations WRITE, sales_quotation_items WRITE, customers READ, customer_addresses READ, accounting_payment_terms READ');

        // Get next document number with row lock
        const docNumbers: any = await query(
          'SELECT next_number, prefix, padding FROM accounting_document_numbers WHERE module = ? AND type = ? FOR UPDATE',
          ['SALES', 'Sales Quotation']
        );

        if (docNumbers.length === 0) {
          throw new Error('Document number configuration not found for Sales Quotation');
        }

        quotation_no = docNumbers[0].next_number;

        // Get customer info
        const customers: any = await query('SELECT code, name FROM customers WHERE id = ?', [customer_id]);
        if (customers.length === 0) {
          throw new Error('Customer not found');
        }
        const customer = customers[0];

        // Get customer address
        const addresses: any = await query(
          `SELECT
            CONCAT_WS(', ',
              NULLIF(address_line_1, ''),
              NULLIF(address_line_2, ''),
              NULLIF(city, ''),
              NULLIF(state, ''),
              NULLIF(postcode, ''),
              NULLIF(country, '')
            ) as full_address
          FROM customer_addresses
          WHERE customer_id = ? AND address_type = 'billing' AND is_default = 1
          LIMIT 1`,
          [customer_id]
        );
        const customerAddress = addresses.length > 0 ? addresses[0].full_address : '';

        // Get payment term description
        let payment_term_description = '';
        if (payment_term_id) {
          const paymentTerms: any = await query('SELECT description FROM accounting_payment_terms WHERE id = ?', [payment_term_id]);
          if (paymentTerms.length > 0) {
            payment_term_description = paymentTerms[0].description;
          }
        }

        // Insert header
        const headerResult: any = await query(
          `INSERT INTO sales_quotations (
            quotation_no, quotation_date, valid_until, customer_id, customer_code, customer_name, customer_address,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, salesperson, tags, remark, subtotal, tax_amount, total_amount, tax_mode, status,
            source_pre_quotation_id, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            quotation_no, quotation_date, valid_until || null, customer_id, customer.code, customer.name, customerAddress,
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_term_id || null, payment_term_description, location || '', salesperson || '',
            tags || '', remark || '', subtotal || 0, tax_amount || 0, total_amount || 0,
            tax_mode || 'exclusive', status || 'draft', source_pre_quotation_id || null, created_by || 1
          ]
        );

        const quotationId = headerResult.insertId;

        // Insert line items
        if (items && items.length > 0) {
          for (const item of items) {
            await query(
              `INSERT INTO sales_quotation_items (
                quotation_id, line_no, product_id, item_code, description,
                quantity, uom, unit_price, discount_percent, discount_amount,
                tax_code_id, tax_code, tax_rate, tax_amount, line_total
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                quotationId, item.line_no, item.product_id || null, item.item_code || '',
                item.description || '', item.quantity || 1, item.uom || '',
                item.unit_price || 0, item.discount_percent || 0, item.discount_amount || 0,
                item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
                item.tax_amount || 0, item.line_total || 0
              ]
            );
          }
        }

        // Update document numbers - increment next number
        await updateDocumentNumber('SALES', 'Sales Quotation', quotation_no);

        // Unlock tables
        await query('UNLOCK TABLES');

        return res.status(201).json({
          id: quotationId,
          quotation_no,
          message: 'Quotation created successfully'
        });
      } catch (lockError: any) {
        // Make sure to unlock tables on error
        await query('UNLOCK TABLES');
        throw lockError;
      }
    } catch (error: any) {
      console.error('Create Quotation Error:', error);
      // Make sure tables are unlocked on error
      try {
        await query('UNLOCK TABLES');
      } catch (unlockError) {
        console.error('Error unlocking tables:', unlockError);
      }
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Quotation number already exists' });
      }
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        quotation_date,
        valid_until,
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
        items
      } = req.body;

      if (!id || !quotation_date || !customer_id) {
        return res.status(400).json({ error: 'ID, quotation date, and customer are required' });
      }

      // Get customer info
      const customers: any = await query('SELECT code, name FROM customers WHERE id = ?', [customer_id]);
      if (customers.length === 0) {
        return res.status(404).json({ error: 'Customer not found' });
      }
      const customer = customers[0];

      // Get customer address
      const addresses: any = await query(
        `SELECT
          CONCAT_WS(', ',
            NULLIF(address_line_1, ''),
            NULLIF(address_line_2, ''),
            NULLIF(city, ''),
            NULLIF(state, ''),
            NULLIF(postcode, ''),
            NULLIF(country, '')
          ) as full_address
        FROM customer_addresses
        WHERE customer_id = ? AND address_type = 'billing' AND is_default = 1
        LIMIT 1`,
        [customer_id]
      );
      const customerAddress = addresses.length > 0 ? addresses[0].full_address : '';

      // Get payment term description
      let payment_term_description = '';
      if (payment_term_id) {
        const paymentTerms: any = await query('SELECT description FROM accounting_payment_terms WHERE id = ?', [payment_term_id]);
        if (paymentTerms.length > 0) {
          payment_term_description = paymentTerms[0].description;
        }
      }

      // Update header
      await query(
        `UPDATE sales_quotations SET
          quotation_date = ?, valid_until = ?, customer_id = ?, customer_code = ?, customer_name = ?, customer_address = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?,
          payment_term_id = ?, payment_term_description = ?, location = ?, salesperson = ?,
          tags = ?, remark = ?, subtotal = ?, tax_amount = ?, total_amount = ?,
          tax_mode = ?, status = ?
        WHERE id = ?`,
        [
          quotation_date, valid_until || null, customer_id, customer.code, customer.name, customerAddress,
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_term_id || null, payment_term_description, location || '', salesperson || '',
          tags || '', remark || '', subtotal || 0, tax_amount || 0, total_amount || 0,
          tax_mode || 'exclusive', status || 'draft', id
        ]
      );

      // Delete existing line items
      await query('DELETE FROM sales_quotation_items WHERE quotation_id = ?', [id]);

      // Insert new line items
      if (items && items.length > 0) {
        for (const item of items) {
          await query(
            `INSERT INTO sales_quotation_items (
              quotation_id, line_no, product_id, item_code, description,
              quantity, uom, unit_price, discount_percent, discount_amount,
              tax_code_id, tax_code, tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              id, item.line_no, item.product_id || null, item.item_code || '',
              item.description || '', item.quantity || 1, item.uom || '',
              item.unit_price || 0, item.discount_percent || 0, item.discount_amount || 0,
              item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
              item.tax_amount || 0, item.line_total || 0
            ]
          );
        }
      }

      return res.status(200).json({ message: 'Quotation updated successfully' });
    } catch (error: any) {
      console.error('Update Quotation Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;
      if (!id) {
        return res.status(400).json({ error: 'Quotation ID is required' });
      }

      const existing = await query('SELECT id FROM sales_quotations WHERE id = ?', [id]) as any[];
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Quotation not found' });
      }

      // Items will be deleted automatically due to CASCADE
      await query('DELETE FROM sales_quotations WHERE id = ?', [id]);
      return res.status(200).json({ message: 'Quotation deleted successfully' });
    } catch (error: any) {
      console.error('Delete Quotation Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

