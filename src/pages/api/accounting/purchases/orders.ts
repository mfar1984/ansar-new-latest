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
      const { search, status, id, supplier_id } = req.query;

      // Get single purchase order with items
      if (id) {
        const orders: any = await query(
          `SELECT 
            po.*,
            s.code as supplier_code,
            s.name as supplier_name,
            pt.description as payment_term_description
          FROM purchase_orders po
          LEFT JOIN suppliers s ON po.supplier_id = s.id
          LEFT JOIN accounting_payment_terms pt ON po.payment_term_id = pt.id
          WHERE po.id = ?`,
          [id]
        );

        if (orders.length === 0) {
          return res.status(404).json({ error: 'Purchase order not found' });
        }

        const order = orders[0];

        const items = await query(
          'SELECT * FROM purchase_order_items WHERE order_id = ? ORDER BY line_no',
          [id]
        );

        return res.status(200).json({
          success: true,
          order,
          items
        });
      }

      // Get all purchase orders
      let sql = `
        SELECT 
          po.*,
          s.code as supplier_code,
          s.name as supplier_name,
          pt.description as payment_term_description
        FROM purchase_orders po
        LEFT JOIN suppliers s ON po.supplier_id = s.id
        LEFT JOIN accounting_payment_terms pt ON po.payment_term_id = pt.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search) {
        sql += ` AND (po.order_no LIKE ? OR s.name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status) {
        sql += ` AND po.status = ?`;
        params.push(status);
      }

      if (supplier_id) {
        sql += ` AND po.supplier_id = ?`;
        params.push(supplier_id);
      }

      // Filter for available_for_transfer - only approved and not converted
      if (req.query.available_for_transfer === 'true') {
        sql += ` AND po.status = 'approved' AND (po.converted_to_grn_id IS NULL OR po.conversion_status != 'converted_to_grn')`;
      }

      sql += ` ORDER BY po.order_date DESC, po.order_no DESC`;

      const orders = await query(sql, params);
      return res.status(200).json({ success: true, orders });
    } catch (error: any) {
      console.error('Get Purchase Orders Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        order_date,
        delivery_date,
        supplier_id,
        contact_person,
        contact_phone,
        currency,
        exchange_rate,
        payment_term_id,
        location,
        department,
        requester,
        tags,
        remark,
        purpose,
        subtotal,
        tax_amount,
        total_amount,
        tax_mode,
        status,
        source_request_id,
        items,
        created_by
      } = req.body;

      if (!order_date || !supplier_id) {
        return res.status(400).json({ error: 'Order date and supplier are required' });
      }

      if (!items || items.length === 0) {
        return res.status(400).json({ error: 'At least one line item is required' });
      }

      // Get supplier info
      const suppliers: any = await query('SELECT code, name FROM suppliers WHERE id = ?', [supplier_id]);
      if (suppliers.length === 0) {
        return res.status(404).json({ error: 'Supplier not found' });
      }
      const supplier = suppliers[0];

      // Get supplier address
      const supplierData: any = await query(
        'SELECT billing_address FROM suppliers WHERE id = ?',
        [supplier_id]
      );
      const supplierAddress = supplierData.length > 0 ? (supplierData[0].billing_address || '') : '';

      // Get payment term description
      let payment_term_description = '';
      if (payment_term_id) {
        const paymentTerms: any = await query(
          'SELECT description FROM accounting_payment_terms WHERE id = ?',
          [payment_term_id]
        );
        if (paymentTerms.length > 0) {
          payment_term_description = paymentTerms[0].description;
        }
      }

      // Get next document number
      const docNumbers: any = await query(
        'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ?',
        ['PURCHASES', 'Purchase Order']
      );

      if (docNumbers.length === 0) {
        return res.status(500).json({ error: 'Document number configuration not found' });
      }

      const order_no = docNumbers[0].next_number;

      // Convert empty date to NULL
      const deliveryDateValue = delivery_date && delivery_date.trim() !== '' ? delivery_date : null;

      // Start transaction
      await query('START TRANSACTION');

      try {
        // Insert header
        const headerResult: any = await query(
          `INSERT INTO purchase_orders (
            order_no, order_date, delivery_date, supplier_id, supplier_code, supplier_name, supplier_address,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, department, requester, tags, remark, purpose, subtotal, tax_amount, total_amount, tax_mode, status,
            source_request_id, created_by
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            order_no, order_date, deliveryDateValue, supplier_id, supplier.code, supplier.name, supplierAddress,
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_term_id || null, payment_term_description, location || '', department || '', requester || '',
            tags || '', remark || '', purpose || '', subtotal || 0, tax_amount || 0, total_amount || 0,
            tax_mode || 'exclusive', status || 'draft', source_request_id || null, created_by || 1
          ]
        );

        const order_id = headerResult.insertId;

        // Insert line items
        for (const item of items) {
          await query(
            `INSERT INTO purchase_order_items (
              order_id, line_no, product_id, item_code, description, quantity, uom,
              unit_price, discount_percent, discount_amount, tax_code_id, tax_code,
              tax_rate, tax_amount, line_total
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              order_id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
              item.quantity || 0, item.uom || '', item.unit_price || 0, item.discount_percent || 0,
              item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '',
              item.tax_rate || 0, item.tax_amount || 0, item.line_total || 0
            ]
          );
        }

        // Update document number
        await updateDocumentNumber('PURCHASES', 'Purchase Order', order_no);

        // If created from Purchase Request, mark PR as converted
        if (source_request_id) {
          await query(
            `UPDATE purchase_requests
             SET converted_to_po_id = ?, conversion_status = 'converted_to_po'
             WHERE id = ?`,
            [order_id, source_request_id]
          );
        }

        await query('COMMIT');

        return res.status(201).json({
          success: true,
          order_no,
          order_id
        });
      } catch (error) {
        await query('ROLLBACK');
        throw error;
      }
    } catch (error: any) {
      console.error('Create Purchase Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        order_date,
        delivery_date,
        supplier_id,
        contact_person,
        contact_phone,
        currency,
        exchange_rate,
        payment_term_id,
        location,
        department,
        requester,
        tags,
        remark,
        purpose,
        subtotal,
        tax_amount,
        total_amount,
        tax_mode,
        status,
        items
      } = req.body;

      if (!id || !order_date || !supplier_id) {
        return res.status(400).json({ error: 'ID, order date, and supplier are required' });
      }

      // Get supplier info
      const suppliers: any = await query('SELECT code, name FROM suppliers WHERE id = ?', [supplier_id]);
      if (suppliers.length === 0) {
        return res.status(404).json({ error: 'Supplier not found' });
      }
      const supplier = suppliers[0];

      // Get supplier address
      const supplierData: any = await query(
        'SELECT billing_address FROM suppliers WHERE id = ?',
        [supplier_id]
      );
      const supplierAddress = supplierData.length > 0 ? (supplierData[0].billing_address || '') : '';

      // Get payment term description
      let payment_term_description = '';
      if (payment_term_id) {
        const paymentTerms: any = await query(
          'SELECT description FROM accounting_payment_terms WHERE id = ?',
          [payment_term_id]
        );
        if (paymentTerms.length > 0) {
          payment_term_description = paymentTerms[0].description;
        }
      }

      // Convert empty date to NULL
      const deliveryDateValue = delivery_date && delivery_date.trim() !== '' ? delivery_date : null;

      // Start transaction
      await query('START TRANSACTION');

      try {
        // Update header
        await query(
          `UPDATE purchase_orders SET
            order_date = ?, delivery_date = ?, supplier_id = ?, supplier_code = ?, supplier_name = ?, supplier_address = ?,
            contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?,
            payment_term_id = ?, payment_term_description = ?, location = ?, department = ?,
            requester = ?, tags = ?, remark = ?, purpose = ?, subtotal = ?, tax_amount = ?, total_amount = ?,
            tax_mode = ?, status = ?
          WHERE id = ?`,
          [
            order_date, deliveryDateValue, supplier_id, supplier.code, supplier.name, supplierAddress,
            contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
            payment_term_id || null, payment_term_description, location || '', department || '',
            requester || '', tags || '', remark || '', purpose || '', subtotal || 0, tax_amount || 0, total_amount || 0,
            tax_mode || 'exclusive', status || 'draft', id
          ]
        );

        // Delete existing line items
        await query('DELETE FROM purchase_order_items WHERE order_id = ?', [id]);

        // Insert new line items
        if (items && items.length > 0) {
          for (const item of items) {
            await query(
              `INSERT INTO purchase_order_items (
                order_id, line_no, product_id, item_code, description, quantity, uom,
                unit_price, discount_percent, discount_amount, tax_code_id, tax_code,
                tax_rate, tax_amount, line_total
              ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
              [
                id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
                item.quantity || 0, item.uom || '', item.unit_price || 0, item.discount_percent || 0,
                item.discount_amount || 0, item.tax_code_id || null, item.tax_code || '',
                item.tax_rate || 0, item.tax_amount || 0, item.line_total || 0
              ]
            );
          }
        }

        await query('COMMIT');

        return res.status(200).json({
          success: true,
          message: 'Purchase order updated successfully'
        });
      } catch (error) {
        await query('ROLLBACK');
        throw error;
      }
    } catch (error: any) {
      console.error('Update Purchase Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({ error: 'Purchase order ID is required' });
      }

      // Get the purchase order to check if it was created from a purchase request
      const orders: any = await query(
        'SELECT source_request_id FROM purchase_orders WHERE id = ?',
        [id]
      );

      if (orders.length === 0) {
        return res.status(404).json({ error: 'Purchase order not found' });
      }

      // Clear conversion flags in purchase request if this order was created from a request
      if (orders[0].source_request_id) {
        await query(
          `UPDATE purchase_requests
           SET converted_to_po_id = NULL, conversion_status = 'not_converted'
           WHERE id = ?`,
          [orders[0].source_request_id]
        );
      }

      // Delete order (items will be deleted automatically due to CASCADE)
      await query('DELETE FROM purchase_orders WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Purchase order deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Purchase Order Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

