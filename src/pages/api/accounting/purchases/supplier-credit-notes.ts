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
    try {
      const { id, search, status, lhdn_status } = req.query;

      // Get single credit note with items
      if (id) {
        const creditNotes: any = await query(
          `SELECT * FROM supplier_credit_notes WHERE id = ?`,
          [id]
        );

        if (creditNotes.length === 0) {
          return res.status(404).json({ error: 'Supplier credit note not found' });
        }

        const items: any = await query(
          `SELECT * FROM supplier_credit_note_items WHERE credit_note_id = ? ORDER BY line_no`,
          [id]
        );

        return res.status(200).json({
          success: true,
          creditNote: creditNotes[0],
          items
        });
      }

      // Get all credit notes with filters
      let sql = `
        SELECT 
          scn.*,
          s.name as supplier_name,
          s.code as supplier_code
        FROM supplier_credit_notes scn
        LEFT JOIN suppliers s ON scn.supplier_id = s.id
        WHERE 1=1
      `;

      const params: any[] = [];

      if (search) {
        sql += ` AND (scn.credit_note_no LIKE ? OR scn.supplier_credit_note_no LIKE ? OR s.name LIKE ?)`;
        const searchPattern = `%${search}%`;
        params.push(searchPattern, searchPattern, searchPattern);
      }

      if (status && status !== 'all') {
        sql += ` AND scn.status = ?`;
        params.push(status);
      }

      if (lhdn_status && lhdn_status !== 'all') {
        sql += ` AND scn.lhdn_status = ?`;
        params.push(lhdn_status);
      }

      sql += ` ORDER BY scn.created_at DESC`;

      const creditNotes = await query(sql, params);

      return res.status(200).json({
        success: true,
        creditNotes
      });
    } catch (error: any) {
      console.error('Get Supplier Credit Notes Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        credit_note_date,
        supplier_id,
        original_invoice_id,
        original_invoice_no,
        supplier_original_invoice_no,
        supplier_credit_note_no,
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
        created_by,
        // LHDN fields
        lhdn_document_id,
        lhdn_status
      } = req.body;

      if (!credit_note_date || !supplier_id) {
        return res.status(400).json({ error: 'Credit note date and supplier are required' });
      }

      if (!items || items.length === 0) {
        return res.status(400).json({ error: 'At least one line item is required' });
      }

      // Get next credit note number
      const docNumResult: any = await query(
        `SELECT next_number FROM accounting_document_numbers WHERE module = 'purchases' AND type = 'supplier_credit_note'`
      );

      let credit_note_no = 'SCN0001';
      if (docNumResult.length > 0) {
        credit_note_no = docNumResult[0].next_number;
      }

      // Get supplier details
      const suppliers: any = await query('SELECT * FROM suppliers WHERE id = ?', [supplier_id]);
      if (suppliers.length === 0) {
        return res.status(400).json({ error: 'Supplier not found' });
      }
      const supplier = suppliers[0];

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
        `INSERT INTO supplier_credit_notes (
          credit_note_no, credit_note_date, supplier_id, supplier_code, supplier_name, supplier_address,
          original_invoice_id, original_invoice_no, supplier_original_invoice_no, supplier_credit_note_no, reason,
          contact_person, contact_phone, currency, exchange_rate, payment_term_id, payment_term_description,
          location, salesperson, tags, remark, subtotal, tax_amount, total_amount, tax_mode, status,
          control_account_id, lhdn_document_id, lhdn_status, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          credit_note_no, credit_note_date, supplier_id, supplier.code, supplier.name, supplier.billing_address,
          original_invoice_id || null, original_invoice_no || '', supplier_original_invoice_no || '', supplier_credit_note_no || '', reason || '',
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_term_id || null, payment_term_description,
          location || '', salesperson || '', tags || '', remark || '',
          subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
          control_account_id || null, lhdn_document_id || null, lhdn_status || 'not_applicable', created_by || null
        ]
      );

      const credit_note_id = headerResult.insertId;

      // Insert line items
      for (const item of items) {
        await query(
          `INSERT INTO supplier_credit_note_items (
            credit_note_id, line_no, product_id, item_code, description,
            quantity, uom, unit_price, discount_percent, discount_amount,
            tax_code_id, tax_code, tax_rate, tax_amount, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            credit_note_id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
            item.quantity || 1, item.uom || '', item.unit_price || 0, item.discount_percent || 0, item.discount_amount || 0,
            item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0, item.tax_amount || 0, item.line_total || 0
          ]
        );
      }

      // Update document number
      await updateDocumentNumber('purchases', 'supplier_credit_note', credit_note_no);

      return res.status(201).json({
        success: true,
        message: 'Supplier credit note created successfully',
        credit_note_id,
        credit_note_no
      });
    } catch (error: any) {
      console.error('Create Supplier Credit Note Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        credit_note_date,
        supplier_id,
        original_invoice_id,
        original_invoice_no,
        supplier_original_invoice_no,
        supplier_credit_note_no,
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
        return res.status(400).json({ error: 'Credit note ID is required' });
      }

      // Check if credit note exists and is editable
      const existing: any = await query('SELECT status, lhdn_status FROM supplier_credit_notes WHERE id = ?', [id]);
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Credit note not found' });
      }

      if (existing[0].status === 'approved') {
        return res.status(400).json({ error: 'Cannot edit approved credit note' });
      }

      // Get supplier details
      const suppliers: any = await query('SELECT * FROM suppliers WHERE id = ?', [supplier_id]);
      if (suppliers.length === 0) {
        return res.status(400).json({ error: 'Supplier not found' });
      }
      const supplier = suppliers[0];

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
        `UPDATE supplier_credit_notes SET
          credit_note_date = ?, supplier_id = ?, supplier_code = ?, supplier_name = ?, supplier_address = ?,
          original_invoice_id = ?, original_invoice_no = ?, supplier_original_invoice_no = ?, supplier_credit_note_no = ?, reason = ?,
          contact_person = ?, contact_phone = ?, currency = ?, exchange_rate = ?, payment_term_id = ?, payment_term_description = ?,
          location = ?, salesperson = ?, tags = ?, remark = ?, subtotal = ?, tax_amount = ?, total_amount = ?, tax_mode = ?, status = ?,
          control_account_id = ?, updated_at = NOW()
        WHERE id = ?`,
        [
          credit_note_date, supplier_id, supplier.code, supplier.name, supplier.billing_address,
          original_invoice_id || null, original_invoice_no || '', supplier_original_invoice_no || '', supplier_credit_note_no || '', reason || '',
          contact_person || '', contact_phone || '', currency || 'MYR', exchange_rate || 1.000000,
          payment_term_id || null, payment_term_description,
          location || '', salesperson || '', tags || '', remark || '',
          subtotal || 0, tax_amount || 0, total_amount || 0, tax_mode || 'exclusive', status || 'draft',
          control_account_id || null, id
        ]
      );

      // Delete existing items
      await query('DELETE FROM supplier_credit_note_items WHERE credit_note_id = ?', [id]);

      // Insert new items
      for (const item of items) {
        await query(
          `INSERT INTO supplier_credit_note_items (
            credit_note_id, line_no, product_id, item_code, description,
            quantity, uom, unit_price, discount_percent, discount_amount,
            tax_code_id, tax_code, tax_rate, tax_amount, line_total
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            id, item.line_no, item.product_id || null, item.item_code || '', item.description || '',
            item.quantity || 1, item.uom || '', item.unit_price || 0, item.discount_percent || 0, item.discount_amount || 0,
            item.tax_code_id || null, item.tax_code || '', item.tax_rate || 0, item.tax_amount || 0, item.line_total || 0
          ]
        );
      }

      return res.status(200).json({
        success: true,
        message: 'Supplier credit note updated successfully'
      });
    } catch (error: any) {
      console.error('Update Supplier Credit Note Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;

      if (!id) {
        return res.status(400).json({ error: 'Credit note ID is required' });
      }

      // Check if credit note exists
      const existing: any = await query('SELECT status FROM supplier_credit_notes WHERE id = ?', [id]);
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Credit note not found' });
      }

      if (existing[0].status === 'approved') {
        return res.status(400).json({ error: 'Cannot delete approved credit note' });
      }

      // Delete credit note (items will be deleted by CASCADE)
      await query('DELETE FROM supplier_credit_notes WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Supplier credit note deleted successfully'
      });
    } catch (error: any) {
      console.error('Delete Supplier Credit Note Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

