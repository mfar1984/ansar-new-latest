"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface ChartOfAccount {
  id: number;
  code: string;
  name: string;
  account_type: string;
  description: string | null;
  classification: string | null;
  service_type_code: string | null;
  tariff_code: string | null;
  tariff_description: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

const ACCOUNT_TYPES = [
  'Equity',
  'Retained earnings',
  'Fixed assets',
  'Accounts receivable',
  'Cash and bank',
  'Stock',
  'Current assets',
  'Accounts payable',
  'Current liabilities',
  'Long term liabilities',
  'Revenues',
  'Stock opening balance',
  'Cost of sales',
  'Stock closing balance',
  'Other income',
  'Operating expenses',
  'Depreciation',
  'Finance costs',
  'Tax',
  'Dividends',
  'Transfers',
  'Suspense',
  'Rounding',
  'Historical balancing'
];

// Classifications are now loaded dynamically from database

const SERVICE_TYPE_CODES = [
  { code: '9901010650', name: 'Accommodation' },
  { code: '9909081677', name: 'Advertising' },
  { code: '9907010670', name: 'Advocate and Solicitors, Syarie Lawyer' },
  { code: '9909101681', name: 'Air Transport' },
  { code: '9909160506', name: 'Allied Health Medical Practice Services' },
  { code: '9909131684', name: 'Amusement Park Operator' },
  { code: '9909131685', name: 'Amusement Park Services' },
  { code: '9907011671', name: 'Arbitrator' },
  { code: '9909011672', name: 'Auctioneering Services' },
  { code: '9907011673', name: 'Auditing, Accounting, Book-keeping and Tax Advisory Services' },
  { code: '9909081674', name: 'Broadcasting Services' },
  { code: '9909131675', name: 'Building Inspection Services' },
  { code: '9909011676', name: 'Business Management Services' },
  { code: '9909081678', name: 'Catering Services' },
  { code: '9909131679', name: 'Cleaning Services' },
  { code: '9909011680', name: 'Collection Agency Services' },
  { code: '9909131682', name: 'Convention, Conference and Exhibition Services' },
  { code: '9909081683', name: 'Courier Services' },
  { code: '9909131686', name: 'Credit Rating Agency Services' },
  { code: '9909131687', name: 'Credit Reporting Services' },
  { code: '9909011688', name: 'Data Processing Services' },
  { code: '9909131689', name: 'Debt Collection Services' },
  { code: '9909131690', name: 'Disinfecting and Exterminating Services' },
  { code: '9909011691', name: 'Employment Agency Services' },
  { code: '9907011692', name: 'Engineering Services' },
  { code: '9909131693', name: 'Event Management Services' },
  { code: '9909131694', name: 'Exhibition Services' },
  { code: '9909131695', name: 'Facilities Management Services' },
  { code: '9909131696', name: 'Forwarding Services' },
  { code: '9909131697', name: 'Freight Forwarding Services' },
  { code: '9909131698', name: 'Funeral Services' },
  { code: '9909131699', name: 'Gardening Services' },
  { code: '9909011700', name: 'General Maintenance and Repair Services' },
  { code: '9909131701', name: 'Halal Certification Services' },
  { code: '9909131702', name: 'Halal Inspection Services' },
  { code: '9909160703', name: 'Healthcare Services' },
  { code: '9909131704', name: 'Hotel Services' },
  { code: '9909011705', name: 'Human Resource Services' },
  { code: '9909081706', name: 'Information Technology Services' },
  { code: '9909131707', name: 'Inspection and Testing Services' },
  { code: '9909131708', name: 'Interior Design Services' },
  { code: '9909131709', name: 'Landscape Architecture Services' },
  { code: '9909131710', name: 'Laundry Services' }
];

export default function ChartOfAccountsManagement() {
  const [accounts, setAccounts] = useState<ChartOfAccount[]>([]);
  const [classifications, setClassifications] = useState<Array<{ code: string; name: string }>>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedAccount, setSelectedAccount] = useState<ChartOfAccount | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [accountTypeFilter, setAccountTypeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    account_type: '',
    description: '',
    classification: '',
    service_type_code: '',
    tariff_code: '',
    tariff_description: '',
    status: 'active'
  });

  useEffect(() => {
    fetchAccounts();
    fetchClassifications();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, accountTypeFilter, statusFilter]);

  const fetchAccounts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/chart-of-accounts');
      const data = await response.json();
      if (data.success) {
        setAccounts(data.accounts);
      }
    } catch (error) {
      console.error('Error fetching chart of accounts:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchClassifications = async () => {
    try {
      const response = await fetch('/api/accounting/classifications');
      const data = await response.json();
      if (data.success) {
        setClassifications(data.classifications.map((c: any) => ({ code: c.code, name: c.name })));
      }
    } catch (error) {
      console.error('Error fetching classifications:', error);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      code: '',
      name: '',
      account_type: '',
      description: '',
      classification: '',
      service_type_code: '',
      tariff_code: '',
      tariff_description: '',
      status: 'active'
    });
    setShowModal(true);
  };

  const handleEdit = (account: ChartOfAccount) => {
    setModalMode('edit');
    setSelectedAccount(account);
    setFormData({
      code: account.code,
      name: account.name,
      account_type: account.account_type,
      description: account.description || '',
      classification: account.classification || '',
      service_type_code: account.service_type_code || '',
      tariff_code: account.tariff_code || '',
      tariff_description: account.tariff_description || '',
      status: account.status
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this account?')) return;

    try {
      const response = await fetch('/api/accounting/chart-of-accounts', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (data.success) {
        fetchAccounts();
      } else {
        alert(data.message || 'Failed to delete account');
      }
    } catch (error) {
      console.error('Error deleting account:', error);
      alert('Error deleting account');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = '/api/accounting/chart-of-accounts';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const body = modalMode === 'edit' 
        ? { ...formData, id: selectedAccount?.id }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        fetchAccounts();
      } else {
        alert(data.message || 'Failed to save account');
      }
    } catch (error) {
      console.error('Error saving account:', error);
      alert('Error saving account');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredAccounts = useMemo(() => {
    return accounts.filter(account => {
      const matchesSearch = searchQuery === '' ||
        account.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        account.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (account.description && account.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesAccountType = accountTypeFilter === 'all' || account.account_type === accountTypeFilter;
      const matchesStatus = statusFilter === 'all' || account.status === statusFilter;

      return matchesSearch && matchesAccountType && matchesStatus;
    });
  }, [accounts, searchQuery, accountTypeFilter, statusFilter]);

  // Pagination
  const paginatedAccounts = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredAccounts.slice(startIdx, endIdx);
  }, [filteredAccounts, page, pageSize]);

  const totalPages = Math.ceil(filteredAccounts.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<ChartOfAccount>[] = useMemo(() => [
    {
      key: 'code',
      label: 'Code',
      sortable: true,
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'name',
      label: 'Name',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'account_type',
      label: 'Account Type',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {String(value)}
        </span>
      )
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
      render: (_, row: ChartOfAccount) => (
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
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading chart of accounts...</p>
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
            Chart of Accounts
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage your accounting chart of accounts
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
            Create Account
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-4">
          <input
            type="text"
            className="form-control"
            placeholder="Search by code, name, or description..."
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
            value={accountTypeFilter}
            onChange={(e) => setAccountTypeFilter(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
            }}
          >
            <option value="all">All Account Types</option>
            {ACCOUNT_TYPES.map(type => (
              <option key={type} value={type}>{type}</option>
            ))}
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
              setAccountTypeFilter('all');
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
        <AdminTable<ChartOfAccount>
          columns={tableColumns}
          data={paginatedAccounts}
          emptyMessage="No accounts found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredAccounts.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredAccounts.length)} of {filteredAccounts.length} accounts
        </div>
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      {/* Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-lg modal-dialog-centered">
            <div className="modal-content" style={{ borderRadius: '2px', border: 'none' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 24px' }}>
                <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937' }}>
                  {modalMode === 'create' ? 'Add New Account' : 'Edit Account'}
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
                  <div className="row g-3">
                    {/* Code */}
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Code <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        required
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                        placeholder="e.g., 1000/000"
                      />
                    </div>

                    {/* Name */}
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Name <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                        placeholder="e.g., Capital"
                      />
                    </div>

                    {/* Account Type */}
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Account Type <span className="text-danger">*</span>
                      </label>
                      <select
                        className="form-select"
                        value={formData.account_type}
                        onChange={(e) => setFormData({ ...formData, account_type: e.target.value })}
                        required
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                      >
                        <option value="">Select Account Type</option>
                        {ACCOUNT_TYPES.map(type => (
                          <option key={type} value={type}>{type}</option>
                        ))}
                      </select>
                    </div>

                    {/* Classification */}
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Classification
                      </label>
                      <select
                        className="form-select"
                        value={formData.classification}
                        onChange={(e) => setFormData({ ...formData, classification: e.target.value })}
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                      >
                        <option value="">Select Classification</option>
                        {classifications.map(cl => (
                          <option key={cl.code} value={cl.code}>{cl.code} - {cl.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Description */}
                    <div className="col-12">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Description
                      </label>
                      <textarea
                        className="form-control"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        rows={2}
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                        placeholder="Enter description..."
                      />
                    </div>

                    {/* Service Type Code */}
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Service Type Code
                      </label>
                      <select
                        className="form-select"
                        value={formData.service_type_code}
                        onChange={(e) => setFormData({ ...formData, service_type_code: e.target.value })}
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                      >
                        <option value="">Select Service Type Code</option>
                        {SERVICE_TYPE_CODES.map(stc => (
                          <option key={stc.code} value={stc.code}>{stc.code} - {stc.name}</option>
                        ))}
                      </select>
                    </div>

                    {/* Tariff Code */}
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Tariff Code
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.tariff_code}
                        onChange={(e) => setFormData({ ...formData, tariff_code: e.target.value })}
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                        placeholder="Enter tariff code"
                      />
                    </div>

                    {/* Tariff Description */}
                    <div className="col-12">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Tariff Description
                      </label>
                      <textarea
                        className="form-control"
                        value={formData.tariff_description}
                        onChange={(e) => setFormData({ ...formData, tariff_description: e.target.value })}
                        rows={2}
                        style={{ fontSize: '12px', padding: '8px 12px', borderRadius: '2px' }}
                        placeholder="Enter tariff description..."
                      />
                    </div>

                    {/* Status */}
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                        Status
                      </label>
                      <div className="form-check form-switch">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={formData.status === 'active'}
                          onChange={(e) => setFormData({ ...formData, status: e.target.checked ? 'active' : 'inactive' })}
                          style={{ cursor: 'pointer' }}
                        />
                        <label className="form-check-label" style={{ fontSize: '12px', color: '#6b7280' }}>
                          {formData.status === 'active' ? 'Active' : 'Inactive'}
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '16px 24px' }}>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowModal(false)}
                    disabled={saving}
                    style={{ fontSize: '12px', padding: '8px 16px', borderRadius: '2px', fontWeight: 500 }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{ fontSize: '12px', padding: '8px 16px', borderRadius: '2px', fontWeight: 500 }}
                  >
                    {saving ? (
                      <>
                        <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                        Saving...
                      </>
                    ) : (
                      modalMode === 'create' ? 'Create Account' : 'Update Account'
                    )}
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

