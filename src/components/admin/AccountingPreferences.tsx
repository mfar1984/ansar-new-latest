"use client";

import React, { useState, useEffect } from 'react';

interface ChartOfAccount {
  id: number;
  code: string;
  name: string;
  account_type: string;
  status: string;
}

interface Tax {
  id: number;
  tax_code: string;
  tax_type: string;
  description: string;
  rate: number;
  status: string;
}

interface UOM {
  id: number;
  code: string;
  name: string;
  status: string;
}

interface Preferences {
  id?: number;
  // Account Defaults
  receivable_account_id: number | null;
  payable_account_id: number | null;
  forex_gain_account_id: number | null;
  forex_loss_account_id: number | null;
  // Inventory Defaults
  sales_account_id: number | null;
  cash_sales_account_id: number | null;
  sales_return_account_id: number | null;
  purchase_account_id: number | null;
  purchase_return_account_id: number | null;
  default_uom_id: number | null;
  // Financial Settings
  base_currency: string;
  date_format: string;
  financial_year_end: string;
  lock_date: string | null;
  credit_limit: number;
  // Tax Settings
  mixed_supplies: boolean;
  reverse_charge_purchase_tax_id: number | null;
  reverse_charge_supply_tax_id: number | null;
  import_goods_purchase_tax_id: number | null;
  gift_rule_supply_tax_id: number | null;
  gift_rule_expenses_account_id: number | null;
  ar_bad_debt_relief_tax_id: number | null;
  ar_bad_debt_recovered_tax_id: number | null;
  ar_bad_debt_liability_account_id: number | null;
  ap_bad_debt_relief_tax_id: number | null;
  ap_bad_debt_recovered_tax_id: number | null;
  ap_bad_debt_claimable_account_id: number | null;
}

const CURRENCIES = ['MYR', 'USD', 'SGD', 'EUR', 'GBP'];
const DATE_FORMATS = ['DD/MM/YYYY', 'MM/DD/YYYY', 'YYYY-MM-DD'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export default function AccountingPreferences() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);
  
  const [formData, setFormData] = useState<Preferences>({
    receivable_account_id: null,
    payable_account_id: null,
    forex_gain_account_id: null,
    forex_loss_account_id: null,
    sales_account_id: null,
    cash_sales_account_id: null,
    sales_return_account_id: null,
    purchase_account_id: null,
    purchase_return_account_id: null,
    default_uom_id: null,
    base_currency: 'MYR',
    date_format: 'DD/MM/YYYY',
    financial_year_end: 'December',
    lock_date: null,
    credit_limit: 30000,
    mixed_supplies: false,
    reverse_charge_purchase_tax_id: null,
    reverse_charge_supply_tax_id: null,
    import_goods_purchase_tax_id: null,
    gift_rule_supply_tax_id: null,
    gift_rule_expenses_account_id: null,
    ar_bad_debt_relief_tax_id: null,
    ar_bad_debt_recovered_tax_id: null,
    ar_bad_debt_liability_account_id: null,
    ap_bad_debt_relief_tax_id: null,
    ap_bad_debt_recovered_tax_id: null,
    ap_bad_debt_claimable_account_id: null,
  });

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      setLoading(true);
      
      // Fetch all data in parallel
      const [prefsRes, accountsRes, taxesRes, uomsRes] = await Promise.all([
        fetch('/api/accounting/preferences'),
        fetch('/api/accounting/chart-of-accounts'),
        fetch('/api/accounting/tax'),
        fetch('/api/accounting/uom'),
      ]);

      const prefsData = await prefsRes.json();
      const accountsData = await accountsRes.json();
      const taxesData = await taxesRes.json();
      const uomsData = await uomsRes.json();

      if (accountsData.success) {
        setAccounts(accountsData.accounts.filter((a: ChartOfAccount) => a.status === 'active'));
      }

      if (taxesData.success) {
        setTaxes(taxesData.taxes.filter((t: Tax) => t.status === 'active'));
      }

      if (uomsData.success) {
        setUoms(uomsData.uoms.filter((u: UOM) => u.status === 'active'));
      }

      if (prefsData.success && prefsData.preferences) {
        setFormData({
          ...formData,
          ...prefsData.preferences,
        });
      }
    } catch (error) {
      console.error('Error fetching data:', error);
      alert('Error loading preferences');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    try {
      setSaving(true);
      
      const response = await fetch('/api/accounting/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });

      const data = await response.json();

      if (data.success) {
        alert('Preferences saved successfully!');
      } else {
        alert(data.message || 'Failed to save preferences');
      }
    } catch (error) {
      console.error('Error saving preferences:', error);
      alert('Error saving preferences');
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (field: keyof Preferences, value: any) => {
    setFormData(prev => ({
      ...prev,
      [field]: value === '' ? null : value,
    }));
  };

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "50vh" }}>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading preferences...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: 'Poppins, sans-serif' }}>
      {/* Page Header */}
      <div className="mb-4">
        <h1 style={{ fontSize: '18px', fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>
          Accounting Preferences
        </h1>
        <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
          Configure default accounts, inventory settings, and tax preferences
        </p>
      </div>

      <form onSubmit={handleSubmit}>
        {/* Account Defaults Section */}
        <fieldset className="mb-4" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', padding: '24px' }}>
          <legend style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937', marginBottom: '16px', width: 'auto', padding: '0 8px' }}>
            Account Defaults
          </legend>
          
          <div className="row g-3">
            {/* Receivable Account */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Receivable Account <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.receivable_account_id || ''}
                onChange={(e) => handleChange('receivable_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default control account for Customers</small>
            </div>

            {/* Payable Account */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Payable Account <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.payable_account_id || ''}
                onChange={(e) => handleChange('payable_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default control account for Suppliers</small>
            </div>

            {/* Realised Forex Gain */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Realised Forex Gain <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.forex_gain_account_id || ''}
                onChange={(e) => handleChange('forex_gain_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Any realised Forex Gain will be posted to this account</small>
            </div>

            {/* Realised Forex Loss */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Realised Forex Loss <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.forex_loss_account_id || ''}
                onChange={(e) => handleChange('forex_loss_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Any realised Forex Loss will be posted to this account</small>
            </div>
          </div>
        </fieldset>

        {/* Inventory Defaults Section */}
        <fieldset className="mb-4" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', padding: '24px' }}>
          <legend style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937', marginBottom: '16px', width: 'auto', padding: '0 8px' }}>
            Inventory Defaults
          </legend>

          <div className="row g-3">
            {/* Sales Account */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Sales Account <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.sales_account_id || ''}
                onChange={(e) => handleChange('sales_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default Sales account for Item/Service</small>
            </div>

            {/* Cash Sales Account */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Cash Sales Account <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.cash_sales_account_id || ''}
                onChange={(e) => handleChange('cash_sales_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default Cash Sales account for Item/Service</small>
            </div>

            {/* Sales Return Account */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Sales Return Account <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.sales_return_account_id || ''}
                onChange={(e) => handleChange('sales_return_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default Sales Return account for Item/Service</small>
            </div>

            {/* Purchase Account */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Purchase Account <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.purchase_account_id || ''}
                onChange={(e) => handleChange('purchase_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default Purchase account for Item/Service</small>
            </div>

            {/* Purchase Return Account */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Purchase Return Account <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.purchase_return_account_id || ''}
                onChange={(e) => handleChange('purchase_return_account_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select Account</option>
                {accounts.map(acc => (
                  <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default Purchase Return account for Item/Service</small>
            </div>

            {/* Units of Measurement */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Units of Measurement
              </label>
              <select
                className="form-select"
                value={formData.default_uom_id || ''}
                onChange={(e) => handleChange('default_uom_id', e.target.value ? parseInt(e.target.value) : null)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                <option value="">Select UOM</option>
                {uoms.map(uom => (
                  <option key={uom.id} value={uom.id}>{uom.code} - {uom.name}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default Units of Measurement</small>
            </div>
          </div>
        </fieldset>

        {/* Financial Settings Section */}
        <fieldset className="mb-4" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', padding: '24px' }}>
          <legend style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937', marginBottom: '16px', width: 'auto', padding: '0 8px' }}>
            Financial Settings
          </legend>

          <div className="row g-3">
            {/* Base Currency */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Base Currency <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.base_currency}
                onChange={(e) => handleChange('base_currency', e.target.value)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                {CURRENCIES.map(curr => (
                  <option key={curr} value={curr}>{curr}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Base currency used in the company&apos;s financials. Base currency cannot be changed, once you record any transaction</small>
            </div>

            {/* Date Format */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Date Format <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.date_format}
                onChange={(e) => handleChange('date_format', e.target.value)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                {DATE_FORMATS.map(format => (
                  <option key={format} value={format}>{format}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Determine how dates will be shown/entered in the screen</small>
            </div>

            {/* Financial Year End */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Financial Year End <span className="text-danger">*</span>
              </label>
              <select
                className="form-select"
                value={formData.financial_year_end}
                onChange={(e) => handleChange('financial_year_end', e.target.value)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              >
                {MONTHS.map(month => (
                  <option key={month} value={month}>{month}</option>
                ))}
              </select>
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Set the closing month of every financial year. We will always pick the last day of the specified month as the Financial Year End Date</small>
            </div>

            {/* Lock Date */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Lock Date
              </label>
              <input
                type="date"
                className="form-control"
                value={formData.lock_date || ''}
                onChange={(e) => handleChange('lock_date', e.target.value)}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
              />
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Once you set the Transaction Lock date, all transactions before or on the specified date cannot be created, edited or deleted. Suitable for an Accountant to prevent further modification or adjustment for periods which were audited</small>
            </div>

            {/* Credit Limit */}
            <div className="col-md-6">
              <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                Credit Limit
              </label>
              <input
                type="number"
                className="form-control"
                value={formData.credit_limit}
                onChange={(e) => handleChange('credit_limit', parseFloat(e.target.value))}
                style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                step="0.01"
              />
              <small style={{ fontSize: '11px', color: '#6b7280' }}>Default credit limit when creating new customers and suppliers</small>
            </div>
          </div>
        </fieldset>

        {/* Tax Settings Section */}
        <fieldset className="mb-4" style={{ border: '1px solid #e5e7eb', borderRadius: '8px', padding: '24px' }}>
          <legend style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937', marginBottom: '16px', width: 'auto', padding: '0 8px' }}>
            Tax Settings
          </legend>

          {/* Mixed Supplies */}
          <div className="mb-4">
            <div className="form-check">
              <input
                className="form-check-input"
                type="checkbox"
                id="mixedSupplies"
                checked={formData.mixed_supplies}
                onChange={(e) => handleChange('mixed_supplies', e.target.checked)}
              />
              <label className="form-check-label" htmlFor="mixedSupplies" style={{ fontSize: '12px', fontWeight: 500, color: '#1f2937' }}>
                Mixed Supplies
              </label>
            </div>
            <small style={{ fontSize: '11px', color: '#6b7280', marginLeft: '24px', display: 'block' }}>
              Tax invoice may contain details of more than one supply (taxable supply and exempt supply)
            </small>
          </div>

          {/* Reverse Charge */}
          <div className="mb-3">
            <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginBottom: '12px' }}>Reverse Charge</h6>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Purchase Tax
                </label>
                <select
                  className="form-select"
                  value={formData.reverse_charge_purchase_tax_id || ''}
                  onChange={(e) => handleChange('reverse_charge_purchase_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default purchase tax code for reverse charge</small>
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Supply Tax
                </label>
                <select
                  className="form-select"
                  value={formData.reverse_charge_supply_tax_id || ''}
                  onChange={(e) => handleChange('reverse_charge_supply_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default supply tax code for reverse charge</small>
              </div>
            </div>
          </div>

          {/* Import Goods */}
          <div className="mb-3">
            <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginBottom: '12px' }}>Import Goods</h6>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Purchase Tax
                </label>
                <select
                  className="form-select"
                  value={formData.import_goods_purchase_tax_id || ''}
                  onChange={(e) => handleChange('import_goods_purchase_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default purchase tax code for import goods</small>
              </div>
            </div>
          </div>

          {/* GST Gift Rule */}
          <div className="mb-3">
            <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginBottom: '12px' }}>GST Gift Rule</h6>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Supply Tax
                </label>
                <select
                  className="form-select"
                  value={formData.gift_rule_supply_tax_id || ''}
                  onChange={(e) => handleChange('gift_rule_supply_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default supply tax code for gift rule</small>
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Gift Rule Expenses Account
                </label>
                <select
                  className="form-select"
                  value={formData.gift_rule_expenses_account_id || ''}
                  onChange={(e) => handleChange('gift_rule_expenses_account_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Account</option>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default expenses account for gift rule</small>
              </div>
            </div>
          </div>

          {/* Customer Bad Debt (AR) */}
          <div className="mb-3">
            <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginBottom: '12px' }}>Customer Bad Debt (AR)</h6>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Bad Debt Relief Tax
                </label>
                <select
                  className="form-select"
                  value={formData.ar_bad_debt_relief_tax_id || ''}
                  onChange={(e) => handleChange('ar_bad_debt_relief_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default purchase tax code for customer bad debt relief</small>
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Bad Debt Recovered Tax
                </label>
                <select
                  className="form-select"
                  value={formData.ar_bad_debt_recovered_tax_id || ''}
                  onChange={(e) => handleChange('ar_bad_debt_recovered_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default supply tax code for customer bad debt recovered</small>
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Bad Debt Liability Account
                </label>
                <select
                  className="form-select"
                  value={formData.ar_bad_debt_liability_account_id || ''}
                  onChange={(e) => handleChange('ar_bad_debt_liability_account_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Account</option>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default account for customer bad debt relief and recovered</small>
              </div>
            </div>
          </div>

          {/* Supplier Bad Debt (AP) */}
          <div className="mb-3">
            <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginBottom: '12px' }}>Supplier Bad Debt (AP)</h6>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Bad Debt Relief Tax
                </label>
                <select
                  className="form-select"
                  value={formData.ap_bad_debt_relief_tax_id || ''}
                  onChange={(e) => handleChange('ap_bad_debt_relief_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default supply tax code for supplier bad debt relief</small>
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Bad Debt Recovered Tax
                </label>
                <select
                  className="form-select"
                  value={formData.ap_bad_debt_recovered_tax_id || ''}
                  onChange={(e) => handleChange('ap_bad_debt_recovered_tax_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Tax</option>
                  {taxes.map(tax => (
                    <option key={tax.id} value={tax.id}>{tax.tax_code} - {tax.description}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default purchase tax code for supplier bad debt recovered</small>
              </div>

              <div className="col-md-6">
                <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                  Bad Debt Claimable Account
                </label>
                <select
                  className="form-select"
                  value={formData.ap_bad_debt_claimable_account_id || ''}
                  onChange={(e) => handleChange('ap_bad_debt_claimable_account_id', e.target.value ? parseInt(e.target.value) : null)}
                  style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '6px' }}
                >
                  <option value="">Select Account</option>
                  {accounts.map(acc => (
                    <option key={acc.id} value={acc.id}>{acc.code} - {acc.name}</option>
                  ))}
                </select>
                <small style={{ fontSize: '11px', color: '#6b7280' }}>Default account for supplier bad debt relief and recovered</small>
              </div>
            </div>
          </div>
        </fieldset>

        {/* Save Button */}
        <div className="d-flex justify-content-end gap-2">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={saving}
            style={{
              fontSize: '12px',
              padding: '8px 24px',
              borderRadius: '8px',
              fontWeight: 500,
            }}
          >
            {saving ? (
              <>
                <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                Saving...
              </>
            ) : (
              <>
                <span className="material-symbols-outlined me-2" style={{ fontSize: '16px' }}>save</span>
                Save Preferences
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

