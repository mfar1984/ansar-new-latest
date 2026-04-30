import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';
import pool from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { search, status } = req.query;

      let sql = `
        SELECT 
          s.*,
          sg.code as supplier_group_code,
          sg.description as supplier_group_description,
          pt.code as payment_term_code,
          pt.description as payment_term_description,
          coa.code as control_account_code,
          coa.name as control_account_name
        FROM suppliers s
        LEFT JOIN supplier_groups sg ON s.supplier_group_id = sg.id
        LEFT JOIN accounting_payment_terms pt ON s.payment_term_id = pt.id
        LEFT JOIN chart_of_accounts coa ON s.control_account_id = coa.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search && typeof search === 'string') {
        sql += ' AND (s.name LIKE ? OR s.code LIKE ? OR s.registration_no LIKE ? OR s.tin LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }

      if (status && typeof status === 'string' && status !== 'all') {
        if (status === 'active') {
          sql += ' AND s.is_inactive = 0 AND s.is_suspended = 0';
        } else if (status === 'inactive') {
          sql += ' AND (s.is_inactive = 1 OR s.is_suspended = 1)';
        }
      }

      sql += ' ORDER BY s.created_at DESC';

      const suppliers = await query(sql, params);

      // Fetch contacts for each supplier and compute status
      const suppliersWithDetails = await Promise.all(
        (suppliers as any[]).map(async (supplier) => {
          const contacts = await query(
            'SELECT * FROM supplier_contacts WHERE supplier_id = ?',
            [supplier.id]
          ) as any[];

          // Compute status based on is_inactive and is_suspended
          const status = (supplier.is_inactive || supplier.is_suspended) ? 'inactive' : 'active';

          return {
            ...supplier,
            status,
            contacts: contacts || []
          };
        })
      );

      return res.status(200).json(suppliersWithDetails);
    } catch (error) {
      console.error('Error fetching suppliers:', error);
      return res.status(500).json({ error: 'Failed to fetch suppliers' });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        name,
        code,
        registration_type,
        registration_no,
        tin,
        gst_no,
        sst_no,
        sst_exempted_no,
        industry_code,
        description,
        default_currency,
        control_account_id,
        supplier_group_id,
        payment_term_id,
        credit_limit,
        is_inactive,
        is_suspended,
        contact_name,
        phone_1,
        phone_2,
        fax_no,
        email,
        website,
        billing_address,
        billing_address_line_1,
        billing_address_line_2,
        billing_city,
        billing_state_id,
        billing_postcode,
        billing_country_id,
        billing_is_default,
        delivery_address,
        delivery_address_line_1,
        delivery_address_line_2,
        delivery_city,
        delivery_state_id,
        delivery_postcode,
        delivery_country_id,
        delivery_is_default,
        contacts
      } = req.body;

      if (!name || !code || !default_currency || !control_account_id) {
        return res.status(400).json({ error: 'Name, code, default currency, and control account are required' });
      }

      // Check for duplicate code
      const existing = await query('SELECT id FROM suppliers WHERE code = ?', [code]) as any[];
      if (existing.length > 0) {
        return res.status(409).json({ error: 'Supplier code already exists' });
      }

      // Start transaction
      const connection = await pool.getConnection();
      await connection.beginTransaction();

      try {
        // Insert supplier
        const [supplierResult]: any = await connection.query(
          `INSERT INTO suppliers (
            name, code, registration_type, registration_no, tin, gst_no, sst_no,
            sst_exempted_no, industry_code, description, default_currency, control_account_id,
            supplier_group_id, payment_term_id, credit_limit, is_inactive, is_suspended,
            contact_name, phone_1, phone_2, fax_no, email, website,
            billing_address, billing_address_line_1, billing_address_line_2, billing_city, billing_state_id, billing_postcode, billing_country_id, billing_is_default,
            delivery_address, delivery_address_line_1, delivery_address_line_2, delivery_city, delivery_state_id, delivery_postcode, delivery_country_id, delivery_is_default
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            name, code, registration_type || 'BRN', registration_no || null, tin || null,
            gst_no || null, sst_no || null, sst_exempted_no || null, industry_code || null,
            description || null, default_currency, control_account_id,
            supplier_group_id || null, payment_term_id || null,
            credit_limit || 30000.00, is_inactive || false, is_suspended || false,
            contact_name || null, phone_1 || null, phone_2 || null, fax_no || null,
            email || null, website || null,
            billing_address || null, billing_address_line_1 || null, billing_address_line_2 || null,
            billing_city || null, billing_state_id || null,
            billing_postcode || null, billing_country_id || null, billing_is_default !== false,
            delivery_address || null, delivery_address_line_1 || null, delivery_address_line_2 || null,
            delivery_city || null, delivery_state_id || null,
            delivery_postcode || null, delivery_country_id || null, delivery_is_default || false
          ]
        );

        const supplierId = supplierResult.insertId;

        // Insert additional contacts
        if (contacts && Array.isArray(contacts)) {
          for (const contact of contacts) {
            if (contact.name) {
              await connection.query(
                `INSERT INTO supplier_contacts (supplier_id, name, phone_no, email, job_title)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                  supplierId,
                  contact.name,
                  contact.phone_no || null,
                  contact.email || null,
                  contact.job_title || null
                ]
              );
            }
          }
        }

        await connection.commit();

        return res.status(201).json({
          id: supplierId,
          message: 'Supplier created successfully'
        });
      } catch (error: any) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error: any) {
      console.error('Error creating supplier:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Supplier code already exists' });
      }
      return res.status(500).json({ error: 'Failed to create supplier' });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        name,
        code,
        registration_type,
        registration_no,
        tin,
        gst_no,
        sst_no,
        sst_exempted_no,
        industry_code,
        description,
        default_currency,
        control_account_id,
        supplier_group_id,
        payment_term_id,
        credit_limit,
        is_inactive,
        is_suspended,
        contact_name,
        phone_1,
        phone_2,
        fax_no,
        email,
        website,
        billing_address,
        billing_address_line_1,
        billing_address_line_2,
        billing_city,
        billing_state_id,
        billing_postcode,
        billing_country_id,
        billing_is_default,
        delivery_address,
        delivery_address_line_1,
        delivery_address_line_2,
        delivery_city,
        delivery_state_id,
        delivery_postcode,
        delivery_country_id,
        delivery_is_default,
        contacts
      } = req.body;

      if (!id || !name || !code || !default_currency || !control_account_id) {
        return res.status(400).json({ error: 'ID, name, code, default currency, and control account are required' });
      }

      // Check for duplicate code (excluding current record)
      const existing = await query('SELECT id FROM suppliers WHERE code = ? AND id != ?', [code, id]) as any[];
      if (existing.length > 0) {
        return res.status(409).json({ error: 'Supplier code already exists' });
      }

      // Start transaction
      const connection = await pool.getConnection();
      await connection.beginTransaction();

      try {
        // Update supplier
        await connection.query(
          `UPDATE suppliers SET
            name = ?, code = ?, registration_type = ?, registration_no = ?, tin = ?,
            gst_no = ?, sst_no = ?, sst_exempted_no = ?, industry_code = ?, description = ?,
            default_currency = ?, control_account_id = ?, supplier_group_id = ?, payment_term_id = ?,
            credit_limit = ?, is_inactive = ?, is_suspended = ?,
            contact_name = ?, phone_1 = ?, phone_2 = ?, fax_no = ?, email = ?, website = ?,
            billing_address = ?, billing_address_line_1 = ?, billing_address_line_2 = ?, billing_city = ?, billing_state_id = ?, billing_postcode = ?, billing_country_id = ?, billing_is_default = ?,
            delivery_address = ?, delivery_address_line_1 = ?, delivery_address_line_2 = ?, delivery_city = ?, delivery_state_id = ?, delivery_postcode = ?, delivery_country_id = ?, delivery_is_default = ?
          WHERE id = ?`,
          [
            name, code, registration_type || 'BRN', registration_no || null, tin || null,
            gst_no || null, sst_no || null, sst_exempted_no || null, industry_code || null,
            description || null, default_currency, control_account_id,
            supplier_group_id || null, payment_term_id || null,
            credit_limit || 30000.00, is_inactive || false, is_suspended || false,
            contact_name || null, phone_1 || null, phone_2 || null, fax_no || null,
            email || null, website || null,
            billing_address || null, billing_address_line_1 || null, billing_address_line_2 || null,
            billing_city || null, billing_state_id || null,
            billing_postcode || null, billing_country_id || null, billing_is_default !== false,
            delivery_address || null, delivery_address_line_1 || null, delivery_address_line_2 || null,
            delivery_city || null, delivery_state_id || null,
            delivery_postcode || null, delivery_country_id || null, delivery_is_default || false,
            id
          ]
        );

        // Delete existing contacts
        await connection.query('DELETE FROM supplier_contacts WHERE supplier_id = ?', [id]);

        // Insert updated contacts
        if (contacts && Array.isArray(contacts)) {
          for (const contact of contacts) {
            if (contact.name) {
              await connection.query(
                `INSERT INTO supplier_contacts (supplier_id, name, phone_no, email, job_title)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                  id,
                  contact.name,
                  contact.phone_no || null,
                  contact.email || null,
                  contact.job_title || null
                ]
              );
            }
          }
        }

        await connection.commit();

        return res.status(200).json({ message: 'Supplier updated successfully' });
      } catch (error: any) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error: any) {
      console.error('Error updating supplier:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Supplier code already exists' });
      }
      return res.status(500).json({ error: 'Failed to update supplier' });
    }
  }

  if (req.method === 'DELETE') {
    try {
      const { id } = req.body;

      if (!id) {
        return res.status(400).json({ error: 'ID is required' });
      }

      // Start transaction
      const connection = await pool.getConnection();
      await connection.beginTransaction();

      try {
        // Delete related records first
        await connection.query('DELETE FROM supplier_contacts WHERE supplier_id = ?', [id]);
        await connection.query('DELETE FROM suppliers WHERE id = ?', [id]);

        await connection.commit();

        return res.status(200).json({ message: 'Supplier deleted successfully' });
      } catch (error: any) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Error deleting supplier:', error);
      return res.status(500).json({ error: 'Failed to delete supplier' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

