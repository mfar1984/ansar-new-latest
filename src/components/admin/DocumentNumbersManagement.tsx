"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface DocumentNumber {
  id: number;
  module: string;
  type: string;
  document_number_label: string;
  last_number_used: string | null;
  next_number: string;
  prefix: string;
  padding: number;
  editable: boolean;
}

export default function DocumentNumbersManagement() {
  const [documentNumbers, setDocumentNumbers] = useState<DocumentNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingField, setEditingField] = useState<'prefix' | 'next_number' | null>(null);
  const [editValue, setEditValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [validationError, setValidationError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [moduleFilter, setModuleFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  useEffect(() => {
    fetchDocumentNumbers();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, moduleFilter]);

  const fetchDocumentNumbers = async () => {
    try {
      const response = await fetch('/api/accounting/document-numbers');
      const data = await response.json();
      if (data.success) {
        setDocumentNumbers(data.documentNumbers);
      }
    } catch (error) {
      console.error('Error fetching document numbers:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (id: number, field: 'prefix' | 'next_number', currentValue: string, prefix?: string) => {
    setEditingId(id);
    setEditingField(field);

    // If editing next_number, extract number part only (remove prefix)
    if (field === 'next_number' && prefix) {
      const numberPart = currentValue.startsWith(prefix)
        ? currentValue.substring(prefix.length)
        : currentValue;
      setEditValue(numberPart);
    } else {
      setEditValue(currentValue);
    }

    setValidationError('');
  };

  const handleSave = async (id: number) => {
    setSaving(true);
    setValidationError('');

    try {
      const doc = documentNumbers.find(d => d.id === id);
      if (!doc) return;

      // Build request body based on which field is being edited
      const requestBody: any = { id };

      if (editingField === 'prefix') {
        requestBody.prefix = editValue;
      } else if (editingField === 'next_number') {
        // Rebuild full next_number: prefix + number part
        requestBody.next_number = doc.prefix + editValue;
      }

      const response = await fetch('/api/accounting/document-numbers', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody),
      });

      const data = await response.json();

      if (data.success) {
        // Update local state with response data
        setDocumentNumbers(prev =>
          prev.map(d => (d.id === id ? {
            ...d,
            prefix: data.data.prefix,
            next_number: data.data.next_number,
            padding: data.data.padding
          } : d))
        );
        setEditingId(null);
        setEditingField(null);
        setEditValue('');
      } else {
        setValidationError(data.message || 'Failed to update document number');
      }
    } catch (error) {
      console.error('Error updating document number:', error);
      setValidationError('Error updating document number');
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setEditingId(null);
    setEditingField(null);
    setEditValue('');
    setValidationError('');
  };

  const handleKeyDown = (e: React.KeyboardEvent, id: number) => {
    if (e.key === 'Enter') {
      handleSave(id);
    } else if (e.key === 'Escape') {
      handleCancel();
    }
  };

  // Filter and search logic
  const filteredDocuments = useMemo(() => {
    return documentNumbers.filter(doc => {
      const matchesSearch = searchQuery === '' ||
        doc.type.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.document_number_label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        doc.next_number.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesModule = moduleFilter === 'all' || doc.module === moduleFilter;

      return matchesSearch && matchesModule;
    });
  }, [documentNumbers, searchQuery, moduleFilter]);

  // Pagination
  const paginatedDocuments = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredDocuments.slice(startIdx, endIdx);
  }, [filteredDocuments, page, pageSize]);

  const totalPages = Math.ceil(filteredDocuments.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<DocumentNumber>[] = useMemo(() => [
    {
      key: 'module',
      label: 'Module',
      sortable: true,
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'type',
      label: 'Type',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'document_number_label',
      label: 'Document Number Label',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'last_number_used',
      label: 'Last Number Used',
      align: 'center',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'prefix',
      label: 'Prefix',
      align: 'center',
      render: (value, row: DocumentNumber) => {
        if (editingId === row.id && editingField === 'prefix') {
          return (
            <div>
              <input
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, row.id)}
                autoFocus
                style={{
                  fontSize: '12px',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  border: validationError ? '1px solid #ef4444' : '1px solid #3b82f6',
                  width: '140px'
                }}
                placeholder="e.g., ATSB-2025-"
              />
              {validationError && (
                <div style={{ fontSize: '10px', color: '#ef4444', marginTop: '2px' }}>
                  {validationError}
                </div>
              )}
            </div>
          );
        }
        return (
          <span
            style={{
              fontSize: '12px',
              color: '#059669',
              fontWeight: 500,
              fontFamily: 'monospace',
              backgroundColor: '#d1fae5',
              padding: '2px 6px',
              borderRadius: '4px'
            }}
          >
            {String(value)}
          </span>
        );
      }
    },
    {
      key: 'next_number',
      label: 'Next Number',
      align: 'center',
      render: (value, row: DocumentNumber) => {
        // Extract number part only (remove prefix)
        const numberPart = String(value).startsWith(row.prefix)
          ? String(value).substring(row.prefix.length)
          : String(value);

        if (editingId === row.id && editingField === 'next_number') {
          return (
            <div>
              <input
                type="text"
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, row.id)}
                autoFocus
                style={{
                  fontSize: '12px',
                  padding: '4px 8px',
                  borderRadius: '4px',
                  border: validationError ? '1px solid #ef4444' : '1px solid #3b82f6',
                  width: '100px'
                }}
                placeholder="e.g., 0001"
              />
              {validationError && (
                <div style={{ fontSize: '10px', color: '#ef4444', marginTop: '2px' }}>
                  {validationError}
                </div>
              )}
            </div>
          );
        }
        return (
          <span
            style={{
              fontSize: '12px',
              color: '#1f2937',
              fontWeight: 600,
              fontFamily: 'monospace',
              backgroundColor: '#f3f4f6',
              padding: '2px 6px',
              borderRadius: '4px'
            }}
          >
            {numberPart}
          </span>
        );
      }
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '180px',
      render: (_, row: DocumentNumber) => {
        if (!row.editable) {
          return (
            <span style={{ fontSize: '11px', color: '#9ca3af' }}>
              Not Editable
            </span>
          );
        }

        if (editingId === row.id) {
          return (
            <div className="d-flex gap-2 justify-content-center">
              <button
                onClick={() => handleSave(row.id)}
                disabled={saving}
                className="btn btn-sm btn-success"
                style={{ fontSize: '11px', padding: '4px 8px' }}
              >
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                onClick={handleCancel}
                disabled={saving}
                className="btn btn-sm btn-secondary"
                style={{ fontSize: '11px', padding: '4px 8px' }}
              >
                Cancel
              </button>
            </div>
          );
        }

        return (
          <div className="d-flex gap-1 justify-content-center">
            <button
              onClick={() => handleEdit(row.id, 'prefix', row.prefix)}
              className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
              style={{ fontSize: '10px', padding: '4px 8px' }}
              title="Edit Prefix"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '14px', lineHeight: 1 }}>
                edit
              </span>
              <span>Prefix</span>
            </button>
            <button
              onClick={() => handleEdit(row.id, 'next_number', row.next_number, row.prefix)}
              className="btn btn-sm btn-outline-primary d-flex align-items-center gap-1"
              style={{ fontSize: '10px', padding: '4px 8px' }}
              title="Edit Next Number"
            >
              <span className="material-symbols-outlined" style={{ fontSize: '14px', lineHeight: 1 }}>
                edit
              </span>
              <span>Number</span>
            </button>
          </div>
        );
      }
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  ], [editingId, editingField, editValue, saving, validationError]);

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "50vh" }}>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading document numbers...</p>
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
            Document Numbers
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage document numbering sequences for all accounting modules
          </p>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by type, document number, or next number..."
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
            value={moduleFilter}
            onChange={(e) => setModuleFilter(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
            }}
          >
            <option value="all">All Modules</option>
            <option value="AP">Account Payable</option>
            <option value="AR">Account Receivable</option>
            <option value="CASH">Cash</option>
            <option value="GENERAL LEDGER">General Ledger</option>
            <option value="PURCHASES">Purchases</option>
            <option value="SALES">Sales</option>
            <option value="STOCK">Stock</option>
          </select>
        </div>
        <div className="col-md-2">
          <button
            type="button"
            className="btn btn-outline-danger w-100"
            onClick={() => {
              setSearchQuery('');
              setModuleFilter('all');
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
        <AdminTable<DocumentNumber>
          columns={tableColumns}
          data={paginatedDocuments}
          emptyMessage="No document numbers found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredDocuments.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredDocuments.length)} of {filteredDocuments.length} document numbers
        </div>
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>
    </div>
  );
}

