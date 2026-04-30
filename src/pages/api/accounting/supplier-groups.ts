import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const groups = await query('SELECT * FROM supplier_groups ORDER BY created_at DESC');
      return res.status(200).json(groups);
    } catch (error) {
      console.error('Error fetching supplier groups:', error);
      return res.status(500).json({ error: 'Failed to fetch supplier groups' });
    }
  }

  if (req.method === 'POST') {
    try {
      const { code, description } = req.body;

      if (!code || !description) {
        return res.status(400).json({ error: 'Code and description are required' });
      }

      const result = await query(
        'INSERT INTO supplier_groups (code, description) VALUES (?, ?)',
        [code, description]
      );

      return res.status(201).json({ 
        id: (result as any).insertId, 
        code, 
        description,
        message: 'Supplier group created successfully' 
      });
    } catch (error: any) {
      console.error('Error creating supplier group:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Supplier group code already exists' });
      }
      return res.status(500).json({ error: 'Failed to create supplier group' });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id, code, description } = req.body;

      if (!id || !code || !description) {
        return res.status(400).json({ error: 'ID, code, and description are required' });
      }

      await query(
        'UPDATE supplier_groups SET code = ?, description = ? WHERE id = ?',
        [code, description, id]
      );

      return res.status(200).json({ message: 'Supplier group updated successfully' });
    } catch (error: any) {
      console.error('Error updating supplier group:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Supplier group code already exists' });
      }
      return res.status(500).json({ error: 'Failed to update supplier group' });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      await query('DELETE FROM supplier_groups WHERE id = ?', [id]);

      return res.status(200).json({ message: 'Supplier group deleted successfully' });
    } catch (error) {
      console.error('Error deleting supplier group:', error);
      return res.status(500).json({ error: 'Failed to delete supplier group' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

