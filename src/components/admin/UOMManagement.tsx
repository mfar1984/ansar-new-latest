"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface UOM {
  id: number;
  name: string;
  symbol: string;
  remark: string | null;
  status: string;
  created_at: string;
  updated_at: string;
}

export default function UOMManagement() {
  const [uoms, setUoms] = useState<UOM[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedUom, setSelectedUom] = useState<UOM | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const [formData, setFormData] = useState({
    name: '',
    symbol: '',
    remark: '',
    status: 'active'
  });

  useEffect(() => {
    fetchUoms();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const fetchUoms = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/uom');
      const data = await response.json();
      if (data.success) {
        setUoms(data.uoms);
      }
    } catch (error) {
      console.error('Error fetching UOM:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      name: '',
      symbol: '',
      remark: '',
      status: 'active'
    });
    setShowModal(true);
  };

  const handleEdit = (uom: UOM) => {
    setModalMode('edit');
    setSelectedUom(uom);
    setFormData({
      name: uom.name,
      symbol: uom.symbol,
      remark: uom.remark || '',
      status: uom.status
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this UOM?')) return;

    try {
      const response = await fetch('/api/accounting/uom', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (data.success) {
        fetchUoms();
      } else {
        alert(data.message || 'Failed to delete UOM');
      }
    } catch (error) {
      console.error('Error deleting UOM:', error);
      alert('Error deleting UOM');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = '/api/accounting/uom';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const body = modalMode === 'edit' 
        ? { ...formData, id: selectedUom?.id }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        fetchUoms();
      } else {
        alert(data.message || 'Failed to save UOM');
      }
    } catch (error) {
      console.error('Error saving UOM:', error);
      alert('Error saving UOM');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredUoms = useMemo(() => {
    return uoms.filter(uom => {
      const matchesSearch = searchQuery === '' ||
        uom.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        uom.symbol.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (uom.remark && uom.remark.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || uom.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [uoms, searchQuery, statusFilter]);

  // Pagination
  const paginatedUoms = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredUoms.slice(startIdx, endIdx);
  }, [filteredUoms, page, pageSize]);

  const totalPages = Math.ceil(filteredUoms.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<UOM>[] = useMemo(() => [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'symbol',
      label: 'Symbol',
      align: 'center',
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
      render: (_, row: UOM) => (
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
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading UOM...</p>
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
            Unit of Measurement (UOM)
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage units of measurement for products and services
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
            Create UOM
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by name, symbol, or remark..."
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
        <AdminTable<UOM>
          columns={tableColumns}
          data={paginatedUoms}
          emptyMessage="No UOM found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredUoms.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredUoms.length)} of {filteredUoms.length} UOM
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
                  {modalMode === 'create' ? 'Add New UOM' : 'Edit UOM'}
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
                      Name<span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      required
                      placeholder="e.g., Centimetre"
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
                      Symbol<span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.symbol}
                      onChange={(e) => setFormData({ ...formData, symbol: e.target.value })}
                      required
                      placeholder="e.g., cm"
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
                      Remark
                    </label>
                    <textarea
                      className="form-control"
                      value={formData.remark}
                      onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                      rows={3}
                      placeholder="Optional remarks..."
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

