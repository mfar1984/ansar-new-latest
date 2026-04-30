import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { search, status } = req.query;

      let sql = 'SELECT * FROM classifications WHERE 1=1';
      const params: any[] = [];

      // Search filter
      if (search && typeof search === 'string') {
        sql += ' AND (code LIKE ? OR name LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm);
      }

      // Status filter
      if (status && typeof status === 'string') {
        if (status === 'active') {
          sql += ' AND is_active = 1';
        } else if (status === 'inactive') {
          sql += ' AND is_active = 0';
        }
      }

      sql += ' ORDER BY code ASC';

      const classifications = await query(sql, params);

      return res.status(200).json({
        success: true,
        classifications,
      });
    } catch (error) {
      console.error('Error fetching classifications:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch classifications',
      });
    }
  }

  if (req.method === 'POST') {
    try {
      const { code, name, description, status } = req.body;

      if (!code || !name) {
        return res.status(400).json({
          success: false,
          message: 'Code and Name are required',
        });
      }

      // Check if code already exists
      const existing: any = await query('SELECT id FROM classifications WHERE code = ?', [code]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Classification code already exists',
        });
      }

      const is_active = status === 'active' ? 1 : 0;

      const result: any = await query(
        `INSERT INTO classifications (code, name, description, is_active) VALUES (?, ?, ?, ?)`,
        [code, name, description || null, is_active]
      );

      return res.status(201).json({
        success: true,
        message: 'Classification created successfully',
        id: result.insertId,
      });
    } catch (error) {
      console.error('Error creating classification:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create classification',
      });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id, code, name, description, status } = req.body;

      if (!id || !code || !name) {
        return res.status(400).json({
          success: false,
          message: 'ID, Code, and Name are required',
        });
      }

      // Check if code already exists for another record
      const existing: any = await query('SELECT id FROM classifications WHERE code = ? AND id != ?', [
        code,
        id,
      ]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'Classification code already exists',
        });
      }

      const is_active = status === 'active' ? 1 : 0;

      await query(
        `UPDATE classifications SET code = ?, name = ?, description = ?, is_active = ? WHERE id = ?`,
        [code, name, description || null, is_active, id]
      );

      return res.status(200).json({
        success: true,
        message: 'Classification updated successfully',
      });
    } catch (error) {
      console.error('Error updating classification:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update classification',
      });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'ID is required',
        });
      }

      await query('DELETE FROM classifications WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Classification deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting classification:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete classification',
      });
    }
  }

  return res.status(405).json({ message: 'Method not allowed' });
}

