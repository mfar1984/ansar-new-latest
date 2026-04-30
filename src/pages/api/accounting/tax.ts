import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { type } = req.query;

      // Build query with optional type filter
      let sql = 'SELECT * FROM accounting_tax WHERE 1=1';
      const params: any[] = [];

      if (type && (type === 'Supply' || type === 'Purchase')) {
        sql += ' AND tax_type = ?';
        params.push(type);
      }

      sql += ' ORDER BY tax_code ASC';

      const taxes = await query(sql, params);

      return res.status(200).json({
        success: true,
        taxes,
      });
    } catch (error) {
      console.error('Error fetching tax codes:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch tax codes',
      });
    }
  }

  if (req.method === 'POST') {
    try {
      const { tax_code, tax_type, description, rate, account_code, tax_type_code, use_transaction_account, status } = req.body;

      if (!tax_code || !tax_type || !description || rate === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Tax Code, Tax Type, Description and Rate are required',
        });
      }

      // Check if tax code already exists
      const existing: any = await query('SELECT id FROM accounting_tax WHERE tax_code = ?', [tax_code]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Tax code already exists',
        });
      }

      // Insert new tax
      const result: any = await query(
        `INSERT INTO accounting_tax
        (tax_code, tax_type, description, rate, account_code, tax_type_code, use_transaction_account, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [tax_code, tax_type, description, rate, account_code || null, tax_type_code || null, use_transaction_account || false, status || 'active']
      );

      return res.status(201).json({
        success: true,
        message: 'Tax created successfully',
        id: result.insertId,
      });
    } catch (error) {
      console.error('Error creating tax:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create tax',
      });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id, tax_code, tax_type, description, rate, account_code, tax_type_code, use_transaction_account, status } = req.body;

      if (!id || !tax_code || !tax_type || !description || rate === undefined) {
        return res.status(400).json({
          success: false,
          message: 'ID, Tax Code, Tax Type, Description and Rate are required',
        });
      }

      // Check if tax code already exists for other records
      const existing: any = await query('SELECT id FROM accounting_tax WHERE tax_code = ? AND id != ?', [tax_code, id]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Tax code already exists',
        });
      }

      // Update tax
      await query(
        `UPDATE accounting_tax 
        SET tax_code = ?, tax_type = ?, description = ?, rate = ?, account_code = ?, tax_type_code = ?, use_transaction_account = ?, status = ?, updated_at = NOW()
        WHERE id = ?`,
        [tax_code, tax_type, description, rate, account_code || null, tax_type_code || null, use_transaction_account || false, status || 'active', id]
      );

      return res.status(200).json({
        success: true,
        message: 'Tax updated successfully',
      });
    } catch (error) {
      console.error('Error updating tax:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update tax',
      });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Missing tax ID',
        });
      }

      // Delete tax
      await query('DELETE FROM accounting_tax WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Tax deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting tax:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete tax',
      });
    }
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

