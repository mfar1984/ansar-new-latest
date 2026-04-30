"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface PaymentTerm {
  id: number;
  code: string;
  term_type: string;
  due_in_days: number;
  description: string | null;
  is_default: boolean;
  status: string;
  created_at: string;
  updated_at: string;
}

export default function PaymentTermsManagement() {
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedTerm, setSelectedTerm] = useState<PaymentTerm | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const [formData, setFormData] = useState({
    code: '',
    term_type: 'due in number of days',
    due_in_days: 1,
    description: '',
    is_default: false,
    status: 'active'
  });

  useEffect(() => {
    fetchPaymentTerms();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const fetchPaymentTerms = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/payment-terms');
      const data = await response.json();
      if (data.success) {
        setPaymentTerms(data.paymentTerms);
      }
    } catch (error) {
      console.error('Error fetching payment terms:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      code: '',
      term_type: 'due in number of days',
      due_in_days: 1,
      description: '',
      is_default: false,
      status: 'active'
    });
    setShowModal(true);
  };

  const handleEdit = (term: PaymentTerm) => {
    setModalMode('edit');
    setSelectedTerm(term);
    setFormData({
      code: term.code,
      term_type: term.term_type,
      due_in_days: term.due_in_days,
      description: term.description || '',
      is_default: term.is_default,
      status: term.status
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this payment term?')) return;

    try {
      const response = await fetch('/api/accounting/payment-terms', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (data.success) {
        fetchPaymentTerms();
      } else {
        alert(data.message || 'Failed to delete payment term');
      }
    } catch (error) {
      console.error('Error deleting payment term:', error);
      alert('Error deleting payment term');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = '/api/accounting/payment-terms';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const body = modalMode === 'edit' 
        ? { ...formData, id: selectedTerm?.id }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        fetchPaymentTerms();
      } else {
        alert(data.message || 'Failed to save payment term');
      }
    } catch (error) {
      console.error('Error saving payment term:', error);
      alert('Error saving payment term');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredTerms = useMemo(() => {
    return paymentTerms.filter(term => {
      const matchesSearch = searchQuery === '' ||
        term.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        term.term_type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (term.description && term.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || term.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [paymentTerms, searchQuery, statusFilter]);

  // Pagination
  const paginatedTerms = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredTerms.slice(startIdx, endIdx);
  }, [filteredTerms, page, pageSize]);

  const totalPages = Math.ceil(filteredTerms.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<PaymentTerm>[] = useMemo(() => [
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
      key: 'term_type',
      label: 'Term Type',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'due_in_days',
      label: 'Due In Days',
      align: 'center',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'is_default',
      label: 'Default',
      align: 'center',
      render: (value) => (
        <span
          className={`badge ${value ? 'bg-primary' : 'bg-secondary'}`}
          style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '2px' }}
        >
          {value ? 'Yes' : 'No'}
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
      render: (_, row: PaymentTerm) => (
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
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading payment terms...</p>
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
            Payment Terms
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage payment terms for customers and suppliers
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
            Create Payment Term
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by code, term type, or description..."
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
        <div className="col-md-4">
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
        <AdminTable<PaymentTerm>
          columns={tableColumns}
          data={paginatedTerms}
          emptyMessage="No payment terms found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredTerms.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredTerms.length)} of {filteredTerms.length} payment terms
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
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content" style={{ borderRadius: '8px', border: 'none' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 24px' }}>
                <h5 className="modal-title" style={{ fontSize: '16px', fontWeight: 600, color: '#1f2937' }}>
                  {modalMode === 'create' ? 'Add Payment Term' : 'Edit Payment Term'}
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
                  {/* Code */}
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      Code<span style={{ color: '#dc3545' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      required
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db'
                      }}
                      placeholder="e.g., CIA, Net 30 days"
                    />
                  </div>

                  {/* Term Type */}
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      Term Type<span style={{ color: '#dc3545' }}>*</span>
                    </label>
                    <select
                      className="form-select"
                      value={formData.term_type}
                      onChange={(e) => setFormData({ ...formData, term_type: e.target.value })}
                      required
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db'
                      }}
                    >
                      <option value="due in number of days">due in number of days</option>
                      <option value="due on day of month">due on day of month</option>
                      <option value="due on receipt">due on receipt</option>
                    </select>
                  </div>

                  {/* Due In Days */}
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      Due In<span style={{ color: '#dc3545' }}>*</span>
                    </label>
                    <div className="input-group">
                      <input
                        type="number"
                        className="form-control"
                        value={formData.due_in_days}
                        onChange={(e) => setFormData({ ...formData, due_in_days: parseInt(e.target.value) || 0 })}
                        required
                        min="0"
                        style={{
                          fontSize: '12px',
                          padding: '8px 12px',
                          borderRadius: '6px 0 0 6px',
                          border: '1px solid #d1d5db'
                        }}
                      />
                      <span
                        className="input-group-text"
                        style={{
                          fontSize: '12px',
                          backgroundColor: '#f9fafb',
                          border: '1px solid #d1d5db',
                          borderRadius: '0 6px 6px 0'
                        }}
                      >
                        days
                      </span>
                    </div>
                  </div>

                  {/* Description */}
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      Description
                    </label>
                    <textarea
                      className="form-control"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      rows={3}
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '6px',
                        border: '1px solid #d1d5db'
                      }}
                      placeholder="Optional description"
                    />
                  </div>

                  {/* Default Checkbox */}
                  <div className="mb-3">
                    <div className="form-check">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        id="isDefault"
                        checked={formData.is_default}
                        onChange={(e) => setFormData({ ...formData, is_default: e.target.checked })}
                        style={{ borderRadius: '4px' }}
                      />
                      <label className="form-check-label" htmlFor="isDefault" style={{ fontSize: '12px', color: '#374151' }}>
                        Tick this box to use this payment term as the default when you add a new customer.
                      </label>
                    </div>
                  </div>

                  {/* Inactive Checkbox */}
                  <div className="mb-0">
                    <div className="form-check">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        id="isInactive"
                        checked={formData.status === 'inactive'}
                        onChange={(e) => setFormData({ ...formData, status: e.target.checked ? 'inactive' : 'active' })}
                        style={{ borderRadius: '4px' }}
                      />
                      <label className="form-check-label" htmlFor="isInactive" style={{ fontSize: '12px', color: '#374151' }}>
                        Set to inactive
                      </label>
                    </div>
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
                      borderRadius: '6px',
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
                      borderRadius: '6px',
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

