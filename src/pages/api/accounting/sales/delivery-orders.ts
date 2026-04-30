import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

// Helper function to update document number after creating a document
// Supports flexible prefix formats: DO-, ATSB-2025-, DO/2025/, etc.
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
    // Format: prefix + number (e.g., "DO-" + "0001")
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
      const { search, status, id } = req.query;

      // Get single delivery order with items
      if (id) {
        const deliveryOrders: any = await query(
          'SELECT * FROM delivery_orders WHERE id = ?',
          [id]
        );

        if (deliveryOrders.length === 0) {
          return res.status(404).json({ error: 'Delivery order not found' });
        }

        const deliveryOrder = deliveryOrders[0];

        const items = await query(
          'SELECT * FROM delivery_order_items WHERE delivery_order_id = ? ORDER BY line_no',
          [id]
        );

        return res.status(200).json({
          success: true,
          deliveryOrder,
          items
        });
      }

      // Get list of delivery orders
      let sql = `
        SELECT 
          do.*
        FROM delivery_orders do
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search && typeof search === 'string') {
        sql += ` AND (do.do_no LIKE ? OR do.customer_name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status && status !== 'all') {
        sql += ` AND do.status = ?`;
        params.push(status);
      }

      sql += ` ORDER BY do.do_date DESC, do.id DESC`;

      const deliveryOrders: any = await query(sql, params);

      return res.status(200).json({
        success: true,
        deliveryOrders
      });
    } catch (error: any) {
      console.error('Fetch Delivery Orders Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        do_date,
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
        source_quotation_id,
        source_sales_order_id,
        items,
        created_by
      } = req.body;

      if (!do_date || !customer_id) {
        return res.status(400).json({ error: 'Delivery order date and customer are required' });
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
      await query('LOCK TABLES accounting_document_numbers WRITE, delivery_orders WRITE, delivery_order_items WRITE, sales_quotations WRITE, sales_orders WRITE, customers READ, customer_addresses READ, accounting_payment_terms READ, products READ, accounting_tax READ');

      try {
        // Get next delivery order number
        const docNumbers: any = await query(
          'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ? FOR UPDATE',
          ['SALES', 'Delivery Order']
        );

        if (docNumbers.length === 0) {
          throw new Error('Document number configuration not found for Delivery Order');
        }

        const do_no = docNumbers[0].next_number;

        // Insert header
        const headerResult: any = await query(
          `INSERT INTO delivery_orders (
            do_no, do_date, customer_id, customer_code, customer_name, customer_address,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, salesperson, tags, remark, subtotal, tax_amount, total_amount, tax_mode, status,
            source_type, source_quotation_id, source_sales_order_id, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            do_no, do_date, customer_id, customer.code, customer.name, customerAddress,
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_term_id || null, paymentTermDesc,
            location || '', salesperson || '', tags || '', remark || '',
            subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
            source_type || 'direct', source_quotation_id || null, source_sales_order_id || null, created_by || null
          ]
        );

        const delivery_order_id = headerResult.insertId;

        // Insert line items
        for (const item of items) {
          await query(
            `INSERT INTO delivery_order_items (
              delivery_order_id, line_no, product_id, item_code, description, quantity, uom,
              unit_price, discount_percent, discount_amount, tax_code_id, tax_code, tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              delivery_order_id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
              item.quantity || 1, item.uom || '', item.unit_price || 0, item.discount_percent || 0,
              item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0,
              item.tax_amount || 0, item.line_total || 0
            ]
          );
        }

        // Update document number
        await updateDocumentNumber('SALES', 'Delivery Order', do_no);

        // Update source quotation if provided
        if (source_quotation_id) {
          await query(
            'UPDATE sales_quotations SET converted_to_do_id = ?, conversion_status = ? WHERE id = ?',
            [delivery_order_id, 'converted_to_do', source_quotation_id]
          );
        }

        // Update source sales order if provided
        if (source_sales_order_id) {
          await query(
            'UPDATE sales_orders SET converted_to_do_id = ?, conversion_status = ? WHERE id = ?',
            [delivery_order_id, 'converted_to_do', source_sales_order_id]
          );
        }

        await query('UNLOCK TABLES');

        return res.status(201).json({
          success: true,
          message: 'Delivery order created successfully',
          delivery_order_id,
          do_no
        });
      } catch (error: any) {
        await query('UNLOCK TABLES');
        throw error;
      }
    } catch (error: any) {
      console.error('Create Delivery Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        do_date,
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

      if (!id || !do_date || !customer_id) {
        return res.status(400).json({ error: 'ID, delivery order date, and customer are required' });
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
        `UPDATE delivery_orders SET
          do_date = ?, customer_id = ?, customer_code = ?, customer_name = ?, customer_address = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?, payment_term_id = ?, payment_term_description = ?,
          location = ?, salesperson = ?, tags = ?, remark = ?, subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?, status = ?
        WHERE id = ?`,
        [
          do_date, customer_id, customer.code, customer.name, customerAddress,
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_term_id || null, paymentTermDesc,
          location || '', salesperson || '', tags || '', remark || '',
          subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft', id
        ]
      );

      // Delete existing line items
      await query('DELETE FROM delivery_order_items WHERE delivery_order_id = ?', [id]);

      // Insert new line items
      if (items && items.length > 0) {
        for (const item of items) {
          await query(
            `INSERT INTO delivery_order_items (
              delivery_order_id, line_no, product_id, item_code, description, quantity, uom,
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
        message: 'Delivery order updated successfully'
      });
    } catch (error: any) {
      console.error('Update Delivery Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;

      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      // Get the delivery order to check if it was created from quotation or sales order
      const deliveryOrders: any = await query(
        'SELECT source_quotation_id, source_sales_order_id FROM delivery_orders WHERE id = ?',
        [id]
      );

      // Clear conversion flags in quotation if this delivery order was created from a quotation
      if (deliveryOrders.length > 0 && deliveryOrders[0].source_quotation_id) {
        await query(
          `UPDATE sales_quotations
           SET converted_to_do_id = NULL, conversion_status = 'not_converted'
           WHERE id = ?`,
          [deliveryOrders[0].source_quotation_id]
        );
      }

      // Clear conversion flags in sales order if this delivery order was created from a sales order
      if (deliveryOrders.length > 0 && deliveryOrders[0].source_sales_order_id) {
        await query(
          `UPDATE sales_orders
           SET converted_to_do_id = NULL
           WHERE id = ?`,
          [deliveryOrders[0].source_sales_order_id]
        );
      }

      // Delete the delivery order
      await query('DELETE FROM delivery_orders WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Delivery order deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Delivery Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

