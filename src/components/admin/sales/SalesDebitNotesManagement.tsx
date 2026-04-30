'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';
import Pagination from '@/components/Pagination';

interface SalesDebitNote {
  id: number;
  debit_note_no: string;
  debit_note_date: string;
  customer_id: number;
  customer_name: string;
  original_invoice_id: number | null;
  original_invoice_no: string | null;
  currency: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  status: 'draft' | 'approved' | 'cancelled';
  einvoice_status: 'not_submitted' | 'submitted' | 'validated' | 'cancelled' | 'rejected' | 'failed';
  einvoice_qr_code: string | null;
  einvoice_validation_link: string | null;
  created_at: string;
}

interface LineItem {
  id?: number;
  line_no: number;
  product_id: number | null;
  item_code: string;
  description: string;
  quantity: number;
  uom: string;
  unit_price: number;
  tax_code_id: number | null;
  tax_code: string;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

interface Customer {
  id: number;
  code: string;
  name: string;
  tin: string;
  registration_no: string;
  registration_no_type: string;
}

interface Product {
  id: number;
  code: string;
  name: string;
  unit_price: number;
  unit_cost: number;
  uom_name: string;
  base_uom_name: string;
  tax_code_id: number | null;
}

interface TaxCode {
  id: number;
  tax_code: string;
  rate: number;
}

interface ReferenceInvoice {
  date: string;
  doc_no: string;
  einvoice: string;
  currency: string;
  amount: number;
}

export default function SalesDebitNotesManagement() {
  const [debitNotes, setDebitNotes] = useState<SalesDebitNote[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedDebitNote, setSelectedDebitNote] = useState<SalesDebitNote | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [einvoiceStatusFilter, setEinvoiceStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  // Reference document states
  const [showReferenceModal, setShowReferenceModal] = useState(false);
  const [referenceInvoiceNo, setReferenceInvoiceNo] = useState('');
  const [referenceInvoices, setReferenceInvoices] = useState<ReferenceInvoice[]>([]);
  const [selectedReferenceInvoices, setSelectedReferenceInvoices] = useState<ReferenceInvoice[]>([]);

  // Approval states
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalData, setApprovalData] = useState({
    action: 'approve' as 'approve' | 'reject',
    remarks: ''
  });

  // LHDN states
  const [showLHDNSubmitModal, setShowLHDNSubmitModal] = useState(false);
  const [showLHDNCancelModal, setShowLHDNCancelModal] = useState(false);
  const [submittingLHDN, setSubmittingLHDN] = useState(false);
  const [cancellingLHDN, setCancellingLHDN] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  // LHDN Error Modal
  const [showLHDNErrorModal, setShowLHDNErrorModal] = useState(false);
  const [lhdnErrorData, setLhdnErrorData] = useState<{
    title: string;
    message: string;
    errorCode?: string;
    details?: string;
    activeDocuments?: string[];
  } | null>(null);

  // Form data
  const [formData, setFormData] = useState({
    debit_note_no: '',
    debit_note_date: new Date().toISOString().split('T')[0],
    customer_id: '',
    contact_person: '',
    contact_phone: '',
    currency: 'MYR',
    exchange_rate: '1.000000',
    salesperson: '',
    tags: '',
    reason: '',
    remark: '',
    tax_mode: 'exclusive' as 'exclusive' | 'inclusive',
    status: 'draft',
    original_invoice_id: null as number | null,
    original_invoice_no: ''
  });

  // Line items
  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  // Status colors
  const statusColors: Record<string, string> = {
    draft: '#6b7280',
    approved: '#10b981',
    cancelled: '#ef4444'
  };

  const einvoiceStatusColors: Record<string, string> = {
    not_submitted: '#6b7280',
    submitted: '#3b82f6',
    validated: '#10b981',
    cancelled: '#ef4444',
    rejected: '#f59e0b',
    failed: '#ef4444'
  };

  useEffect(() => {
    fetchDebitNotes();
    fetchDropdownData();
  }, []);

  const fetchDebitNotes = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/sales/debit-notes');
      const data = await response.json();
      if (data.success) {
        setDebitNotes(data.debitNotes || []);
      }
    } catch (error) {
      console.error('Error fetching debit notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdownData = async () => {
    try {
      const [customersRes, productsRes, taxCodesRes] = await Promise.all([
        fetch('/api/accounting/customers'),
        fetch('/api/accounting/products'),
        fetch('/api/accounting/tax')
      ]);

      const [customersData, productsData, taxCodesData] = await Promise.all([
        customersRes.json(),
        productsRes.json(),
        taxCodesRes.json()
      ]);

      // Customers API returns array directly
      setCustomers(Array.isArray(customersData) ? customersData : []);
      // Products API returns array directly
      setProducts(Array.isArray(productsData) ? productsData : []);
      // Tax API returns { success: true, taxes: [] }
      if (taxCodesData.success) setTaxCodes(taxCodesData.taxes || []);
    } catch (error) {
      console.error('Error fetching dropdown data:', error);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      debit_note_no: '',
      debit_note_date: new Date().toISOString().split('T')[0],
      customer_id: '',
      contact_person: '',
      contact_phone: '',
      currency: 'MYR',
      exchange_rate: '1.000000',
      salesperson: '',
      tags: '',
      reason: '',
      remark: '',
      tax_mode: 'exclusive',
      status: 'draft',
      original_invoice_id: null,
      original_invoice_no: ''
    });
    setLineItems([]);
    setShowModal(true);
  };

  const handleEdit = (debitNote: SalesDebitNote) => {
    setModalMode('edit');
    setSelectedDebitNote(debitNote);
    fetchDebitNoteDetails(debitNote.id);
    setShowModal(true);
  };

  const fetchDebitNoteDetails = async (id: number) => {
    try {
      const response = await fetch(`/api/accounting/sales/debit-notes?id=${id}`);
      const data = await response.json();
      if (data.success && data.debitNote) {
        const dn = data.debitNote;
        setFormData({
          debit_note_no: dn.debit_note_no || '',
          debit_note_date: dn.debit_note_date || new Date().toISOString().split('T')[0],
          customer_id: String(dn.customer_id || ''),
          contact_person: dn.contact_person || '',
          contact_phone: dn.contact_phone || '',
          currency: dn.currency || 'MYR',
          exchange_rate: String(dn.exchange_rate || '1.000000'),
          salesperson: dn.salesperson || '',
          tags: dn.tags || '',
          reason: dn.reason || '',
          remark: dn.remark || '',
          tax_mode: (dn.tax_mode || 'exclusive') as 'exclusive' | 'inclusive',
          status: dn.status || 'draft',
          original_invoice_id: dn.original_invoice_id || null,
          original_invoice_no: dn.original_invoice_no || ''
        });

        // Convert line items from database format (strings) to component format (numbers)
        const convertedItems = (data.items || []).map((item: any) => ({
          id: item.id,
          line_no: item.line_no,
          product_id: item.product_id,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: parseFloat(item.quantity) || 0,
          uom: item.uom || '',
          unit_price: parseFloat(item.unit_price) || 0,
          tax_code_id: item.tax_code_id,
          tax_code: item.tax_code || '',
          tax_rate: parseFloat(item.tax_rate) || 0,
          tax_amount: parseFloat(item.tax_amount) || 0,
          line_total: parseFloat(item.line_total) || 0
        }));

        setLineItems(convertedItems);
      }
    } catch (error) {
      console.error('Error fetching debit note details:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this debit note?')) return;

    try {
      const response = await fetch('/api/accounting/sales/debit-notes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });

      const data = await response.json();
      if (data.success) {
        alert('Debit note deleted successfully');
        fetchDebitNotes();
      } else {
        alert(data.error || 'Failed to delete debit note');
      }
    } catch (error) {
      console.error('Error deleting debit note:', error);
      alert('Failed to delete debit note');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (lineItems.length === 0) {
      alert('Please add at least one line item');
      return;
    }

    try {
      setSaving(true);
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      // Calculate totals
      const subtotal = calculateSubtotal();
      const tax_amount = calculateTaxAmount();
      const total_amount = calculateTotal();

      const payload = {
        ...(modalMode === 'edit' && { id: selectedDebitNote?.id }),
        ...formData,
        subtotal,
        tax_amount,
        total_amount,
        items: lineItems
      };

      const response = await fetch('/api/accounting/sales/debit-notes', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (data.success) {
        alert(`Debit note ${modalMode === 'create' ? 'created' : 'updated'} successfully`);
        setShowModal(false);
        fetchDebitNotes();
      } else {
        alert(data.error || `Failed to ${modalMode} debit note`);
      }
    } catch (error) {
      console.error(`Error ${modalMode}ing debit note:`, error);
      alert(`Failed to ${modalMode} debit note`);
    } finally {
      setSaving(false);
    }
  };

  // Reference document functions
  const handleSearchReferenceInvoice = async () => {
    if (!referenceInvoiceNo.trim()) {
      alert('Please enter an invoice number');
      return;
    }

    try {
      const response = await fetch(`/api/accounting/sales/invoices?search=${referenceInvoiceNo}&customer_id=${formData.customer_id}`);

      if (response.ok) {
        const data = await response.json();
        const invoices = data.invoices || [];

        const converted: ReferenceInvoice[] = invoices.map((inv: any) => ({
          date: inv.invoice_date,
          doc_no: inv.invoice_no,
          einvoice: inv.einvoice_status === 'submitted' ? 'Yes' : 'No',
          currency: inv.currency,
          amount: parseFloat(inv.total_amount)
        }));

        setReferenceInvoices(converted);
      } else {
        alert('Invoice not found');
      }
    } catch (error) {
      console.error('Error searching invoice:', error);
      alert('Error searching invoice');
    }
  };

  const handleAddReferenceInvoice = (invoice: ReferenceInvoice) => {
    const exists = selectedReferenceInvoices.some(inv => inv.doc_no === invoice.doc_no);
    if (exists) {
      setSelectedReferenceInvoices(selectedReferenceInvoices.filter(inv => inv.doc_no !== invoice.doc_no));
    } else {
      setSelectedReferenceInvoices([...selectedReferenceInvoices, invoice]);
    }
  };

  const handleRemoveReferenceInvoice = (docNo: string) => {
    setSelectedReferenceInvoices(selectedReferenceInvoices.filter(inv => inv.doc_no !== docNo));
  };

  const handleReferenceConfirm = () => {
    if (selectedReferenceInvoices.length > 0) {
      setFormData(prev => ({
        ...prev,
        original_invoice_no: selectedReferenceInvoices[0].doc_no
      }));
    }
    setShowReferenceModal(false);
  };

  // Approval functions
  const handleApproveClick = (debitNote: SalesDebitNote) => {
    setSelectedDebitNote(debitNote);
    setApprovalData({ action: 'approve', remarks: '' });
    setShowApproveModal(true);
  };

  const handleApprovalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    try {
      const response = await fetch('/api/accounting/sales/debit-notes/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedDebitNote?.id,
          action: approvalData.action,
          remarks: approvalData.remarks
        })
      });

      const data = await response.json();
      if (data.success) {
        alert(`Debit note ${approvalData.action}d successfully`);
        setShowApproveModal(false);
        fetchDebitNotes();
      } else {
        alert(data.error || `Failed to ${approvalData.action} debit note`);
      }
    } catch (error) {
      console.error(`Error ${approvalData.action}ing debit note:`, error);
      alert(`Failed to ${approvalData.action} debit note`);
    }
  };

  // LHDN functions
  const handleLHDNSubmit = async () => {
    try {
      setSubmittingLHDN(true);
      const response = await fetch('/api/accounting/sales/debit-notes/lhdn-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedDebitNote?.id })
      });

      const data = await response.json();
      if (data.success) {
        alert('Debit note submitted to LHDN successfully');
        setShowLHDNSubmitModal(false);
        fetchDebitNotes();
      } else {
        alert(data.error || 'Failed to submit to LHDN');
      }
    } catch (error) {
      console.error('Error submitting to LHDN:', error);
      alert('Failed to submit to LHDN');
    } finally {
      setSubmittingLHDN(false);
    }
  };

  const handleLHDNCancel = async () => {
    if (!cancelReason.trim()) {
      alert('Please enter cancellation reason');
      return;
    }

    try {
      setCancellingLHDN(true);
      const response = await fetch('/api/accounting/sales/debit-notes/lhdn-cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedDebitNote?.id,
          reason: cancelReason
        })
      });

      const data = await response.json();
      if (data.success) {
        alert('e-Invoice cancelled successfully');
        setShowLHDNCancelModal(false);
        setCancelReason('');
        fetchDebitNotes();
      } else {
        // Close cancel modal first
        setShowLHDNCancelModal(false);
        setCancelReason('');

        // Show proper error modal with details
        setLhdnErrorData({
          title: data.errorCode === 'ActiveReferencingDocuments'
            ? 'Cannot Cancel - Active Referencing Documents'
            : 'Failed to Cancel e-Invoice',
          message: data.error || 'Failed to cancel e-Invoice',
          errorCode: data.errorCode,
          details: data.details,
          activeDocuments: data.activeDocuments
        });
        setShowLHDNErrorModal(true);
      }
    } catch (error) {
      console.error('Error cancelling e-Invoice:', error);
      alert('Failed to cancel e-Invoice');
    } finally {
      setCancellingLHDN(false);
    }
  };

  // Line item functions (legacy - not used, kept for compatibility)
  const handleAddLine = () => {
    setLineItems([...lineItems, {
      line_no: lineItems.length + 1,
      product_id: null,
      item_code: '',
      description: '',
      quantity: 0,
      uom: '',
      unit_price: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    }]);
  };

  const handleRemoveLine = (index: number) => {
    setLineItems(lineItems.filter((_, i) => i !== index));
  };

  // New line item functions for modern design
  const addLineItem = () => {
    const newItem: LineItem = {
      line_no: lineItems.length + 1,
      product_id: null,
      item_code: '',
      description: '',
      quantity: 0,
      uom: '',
      unit_price: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    };
    setLineItems([...lineItems, newItem]);
  };

  const insertLineItem = (index: number) => {
    const newItem: LineItem = {
      line_no: index + 1,
      product_id: null,
      item_code: '',
      description: '',
      quantity: 0,
      uom: '',
      unit_price: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    };
    const newItems = [...lineItems];
    newItems.splice(index, 0, newItem);
    // Renumber line_no
    newItems.forEach((item, idx) => {
      item.line_no = idx + 1;
    });
    setLineItems(newItems);
  };

  const removeLineItem = (index: number) => {
    const newItems = lineItems.filter((_, idx) => idx !== index);
    // Renumber line_no
    newItems.forEach((item, idx) => {
      item.line_no = idx + 1;
    });
    setLineItems(newItems);
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: any) => {
    const newItems = [...lineItems];
    newItems[index] = { ...newItems[index], [field]: value };

    // Auto-populate from product
    if (field === 'product_id' && value) {
      const product = products.find(p => p.id === parseInt(value));
      if (product) {
        newItems[index].item_code = product.code;
        newItems[index].description = product.name;
        newItems[index].unit_price = product.unit_price;
        newItems[index].uom = product.uom_name || product.base_uom_name;
        newItems[index].tax_code_id = product.tax_code_id;

        const taxCode = taxCodes.find(t => t.id === product.tax_code_id);
        if (taxCode) {
          newItems[index].tax_code = taxCode.tax_code;
          newItems[index].tax_rate = taxCode.rate;
        }
      }
    }

    // Recalculate line total and tax
    const item = newItems[index];
    const qty = parseFloat(String(item.quantity)) || 0;
    const price = parseFloat(String(item.unit_price)) || 0;
    const taxRate = parseFloat(String(item.tax_rate)) || 0;

    if (formData.tax_mode === 'exclusive') {
      item.line_total = qty * price;
      item.tax_amount = item.line_total * (taxRate / 100);
    } else {
      item.line_total = qty * price;
      item.tax_amount = item.line_total - (item.line_total / (1 + taxRate / 100));
    }

    setLineItems(newItems);
  };



  // Calculation functions
  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => sum + item.line_total, 0);
  };

  const calculateTaxAmount = () => {
    return lineItems.reduce((sum, item) => sum + item.tax_amount, 0);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTaxAmount();
  };

  // Filter and pagination
  const filteredDebitNotes = useMemo(() => {
    return debitNotes.filter(dn => {
      const matchesSearch = !searchQuery ||
        dn.debit_note_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        dn.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (dn.original_invoice_no && dn.original_invoice_no.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || dn.status === statusFilter;
      const matchesEinvoiceStatus = einvoiceStatusFilter === 'all' || dn.einvoice_status === einvoiceStatusFilter;

      return matchesSearch && matchesStatus && matchesEinvoiceStatus;
    });
  }, [debitNotes, searchQuery, statusFilter, einvoiceStatusFilter]);

  const totalPages = Math.ceil(filteredDebitNotes.length / pageSize);
  const paginatedDebitNotes = filteredDebitNotes.slice((page - 1) * pageSize, page * pageSize);

  // AdminTable columns
  const columns: AdminTableColumn<SalesDebitNote>[] = useMemo(() => [
    {
      key: 'debit_note_no',
      label: 'DEBIT NOTE NO',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'debit_note_date',
      label: 'Date',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937' }}>
          {value ? new Date(String(value)).toLocaleDateString('en-GB') : '-'}
        </span>
      )
    },
    {
      key: 'customer_name',
      label: 'Customer',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937' }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'original_invoice_no',
      label: 'Original Invoice',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'total_amount',
      label: 'Total Amount',
      align: 'right' as const,
      render: (value, row) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {row.currency} {parseFloat(String(value)).toFixed(2)}
        </span>
      )
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center' as const,
      render: (value) => (
        <span style={{
          padding: '4px 8px',
          borderRadius: '2px',
          fontSize: '10px',
          fontWeight: 500,
          backgroundColor: statusColors[String(value)] + '20',
          color: statusColors[String(value)]
        }}>
          {String(value).toUpperCase()}
        </span>
      )
    },
    {
      key: 'einvoice_status',
      label: 'e-Invoice',
      align: 'center' as const,
      render: (value) => (
        <span style={{
          padding: '4px 8px',
          borderRadius: '2px',
          fontSize: '10px',
          fontWeight: 500,
          backgroundColor: einvoiceStatusColors[String(value)] + '20',
          color: einvoiceStatusColors[String(value)]
        }}>
          {String(value).replace('_', ' ').toUpperCase()}
        </span>
      )
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center' as const,
      width: '140px',
      render: (_, row) => {
        const actions = [];

        // Show approve button only for draft status
        if (row.status === 'draft') {
          actions.push({
            type: 'custom' as const,
            icon: 'check_circle',
            title: 'Approve/Reject',
            onClick: () => handleApproveClick(row),
            color: '#10b981'
          });
        }

        // Show Submit to LHDN button for approved debit notes that haven't been submitted
        if (row.status === 'approved' && row.einvoice_status === 'not_submitted') {
          actions.push({
            type: 'custom' as const,
            icon: 'cloud_upload',
            title: 'Submit to LHDN',
            onClick: () => {
              setSelectedDebitNote(row);
              setShowLHDNSubmitModal(true);
            },
            color: '#3b82f6'
          });
        }

        // Show Cancel e-Invoice button for submitted/validated invoices
        if (row.status === 'approved' && (row.einvoice_status === 'submitted' || row.einvoice_status === 'validated')) {
          actions.push({
            type: 'custom' as const,
            icon: 'cancel',
            title: 'Cancel e-Invoice',
            onClick: () => {
              setSelectedDebitNote(row);
              setShowLHDNCancelModal(true);
            },
            color: '#ef4444'
          });
        }

        // Edit and Delete only for draft
        if (row.status === 'draft' && row.einvoice_status === 'not_submitted') {
          actions.push(actionPresets.edit(() => handleEdit(row)));
          actions.push(actionPresets.delete(() => handleDelete(row.id)));
        }

        return <AdminTableActions actions={actions} />;
      }
    }
  ], []);

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "50vh" }}>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mt-3" style={{ fontSize: '11px' }}>Loading debit notes...</p>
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
            Sales Debit Notes
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage sales debit notes (additional charges - NO inventory impact)
          </p>
        </div>
        <button
          className="btn btn-primary d-flex align-items-center"
          onClick={handleCreate}
          style={{
            fontSize: '11px',
            padding: '8px 16px',
            fontWeight: 500
          }}
        >
          <span className="material-symbols-outlined me-2" style={{ fontSize: '16px' }}>add_circle</span>
          Create Debit Note
        </button>
      </div>

      {/* Filters */}
      <form className="row g-3 mb-4" style={{ backgroundColor: '#f9fafb', padding: '16px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
        <div className="col-md-4">
          <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>Search</label>
          <input
            type="text"
            className="form-control form-control-sm"
            placeholder="Search by debit note no, customer, invoice..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ fontSize: '11px' }}
          />
        </div>
        <div className="col-md-3">
          <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>Status</label>
          <select
            className="form-select form-select-sm"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ fontSize: '11px' }}
          >
            <option value="all">All Status</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
        <div className="col-md-3">
          <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>e-Invoice Status</label>
          <select
            className="form-select form-select-sm"
            value={einvoiceStatusFilter}
            onChange={(e) => setEinvoiceStatusFilter(e.target.value)}
            style={{ fontSize: '11px' }}
          >
            <option value="all">All e-Invoice Status</option>
            <option value="not_submitted">Not Submitted</option>
            <option value="submitted">Submitted</option>
            <option value="validated">Validated</option>
            <option value="cancelled">Cancelled</option>
            <option value="rejected">Rejected</option>
            <option value="failed">Failed</option>
          </select>
        </div>
        <div className="col-md-2 d-flex align-items-end">
          <button
            type="button"
            className="btn btn-outline-secondary w-100"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('all');
              setEinvoiceStatusFilter('all');
            }}
            style={{ fontSize: '11px', padding: '6px 10px' }}
          >
            Clear
          </button>
        </div>
      </form>

      {/* Table */}
      <AdminTable
        columns={columns}
        data={paginatedDebitNotes}
        emptyMessage="No debit notes found"
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="d-flex justify-content-between align-items-center mt-4">
          <div style={{ fontSize: '11px', color: '#6b7280' }}>
            Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, filteredDebitNotes.length)} of {filteredDebitNotes.length} entries
          </div>
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-xl" style={{ maxWidth: '1400px', margin: '1.75rem auto' }}>
            <div className="modal-content" style={{ fontSize: '11px', maxHeight: 'calc(100vh - 3.5rem)', display: 'flex', flexDirection: 'column' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px', flexShrink: 0 }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {modalMode === 'create' ? 'Create Sales Debit Note' : 'Edit Sales Debit Note'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div className="modal-body" style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>
                  <div className="row g-3">
                    {/* Left Column */}
                    <div className="col-md-6">
                      {/* Customer */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                          Customer <span className="text-danger">*</span>
                        </label>
                        <select
                          className="form-select form-select-sm"
                          value={formData.customer_id}
                          onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                          required
                          style={{ fontSize: '11px' }}
                        >
                          <option value="">Select Customer</option>
                          {customers.map(customer => (
                            <option key={customer.id} value={customer.id}>
                              {customer.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      {/* Contact Person */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Contact Person</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={formData.contact_person}
                          onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                          style={{ fontSize: '11px' }}
                        />
                      </div>

                      {/* Contact Phone */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Contact Phone</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={formData.contact_phone}
                          onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                          style={{ fontSize: '11px' }}
                        />
                      </div>

                      {/* Currency */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                          Currency <span className="text-danger">*</span>
                        </label>
                        <select
                          className="form-select form-select-sm"
                          value={formData.currency}
                          onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                          required
                          style={{ fontSize: '11px' }}
                        >
                          <option value="MYR">MYR</option>
                          <option value="USD">USD</option>
                          <option value="SGD">SGD</option>
                        </select>
                      </div>
                    </div>

                    {/* Right Column */}
                    <div className="col-md-6">
                      {/* Debit Note No */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Debit Note No</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={formData.debit_note_no}
                          readOnly
                          placeholder="Auto-generated"
                          style={{ fontSize: '11px', backgroundColor: '#f3f4f6' }}
                        />
                      </div>

                      {/* Debit Note Date */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                          Date <span className="text-danger">*</span>
                        </label>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          value={formData.debit_note_date}
                          onChange={(e) => setFormData({ ...formData, debit_note_date: e.target.value })}
                          required
                          style={{ fontSize: '11px' }}
                        />
                      </div>

                      {/* Tags */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Tags</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={formData.tags}
                          onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                          style={{ fontSize: '11px' }}
                        />
                      </div>

                      {/* Salesperson */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Salesperson</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={formData.salesperson}
                          onChange={(e) => setFormData({ ...formData, salesperson: e.target.value })}
                          style={{ fontSize: '11px' }}
                        />
                      </div>

                      {/* Reason */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Reason</label>
                        <textarea
                          className="form-control form-control-sm"
                          value={formData.reason}
                          onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                          rows={2}
                          style={{ fontSize: '11px' }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Invoice No (Reference Document) */}
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Invoice No.</label>
                    <div className="d-flex gap-2">
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={formData.original_invoice_no}
                        onChange={(e) => setFormData({ ...formData, original_invoice_no: e.target.value })}
                        style={{ fontSize: '11px' }}
                        placeholder="Enter or select invoice number"
                      />
                      <button
                        type="button"
                        className="btn btn-outline-secondary btn-sm"
                        onClick={() => setShowReferenceModal(true)}
                        style={{ fontSize: '11px', padding: '6px 12px', whiteSpace: 'nowrap' }}
                      >
                        Select Invoice
                      </button>
                    </div>
                  </div>

                  {/* Line Items */}
                  <div className="mt-4" style={{
                    border: '1px solid #e5e7eb',
                    borderRadius: '2px',
                    padding: '12px',
                    backgroundColor: 'white'
                  }}>
                    {/* Action Buttons */}
                    <div className="mb-3" style={{
                      display: 'flex',
                      gap: '8px',
                      alignItems: 'center',
                      padding: '8px',
                      backgroundColor: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: '2px'
                    }}>
                      <button type="button" className="btn btn-sm" onClick={addLineItem}
                        style={{
                          fontSize: '10px',
                          padding: '4px 8px',
                          border: '1px solid #d1d5db',
                          backgroundColor: 'white',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                        title="Add new line at the end">
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>add_circle</span>
                        <span>Add</span>
                      </button>
                      <button type="button" className="btn btn-sm"
                        onClick={() => lineItems.length > 0 && insertLineItem(0)}
                        disabled={lineItems.length === 0}
                        style={{
                          fontSize: '10px',
                          padding: '4px 8px',
                          border: '1px solid #d1d5db',
                          backgroundColor: 'white',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          opacity: lineItems.length === 0 ? 0.5 : 1
                        }}
                        title="Insert new line at the top">
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>add_circle</span>
                        <span>Insert</span>
                      </button>
                      <span className="material-symbols-outlined" style={{ fontSize: '16px', color: '#9ca3af' }}>link</span>
                    </div>

                    <div className="table-responsive mb-3">
                      <table className="table table-sm mb-0" style={{ fontSize: '11px' }}>
                        <thead style={{ backgroundColor: '#f9fafb', borderBottom: '1px solid #e5e7eb' }}>
                          <tr>
                            <th style={{ width: '30px', padding: '8px' }}></th>
                            <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151' }}>
                              Item Code<span style={{ color: '#dc2626' }}>*</span>
                            </th>
                            <th style={{ width: '200px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151' }}>Description</th>
                            <th style={{ width: '80px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Qty</th>
                            <th style={{ width: '80px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>UOM</th>
                            <th style={{ width: '100px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>Unit Price</th>
                            <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Tax</th>
                            <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>
                              Amount (RM)<span style={{ color: '#dc2626' }}>*</span>
                            </th>
                            <th style={{ width: '40px', padding: '8px' }}></th>
                          </tr>
                        </thead>
                        <tbody>
                          {lineItems.map((item, index) => (
                            <tr key={index} style={{
                              backgroundColor: index % 2 === 0 ? '#f0f9ff' : 'white',
                              borderBottom: '1px solid #e5e7eb'
                            }}>
                              <td style={{ padding: '6px 4px', verticalAlign: 'middle', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => insertLineItem(index)}
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 4px',
                                    border: 'none',
                                    backgroundColor: 'transparent',
                                    color: '#6b7280'
                                  }}
                                  title="Insert line above"
                                >
                                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>add_circle</span>
                                </button>
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle' }}>
                                <select
                                  className="form-select form-select-sm"
                                  value={item.product_id || ''}
                                  onChange={(e) => updateLineItem(index, 'product_id', e.target.value)}
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px'
                                  }}
                                >
                                  <option value="">Select</option>
                                  {products.map(product => (
                                    <option key={product.id} value={product.id}>
                                      {product.code}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle' }}>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.description}
                                  onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px'
                                  }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle', textAlign: 'center' }}>
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  value={item.quantity}
                                  onChange={(e) => updateLineItem(index, 'quantity', parseFloat(e.target.value) || 0)}
                                  step="0.01"
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px',
                                    textAlign: 'center'
                                  }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle' }}>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.uom}
                                  onChange={(e) => updateLineItem(index, 'uom', e.target.value)}
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px',
                                    textAlign: 'center'
                                  }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle' }}>
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  value={item.unit_price}
                                  onChange={(e) => updateLineItem(index, 'unit_price', parseFloat(e.target.value) || 0)}
                                  step="0.01"
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px',
                                    textAlign: 'right'
                                  }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle' }}>
                                <select
                                  className="form-select form-select-sm"
                                  value={item.tax_code_id || ''}
                                  onChange={(e) => {
                                    const taxCodeId = e.target.value ? parseInt(e.target.value) : null;
                                    updateLineItem(index, 'tax_code_id', taxCodeId);
                                    const taxCode = taxCodes.find(t => t.id === taxCodeId);
                                    if (taxCode) {
                                      updateLineItem(index, 'tax_code', taxCode.tax_code);
                                      updateLineItem(index, 'tax_rate', taxCode.rate);
                                    }
                                  }}
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px'
                                  }}
                                >
                                  <option value="">No Tax</option>
                                  {taxCodes.map(tax => (
                                    <option key={tax.id} value={tax.id}>
                                      {tax.tax_code} ({tax.rate}%)
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle', textAlign: 'right', fontSize: '10px', color: '#374151' }}>
                                {(item.line_total + item.tax_amount).toFixed(2)}
                              </td>
                              <td style={{ padding: '6px 4px', verticalAlign: 'middle', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => removeLineItem(index)}
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 4px',
                                    border: 'none',
                                    backgroundColor: 'transparent',
                                    color: '#dc2626'
                                  }}
                                  title="Remove line"
                                >
                                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>delete</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Totals - Right aligned */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      padding: '12px 8px',
                      borderTop: '2px solid #e5e7eb'
                    }}>
                      <div style={{ minWidth: '300px' }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '4px 0',
                          fontSize: '11px',
                          color: '#374151'
                        }}>
                          <span>Subtotal</span>
                          <span style={{ fontWeight: 500 }}>{calculateSubtotal().toFixed(2)}</span>
                        </div>
                        {formData.tax_mode === 'exclusive' && (
                          <div style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            padding: '4px 0',
                            fontSize: '11px',
                            color: '#374151'
                          }}>
                            <span>Tax</span>
                            <span style={{ fontWeight: 500 }}>{calculateTaxAmount().toFixed(2)}</span>
                          </div>
                        )}
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '8px 0',
                          fontSize: '12px',
                          fontWeight: 600,
                          color: '#111827',
                          borderTop: '1px solid #e5e7eb',
                          marginTop: '4px'
                        }}>
                          <span>Total</span>
                          <span>{formData.currency} {calculateTotal().toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Remark */}
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Remark</label>
                    <textarea
                      className="form-control form-control-sm"
                      value={formData.remark}
                      onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                      rows={3}
                      style={{ fontSize: '11px' }}
                    />
                  </div>
                </div>

                <div className="modal-footer" style={{ borderTop: '1px solid #dee2e6', padding: '12px 16px', flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowModal(false)}
                    style={{ fontSize: '11px', padding: '6px 16px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{ fontSize: '11px', padding: '6px 16px' }}
                  >
                    {saving ? 'Saving...' : (modalMode === 'create' ? 'Create' : 'Update')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Reference Document Modal */}
      {showReferenceModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Reference Document
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowReferenceModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <p style={{ fontSize: '11px', marginBottom: '12px' }}>
                  Select the reference invoice by searching for the Invoice number using the Invoice No. field below.
                </p>

                {/* Selected Reference Invoices */}
                {selectedReferenceInvoices.length > 0 && (
                  <div className="mb-3">
                    <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Reference Invoice(s)</label>
                    <table className="table table-sm" style={{ fontSize: '10px' }}>
                      <thead style={{ backgroundColor: '#f8f9fa' }}>
                        <tr>
                          <th style={{ padding: '8px' }}>Date</th>
                          <th style={{ padding: '8px' }}>Doc. No</th>
                          <th style={{ padding: '8px' }}>E-Invoice</th>
                          <th style={{ padding: '8px' }}>Currency</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Amount</th>
                          <th style={{ padding: '8px', width: '50px' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {selectedReferenceInvoices.map((inv, index) => (
                          <tr key={index}>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.date}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.doc_no}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.einvoice}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.currency}</td>
                            <td style={{ padding: '4px', textAlign: 'right', fontSize: '11px' }}>{inv.amount.toFixed(2)}</td>
                            <td style={{ padding: '4px', textAlign: 'center' }}>
                              <button
                                type="button"
                                className="btn btn-sm btn-link text-danger p-0"
                                onClick={() => handleRemoveReferenceInvoice(inv.doc_no)}
                                style={{ fontSize: '16px' }}
                              >
                                <span className="material-symbols-outlined">close</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {/* Search Invoice */}
                <div className="mb-3">
                  <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Invoice No.</label>
                  <div className="d-flex gap-2">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={referenceInvoiceNo}
                      onChange={(e) => setReferenceInvoiceNo(e.target.value)}
                      placeholder="Enter invoice number"
                      style={{ fontSize: '11px' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleSearchReferenceInvoice}
                      style={{ fontSize: '11px', padding: '6px 16px', whiteSpace: 'nowrap' }}
                    >
                      Search
                    </button>
                  </div>
                </div>

                {/* Search Results */}
                {referenceInvoices.length > 0 && (
                  <div style={{ overflowX: 'auto', border: '1px solid #dee2e6', borderRadius: '2px' }}>
                    <table className="table table-sm mb-0" style={{ fontSize: '10px' }}>
                      <thead style={{ backgroundColor: '#f8f9fa' }}>
                        <tr>
                          <th style={{ padding: '8px', width: '40px' }}></th>
                          <th style={{ padding: '8px' }}>Date</th>
                          <th style={{ padding: '8px' }}>Doc. No</th>
                          <th style={{ padding: '8px' }}>E-Invoice</th>
                          <th style={{ padding: '8px' }}>Currency</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {referenceInvoices.map((inv, index) => (
                          <tr key={index} style={{ cursor: 'pointer' }} onClick={() => handleAddReferenceInvoice(inv)}>
                            <td style={{ padding: '4px', textAlign: 'center' }}>
                              <input
                                type="checkbox"
                                checked={selectedReferenceInvoices.some(si => si.doc_no === inv.doc_no)}
                                onChange={() => handleAddReferenceInvoice(inv)}
                              />
                            </td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.date}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.doc_no}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.einvoice}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{inv.currency}</td>
                            <td style={{ padding: '4px', textAlign: 'right', fontSize: '11px' }}>{inv.amount.toFixed(2)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}


              </div>
              <div className="modal-footer" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowReferenceModal(false)}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleReferenceConfirm}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Approve/Reject Modal */}
      {showApproveModal && selectedDebitNote && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {approvalData.action === 'approve' ? 'Approve' : 'Reject'} Debit Note
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowApproveModal(false)}></button>
              </div>
              <form onSubmit={handleApprovalSubmit}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Debit Note No.
                    </label>
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedDebitNote.debit_note_no}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Customer
                    </label>
                    <div style={{ fontSize: '12px' }}>{selectedDebitNote.customer_name}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Total Amount
                    </label>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#10b981' }}>
                      MYR {selectedDebitNote.total_amount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}
                    </div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Action <span style={{ color: '#ef4444' }}>*</span>
                    </label>
                    <select
                      className="form-select"
                      required
                      value={approvalData.action}
                      onChange={(e) => setApprovalData({ ...approvalData, action: e.target.value as 'approve' | 'reject' })}
                      style={{ fontSize: '11px', padding: '8px 12px', borderRadius: '2px' }}
                    >
                      <option value="approve">Approve</option>
                      <option value="reject">Reject</option>
                    </select>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Remarks
                    </label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={approvalData.remarks}
                      onChange={(e) => setApprovalData({ ...approvalData, remarks: e.target.value })}
                      placeholder="Enter remarks (optional)"
                      style={{ fontSize: '11px', padding: '8px 12px', borderRadius: '2px' }}
                    />
                  </div>
                </div>
                <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                  <button
                    type="button"
                    onClick={() => setShowApproveModal(false)}
                    className="btn btn-outline-secondary"
                    style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={`btn ${approvalData.action === 'approve' ? 'btn-success' : 'btn-danger'}`}
                    style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                  >
                    <span className="material-symbols-outlined" style={{ fontSize: '16px', verticalAlign: 'middle', marginRight: '4px' }}>
                      {approvalData.action === 'approve' ? 'check_circle' : 'cancel'}
                    </span>
                    {approvalData.action === 'approve' ? 'Approve' : 'Reject'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* LHDN Submit Modal */}
      {showLHDNSubmitModal && selectedDebitNote && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Submit to LHDN MyInvois
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowLHDNSubmitModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Debit Note No.
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedDebitNote.debit_note_no}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Customer
                  </label>
                  <div style={{ fontSize: '12px' }}>{selectedDebitNote.customer_name}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Total Amount
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#10b981' }}>
                    MYR {Number(selectedDebitNote.total_amount || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="alert alert-info" style={{ fontSize: '11px', padding: '10px 12px', marginBottom: '16px', borderRadius: '2px' }}>
                  <strong>Note:</strong> This debit note will be submitted to LHDN MyInvois as an e-Invoice (Document Type 03 - Debit Note).
                </div>
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <button
                  type="button"
                  onClick={() => setShowLHDNSubmitModal(false)}
                  className="btn btn-outline-secondary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                  disabled={submittingLHDN}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleLHDNSubmit}
                  className="btn btn-primary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                  disabled={submittingLHDN}
                >
                  {submittingLHDN ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" style={{ width: '12px', height: '12px' }}></span>
                      Submitting...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined" style={{ fontSize: '16px', verticalAlign: 'middle', marginRight: '4px' }}>
                        cloud_upload
                      </span>
                      Submit to LHDN
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LHDN Cancel Modal */}
      {showLHDNCancelModal && selectedDebitNote && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500, color: '#ef4444' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '16px', verticalAlign: 'middle', marginRight: '6px' }}>
                    warning
                  </span>
                  Cancel e-Invoice
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowLHDNCancelModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Debit Note No.
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedDebitNote.debit_note_no}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Customer
                  </label>
                  <div style={{ fontSize: '12px' }}>{selectedDebitNote.customer_name}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Total Amount
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>
                    MYR {Number(selectedDebitNote.total_amount || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="alert alert-warning" style={{ fontSize: '11px', padding: '10px 12px', marginBottom: '16px', borderRadius: '2px' }}>
                  <strong>⚠️ Warning:</strong> This will permanently cancel the e-Invoice in LHDN MyInvois. This action cannot be undone.
                  <br /><br />
                  <strong>Note:</strong> Cancellation is only allowed within 72 hours of submission and if the original invoice is not cancelled.
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Reason for Cancellation <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <textarea
                    className="form-control"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    placeholder="Enter reason for cancellation (e.g., Wrong amount, Duplicate submission)"
                    rows={3}
                    style={{ fontSize: '11px', borderRadius: '2px' }}
                  />
                </div>
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowLHDNCancelModal(false);
                    setCancelReason('');
                  }}
                  className="btn btn-outline-secondary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                  disabled={cancellingLHDN}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleLHDNCancel}
                  className="btn btn-danger"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                  disabled={!cancelReason.trim() || cancellingLHDN}
                >
                  {cancellingLHDN ? (
                    <>
                      <span className="spinner-border spinner-border-sm me-2" style={{ width: '12px', height: '12px' }}></span>
                      Cancelling...
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined" style={{ fontSize: '16px', verticalAlign: 'middle', marginRight: '4px' }}>
                        cancel
                      </span>
                      Confirm Cancellation
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LHDN Error Modal */}
      {showLHDNErrorModal && lhdnErrorData && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content" style={{ borderRadius: '2px', border: '2px solid #ef4444' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 20px', backgroundColor: '#fef2f2' }}>
                <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600, color: '#dc2626', display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '20px' }}>
                    error
                  </span>
                  {lhdnErrorData.title}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => {
                    setShowLHDNErrorModal(false);
                    setLhdnErrorData(null);
                  }}
                  style={{ fontSize: '10px' }}
                ></button>
              </div>
              <div className="modal-body" style={{ padding: '20px' }}>
                {/* Error Code Badge */}
                {lhdnErrorData.errorCode && (
                  <div style={{ marginBottom: '16px' }}>
                    <span style={{
                      display: 'inline-block',
                      padding: '4px 12px',
                      backgroundColor: '#fee2e2',
                      color: '#991b1b',
                      fontSize: '11px',
                      fontWeight: 600,
                      borderRadius: '2px',
                      fontFamily: 'monospace'
                    }}>
                      {lhdnErrorData.errorCode}
                    </span>
                  </div>
                )}

                {/* Main Error Message */}
                <div style={{
                  padding: '12px 16px',
                  backgroundColor: '#fef2f2',
                  border: '1px solid #fecaca',
                  borderRadius: '2px',
                  marginBottom: '16px'
                }}>
                  <p style={{ fontSize: '12px', color: '#374151', margin: 0, lineHeight: '1.6' }}>
                    {lhdnErrorData.message}
                  </p>
                </div>

                {/* Details */}
                {lhdnErrorData.details && (
                  <div style={{ marginBottom: '16px' }}>
                    <h6 style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', marginBottom: '8px', textTransform: 'uppercase' }}>
                      Details
                    </h6>
                    <div style={{
                      padding: '12px 16px',
                      backgroundColor: '#f9fafb',
                      border: '1px solid #e5e7eb',
                      borderRadius: '2px'
                    }}>
                      <p style={{ fontSize: '11px', color: '#374151', margin: 0, lineHeight: '1.6', whiteSpace: 'pre-wrap' }}>
                        {lhdnErrorData.details}
                      </p>
                    </div>
                  </div>
                )}

                {/* Active Documents List */}
                {lhdnErrorData.activeDocuments && lhdnErrorData.activeDocuments.length > 0 && (
                  <div>
                    <h6 style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', marginBottom: '8px', textTransform: 'uppercase' }}>
                      Active Referencing Documents
                    </h6>
                    <div style={{
                      padding: '12px 16px',
                      backgroundColor: '#fffbeb',
                      border: '1px solid #fde68a',
                      borderRadius: '2px'
                    }}>
                      <ul style={{ margin: 0, paddingLeft: '20px' }}>
                        {lhdnErrorData.activeDocuments.map((doc, index) => (
                          <li key={index} style={{ fontSize: '11px', color: '#92400e', marginBottom: '4px' }}>
                            {doc}
                          </li>
                        ))}
                      </ul>
                      <p style={{ fontSize: '10px', color: '#92400e', margin: '12px 0 0 0', fontStyle: 'italic' }}>
                        💡 You must cancel these documents first before cancelling this debit note.
                      </p>
                    </div>
                  </div>
                )}

                {/* Help Text for ActiveReferencingDocuments */}
                {lhdnErrorData.errorCode === 'ActiveReferencingDocuments' && (
                  <div style={{
                    marginTop: '16px',
                    padding: '12px 16px',
                    backgroundColor: '#eff6ff',
                    border: '1px solid #bfdbfe',
                    borderRadius: '2px'
                  }}>
                    <p style={{ fontSize: '11px', color: '#1e40af', margin: 0, lineHeight: '1.6' }}>
                      <strong>ℹ️ How to resolve:</strong><br />
                      1. Check LHDN MyInvois Portal for referencing documents<br />
                      2. Cancel those documents in LHDN first<br />
                      3. Then return here to cancel this debit note
                    </p>
                  </div>
                )}
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 20px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowLHDNErrorModal(false);
                    setLhdnErrorData(null);
                  }}
                  className="btn btn-primary"
                  style={{ fontSize: '11px', padding: '8px 20px', borderRadius: '2px' }}
                >
                  OK, I Understand
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

