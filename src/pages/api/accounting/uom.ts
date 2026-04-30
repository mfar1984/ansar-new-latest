import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      // Fetch all UOM
      const uoms = await query(`
        SELECT * FROM accounting_uom
        ORDER BY name ASC
      `);

      return res.status(200).json({
        success: true,
        uoms,
      });
    } catch (error) {
      console.error('Error fetching UOM:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch UOM',
      });
    }
  }

  if (req.method === 'POST') {
    try {
      const { name, symbol, remark, status } = req.body;

      if (!name || !symbol) {
        return res.status(400).json({
          success: false,
          message: 'Name and Symbol are required',
        });
      }

      // Check if name already exists
      const existing: any = await query('SELECT id FROM accounting_uom WHERE name = ?', [name]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'UOM with this name already exists',
        });
      }

      // Insert new UOM
      const result: any = await query(
        `INSERT INTO accounting_uom
        (name, symbol, remark, status)
        VALUES (?, ?, ?, ?)`,
        [name, symbol, remark || null, status || 'active']
      );

      return res.status(201).json({
        success: true,
        message: 'UOM created successfully',
        id: result.insertId,
      });
    } catch (error) {
      console.error('Error creating UOM:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create UOM',
      });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id, name, symbol, remark, status } = req.body;

      if (!id || !name || !symbol) {
        return res.status(400).json({
          success: false,
          message: 'ID, Name and Symbol are required',
        });
      }

      // Check if name already exists for other records
      const existing: any = await query('SELECT id FROM accounting_uom WHERE name = ? AND id != ?', [name, id]);
      if (existing.length > 0) {
        return res.status(400).json({
          success: false,
          message: 'UOM with this name already exists',
        });
      }

      // Update UOM
      await query(
        `UPDATE accounting_uom 
        SET name = ?, symbol = ?, remark = ?, status = ?, updated_at = NOW()
        WHERE id = ?`,
        [name, symbol, remark || null, status || 'active', id]
      );

      return res.status(200).json({
        success: true,
        message: 'UOM updated successfully',
      });
    } catch (error) {
      console.error('Error updating UOM:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update UOM',
      });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Missing UOM ID',
        });
      }

      // Delete UOM
      await query('DELETE FROM accounting_uom WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'UOM deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting UOM:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete UOM',
      });
    }
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

