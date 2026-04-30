"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface Classification {
  id: number;
  code: string;
  name: string;
  description: string | null;
  is_active: number;
  created_at: string;
  updated_at: string;
}

export default function ClassificationManagement() {
  const [classifications, setClassifications] = useState<Classification[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedClassification, setSelectedClassification] = useState<Classification | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    status: 'active'
  });

  useEffect(() => {
    fetchClassifications();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const fetchClassifications = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/classifications');
      const data = await response.json();
      if (data.success) {
        setClassifications(data.classifications);
      }
    } catch (error) {
      console.error('Error fetching classifications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      code: '',
      name: '',
      description: '',
      status: 'active'
    });
    setShowModal(true);
  };

  const handleEdit = (classification: Classification) => {
    setModalMode('edit');
    setSelectedClassification(classification);
    setFormData({
      code: classification.code,
      name: classification.name,
      description: classification.description || '',
      status: classification.is_active ? 'active' : 'inactive'
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this classification?')) return;

    try {
      const response = await fetch('/api/accounting/classifications', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (data.success) {
        fetchClassifications();
      } else {
        alert(data.message || 'Failed to delete classification');
      }
    } catch (error) {
      console.error('Error deleting classification:', error);
      alert('Error deleting classification');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = '/api/accounting/classifications';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const body = modalMode === 'edit'
        ? { ...formData, id: selectedClassification?.id }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        fetchClassifications();
      } else {
        alert(data.message || 'Failed to save classification');
      }
    } catch (error) {
      console.error('Error saving classification:', error);
      alert('Error saving classification');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredClassifications = useMemo(() => {
    return classifications.filter(classification => {
      const matchesSearch = searchQuery === '' ||
        classification.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        classification.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (classification.description && classification.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'active' && classification.is_active === 1) ||
        (statusFilter === 'inactive' && classification.is_active === 0);

      return matchesSearch && matchesStatus;
    });
  }, [classifications, searchQuery, statusFilter]);

  // Pagination
  const paginatedClassifications = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredClassifications.slice(startIdx, endIdx);
  }, [filteredClassifications, page, pageSize]);

  const totalPages = Math.ceil(filteredClassifications.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<Classification>[] = useMemo(() => [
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
      align: 'center',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'is_active',
      label: 'Status',
      align: 'center',
      render: (value) => {
        const status = value === 1 ? 'active' : 'inactive';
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
      render: (_, row: Classification) => (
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
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading Classifications...</p>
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
            Classification
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage MSIC classification codes for e-Invoice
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
            Create Classification
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <div className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by code, name, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '2px',
              border: '1px solid #d1d5db'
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
              borderRadius: '2px',
              border: '1px solid #d1d5db'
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
            className="btn btn-outline-secondary w-100"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
            }}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '2px'
            }}
          >
            Reset
          </button>
        </div>
      </div>

      {/* Table Card */}
      <div className="card" style={{ borderRadius: '2px', border: '1px solid #e0e0e0' }}>
        <div className="card-body p-0">
          <AdminTable<Classification>
            columns={tableColumns}
            data={paginatedClassifications}
            emptyMessage="No classifications found."
          />
        </div>
      </div>

      {/* Pagination */}
      <div className="d-flex justify-content-between align-items-center mt-4">
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredClassifications.length > 0 ? ((page - 1) * pageSize) + 1 : 0} to {Math.min(page * pageSize, filteredClassifications.length)} of {filteredClassifications.length} classifications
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
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content" style={{ borderRadius: '2px', border: 'none' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 24px' }}>
                <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937' }}>
                  {modalMode === 'create' ? 'Add New Classification' : 'Edit Classification'}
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
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      Code<span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.code}
                      onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                      required
                      placeholder="e.g., 001"
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '2px',
                        border: '1px solid #d1d5db'
                      }}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '12px', fontWeight: 500, color: '#374151' }}>
                      Name<span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      placeholder="e.g., Breastfeeding equipment"
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '2px',
                        border: '1px solid #d1d5db'
                      }}
                    />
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
                      placeholder="Optional description..."
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '2px',
                        border: '1px solid #d1d5db'
                      }}
                    />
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

