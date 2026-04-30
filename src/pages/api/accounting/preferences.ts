import type { NextApiRequest, NextApiResponse } from 'next';
import { query } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method === 'GET') {
    try {
      // Fetch preferences (singleton - only 1 row)
      const preferences: any = await query(`
        SELECT * FROM accounting_preferences
        LIMIT 1
      `);

      if (preferences.length === 0) {
        // If no preferences exist, create default
        await query(`
          INSERT INTO accounting_preferences (
            base_currency,
            date_format,
            financial_year_end,
            credit_limit,
            mixed_supplies
          ) VALUES (?, ?, ?, ?, ?)
        `, ['MYR', 'DD/MM/YYYY', 'December', 30000.00, false]);

        const newPreferences: any = await query(`
          SELECT * FROM accounting_preferences LIMIT 1
        `);

        return res.status(200).json({
          success: true,
          preferences: newPreferences[0],
        });
      }

      return res.status(200).json({
        success: true,
        preferences: preferences[0],
      });
    } catch (error) {
      console.error('Error fetching preferences:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to fetch preferences',
      });
    }
  }

  if (req.method === 'PUT') {
    try {
      const {
        // Account Defaults
        receivable_account_id,
        payable_account_id,
        forex_gain_account_id,
        forex_loss_account_id,
        
        // Inventory Defaults
        sales_account_id,
        cash_sales_account_id,
        sales_return_account_id,
        purchase_account_id,
        purchase_return_account_id,
        default_uom_id,
        
        // Financial Settings
        base_currency,
        date_format,
        financial_year_end,
        lock_date,
        credit_limit,
        
        // Tax Settings
        mixed_supplies,
        reverse_charge_purchase_tax_id,
        reverse_charge_supply_tax_id,
        import_goods_purchase_tax_id,
        gift_rule_supply_tax_id,
        gift_rule_expenses_account_id,
        ar_bad_debt_relief_tax_id,
        ar_bad_debt_recovered_tax_id,
        ar_bad_debt_liability_account_id,
        ap_bad_debt_relief_tax_id,
        ap_bad_debt_recovered_tax_id,
        ap_bad_debt_claimable_account_id,
      } = req.body;

      // Check if preferences exist
      const existing: any = await query('SELECT id FROM accounting_preferences LIMIT 1');

      if (existing.length === 0) {
        // Insert new preferences
        await query(
          `INSERT INTO accounting_preferences (
            receivable_account_id, payable_account_id, forex_gain_account_id, forex_loss_account_id,
            sales_account_id, cash_sales_account_id, sales_return_account_id, purchase_account_id, purchase_return_account_id, default_uom_id,
            base_currency, date_format, financial_year_end, lock_date, credit_limit,
            mixed_supplies, reverse_charge_purchase_tax_id, reverse_charge_supply_tax_id, import_goods_purchase_tax_id,
            gift_rule_supply_tax_id, gift_rule_expenses_account_id,
            ar_bad_debt_relief_tax_id, ar_bad_debt_recovered_tax_id, ar_bad_debt_liability_account_id,
            ap_bad_debt_relief_tax_id, ap_bad_debt_recovered_tax_id, ap_bad_debt_claimable_account_id
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            receivable_account_id || null, payable_account_id || null, forex_gain_account_id || null, forex_loss_account_id || null,
            sales_account_id || null, cash_sales_account_id || null, sales_return_account_id || null, purchase_account_id || null, purchase_return_account_id || null, default_uom_id || null,
            base_currency || 'MYR', date_format || 'DD/MM/YYYY', financial_year_end || 'December', lock_date || null, credit_limit || 30000.00,
            mixed_supplies || false, reverse_charge_purchase_tax_id || null, reverse_charge_supply_tax_id || null, import_goods_purchase_tax_id || null,
            gift_rule_supply_tax_id || null, gift_rule_expenses_account_id || null,
            ar_bad_debt_relief_tax_id || null, ar_bad_debt_recovered_tax_id || null, ar_bad_debt_liability_account_id || null,
            ap_bad_debt_relief_tax_id || null, ap_bad_debt_recovered_tax_id || null, ap_bad_debt_claimable_account_id || null,
          ]
        );
      } else {
        // Update existing preferences
        await query(
          `UPDATE accounting_preferences SET
            receivable_account_id = ?, payable_account_id = ?, forex_gain_account_id = ?, forex_loss_account_id = ?,
            sales_account_id = ?, cash_sales_account_id = ?, sales_return_account_id = ?, purchase_account_id = ?, purchase_return_account_id = ?, default_uom_id = ?,
            base_currency = ?, date_format = ?, financial_year_end = ?, lock_date = ?, credit_limit = ?,
            mixed_supplies = ?, reverse_charge_purchase_tax_id = ?, reverse_charge_supply_tax_id = ?, import_goods_purchase_tax_id = ?,
            gift_rule_supply_tax_id = ?, gift_rule_expenses_account_id = ?,
            ar_bad_debt_relief_tax_id = ?, ar_bad_debt_recovered_tax_id = ?, ar_bad_debt_liability_account_id = ?,
            ap_bad_debt_relief_tax_id = ?, ap_bad_debt_recovered_tax_id = ?, ap_bad_debt_claimable_account_id = ?
          WHERE id = ?`,
          [
            receivable_account_id || null, payable_account_id || null, forex_gain_account_id || null, forex_loss_account_id || null,
            sales_account_id || null, cash_sales_account_id || null, sales_return_account_id || null, purchase_account_id || null, purchase_return_account_id || null, default_uom_id || null,
            base_currency || 'MYR', date_format || 'DD/MM/YYYY', financial_year_end || 'December', lock_date || null, credit_limit || 30000.00,
            mixed_supplies || false, reverse_charge_purchase_tax_id || null, reverse_charge_supply_tax_id || null, import_goods_purchase_tax_id || null,
            gift_rule_supply_tax_id || null, gift_rule_expenses_account_id || null,
            ar_bad_debt_relief_tax_id || null, ar_bad_debt_recovered_tax_id || null, ar_bad_debt_liability_account_id || null,
            ap_bad_debt_relief_tax_id || null, ap_bad_debt_recovered_tax_id || null, ap_bad_debt_claimable_account_id || null,
            existing[0].id,
          ]
        );
      }

      // Fetch updated preferences
      const updated: any = await query('SELECT * FROM accounting_preferences LIMIT 1');

      return res.status(200).json({
        success: true,
        message: 'Preferences updated successfully',
        preferences: updated[0],
      });
    } catch (error) {
      console.error('Error updating preferences:', error);
      return res.status(500).json({
        success: false,
        message: 'Failed to update preferences',
      });
    }
  }

  return res.status(405).json({
    success: false,
    message: 'Method not allowed',
  });
}

