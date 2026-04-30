"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface CustomerGroup {
  id: number;
  code: string;
  description: string;
  created_at: string;
  updated_at: string;
}

export default function CustomerGroupsManagement() {
  const [groups, setGroups] = useState<CustomerGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedGroup, setSelectedGroup] = useState<CustomerGroup | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const [formData, setFormData] = useState({
    code: '',
    description: ''
  });

  useEffect(() => {
    fetchGroups();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery]);

  const fetchGroups = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/customer-groups');
      const data = await response.json();
      setGroups(data);
    } catch (error) {
      console.error('Error fetching customer groups:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      code: '',
      description: ''
    });
    setShowModal(true);
  };

  const handleEdit = (group: CustomerGroup) => {
    setModalMode('edit');
    setSelectedGroup(group);
    setFormData({
      code: group.code,
      description: group.description
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this customer group?')) return;

    try {
      const response = await fetch('/api/accounting/customer-groups', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (response.ok) {
        fetchGroups();
      } else {
        alert(data.error || 'Failed to delete customer group');
      }
    } catch (error) {
      console.error('Error deleting customer group:', error);
      alert('Error deleting customer group');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = '/api/accounting/customer-groups';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const body = modalMode === 'edit'
        ? { ...formData, id: selectedGroup?.id }
        : formData;

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });

      const data = await response.json();
      if (response.ok) {
        setShowModal(false);
        fetchGroups();
      } else {
        alert(data.error || 'Failed to save customer group');
      }
    } catch (error) {
      console.error('Error saving customer group:', error);
      alert('Error saving customer group');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredGroups = useMemo(() => {
    return groups.filter(group => {
      const matchesSearch = searchQuery === '' ||
        group.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        group.description.toLowerCase().includes(searchQuery.toLowerCase());

      return matchesSearch;
    });
  }, [groups, searchQuery]);

  // Pagination
  const paginatedGroups = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredGroups.slice(startIdx, endIdx);
  }, [filteredGroups, page, pageSize]);

  const totalPages = Math.ceil(filteredGroups.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<CustomerGroup>[] = useMemo(() => [
    {
      key: 'code',
      label: 'Code',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937', fontWeight: 500 }}>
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
      key: 'created_at',
      label: 'Date Created',
      align: 'center',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {new Date(String(value)).toLocaleDateString('en-GB')}
        </span>
      )
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '140px',
      render: (_, row: CustomerGroup) => (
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
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading customer groups...</p>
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
            Customer Groups
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage customer groups for account receivable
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
            Create Customer Group
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-10">
          <input
            type="text"
            className="form-control"
            placeholder="Search by code or description..."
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
        <div className="col-md-2">
          <button
            type="button"
            className="btn btn-outline-danger w-100"
            onClick={() => {
              setSearchQuery('');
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
        <AdminTable<CustomerGroup>
          columns={tableColumns}
          data={paginatedGroups}
          emptyMessage="No customer groups found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredGroups.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredGroups.length)} of {filteredGroups.length} customer groups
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
                  {modalMode === 'create' ? 'Add New Customer Group' : 'Edit Customer Group'}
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
                      placeholder="e.g., PRI"
                      maxLength={50}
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
                      Description<span style={{ color: '#dc2626' }}>*</span>
                    </label>
                    <input
                      type="text"
                      className="form-control"
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      required
                      placeholder="e.g., Private Sector"
                      maxLength={255}
                      style={{
                        fontSize: '12px',
                        padding: '8px 12px',
                        borderRadius: '2px',
                        border: '1px solid #d1d5db'
                      }}
                    />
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

