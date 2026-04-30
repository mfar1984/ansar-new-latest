import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      // Fetch all payment terms
      const paymentTerms = await query(`
        SELECT * FROM accounting_payment_terms
        ORDER BY code ASC
      `);

      return res.status(200).json({
        success: true,
        paymentTerms,
      });
    } catch (error) {
      console.error('Error fetching payment terms:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch payment terms',
      });
    }
  }

  if (req.method === 'POST') {
    try {
      const { code, term_type, due_in_days, description, is_default, status } = req.body;

      if (!code || !term_type || due_in_days === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields',
        });
      }

      // If setting as default, unset other defaults first
      if (is_default) {
        await query('UPDATE accounting_payment_terms SET is_default = FALSE');
      }

      // Insert new payment term
      const result: any = await query(
        `INSERT INTO accounting_payment_terms
        (code, term_type, due_in_days, description, is_default, status)
        VALUES (?, ?, ?, ?, ?, ?)`,
        [code, term_type, due_in_days, description || null, is_default || false, status || 'active']
      );

      return res.status(201).json({
        success: true,
        message: 'Payment term created successfully',
        id: result.insertId,
      });
    } catch (error) {
      console.error('Error creating payment term:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to create payment term',
      });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id, code, term_type, due_in_days, description, is_default, status } = req.body;

      if (!id || !code || !term_type || due_in_days === undefined) {
        return res.status(400).json({
          success: false,
          message: 'Missing required fields',
        });
      }

      // If setting as default, unset other defaults first
      if (is_default) {
        await query('UPDATE accounting_payment_terms SET is_default = FALSE WHERE id != ?', [id]);
      }

      // Update payment term
      await query(
        `UPDATE accounting_payment_terms 
        SET code = ?, term_type = ?, due_in_days = ?, description = ?, is_default = ?, status = ?, updated_at = NOW()
        WHERE id = ?`,
        [code, term_type, due_in_days, description || null, is_default || false, status || 'active', id]
      );

      return res.status(200).json({
        success: true,
        message: 'Payment term updated successfully',
      });
    } catch (error) {
      console.error('Error updating payment term:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update payment term',
      });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({
          success: false,
          message: 'Missing payment term ID',
        });
      }

      // Check if this is the default payment term
      const terms: any = await query('SELECT is_default FROM accounting_payment_terms WHERE id = ?', [id]);
      const term = terms[0];

      if (term && term.is_default) {
        return res.status(400).json({
          success: false,
          message: 'Cannot delete the default payment term. Please set another term as default first.',
        });
      }

      // Delete payment term
      await query('DELETE FROM accounting_payment_terms WHERE id = ?', [id]);

      return res.status(200).json({
        success: true,
        message: 'Payment term deleted successfully',
      });
    } catch (error) {
      console.error('Error deleting payment term:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to delete payment term',
      });
    }
  }

  return res.status(405).json({ success: false, message: 'Method not allowed' });
}

