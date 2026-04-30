"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface Tax {
  id: number;
  tax_code: string;
  tax_type: 'Supply' | 'Purchase';
  description: string;
  rate: number;
  account_code: string | null;
  tax_type_code: string | null;
  use_transaction_account: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}

interface ChartOfAccount {
  id: number;
  code: string;
  name: string;
}

const TAX_TYPE_CODES = [
  { code: '01', description: 'Sales Tax' },
  { code: '02', description: 'Service Tax' },
  { code: '03', description: 'Tourism Tax' },
  { code: '04', description: 'High-Value Goods Tax' },
  { code: '05', description: 'Sales Tax on Low Value Goods' },
  { code: '06', description: 'Not Applicable' },
  { code: 'E', description: 'Tax exemption (where applicable)' }
];

export default function TaxManagement() {
  const [taxes, setTaxes] = useState<Tax[]>([]);
  const [chartOfAccounts, setChartOfAccounts] = useState<ChartOfAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedTax, setSelectedTax] = useState<Tax | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const [formData, setFormData] = useState({
    tax_code: '',
    tax_type: 'Purchase' as 'Supply' | 'Purchase',
    description: '',
    rate: 0,
    account_code: '',
    tax_type_code: '',
    use_transaction_account: false,
    status: 'active'
  });

  useEffect(() => {
    fetchTaxes();
    fetchChartOfAccounts();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, typeFilter, statusFilter]);

  const fetchTaxes = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/tax');
      const data = await response.json();
      if (data.success) {
        setTaxes(data.taxes);
      }
    } catch (error) {
      console.error('Error fetching taxes:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchChartOfAccounts = async () => {
    try {
      const response = await fetch('/api/accounting/chart-of-accounts');
      const data = await response.json();
      if (data.success) {
        setChartOfAccounts(data.accounts);
      }
    } catch (error) {
      console.error('Error fetching chart of accounts:', error);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      tax_code: '',
      tax_type: 'Purchase',
      description: '',
      rate: 0,
      account_code: '',
      tax_type_code: '',
      use_transaction_account: false,
      status: 'active'
    });
    setShowModal(true);
  };

  const handleEdit = (tax: Tax) => {
    setModalMode('edit');
    setSelectedTax(tax);
    setFormData({
      tax_code: tax.tax_code,
      tax_type: tax.tax_type,
      description: tax.description,
      rate: tax.rate,
      account_code: tax.account_code || '',
      tax_type_code: tax.tax_type_code || '',
      use_transaction_account: tax.use_transaction_account,
      status: tax.status
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this tax?')) return;

    try {
      const response = await fetch('/api/accounting/tax', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (data.success) {
        fetchTaxes();
      } else {
        alert(data.message || 'Failed to delete tax');
      }
    } catch (error) {
      console.error('Error deleting tax:', error);
      alert('Error deleting tax');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = '/api/accounting/tax';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const body = modalMode === 'edit' 
        ? { ...formData, id: selectedTax?.id }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        fetchTaxes();
      } else {
        alert(data.message || 'Failed to save tax');
      }
    } catch (error) {
      console.error('Error saving tax:', error);
      alert('Error saving tax');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredTaxes = useMemo(() => {
    return taxes.filter(tax => {
      const matchesSearch = searchQuery === '' ||
        tax.tax_code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        tax.description.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesType = typeFilter === 'all' || tax.tax_type === typeFilter;
      const matchesStatus = statusFilter === 'all' || tax.status === statusFilter;

      return matchesSearch && matchesType && matchesStatus;
    });
  }, [taxes, searchQuery, typeFilter, statusFilter]);

  // Pagination
  const paginatedTaxes = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredTaxes.slice(startIdx, endIdx);
  }, [filteredTaxes, page, pageSize]);

  const totalPages = Math.ceil(filteredTaxes.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<Tax>[] = useMemo(() => [
    {
      key: 'tax_code',
      label: 'Tax Code',
      sortable: true,
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'tax_type',
      label: 'Tax Type',
      align: 'center',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'description',
      label: 'Description',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'rate',
      label: 'Rate (%)',
      align: 'right',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937' }}>
          {Number(value).toFixed(2)}
        </span>
      )
    },
    {
      key: 'tax_type_code',
      label: 'LHDN Code',
      align: 'center',
      render: (value, row: Tax) => {
        const code = String(value || '');
        const taxType = TAX_TYPE_CODES.find(t => t.code === code);
        return code ? (
          <span
            style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}
            title={taxType?.description || ''}
          >
            {code}
          </span>
        ) : (
          <span style={{ fontSize: '11px', color: '#9ca3af' }}>-</span>
        );
      }
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (value) => {
        const status = String(value);
        return (
          <span
            className={`badge ${status === 'active' ? 'bg-success' : 'bg-secondary'}`}
            style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '2px' }}
          >
            {status.charAt(0).toUpperCase() + status.slice(1)}
          </span>
        );
      }
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '140px',
      render: (_, row: Tax) => (
        <AdminTableActions
          actions={[
            actionPresets.edit(() => handleEdit(row)),
            actionPresets.delete(() => handleDelete(row.id))
          ]}
        />
      )
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], []);

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "50vh" }}>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading tax codes...</p>
        </div>
      </div>
    );
  }

  return (
    <div style={{ fontFamily: 'Poppins, sans-serif' }}>
      {/* Page Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>
            Tax
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage tax codes for sales and purchases
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            className="btn btn-primary d-flex align-items-center"
            onClick={handleCreate}
            style={{
              fontSize: '12px',
              padding: '8px 16px',
              borderRadius: '8px',
              fontWeight: 500
            }}
          >
            <span className="material-symbols-outlined me-2" style={{ fontSize: '16px' }}>add_circle</span>
            Create Tax
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-4">
          <input
            type="text"
            className="form-control"
            placeholder="Search by tax code or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
            }}
          />
        </div>
        <div className="col-md-3">
          <select
            className="form-select"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
            }}
          >
            <option value="all">All Types</option>
            <option value="Supply">Supply</option>
            <option value="Purchase">Purchase</option>
          </select>
        </div>
        <div className="col-md-3">
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
            }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
        <div className="col-md-2">
          <button
            type="button"
            className="btn btn-outline-danger w-100"
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('all');
              setStatusFilter('all');
            }}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              fontWeight: 500
            }}
          >
            Reset
          </button>
        </div>
      </form>

      {/* Table */}
      <div style={{ marginBottom: '24px' }}>
        <AdminTable<Tax>
          columns={tableColumns}
          data={paginatedTaxes}
          emptyMessage="No tax codes found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredTaxes.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredTaxes.length)} of {filteredTaxes.length} tax codes
        </div>
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content" style={{ borderRadius: '2px', border: 'none' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 24px' }}>
                <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937' }}>
                  {modalMode === 'create' ? 'Add New Tax' : 'Edit Tax'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                  style={{ fontSize: '12px' }}
                ></button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body" style={{ padding: '24px' }}>
                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#dc2626' }}>
                        Tax Code<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.tax_code}
                        onChange={(e) => setFormData({ ...formData, tax_code: e.target.value })}
                        required
                        placeholder="e.g., SR"
                        style={{
                          fontSize: '12px',
                          padding: '8px 12px',
                          borderRadius: '2px',
                          border: '1px solid #d1d5db'
                        }}
                      />
                    </div>

                    <div className="col-md-6 mb-3">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#dc2626' }}>
                        Tax Type<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        className="form-select"
                        value={formData.tax_type}
                        onChange={(e) => setFormData({ ...formData, tax_type: e.target.value as 'Supply' | 'Purchase' })}
                        required
                        style={{
                          fontSize: '12px',
                          padding: '8px 12px',
                          borderRadius: '2px',
                          border: '1px solid #d1d5db'
                        }}
                      >
                        <option value="Purchase">Purchase</option>
                        <option value="Supply">Supply</option>
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      Description
                    </label>
                    <textarea
                      className="form-control"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      rows={3}
                      placeholder="Enter tax description..."
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '2px',
                        border: '1px solid #d1d5db'
                      }}
                    />
                  </div>

                  <div className="row">
                    <div className="col-md-6 mb-3">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#dc2626' }}>
                        Rate (%)<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        className="form-control"
                        value={formData.rate}
                        onChange={(e) => setFormData({ ...formData, rate: parseFloat(e.target.value) || 0 })}
                        required
                        placeholder="e.g., 6.00"
                        style={{
                          fontSize: '12px',
                          padding: '8px 12px',
                          borderRadius: '2px',
                          border: '1px solid #d1d5db'
                        }}
                      />
                    </div>

                    <div className="col-md-6 mb-3">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#dc2626' }}>
                        Account Code<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        className="form-select"
                        value={formData.account_code}
                        onChange={(e) => setFormData({ ...formData, account_code: e.target.value })}
                        style={{
                          fontSize: '12px',
                          padding: '8px 12px',
                          borderRadius: '2px',
                          border: '1px solid #d1d5db'
                        }}
                      >
                        <option value="">Select Account Code</option>
                        {chartOfAccounts.map((account) => (
                          <option key={account.id} value={account.code}>
                            {account.code}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      LHDN Tax Type Code (for e-Invoice)
                    </label>
                    <select
                      className="form-select"
                      value={formData.tax_type_code}
                      onChange={(e) => setFormData({ ...formData, tax_type_code: e.target.value })}
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '2px',
                        border: '1px solid #d1d5db'
                      }}
                    >
                      <option value="">Select LHDN Tax Type Code</option>
                      {TAX_TYPE_CODES.map((type) => (
                        <option key={type.code} value={type.code}>
                          {type.code} - {type.description}
                        </option>
                      ))}
                    </select>
                    <small style={{ fontSize: '11px', color: '#6b7280', marginTop: '4px', display: 'block' }}>
                      This code will be used in LHDN MyInvois e-Invoice submission
                    </small>
                  </div>

                  <div className="form-check mb-3">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="useTransactionAccount"
                      checked={formData.use_transaction_account}
                      onChange={(e) => setFormData({ ...formData, use_transaction_account: e.target.checked })}
                      style={{ borderRadius: '2px' }}
                    />
                    <label className="form-check-label" htmlFor="useTransactionAccount" style={{ fontSize: '12px', color: '#374151' }}>
                      Use Transaction Account for Posting
                    </label>
                  </div>

                  <div className="form-check">
                    <input
                      type="checkbox"
                      className="form-check-input"
                      id="setInactive"
                      checked={formData.status === 'inactive'}
                      onChange={(e) => setFormData({ ...formData, status: e.target.checked ? 'inactive' : 'active' })}
                      style={{ borderRadius: '2px' }}
                    />
                    <label className="form-check-label" htmlFor="setInactive" style={{ fontSize: '12px', color: '#374151' }}>
                      Set to inactive
                    </label>
                  </div>
                </div>
                <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '16px 24px' }}>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowModal(false)}
                    disabled={saving}
                    style={{
                      fontSize: '12px',
                      padding: '8px 16px',
                      borderRadius: '2px',
                      fontWeight: 500
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{
                      fontSize: '12px',
                      padding: '8px 16px',
                      borderRadius: '2px',
                      fontWeight: 500
                    }}
                  >
                    {saving ? 'Saving...' : (modalMode === 'create' ? 'Create' : 'Update')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
