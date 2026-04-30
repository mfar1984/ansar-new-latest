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
      const { search, status, id } = req.query;

      // Get single purchase request with items
      if (id) {
        const requests: any = await query(
          'SELECT * FROM purchase_requests WHERE id = ?',
          [id]
        );

        if (requests.length === 0) {
          return res.status(404).json({ error: 'Purchase request not found' });
        }

        const request = requests[0];

        const items = await query(
          'SELECT * FROM purchase_request_items WHERE request_id = ? ORDER BY line_no',
          [id]
        );

        return res.status(200).json({
          success: true,
          request,
          items
        });
      }

      // Get all purchase requests
      let sql = `
        SELECT
          pr.*,
          s.code as supplier_code,
          s.name as supplier_name,
          pt.description as payment_term_description
        FROM purchase_requests pr
        LEFT JOIN suppliers s ON pr.supplier_id = s.id
        LEFT JOIN accounting_payment_terms pt ON pr.payment_term_id = pt.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search) {
        sql += ` AND (pr.request_no LIKE ? OR s.name LIKE ?)`;
        params.push(`%${search}%`, `%${search}%`);
      }

      if (status && status !== 'all') {
        sql += ` AND pr.status = ?`;
        params.push(status);
      }

      // Filter for available_for_transfer - only approved and not converted
      if (req.query.available_for_transfer === 'true') {
        sql += ` AND pr.status = 'approved' AND (pr.converted_to_po_id IS NULL OR pr.conversion_status != 'converted_to_po')`;
      }

      sql += ` ORDER BY pr.request_date DESC, pr.request_no DESC`;

      const requests = await query(sql, params);
      return res.status(200).json({
        success: true,
        requests
      });
    } catch (error: any) {
      console.error('Get Purchase Requests Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        request_date,
        required_date,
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
        items,
        created_by
      } = req.body;

      if (!request_date || !supplier_id) {
        return res.status(400).json({ error: 'Request date and supplier are required' });
      }

      if (!items || items.length === 0) {
        return res.status(400).json({ error: 'At least one line item is required' });
      }

      // Convert empty string to NULL for date fields
      const requiredDateValue = required_date && required_date.trim() !== '' ? required_date : null;

      // Auto-generate request number with database lock
      let request_no = '';

      try {
        await query('LOCK TABLES accounting_document_numbers WRITE, purchase_requests WRITE, purchase_request_items WRITE, suppliers READ, accounting_payment_terms READ');

        const docNumbers: any = await query(
          'SELECT next_number, prefix, padding FROM accounting_document_numbers WHERE module = ? AND type = ? FOR UPDATE',
          ['PURCHASES', 'Purchase Request']
        );

        if (docNumbers.length === 0) {
          throw new Error('Document number configuration not found');
        }

        request_no = docNumbers[0].next_number;

        // Get supplier info
        const suppliers: any = await query('SELECT code, name, billing_address FROM suppliers WHERE id = ?', [supplier_id]);
        if (suppliers.length === 0) {
          throw new Error('Supplier not found');
        }

        const supplier = suppliers[0];
        const supplier_address = supplier.billing_address || '';

        // Get payment term description
        let payment_term_description = null;
        if (payment_term_id) {
          const paymentTerms: any = await query('SELECT description FROM accounting_payment_terms WHERE id = ?', [payment_term_id]);
          if (paymentTerms.length > 0) {
            payment_term_description = paymentTerms[0].description;
          }
        }

        // Insert purchase request header
        const result: any = await query(
          `INSERT INTO purchase_requests (
            request_no, request_date, required_date, supplier_id, supplier_code, supplier_name, supplier_address,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, department, requester, tags, remark, purpose,
            subtotal, tax_amount, total_amount, tax_mode, status, created_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
          [
            request_no, request_date, requiredDateValue, supplier_id, supplier.code, supplier.name, supplier_address,
            contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
            location, department, requester, tags, remark, purpose,
            subtotal, tax_amount, total_amount, tax_mode, status, created_by
          ]
        );

        const request_id = result.insertId;

        // Insert line items
        for (const item of items) {
          await query(
            `INSERT INTO purchase_request_items (
              request_id, line_no, product_id, item_code, description,
              quantity, uom, unit_price, discount_percent, discount_amount,
              tax_code_id, tax_code, tax_rate, tax_amount, line_total, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [
              request_id, item.line_no, item.product_id, item.item_code, item.description,
              item.quantity, item.uom, item.unit_price, item.discount_percent || 0, item.discount_amount || 0,
              item.tax_code_id, item.tax_code, item.tax_rate || 0, item.tax_amount || 0, item.line_total
            ]
          );
        }

        // Update document number
        await updateDocumentNumber('PURCHASES', 'Purchase Request', request_no);

        await query('UNLOCK TABLES');

        return res.status(201).json({
          success: true,
          message: 'Purchase request created successfully',
          request_no,
          id: request_id
        });
      } catch (error) {
        await query('UNLOCK TABLES');
        throw error;
      }
    } catch (error: any) {
      console.error('Create Purchase Request Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        request_date,
        required_date,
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

      if (!id || !request_date || !supplier_id) {
        return res.status(400).json({ error: 'ID, request date, and supplier are required' });
      }

      // Convert empty string to NULL for date fields
      const requiredDateValue = required_date && required_date.trim() !== '' ? required_date : null;

      // Get supplier info
      const suppliers: any = await query('SELECT code, name, billing_address FROM suppliers WHERE id = ?', [supplier_id]);
      if (suppliers.length === 0) {
        return res.status(404).json({ error: 'Supplier not found' });
      }

      const supplier = suppliers[0];
      const supplier_address = supplier.billing_address || '';

      // Get payment term description
      let payment_term_description = null;
      if (payment_term_id) {
        const paymentTerms: any = await query('SELECT description FROM accounting_payment_terms WHERE id = ?', [payment_term_id]);
        if (paymentTerms.length > 0) {
          payment_term_description = paymentTerms[0].description;
        }
      }

      // Update purchase request header
      await query(
        `UPDATE purchase_requests SET
          request_date = ?, required_date = ?, supplier_id = ?, supplier_code = ?, supplier_name = ?, supplier_address = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?, payment_term_id = ?, payment_term_description = ?,
          location = ?, department = ?, requester = ?, tags = ?, remark = ?, purpose = ?,
          subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?, status = ?, updated_at = NOW()
        WHERE id = ?`,
        [
          request_date, requiredDateValue, supplier_id, supplier.code, supplier.name, supplier_address,
          contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
          location, department, requester, tags, remark, purpose,
          subtotal, tax_amount, total_amount, tax_mode, status, id
        ]
      );

      // Delete existing items
      await query('DELETE FROM purchase_request_items WHERE request_id = ?', [id]);

      // Insert new items
      if (items && items.length > 0) {
        for (const item of items) {
          await query(
            `INSERT INTO purchase_request_items (
              request_id, line_no, product_id, item_code, description,
              quantity, uom, unit_price, discount_percent, discount_amount,
              tax_code_id, tax_code, tax_rate, tax_amount, line_total, created_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
            [
              id, item.line_no, item.product_id, item.item_code, item.description,
              item.quantity, item.uom, item.unit_price, item.discount_percent || 0, item.discount_amount || 0,
              item.tax_code_id, item.tax_code, item.tax_rate || 0, item.tax_amount || 0, item.line_total
            ]
          );
        }
      }

      return res.status(200).json({
        success: true,
        message: 'Purchase request updated successfully'
      });
    } catch (error: any) {
      console.error('Update Purchase Request Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      // Check if already converted
      const requests: any = await query('SELECT conversion_status FROM purchase_requests WHERE id = ?', [id]);
      if (requests.length === 0) {
        return res.status(404).json({ error: 'Purchase request not found' });
      }

      if (requests[0].conversion_status !== 'not_converted') {
        return res.status(400).json({ error: 'Cannot delete converted purchase request' });
      }

      // Delete items first (CASCADE should handle this, but explicit is safer)
      await query('DELETE FROM purchase_request_items WHERE request_id = ?', [id]);

      // Delete header
      await query('DELETE FROM purchase_requests WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Purchase request deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Purchase Request Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

