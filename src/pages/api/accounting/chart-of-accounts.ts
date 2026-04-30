import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { search, account_type, status } = req.query;

      let sql = 'SELECT * FROM chart_of_accounts WHERE 1=1';
      const params: any[] = [];

      // Search filter
      if (search && typeof search === 'string') {
        sql += ' AND (code LIKE ? OR name LIKE ? OR description LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm);
      }

      // Account type filter
      if (account_type && typeof account_type === 'string') {
        sql += ' AND account_type = ?';
        params.push(account_type);
      }

      // Status filter
      if (status && typeof status === 'string') {
        sql += ' AND status = ?';
        params.push(status);
      }

      sql += ' ORDER BY code ASC';

      const accounts = await query(sql, params);

      return res.status(200).json({
        success: true,
        accounts,
      });
    } catch (error) {
      console.error('Error fetching chart of accounts:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch chart of accounts',
      });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        code,
        name,
        account_type,
        description,
        classification,
        service_type_code,
        tariff_code,
        tariff_description,
        status,
      } = req.body;

      if (!code || !name || !account_type) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: code, name, and account_type are required',
        });
      }

      // Check if code already exists
      const existing: any = await query('SELECT id FROM chart_of_accounts WHERE code = ?', [code]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Account code already exists',
        });
      }

      // Insert new account
      const result: any = await query(
        `INSERT INTO chart_of_accounts
        (code, name, account_type, description, classification, service_type_code, tariff_code, tariff_description, status)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          code,
          name,
          account_type,
          description || null,
          classification || null,
          service_type_code || null,
          tariff_code || null,
          tariff_description || null,
          status || 'active',
        ]
      );

      return res.status(201).json({
        success: true,
        message: 'Account created successfully',
        id: result.insertId,
      });
    } catch (error) {
      console.error('Error creating account:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create account',
      });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        code,
        name,
        account_type,
        description,
        classification,
        service_type_code,
        tariff_code,
        tariff_description,
        status,
      } = req.body;

      if (!id || !code || !name || !account_type) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields: id, code, name, and account_type are required',
        });
      }

      // Check if code already exists for another account
      const existing: any = await query('SELECT id FROM chart_of_accounts WHERE code = ? AND id != ?', [
        code,
        id,
      ]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Account code already exists',
        });
      }

      // Update account
      await query(
        `UPDATE chart_of_accounts 
        SET code = ?, name = ?, account_type = ?, description = ?, classification = ?, 
            service_type_code = ?, tariff_code = ?, tariff_description = ?, status = ?, updated_at = NOW()
        WHERE id = ?`,
        [
          code,
          name,
          account_type,
          description || null,
          classification || null,
          service_type_code || null,
          tariff_code || null,
          tariff_description || null,
          status || 'active',
          id,
        ]
      );

      return res.status(200).json({
        success: true,
        message: 'Account updated successfully',
      });
    } catch (error) {
      console.error('Error updating account:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update account',
      });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Missing account ID',
        });
      }

      // Delete account
      await query('DELETE FROM chart_of_accounts WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Account deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting account:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete account',
      });
    }
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

