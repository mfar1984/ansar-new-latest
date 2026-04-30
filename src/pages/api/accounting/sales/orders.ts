import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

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

    // Calculate next padding: auto-expand if needed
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
      const { id, customer_id, status } = req.query;

      // Get single order by ID
      if (id) {
        const orders: any = await query(
          `SELECT 
            o.*,
            c.code as customer_code,
            c.name as customer_name,
            pt.description as payment_term_description
          FROM sales_orders o
          LEFT JOIN customers c ON o.customer_id = c.id
          LEFT JOIN accounting_payment_terms pt ON o.payment_term_id = pt.id
          WHERE o.id = ?`,
          [id]
        );

        if (orders.length === 0) {
          return res.status(404).json({ error: 'Sales order not found' });
        }

        // Get line items
        const items = await query(
          'SELECT * FROM sales_order_items WHERE order_id = ? ORDER BY line_no',
          [id]
        );

        return res.status(200).json({
          ...orders[0],
          items
        });
      }

      // Get all orders with filters
      let sql = `
        SELECT 
          o.*,
          c.code as customer_code,
          c.name as customer_name
        FROM sales_orders o
        LEFT JOIN customers c ON o.customer_id = c.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (customer_id) {
        sql += ' AND o.customer_id = ?';
        params.push(customer_id);
      }

      if (status) {
        sql += ' AND o.status = ?';
        params.push(status);
      }

      sql += ` ORDER BY o.order_date DESC, o.order_no DESC`;

      const orders = await query(sql, params);
      return res.status(200).json(orders);
    } catch (error: any) {
      console.error('Get Sales Orders Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        order_date,
        po_no,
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
        source_quotation_id,
        items,
        created_by
      } = req.body;

      if (!order_date || !customer_id) {
        return res.status(400).json({ error: 'Order date and customer are required' });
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
      await query('LOCK TABLES accounting_document_numbers WRITE, sales_orders WRITE, sales_order_items WRITE, sales_quotations WRITE, customers READ, customer_addresses READ, accounting_payment_terms READ, products READ, accounting_tax READ');

      try {
        // Get next order number
        const docNumbers: any = await query(
          'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ? FOR UPDATE',
          ['SALES', 'Sales Order']
        );

        if (docNumbers.length === 0) {
          throw new Error('Document number configuration not found for Sales Order');
        }

        const order_no = docNumbers[0].next_number;

        // Insert header
        const headerResult: any = await query(
          `INSERT INTO sales_orders (
            order_no, order_date, po_no, customer_id, customer_code, customer_name, customer_address,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, salesperson, tags, remark, subtotal, tax_amount, total_amount, tax_mode, status,
            source_quotation_id, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            order_no, order_date, po_no || '', customer_id, customer.code, customer.name, customerAddress,
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_term_id || null, paymentTermDesc, location || '', salesperson || '', tags || '', remark || '',
            subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
            source_quotation_id || null, created_by || null
          ]
        );

        const order_id = headerResult.insertId;

        // Insert line items
        for (const item of items) {
          await query(
            `INSERT INTO sales_order_items (
              order_id, line_no, product_id, item_code, description, quantity, uom,
              unit_price, discount_percent, discount_amount, tax_code_id, tax_code, tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              order_id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
              item.quantity || 1, item.uom || '', item.unit_price || 0, item.discount_percent || 0,
              item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
              item.tax_amount || 0, item.line_total || 0
            ]
          );
        }

        // Update document number
        await updateDocumentNumber('SALES', 'Sales Order', order_no);

        // Update source quotation if provided
        if (source_quotation_id) {
          await query(
            'UPDATE sales_quotations SET converted_to_so_id = ?, conversion_status = ? WHERE id = ?',
            [order_id, 'converted_to_so', source_quotation_id]
          );
        }

        await query('UNLOCK TABLES');

        return res.status(201).json({
          success: true,
          message: 'Sales order created successfully',
          order_id,
          order_no
        });
      } catch (error) {
        await query('UNLOCK TABLES');
        throw error;
      }
    } catch (error: any) {
      console.error('Create Sales Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        order_date,
        po_no,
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

      if (!id || !order_date || !customer_id) {
        return res.status(400).json({ error: 'ID, order date, and customer are required' });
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
        `UPDATE sales_orders SET
          order_date = ?, po_no = ?, customer_id = ?, customer_code = ?, customer_name = ?, customer_address = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?, payment_term_id = ?, payment_term_description = ?,
          location = ?, salesperson = ?, tags = ?, remark = ?, subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?, status = ?
        WHERE id = ?`,
        [
          order_date, po_no || '', customer_id, customer.code, customer.name, customerAddress,
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_term_id || null, paymentTermDesc, location || '', salesperson || '', tags || '', remark || '',
          subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft', id
        ]
      );

      // Delete existing line items
      await query('DELETE FROM sales_order_items WHERE order_id = ?', [id]);

      // Insert new line items
      if (items && items.length > 0) {
        for (const item of items) {
          await query(
            `INSERT INTO sales_order_items (
              order_id, line_no, product_id, item_code, description, quantity, uom,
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
        message: 'Sales order updated successfully'
      });
    } catch (error: any) {
      console.error('Update Sales Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;

      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      // Get the sales order to check if it was created from a quotation
      const orders: any = await query(
        'SELECT source_quotation_id FROM sales_orders WHERE id = ?',
        [id]
      );

      // Clear conversion flags in quotation if this order was created from a quotation
      if (orders.length > 0 && orders[0].source_quotation_id) {
        await query(
          `UPDATE sales_quotations
           SET converted_to_so_id = NULL, conversion_status = 'not_converted'
           WHERE id = ?`,
          [orders[0].source_quotation_id]
        );
      }

      // Delete the sales order
      await query('DELETE FROM sales_orders WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Sales order deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Sales Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

