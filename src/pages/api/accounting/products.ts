import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { search, category, active } = req.query;

      let sql = `
        SELECT
          p.*,
          u.name as uom_name,
          bu.name as base_uom_name,
          sg.code as stock_group_code,
          sg.name as stock_group_name,
          c.code as classification_code_name,
          c.name as classification_name,
          st.tax_code as supply_tax_code,
          st.description as supply_tax_name,
          st.rate as supply_tax_rate,
          pt.tax_code as purchase_tax_code,
          pt.description as purchase_tax_name,
          pt.rate as purchase_tax_rate,
          t.tax_code,
          t.description as tax_name,
          t.rate as tax_rate,
          ra.code as revenue_account_code,
          ra.name as revenue_account_name
        FROM products p
        LEFT JOIN accounting_uom u ON p.uom_id = u.id
        LEFT JOIN accounting_uom bu ON p.base_uom_id = bu.id
        LEFT JOIN stock_groups sg ON p.stock_group_id = sg.id
        LEFT JOIN classifications c ON p.classification_id = c.id
        LEFT JOIN accounting_tax st ON p.supply_tax_id = st.id
        LEFT JOIN accounting_tax pt ON p.purchase_tax_id = pt.id
        LEFT JOIN accounting_tax t ON p.tax_code_id = t.id
        LEFT JOIN chart_of_accounts ra ON p.revenue_account_id = ra.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search && typeof search === 'string') {
        sql += ' AND (p.code LIKE ? OR p.name LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm);
      }

      if (category && typeof category === 'string') {
        sql += ' AND p.category = ?';
        params.push(category);
      }

      if (active && typeof active === 'string' && active !== 'all') {
        sql += ' AND p.is_active = ?';
        params.push(active === 'true' ? 1 : 0);
      }

      sql += ' ORDER BY p.code ASC';

      const products = await query(sql, params);
      return res.status(200).json(products);
    } catch (error: any) {
      console.error('Get Products Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        code, name, description, category, subcategory, classification_code,
        stock_group_id, classification_id, uom_id, uom_name, base_uom_id,
        unit_price, selling_price, purchase_price, standard_cost, cost_price,
        supply_tax_id, purchase_tax_id, tax_code_id, is_taxable,
        stock_control, costing_method, contain_serial_no,
        revenue_account_id, expense_account_id, track_inventory, current_stock,
        reorder_level, is_active, created_by
      } = req.body;

      if (!code || !name) {
        return res.status(400).json({ error: 'Code and Name are required' });
      }

      const existing = await query('SELECT id FROM products WHERE code = ?', [code]) as any[];
      if (existing.length > 0) {
        return res.status(400).json({ error: 'Product code already exists' });
      }

      const result = await query(
        `INSERT INTO products (
          code, name, description, category, subcategory, classification_code,
          stock_group_id, classification_id, uom_id, uom_name, base_uom_id,
          unit_price, selling_price, purchase_price, standard_cost, cost_price,
          supply_tax_id, purchase_tax_id, tax_code_id, is_taxable,
          stock_control, costing_method, contain_serial_no,
          revenue_account_id, expense_account_id, track_inventory, current_stock,
          reorder_level, is_active, created_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          code, name, description, category, subcategory, classification_code,
          stock_group_id, classification_id, uom_id, uom_name, base_uom_id,
          unit_price || 0, selling_price || 0, purchase_price || 0, standard_cost || 0, cost_price || 0,
          supply_tax_id, purchase_tax_id, tax_code_id, is_taxable !== false ? 1 : 0,
          stock_control ? 1 : 0, costing_method || 'Fixed Cost', contain_serial_no ? 1 : 0,
          revenue_account_id, expense_account_id, track_inventory ? 1 : 0, current_stock || 0,
          reorder_level || 0, is_active !== false ? 1 : 0, created_by
        ]
      ) as any;

      const products = await query('SELECT * FROM products WHERE id = ?', [result.insertId]) as any[];
      return res.status(201).json(products[0]);
    } catch (error: any) {
      console.error('Create Product Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'PUT') {
    try {
      const { id } = req.query;
      const {
        code, name, description, category, subcategory, classification_code,
        stock_group_id, classification_id, uom_id, uom_name, base_uom_id,
        unit_price, selling_price, purchase_price, standard_cost, cost_price,
        supply_tax_id, purchase_tax_id, tax_code_id, is_taxable,
        stock_control, costing_method, contain_serial_no,
        revenue_account_id, expense_account_id, track_inventory, current_stock,
        reorder_level, is_active
      } = req.body;

      if (!id) {
        return res.status(400).json({ error: 'Product ID is required' });
      }

      const existing = await query('SELECT id FROM products WHERE id = ?', [id]) as any[];
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }

      if (code) {
        const duplicate = await query('SELECT id FROM products WHERE code = ? AND id != ?', [code, id]) as any[];
        if (duplicate.length > 0) {
          return res.status(400).json({ error: 'Product code already exists' });
        }
      }

      await query(
        `UPDATE products SET
          code = COALESCE(?, code), name = COALESCE(?, name), description = ?,
          category = ?, subcategory = ?, classification_code = ?,
          stock_group_id = ?, classification_id = ?,
          uom_id = ?, uom_name = ?, base_uom_id = ?,
          unit_price = COALESCE(?, unit_price), selling_price = COALESCE(?, selling_price),
          purchase_price = COALESCE(?, purchase_price), standard_cost = COALESCE(?, standard_cost),
          cost_price = COALESCE(?, cost_price),
          supply_tax_id = ?, purchase_tax_id = ?, tax_code_id = ?, is_taxable = COALESCE(?, is_taxable),
          stock_control = COALESCE(?, stock_control), costing_method = COALESCE(?, costing_method),
          contain_serial_no = COALESCE(?, contain_serial_no),
          revenue_account_id = ?, expense_account_id = ?,
          track_inventory = COALESCE(?, track_inventory), current_stock = COALESCE(?, current_stock),
          reorder_level = COALESCE(?, reorder_level), is_active = COALESCE(?, is_active)
        WHERE id = ?`,
        [
          code, name, description, category, subcategory, classification_code,
          stock_group_id, classification_id,
          uom_id, uom_name, base_uom_id,
          unit_price, selling_price, purchase_price, standard_cost, cost_price,
          supply_tax_id, purchase_tax_id, tax_code_id, is_taxable ? 1 : 0,
          stock_control ? 1 : 0, costing_method, contain_serial_no ? 1 : 0,
          revenue_account_id, expense_account_id, track_inventory ? 1 : 0, current_stock,
          reorder_level, is_active ? 1 : 0, id
        ]
      );

      const products = await query('SELECT * FROM products WHERE id = ?', [id]) as any[];
      return res.status(200).json(products[0]);
    } catch (error: any) {
      console.error('Update Product Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.query;
      if (!id) {
        return res.status(400).json({ error: 'Product ID is required' });
      }

      const existing = await query('SELECT id FROM products WHERE id = ?', [id]) as any[];
      if (existing.length === 0) {
        return res.status(404).json({ error: 'Product not found' });
      }

      await query('DELETE FROM products WHERE id = ?', [id]);
      return res.status(200).json({ message: 'Product deleted successfully' });
    } catch (error: any) {
      console.error('Delete Product Error:', error);
      return res.status(500).json({ error: error.message });
    }
  }

  res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
  return res.status(405).json({ error: `Method ${req.method} Not Allowed` });
}

