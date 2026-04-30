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
  const { method } = req;

  try {
    switch (method) {
      case 'GET':
        return await handleGet(req, res);
      case 'POST':
        return await handlePost(req, res);
      case 'PUT':
        return await handlePut(req, res);
      case 'DELETE':
        return await handleDelete(req, res);
      default:
        res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
        return res.status(405).json({ error: `Method ${method} Not Allowed` });
    }
  } catch (error: any) {
    console.error('API Error:', error);
    return res.status(500).json({ error: error.message || 'Internal server error' });
  }
}

async function handleGet(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;

  if (id) {
    // Get single GRN with items
    const grns: any = await query('SELECT * FROM goods_received_notes WHERE id = ?', [id]);
    if (grns.length === 0) {
      return res.status(404).json({ error: 'Goods received note not found' });
    }

    const items: any = await query(
      'SELECT * FROM goods_received_note_items WHERE grn_id = ? ORDER BY line_no',
      [id]
    );

    return res.status(200).json({
      success: true,
      grn: grns[0],
      items
    });
  } else {
    // Get all GRNs
    let sql = `
      SELECT
        id,
        grn_no,
        grn_date,
        supplier_code,
        supplier_name,
        delivery_order_no,
        total_amount,
        status,
        source_type,
        source_purchase_order_id,
        created_at
      FROM goods_received_notes
      WHERE 1=1
    `;

    // Filter by supplier_id
    if (req.query.supplier_id) {
      sql += ` AND supplier_id = ${parseInt(String(req.query.supplier_id))}`;
    }

    // Filter for available_for_invoice - only approved and not converted to invoice
    if (req.query.available_for_invoice === 'true') {
      sql += ` AND status = 'approved' AND (converted_to_invoice_id IS NULL)`;
    }

    sql += ` ORDER BY created_at DESC`;

    const grns: any = await query(sql);

    return res.status(200).json({ success: true, grns });
  }
}

async function handlePost(req: NextApiRequest, res: NextApiResponse) {
  const {
    grn_date,
    supplier_id,
    delivery_order_no,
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
    source_purchase_order_id,
    items,
    created_by
  } = req.body;

  // Validation
  if (!grn_date || !supplier_id) {
    return res.status(400).json({ error: 'GRN date and supplier are required' });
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

  // Get supplier address - USE billing_address DIRECTLY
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

  // Get next GRN number
  const docNumberResult: any = await query(
    'SELECT next_number FROM accounting_document_numbers WHERE module = ? AND type = ?',
    ['PURCHASES', 'Goods Received Note']
  );

  if (docNumberResult.length === 0) {
    return res.status(500).json({ error: 'Document number configuration not found for Goods Received Note' });
  }

  const grn_no = docNumberResult[0].next_number;

  // Insert GRN
  const result: any = await query(
    `INSERT INTO goods_received_notes (
      grn_no, grn_date, supplier_id, supplier_code, supplier_name, supplier_address,
      delivery_order_no, contact_person, contact_phone, currency, exchange_rate,
      payment_term_id, payment_term_description, location, salesperson, tags, remark,
      subtotal, tax_amount, total_amount, tax_mode, status,
      source_type, source_purchase_order_id, created_by
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      grn_no, grn_date, supplier_id, supplier.code, supplier.name, supplierAddress,
      delivery_order_no || null, contact_person || null, contact_phone || null,
      currency || 'MYR', exchange_rate || 1.000000,
      payment_term_id || null, payment_term_description || null,
      location || null, salesperson || null, tags || null, remark || null,
      subtotal || 0, tax_amount || 0, total_amount || 0,
      tax_mode || 'exclusive', 'draft',
      source_type || 'direct', source_purchase_order_id || null, created_by
    ]
  );

  const grn_id = result.insertId;

  // Insert line items
  for (const item of items) {
    await query(
      `INSERT INTO goods_received_note_items (
        grn_id, line_no, product_id, item_code, description,
        quantity, uom, unit_price, discount_percent, discount_amount,
        tax_code_id, tax_code, tax_rate, tax_amount, line_total
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        grn_id, item.line_no, item.product_id || null, item.item_code || null, item.description || null,
        item.quantity, item.uom || null, item.unit_price,
        item.discount_percent || 0, item.discount_amount || 0,
        item.tax_code_id || null, item.tax_code || null, item.tax_rate || 0,
        item.tax_amount || 0, item.line_total
      ]
    );
  }

  // Update document number
  await updateDocumentNumber('PURCHASES', 'Goods Received Note', grn_no);

  // If created from Purchase Order, mark PO as converted
  if (source_purchase_order_id) {
    await query(
      `UPDATE purchase_orders
       SET converted_to_grn_id = ?, conversion_status = 'converted_to_grn'
       WHERE id = ?`,
      [grn_id, source_purchase_order_id]
    );
  }

  return res.status(201).json({
    success: true,
    message: 'Goods received note created successfully',
    grn_no,
    id: grn_id
  });
}

async function handlePut(req: NextApiRequest, res: NextApiResponse) {
  const {
    id,
    grn_date,
    supplier_id,
    delivery_order_no,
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
    source_purchase_order_id,
    items
  } = req.body;

  // Validation
  if (!id || !grn_date || !supplier_id) {
    return res.status(400).json({ error: 'ID, GRN date, and supplier are required' });
  }

  // Get supplier info
  const suppliers: any = await query('SELECT code, name FROM suppliers WHERE id = ?', [supplier_id]);
  if (suppliers.length === 0) {
    return res.status(404).json({ error: 'Supplier not found' });
  }
  const supplier = suppliers[0];

  // Get supplier address - USE billing_address DIRECTLY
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

  // Update GRN
  await query(
    `UPDATE goods_received_notes SET
      grn_date = ?, supplier_id = ?, supplier_code = ?, supplier_name = ?, supplier_address = ?,
      delivery_order_no = ?, contact_person = ?, contact_phone = ?,
      currency = ?, exchange_rate = ?, payment_term_id = ?, payment_term_description = ?,
      location = ?, salesperson = ?, tags = ?, remark = ?,
      subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?,
      source_type = ?, source_purchase_order_id = ?
    WHERE id = ?`,
    [
      grn_date, supplier_id, supplier.code, supplier.name, supplierAddress,
      delivery_order_no || null, contact_person || null, contact_phone || null,
      currency || 'MYR', exchange_rate || 1.000000,
      payment_term_id || null, payment_term_description || null,
      location || null, salesperson || null, tags || null, remark || null,
      subtotal || 0, tax_amount || 0, total_amount || 0,
      tax_mode || 'exclusive',
      source_type || 'direct', source_purchase_order_id || null,
      id
    ]
  );

  // Delete existing items
  await query('DELETE FROM goods_received_note_items WHERE grn_id = ?', [id]);

  // Insert new items
  for (const item of items) {
    await query(
      `INSERT INTO goods_received_note_items (
        grn_id, line_no, product_id, item_code, description,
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
    message: 'Goods received note updated successfully'
  });
}

async function handleDelete(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.body;

  if (!id) {
    return res.status(400).json({ error: 'Goods received note ID is required' });
  }

  // Get the GRN to check if it was created from a purchase order
  const grns: any = await query(
    'SELECT source_purchase_order_id FROM goods_received_notes WHERE id = ?',
    [id]
  );

  if (grns.length === 0) {
    return res.status(404).json({ error: 'Goods received note not found' });
  }

  // Clear conversion flags in purchase order if this GRN was created from a PO
  if (grns[0].source_purchase_order_id) {
    await query(
      `UPDATE purchase_orders
       SET converted_to_grn_id = NULL, conversion_status = 'not_converted'
       WHERE id = ?`,
      [grns[0].source_purchase_order_id]
    );
  }

  // Delete GRN (items will be deleted automatically due to CASCADE)
  await query('DELETE FROM goods_received_notes WHERE id = ?', [id]);

  return res.status(200).json({
    success: true,
    message: 'Goods received note deleted successfully'
  });
}

