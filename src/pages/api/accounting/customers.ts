import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';
import pool from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      const { search, status } = req.query;

      let sql = `
        SELECT 
          c.*,
          cg.code as customer_group_code,
          cg.description as customer_group_description,
          pt.code as payment_term_code,
          pt.description as payment_term_description,
          coa.code as control_account_code,
          coa.name as control_account_name
        FROM customers c
        LEFT JOIN customer_groups cg ON c.customer_group_id = cg.id
        LEFT JOIN accounting_payment_terms pt ON c.payment_term_id = pt.id
        LEFT JOIN chart_of_accounts coa ON c.control_account_id = coa.id
        WHERE 1=1
      `;
      const params: any[] = [];

      if (search && typeof search === 'string') {
        sql += ' AND (c.name LIKE ? OR c.code LIKE ? OR c.registration_no LIKE ? OR c.tin LIKE ?)';
        const searchTerm = `%${search}%`;
        params.push(searchTerm, searchTerm, searchTerm, searchTerm);
      }

      if (status && typeof status === 'string' && status !== 'all') {
        sql += ' AND c.status = ?';
        params.push(status);
      }

      sql += ' ORDER BY c.created_at DESC';

      const customers = await query(sql, params);

      // Fetch addresses and contacts for each customer
      const customersWithDetails = await Promise.all(
        (customers as any[]).map(async (customer) => {
          const addresses = await query(
            'SELECT * FROM customer_addresses WHERE customer_id = ?',
            [customer.id]
          ) as any[];
          const contacts = await query(
            'SELECT * FROM customer_contacts WHERE customer_id = ?',
            [customer.id]
          ) as any[];
          return {
            ...customer,
            addresses: addresses || [],
            contacts: contacts || []
          };
        })
      );

      return res.status(200).json(customersWithDetails);
    } catch (error) {
      console.error('Error fetching customers:', error);
      return res.status(500).json({ error: 'Failed to fetch customers' });
    }
  }

  if (req.method === 'POST') {
    try {
      const {
        name,
        code,
        registration_no_type,
        registration_no,
        tin,
        gst_no,
        sst_no,
        sst_exempted_no,
        industry_code,
        description,
        default_currency,
        control_account_id,
        customer_group_id,
        payment_term_id,
        salesperson,
        credit_limit,
        is_inactive,
        suspended_reason,
        contact_name,
        phone_no_1,
        phone_no_2,
        fax_no,
        email,
        website,
        billing_address,
        delivery_address,
        contacts
      } = req.body;

      if (!name || !code || !default_currency || !control_account_id) {
        return res.status(400).json({ error: 'Name, code, default currency, and control account are required' });
      }

      // Start transaction
      const connection = await pool.getConnection();
      await connection.beginTransaction();

      try {
        // Insert customer
        const [customerResult]: any = await connection.query(
          `INSERT INTO customers (
            name, code, registration_no_type, registration_no, tin, gst_no, sst_no, 
            sst_exempted_no, industry_code, description, default_currency, control_account_id,
            customer_group_id, payment_term_id, salesperson, credit_limit, is_inactive, 
            suspended_reason, contact_name, phone_no_1, phone_no_2, fax_no, email, website, status
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active')`,
          [
            name, code, registration_no_type || null, registration_no || null, tin || null,
            gst_no || null, sst_no || null, sst_exempted_no || null, industry_code || null,
            description || null, default_currency, control_account_id,
            customer_group_id || null, payment_term_id || null, salesperson || null,
            credit_limit || 30000.00, is_inactive || false, suspended_reason || null,
            contact_name || null, phone_no_1 || null, phone_no_2 || null, fax_no || null,
            email || null, website || null
          ]
        );

        const customerId = customerResult.insertId;

        // Insert addresses
        if (billing_address) {
          await connection.query(
            `INSERT INTO customer_addresses (customer_id, address_type, address_line_1, address_line_2, city, state, postcode, country, is_default)
             VALUES (?, 'billing', ?, ?, ?, ?, ?, ?, ?)`,
            [
              customerId,
              billing_address.address_line_1 || null,
              billing_address.address_line_2 || null,
              billing_address.city || null,
              billing_address.state || null,
              billing_address.postcode || null,
              billing_address.country || null,
              billing_address.is_default || false
            ]
          );
        }

        if (delivery_address) {
          await connection.query(
            `INSERT INTO customer_addresses (customer_id, address_type, address_line_1, address_line_2, city, state, postcode, country, is_default)
             VALUES (?, 'delivery', ?, ?, ?, ?, ?, ?, ?)`,
            [
              customerId,
              delivery_address.address_line_1 || null,
              delivery_address.address_line_2 || null,
              delivery_address.city || null,
              delivery_address.state || null,
              delivery_address.postcode || null,
              delivery_address.country || null,
              delivery_address.is_default || false
            ]
          );
        }

        // Insert additional contacts
        if (contacts && Array.isArray(contacts)) {
          for (const contact of contacts) {
            if (contact.name) {
              await connection.query(
                `INSERT INTO customer_contacts (customer_id, name, phone_no, email, job_title)
                 VALUES (?, ?, ?, ?, ?)`,
                [
                  customerId,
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
          id: customerId,
          message: 'Customer created successfully'
        });
      } catch (error: any) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error: any) {
      console.error('Error creating customer:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Customer code already exists' });
      }
      return res.status(500).json({ error: 'Failed to create customer' });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        id,
        name,
        code,
        registration_no_type,
        registration_no,
        tin,
        gst_no,
        sst_no,
        sst_exempted_no,
        industry_code,
        description,
        default_currency,
        control_account_id,
        customer_group_id,
        payment_term_id,
        salesperson,
        credit_limit,
        is_inactive,
        suspended_reason,
        contact_name,
        phone_no_1,
        phone_no_2,
        fax_no,
        email,
        website,
        billing_address,
        delivery_address,
        contacts
      } = req.body;

      if (!id || !name || !code || !default_currency || !control_account_id) {
        return res.status(400).json({ error: 'ID, name, code, default currency, and control account are required' });
      }

      // Start transaction
      const connection = await pool.getConnection();
      await connection.beginTransaction();

      try {
        // Update customer
        await connection.query(
          `UPDATE customers SET
            name = ?, code = ?, registration_no_type = ?, registration_no = ?, tin = ?, 
            gst_no = ?, sst_no = ?, sst_exempted_no = ?, industry_code = ?, description = ?,
            default_currency = ?, control_account_id = ?, customer_group_id = ?, payment_term_id = ?,
            salesperson = ?, credit_limit = ?, is_inactive = ?, suspended_reason = ?,
            contact_name = ?, phone_no_1 = ?, phone_no_2 = ?, fax_no = ?, email = ?, website = ?
          WHERE id = ?`,
          [
            name, code, registration_no_type || null, registration_no || null, tin || null,
            gst_no || null, sst_no || null, sst_exempted_no || null, industry_code || null,
            description || null, default_currency, control_account_id,
            customer_group_id || null, payment_term_id || null, salesperson || null,
            credit_limit || 30000.00, is_inactive || false, suspended_reason || null,
            contact_name || null, phone_no_1 || null, phone_no_2 || null, fax_no || null,
            email || null, website || null, id
          ]
        );

        // Delete existing addresses and contacts
        await connection.query('DELETE FROM customer_addresses WHERE customer_id = ?', [id]);
        await connection.query('DELETE FROM customer_contacts WHERE customer_id = ?', [id]);

        // Insert updated addresses
        if (billing_address) {
          await connection.query(
            `INSERT INTO customer_addresses (customer_id, address_type, address_line_1, address_line_2, city, state, postcode, country, is_default)
             VALUES (?, 'billing', ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              billing_address.address_line_1 || null,
              billing_address.address_line_2 || null,
              billing_address.city || null,
              billing_address.state || null,
              billing_address.postcode || null,
              billing_address.country || null,
              billing_address.is_default || false
            ]
          );
        }

        if (delivery_address) {
          await connection.query(
            `INSERT INTO customer_addresses (customer_id, address_type, address_line_1, address_line_2, city, state, postcode, country, is_default)
             VALUES (?, 'delivery', ?, ?, ?, ?, ?, ?, ?)`,
            [
              id,
              delivery_address.address_line_1 || null,
              delivery_address.address_line_2 || null,
              delivery_address.city || null,
              delivery_address.state || null,
              delivery_address.postcode || null,
              delivery_address.country || null,
              delivery_address.is_default || false
            ]
          );
        }

        // Insert updated contacts
        if (contacts && Array.isArray(contacts)) {
          for (const contact of contacts) {
            if (contact.name) {
              await connection.query(
                `INSERT INTO customer_contacts (customer_id, name, phone_no, email, job_title)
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

        return res.status(200).json({ message: 'Customer updated successfully' });
      } catch (error: any) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error: any) {
      console.error('Error updating customer:', error);
      if (error.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'Customer code already exists' });
      }
      return res.status(500).json({ error: 'Failed to update customer' });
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
        await connection.query('DELETE FROM customer_addresses WHERE customer_id = ?', [id]);
        await connection.query('DELETE FROM customer_contacts WHERE customer_id = ?', [id]);
        await connection.query('DELETE FROM customers WHERE id = ?', [id]);

        await connection.commit();

        return res.status(200).json({ message: 'Customer deleted successfully' });
      } catch (error: any) {
        await connection.rollback();
        throw error;
      } finally {
        connection.release();
      }
    } catch (error) {
      console.error('Error deleting customer:', error);
      return res.status(500).json({ error: 'Failed to delete customer' });
    }
  }

  return res.status(405).json({ error: 'Method not allowed' });
}

