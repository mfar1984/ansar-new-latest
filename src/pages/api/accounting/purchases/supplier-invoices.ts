import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

// Helper function to update document number
async function updateDocumentNumber(module: string, type: string, currentNumber: string) {
  const prefix = currentNumber.match(/^[A-Z]+-/)?.[0] || '';
  const numPart = parseInt(currentNumber.replace(prefix, '')) || 0;
  const nextNum = numPart + 1;
  const padding = currentNumber.replace(prefix, '').length;
  const nextNumber = prefix + String(nextNum).padStart(padding, '0');

  await query(
    'UPDATE accounting_document_numbers SET next_number = ? WHERE module = ? AND type = ?',
    [nextNumber, module, type]
  );
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    return handleGet(req, res);
  }

  if (req.method === 'POST') {
    return handlePost(req, res);
  }

  if (req.method === 'PUT') {
    return handlePut(req, res);
  }

  if (req.method === 'DELETE') {
    return handleDelete(req, res);
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  try {
    const { id, search, status } = req.query;

    // Get single invoice with items
    if (id) {
      const invoices: any = await query(
        `SELECT * FROM supplier_invoices WHERE id = ?`,
        [id]
      );

      if (invoices.length === 0) {
        return res.status(404).json({ error: 'Supplier invoice not found' });
      }

      const items: any = await query(
        `SELECT * FROM supplier_invoice_items WHERE invoice_id = ? ORDER BY line_no`,
        [id]
      );

      return res.status(200).json({
        success: true,
        invoice: invoices[0],
        items
      });
    }

    // Get all invoices with filters
    let sql = `
      SELECT 
        si.*,
        s.name as supplier_name,
        s.code as supplier_code
      FROM supplier_invoices si
      LEFT JOIN suppliers s ON si.supplier_id = s.id
      WHERE 1=1
    `;

    const params: any[] = [];

    if (search) {
      sql += ` AND (si.invoice_no LIKE ? OR si.delivery_order_no LIKE ? OR s.name LIKE ?)`;
      const searchPattern = `%${search}%`;
      params.push(searchPattern, searchPattern, searchPattern);
    }

    if (status && status !== 'all') {
      sql += ` AND si.status = ?`;
      params.push(status);
    }

    sql += ` ORDER BY si.created_at DESC`;

    const invoices = await query(sql, params);

    return res.status(200).json({
      success: true,
      invoices
    });
  } catch (error: any) {
    console.error('Get Supplier Invoices Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

async function handlePost(req: NextApiRequest, res: NextApiResponse) {
  const {
    invoice_date,
    due_date,
    supplier_id,
    delivery_order_no,
    supplier_invoice_no,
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
    source_type,
    source_grn_id,
    lhdn_document_id,
    lhdn_status,
    items,
    created_by
  } = req.body;

  // Validation
  if (!invoice_date || !supplier_id) {
    return res.status(400).json({ error: 'Invoice date and supplier are required' });
  }

  if (!items || items.length === 0) {
    return res.status(400).json({ error: 'At least one line item is required' });
  }

  try {
    // Get supplier info
    const suppliers: any = await query('SELECT code, name, billing_address FROM suppliers WHERE id = ?', [supplier_id]);
    if (suppliers.length === 0) {
      return res.status(404).json({ error: 'Supplier not found' });
    }
    const supplier = suppliers[0];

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

    // Get next invoice number
    const docNumberResult: any = await query(
      'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ?',
      ['PURCHASES', 'Supplier Invoice']
    );

    if (docNumberResult.length === 0) {
      return res.status(500).json({ error: 'Document number configuration not found for Supplier Invoice' });
    }

    const invoice_no = docNumberResult[0].next_number;

    // Insert invoice
    const result: any = await query(
      `INSERT INTO supplier_invoices (
        invoice_no, invoice_date, due_date, supplier_id, supplier_code, supplier_name, supplier_address,
        delivery_order_no, supplier_invoice_no, contact_person, contact_phone, currency, exchange_rate,
        payment_term_id, payment_term_description, location, salesperson, tags, remark,
        subtotal, tax_amount, total_amount, tax_mode, status,
        source_type, source_grn_id, lhdn_document_id, lhdn_status, created_by
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        invoice_no, invoice_date, due_date || null, supplier_id, supplier.code, supplier.name, supplier.billing_address || '',
        delivery_order_no || null, supplier_invoice_no || null, contact_person || null, contact_phone || null,
        currency || 'MYR', exchange_rate || 1.000000,
        payment_term_id || null, payment_term_description || null,
        location || null, salesperson || null, tags || null, remark || null,
        subtotal || 0, tax_amount || 0, total_amount || 0,
        tax_mode || 'exclusive', 'draft',
        source_type || 'direct', source_grn_id || null, lhdn_document_id || null, lhdn_status || 'not_applicable', created_by
      ]
    );

    const invoice_id = result.insertId;

    // Insert line items
    for (const item of items) {
      await query(
        `INSERT INTO supplier_invoice_items (
          invoice_id, line_no, product_id, item_code, description,
          quantity, uom, unit_price, discount_percent, discount_amount,
          tax_code_id, tax_code, tax_rate, tax_amount, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          invoice_id, item.line_no, item.product_id || null, item.item_code || null, item.description || null,
          item.quantity, item.uom || null, item.unit_price,
          item.discount_percent || 0, item.discount_amount || 0,
          item.tax_code_id || null, item.tax_code || null, item.tax_rate || 0,
          item.tax_amount || 0, item.line_total
        ]
      );
    }

    // Update document number
    await updateDocumentNumber('PURCHASES', 'Supplier Invoice', invoice_no);

    // If created from GRN, mark GRN as converted
    if (source_grn_id) {
      await query(
        `UPDATE goods_received_notes 
         SET converted_to_invoice_id = ? 
         WHERE id = ?`,
        [invoice_id, source_grn_id]
      );
    }

    return res.status(201).json({
      success: true,
      message: 'Supplier invoice created successfully',
      invoice_no,
      id: invoice_id
    });
  } catch (error: any) {
    console.error('Create Supplier Invoice Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

async function handlePut(req: NextApiRequest, res: NextApiResponse) {
  const {
    id,
    invoice_date,
    due_date,
    supplier_id,
    delivery_order_no,
    supplier_invoice_no,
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
    lhdn_document_id,
    lhdn_status,
    items
  } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'Invoice ID is required' });
  }

  try {
    // Get supplier info
    const suppliers: any = await query('SELECT code, name, billing_address FROM suppliers WHERE id = ?', [supplier_id]);
    if (suppliers.length === 0) {
      return res.status(404).json({ error: 'Supplier not found' });
    }
    const supplier = suppliers[0];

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

    // Update invoice
    await query(
      `UPDATE supplier_invoices SET
        invoice_date = ?, due_date = ?, supplier_id = ?, supplier_code = ?, supplier_name = ?, supplier_address = ?,
        delivery_order_no = ?, supplier_invoice_no = ?, contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?,
        payment_term_id = ?, payment_term_description = ?, location = ?, salesperson = ?, tags = ?, remark = ?,
        subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?,
        lhdn_document_id = ?, lhdn_status = ?
      WHERE id = ?`,
      [
        invoice_date, due_date || null, supplier_id, supplier.code, supplier.name, supplier.billing_address || '',
        delivery_order_no || null, supplier_invoice_no || null, contact_person || null, contact_phone || null,
        currency || 'MYR', exchange_rate || 1.000000,
        payment_term_id || null, payment_term_description || null,
        location || null, salesperson || null, tags || null, remark || null,
        subtotal || 0, tax_amount || 0, total_amount || 0,
        tax_mode || 'exclusive',
        lhdn_document_id || null, lhdn_status || 'not_applicable',
        id
      ]
    );

    // Delete existing items
    await query('DELETE FROM supplier_invoice_items WHERE invoice_id = ?', [id]);

    // Insert new items
    for (const item of items) {
      await query(
        `INSERT INTO supplier_invoice_items (
          invoice_id, line_no, product_id, item_code, description,
          quantity, uom, unit_price, discount_percent, discount_amount,
          tax_code_id, tax_code, tax_rate, tax_amount, line_total
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id, item.line_no, item.product_id || null, item.item_code || null, item.description || null,
          item.quantity, item.uom || null, item.unit_price,
          item.discount_percent || 0, item.discount_amount || 0,
          item.tax_code_id || null, item.tax_code || null, item.tax_rate || 0,
          item.tax_amount || 0, item.line_total
        ]
      );
    }

    return res.status(200).json({
      success: true,
      message: 'Supplier invoice updated successfully'
    });
  } catch (error: any) {
    console.error('Update Supplier Invoice Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'Supplier invoice ID is required' });
  }

  try {
    // Get the invoice to check if it was created from a GRN
    const invoices: any = await query(
      'SELECT source_grn_id FROM supplier_invoices WHERE id = ?',
      [id]
    );

    if (invoices.length === 0) {
      return res.status(404).json({ error: 'Supplier invoice not found' });
    }

    // Clear conversion flag in GRN if this invoice was created from a GRN
    if (invoices[0].source_grn_id) {
      await query(
        `UPDATE goods_received_notes 
         SET converted_to_invoice_id = NULL 
         WHERE id = ?`,
        [invoices[0].source_grn_id]
      );
    }

    // Delete invoice (items will be deleted automatically due to CASCADE)
    await query('DELETE FROM supplier_invoices WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Supplier invoice deleted successfully'
    });
  } catch (error: any) {
    console.error('Delete Supplier Invoice Error:', error);
    return res.status(500).json({ error: error.message });
  }
}

