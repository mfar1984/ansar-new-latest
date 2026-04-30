'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';
import Pagination from '@/components/Pagination';

interface SalesCreditNote {
  id: number;
  credit_note_no: string;
  credit_note_date: string;
  customer_id: number;
  customer_name: string;
  original_invoice_id: number | null;
  original_invoice_no: string | null;
  location: string;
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
  unit_cost: number;
  tax_code_id: number | null;
  tax_code: string;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

interface Customer {
  id: number;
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

interface Location {
  id: number;
  location_code: string;
  location_name: string;
}

interface InvoiceItem {
  invoice_date: string;
  currency: string;
  product_id: number | null;
  item_code: string;
  description: string;
  quantity: number;
  uom: string;
  available_qty: number;
  unit_price: number;
  unit_cost: number;
  tax_code_id: number | null;
  tax_code: string;
  tax_rate: number;
}

interface ReferenceInvoice {
  date: string;
  doc_no: string;
  einvoice: string;
  currency: string;
  amount: number;
}

export default function SalesCreditNotesManagement() {
  const [creditNotes, setCreditNotes] = useState<SalesCreditNote[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCreditNote, setSelectedCreditNote] = useState<SalesCreditNote | null>(null);
  const [saving, setSaving] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [einvoiceStatusFilter, setEinvoiceStatusFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  // Transfer from Invoice modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferInvoiceNo, setTransferInvoiceNo] = useState('');
  const [transferInvoiceItems, setTransferInvoiceItems] = useState<InvoiceItem[]>([]);
  const [loadingTransfer, setLoadingTransfer] = useState(false);

  // Reference Document modal
  const [showReferenceModal, setShowReferenceModal] = useState(false);
  const [referenceInvoiceNo, setReferenceInvoiceNo] = useState('');
  const [referenceInvoices, setReferenceInvoices] = useState<ReferenceInvoice[]>([]);
  const [selectedReferenceInvoices, setSelectedReferenceInvoices] = useState<ReferenceInvoice[]>([]);

  // Approve/Reject modal
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalData, setApprovalData] = useState({
    action: 'approve' as 'approve' | 'reject',
    review_remarks: ''
  });

  // LHDN Submit modal
  const [showLHDNSubmitModal, setShowLHDNSubmitModal] = useState(false);
  const [submittingLHDN, setSubmittingLHDN] = useState(false);

  // LHDN Cancel modal
  const [showLHDNCancelModal, setShowLHDNCancelModal] = useState(false);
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
    credit_note_no: '',
    credit_note_date: new Date().toISOString().split('T')[0],
    customer_id: '',
    contact_person: '',
    contact_phone: '',
    currency: 'MYR',
    exchange_rate: '1.000000',
    location: '',
    salesperson: '',
    tags: '',
    reason: '',
    remark: '',
    tax_mode: 'exclusive' as 'exclusive' | 'inclusive',
    status: 'draft',
    original_invoice_id: null as number | null,
    original_invoice_no: ''
  });

  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  useEffect(() => {
    fetchCreditNotes();
    fetchCustomers();
    fetchProducts();
    fetchTaxCodes();
    fetchLocations();
  }, []);

  const fetchCreditNotes = async () => {
    try {
      const response = await fetch('/api/accounting/sales/credit-notes');
      if (response.ok) {
        const data = await response.json();
        setCreditNotes(data.creditNotes || []);
      }
    } catch (error) {
      console.error('Error fetching credit notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      const response = await fetch('/api/accounting/customers');
      if (response.ok) {
        const data = await response.json();
        // API returns array directly
        setCustomers(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await fetch('/api/accounting/products');
      if (response.ok) {
        const data = await response.json();
        // Products API returns array directly
        setProducts(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchTaxCodes = async () => {
    try {
      const response = await fetch('/api/accounting/tax');
      if (response.ok) {
        const data = await response.json();
        // Tax API returns { success: true, taxes: [...] }
        if (data && data.success && Array.isArray(data.taxes)) {
          setTaxCodes(data.taxes);
        } else {
          setTaxCodes([]);
        }
      }
    } catch (error) {
      console.error('Error fetching tax codes:', error);
    }
  };

  const fetchLocations = async () => {
    try {
      const response = await fetch('/api/locations');
      if (response.ok) {
        const data = await response.json();
        setLocations(data.locations || []);
      }
    } catch (error) {
      console.error('Error fetching locations:', error);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      credit_note_no: '',
      credit_note_date: new Date().toISOString().split('T')[0],
      customer_id: '',
      contact_person: '',
      contact_phone: '',
      currency: 'MYR',
      exchange_rate: '1.000000',
      location: '',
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

  const handleEdit = (creditNote: SalesCreditNote) => {
    setModalMode('edit');
    setSelectedCreditNote(creditNote);
    fetchCreditNoteDetails(creditNote.id);
    setShowModal(true);
  };

  const fetchCreditNoteDetails = async (id: number) => {
    try {
      const response = await fetch(`/api/accounting/sales/credit-notes?id=${id}`);
      if (response.ok) {
        const data = await response.json();
        if (data.success && data.creditNote) {
          const cn = data.creditNote;
          setFormData({
            credit_note_no: cn.credit_note_no || '',
            credit_note_date: cn.credit_note_date || '',
            customer_id: String(cn.customer_id || ''),
            contact_person: cn.contact_person || '',
            contact_phone: cn.contact_phone || '',
            currency: cn.currency || 'MYR',
            exchange_rate: String(cn.exchange_rate || '1.000000'),
            location: cn.location || '',
            salesperson: cn.salesperson || '',
            tags: cn.tags || '',
            reason: cn.reason || '',
            remark: cn.remark || '',
            tax_mode: cn.tax_mode || 'exclusive',
            status: cn.status || 'draft',
            original_invoice_id: cn.original_invoice_id,
            original_invoice_no: cn.original_invoice_no || ''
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
            unit_cost: parseFloat(item.unit_cost) || 0,
            tax_code_id: item.tax_code_id,
            tax_code: item.tax_code || '',
            tax_rate: parseFloat(item.tax_rate) || 0,
            tax_amount: parseFloat(item.tax_amount) || 0,
            line_total: parseFloat(item.line_total) || 0
          }));

          setLineItems(convertedItems);
        }
      }
    } catch (error) {
      console.error('Error fetching credit note details:', error);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this credit note?')) return;

    try {
      const response = await fetch('/api/accounting/sales/credit-notes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });

      if (response.ok) {
        alert('Credit note deleted successfully');
        fetchCreditNotes();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to delete credit note');
      }
    } catch (error) {
      console.error('Error deleting credit note:', error);
      alert('Error deleting credit note');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...formData,
        customer_id: parseInt(formData.customer_id),
        exchange_rate: parseFloat(formData.exchange_rate),
        subtotal: calculateSubtotal(),
        tax_amount: calculateTaxAmount(),
        total_amount: calculateTotal(),
        items: lineItems,
        created_by: 1
      };

      const url = '/api/accounting/sales/credit-notes';
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      if (modalMode === 'edit' && selectedCreditNote) {
        (payload as any).id = selectedCreditNote.id;
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        alert(`Credit note ${modalMode === 'create' ? 'created' : 'updated'} successfully`);
        setShowModal(false);
        fetchCreditNotes();
      } else {
        const error = await response.json();
        alert(error.error || `Failed to ${modalMode} credit note`);
      }
    } catch (error) {
      console.error(`Error ${modalMode}ing credit note:`, error);
      alert(`Error ${modalMode}ing credit note`);
    } finally {
      setSaving(false);
    }
  };

  // Transfer from Invoice
  const handleTransferFromInvoice = async () => {
    if (!transferInvoiceNo.trim()) {
      alert('Please enter an invoice number');
      return;
    }

    setLoadingTransfer(true);
    try {
      const response = await fetch(`/api/accounting/sales/credit-notes/transfer-from-invoice?invoice_no=${transferInvoiceNo}`);

      if (response.ok) {
        const data = await response.json();
        const items = data.items || [];

        // Convert to line items with return quantity input
        const convertedItems: InvoiceItem[] = items.map((item: any) => ({
          invoice_date: data.invoice_date,
          currency: data.currency,
          product_id: item.product_id || null,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: parseFloat(item.quantity || 0),
          uom: item.uom || '',
          available_qty: parseFloat(item.quantity || 0),
          unit_price: parseFloat(item.unit_price || 0),
          unit_cost: parseFloat(item.unit_cost || 0),
          tax_code_id: item.tax_code_id || null,
          tax_code: item.tax_code || '',
          tax_rate: parseFloat(item.tax_rate || 0)
        }));

        setTransferInvoiceItems(convertedItems);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to fetch invoice');
      }
    } catch (error) {
      console.error('Error fetching invoice:', error);
      alert('Error fetching invoice');
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferConfirm = () => {
    // Add items with return quantity to line items
    const newItems: LineItem[] = transferInvoiceItems
      .filter((item: any) => item.return_qty && parseFloat(item.return_qty) > 0)
      .map((item: any, index: number) => {
        const returnQty = parseFloat(item.return_qty);
        const unitPrice = parseFloat(item.unit_price);
        const unitCost = parseFloat(item.unit_cost || 0);
        const taxRate = parseFloat(item.tax_rate || 0);
        const lineTotal = returnQty * unitPrice;
        const taxAmount = lineTotal * (taxRate / 100);

        return {
          line_no: lineItems.length + index + 1,
          product_id: item.product_id || null,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: returnQty,
          uom: item.uom || '',
          unit_price: unitPrice,
          unit_cost: unitCost,
          tax_code_id: item.tax_code_id || null,
          tax_code: item.tax_code || '',
          tax_rate: taxRate,
          tax_amount: taxAmount,
          line_total: lineTotal
        };
      });

    if (newItems.length === 0) {
      alert('Please enter return quantity for at least one item');
      return;
    }

    setLineItems([...lineItems, ...newItems]);
    setShowTransferModal(false);
    setTransferInvoiceNo('');
    setTransferInvoiceItems([]);
  };

  // Reference Document (Select Invoice)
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
    if (selectedReferenceInvoices.find(inv => inv.doc_no === invoice.doc_no)) {
      return; // Already added
    }
    setSelectedReferenceInvoices([...selectedReferenceInvoices, invoice]);
  };

  const handleRemoveReferenceInvoice = (docNo: string) => {
    setSelectedReferenceInvoices(selectedReferenceInvoices.filter(inv => inv.doc_no !== docNo));
  };

  const handleReferenceConfirm = () => {
    if (selectedReferenceInvoices.length > 0) {
      // Set the first selected invoice as the original invoice
      const firstInvoice = selectedReferenceInvoices[0];
      setFormData({
        ...formData,
        original_invoice_no: firstInvoice.doc_no
      });
    }
    setShowReferenceModal(false);
  };

  // Approve/Reject
  const handleApproveClick = (creditNote: SalesCreditNote) => {
    setSelectedCreditNote(creditNote);
    setApprovalData({ action: 'approve', review_remarks: '' });
    setShowApproveModal(true);
  };

  const handleApprovalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedCreditNote) return;

    try {
      const response = await fetch('/api/accounting/sales/credit-notes/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedCreditNote.id,
          action: approvalData.action,
          review_remarks: approvalData.review_remarks,
          approved_by: 1
        })
      });

      if (response.ok) {
        alert(`Credit note ${approvalData.action}d successfully`);
        setShowApproveModal(false);
        setApprovalData({ action: 'approve', review_remarks: '' }); // Reset form
        fetchCreditNotes();
      } else {
        const error = await response.json();
        alert(error.error || `Failed to ${approvalData.action} credit note`);
      }
    } catch (error) {
      console.error(`Error ${approvalData.action}ing credit note:`, error);
      alert(`Error ${approvalData.action}ing credit note`);
    }
  };

  // LHDN Submit
  const handleLHDNSubmit = async () => {
    if (!selectedCreditNote) return;

    setSubmittingLHDN(true);
    try {
      const response = await fetch('/api/accounting/sales/credit-notes/lhdn-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedCreditNote.id })
      });

      if (response.ok) {
        const data = await response.json();
        alert('Credit note submitted to LHDN successfully');
        setShowLHDNSubmitModal(false);
        fetchCreditNotes();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to submit to LHDN');
      }
    } catch (error) {
      console.error('Error submitting to LHDN:', error);
      alert('Error submitting to LHDN');
    } finally {
      setSubmittingLHDN(false);
    }
  };

  // LHDN Cancel
  const handleLHDNCancel = async () => {
    if (!selectedCreditNote || !cancelReason.trim()) {
      alert('Please enter a cancellation reason');
      return;
    }

    setCancellingLHDN(true);
    try {
      const response = await fetch('/api/accounting/sales/credit-notes/lhdn-cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedCreditNote.id,
          reason: cancelReason
        })
      });

      const data = await response.json();
      if (data.success) {
        alert('e-Invoice cancelled successfully');
        setShowLHDNCancelModal(false);
        setCancelReason('');
        fetchCreditNotes();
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
      alert('Error cancelling e-Invoice');
    } finally {
      setCancellingLHDN(false);
    }
  };

  // Line Items
  const handleAddLine = () => {
    const newLineNo = lineItems.length > 0 ? Math.max(...lineItems.map(item => item.line_no)) + 1 : 1;
    setLineItems([...lineItems, {
      line_no: newLineNo,
      product_id: null,
      item_code: '',
      description: '',
      quantity: 0,
      uom: '',
      unit_price: 0,
      unit_cost: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    }]);
  };

  const handleRemoveLine = (lineNo: number) => {
    setLineItems(lineItems.filter(item => item.line_no !== lineNo));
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
      unit_cost: 0,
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
      unit_cost: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    };
    const newItems = [...lineItems];
    newItems.splice(index, 0, newItem);
    const renumbered = newItems.map((item, idx) => ({
      ...item,
      line_no: idx + 1
    }));
    setLineItems(renumbered);
  };

  const removeLineItem = (index: number) => {
    const newItems = lineItems.filter((_, idx) => idx !== index);
    const renumbered = newItems.map((item, idx) => ({
      ...item,
      line_no: idx + 1
    }));
    setLineItems(renumbered);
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
        newItems[index].unit_cost = product.unit_cost || 0;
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
      const totalWithTax = qty * price;
      item.line_total = totalWithTax / (1 + taxRate / 100);
      item.tax_amount = totalWithTax - item.line_total;
    }

    setLineItems(newItems);
  };

  const handleLineChange = (lineNo: number, field: keyof LineItem, value: any) => {
    setLineItems(lineItems.map(item => {
      if (item.line_no === lineNo) {
        const updated = { ...item, [field]: value };

        // Auto-populate from product
        if (field === 'product_id' && value) {
          const product = products.find(p => p.id === parseInt(value));
          if (product) {
            updated.item_code = product.code;
            updated.description = product.name;
            updated.unit_price = product.unit_price;
            updated.unit_cost = product.unit_cost || 0;
            updated.uom = product.uom_name || product.base_uom_name;
            updated.tax_code_id = product.tax_code_id;

            const taxCode = taxCodes.find(t => t.id === product.tax_code_id);
            if (taxCode) {
              updated.tax_code = taxCode.tax_code;
              updated.tax_rate = taxCode.rate;
            }
          }
        }

        // Recalculate line total and tax
        const qty = parseFloat(String(updated.quantity)) || 0;
        const price = parseFloat(String(updated.unit_price)) || 0;
        const taxRate = parseFloat(String(updated.tax_rate)) || 0;

        if (formData.tax_mode === 'exclusive') {
          updated.line_total = qty * price;
          updated.tax_amount = updated.line_total * (taxRate / 100);
        } else {
          const totalWithTax = qty * price;
          updated.line_total = totalWithTax / (1 + taxRate / 100);
          updated.tax_amount = totalWithTax - updated.line_total;
        }

        return updated;
      }
      return item;
    }));
  };

  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => sum + (parseFloat(String(item.line_total)) || 0), 0);
  };

  const calculateTaxAmount = () => {
    return lineItems.reduce((sum, item) => sum + (parseFloat(String(item.tax_amount)) || 0), 0);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTaxAmount();
  };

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
    failed: '#dc2626'
  };

  // Filter and pagination
  const filteredCreditNotes = useMemo(() => {
    return creditNotes.filter(cn => {
      const matchesSearch = !searchQuery ||
        cn.credit_note_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cn.customer_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (cn.original_invoice_no && cn.original_invoice_no.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || cn.status === statusFilter;
      const matchesEinvoiceStatus = einvoiceStatusFilter === 'all' || cn.einvoice_status === einvoiceStatusFilter;

      return matchesSearch && matchesStatus && matchesEinvoiceStatus;
    });
  }, [creditNotes, searchQuery, statusFilter, einvoiceStatusFilter]);

  const totalPages = Math.ceil(filteredCreditNotes.length / pageSize);
  const paginatedCreditNotes = filteredCreditNotes.slice((page - 1) * pageSize, page * pageSize);

  // AdminTable columns
  const columns: AdminTableColumn<SalesCreditNote>[] = useMemo(() => [
    {
      key: 'credit_note_no',
      label: 'CREDIT NOTE NO',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'credit_note_date',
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
      key: 'location',
      label: 'Location',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937' }}>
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

        // Show Submit to LHDN button for approved credit notes that haven't been submitted
        if (row.status === 'approved' && row.einvoice_status === 'not_submitted') {
          actions.push({
            type: 'custom' as const,
            icon: 'cloud_upload',
            title: 'Submit to LHDN',
            onClick: () => {
              setSelectedCreditNote(row);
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
              setSelectedCreditNote(row);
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
          <p className="text-muted mt-3" style={{ fontSize: '11px' }}>Loading credit notes...</p>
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
            Sales Credit Notes
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage sales credit notes (returns with inventory impact)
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
          Create Credit Note
        </button>
      </div>

      {/* Filters */}
      <form className="row g-3 mb-4" style={{ backgroundColor: '#f9fafb', padding: '16px', borderRadius: '8px', border: '1px solid #e5e7eb' }}>
        <div className="col-md-4">
          <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>Search</label>
          <input
            type="text"
            className="form-control form-control-sm"
            placeholder="Search by credit note no, customer, invoice..."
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
        data={paginatedCreditNotes}
        emptyMessage="No credit notes found"
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="d-flex justify-content-between align-items-center mt-4">
          <div style={{ fontSize: '11px', color: '#6b7280' }}>
            Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, filteredCreditNotes.length)} of {filteredCreditNotes.length} entries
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
                  {modalMode === 'create' ? 'Create Sales Credit Note' : 'Edit Sales Credit Note'}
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

                      {/* Location */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                          Location
                        </label>
                        <select
                          className="form-select form-select-sm"
                          value={formData.location}
                          onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                          style={{ fontSize: '11px' }}
                        >
                          <option value="">Select Location</option>
                          {locations.map(location => (
                            <option key={location.id} value={location.location_code}>
                              {location.location_code} - {location.location_name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    {/* Right Column */}
                    <div className="col-md-6">
                      {/* Credit Note No */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Credit Note No</label>
                        <input
                          type="text"
                          className="form-control form-control-sm"
                          value={formData.credit_note_no}
                          readOnly
                          placeholder="Auto-generated"
                          style={{ fontSize: '11px', backgroundColor: '#f3f4f6' }}
                        />
                      </div>

                      {/* Credit Note Date */}
                      <div className="mb-3">
                        <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                          Date <span className="text-danger">*</span>
                        </label>
                        <input
                          type="date"
                          className="form-control form-control-sm"
                          value={formData.credit_note_date}
                          onChange={(e) => setFormData({ ...formData, credit_note_date: e.target.value })}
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

                  {/* Transfer From Invoice Button */}
                  {modalMode === 'create' && formData.customer_id && (
                    <div className="mb-3">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm d-flex align-items-center"
                        onClick={() => setShowTransferModal(true)}
                        style={{ fontSize: '11px', padding: '6px 12px' }}
                      >
                        <span className="material-symbols-outlined me-1" style={{ fontSize: '14px' }}>swap_horiz</span>
                        Transfer From Invoice
                      </button>
                    </div>
                  )}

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

                  {/* Line Items - NO HEADING */}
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
                            <th style={{ width: '100px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>
                              Unit Cost<span style={{ color: '#dc2626' }}>*</span>
                            </th>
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
                                  readOnly
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px',
                                    backgroundColor: '#f9fafb',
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
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  value={item.unit_cost}
                                  onChange={(e) => updateLineItem(index, 'unit_cost', parseFloat(e.target.value) || 0)}
                                  step="0.01"
                                  required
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

      {/* Transfer From Invoice Modal */}
      {showTransferModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg" style={{ maxWidth: '900px' }}>
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Transfer from Invoice
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowTransferModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <p style={{ fontSize: '11px', marginBottom: '12px' }}>
                  Enter the Invoice No. to find the document you wish to transfer and enter the Return Quantity.
                </p>

                {/* Invoice No Search */}
                <div className="mb-3">
                  <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>Invoice No.</label>
                  <div className="d-flex gap-2">
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={transferInvoiceNo}
                      onChange={(e) => setTransferInvoiceNo(e.target.value)}
                      placeholder="Enter invoice number"
                      style={{ fontSize: '11px' }}
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleTransferFromInvoice}
                      disabled={loadingTransfer}
                      style={{ fontSize: '11px', padding: '6px 16px', whiteSpace: 'nowrap' }}
                    >
                      {loadingTransfer ? 'Searching...' : 'Search'}
                    </button>
                  </div>
                </div>

                {/* Invoice Items Table */}
                {transferInvoiceItems.length > 0 && (
                  <div style={{ overflowX: 'auto', border: '1px solid #dee2e6', borderRadius: '2px' }}>
                    <table className="table table-sm mb-0" style={{ fontSize: '10px' }}>
                      <thead style={{ backgroundColor: '#f8f9fa' }}>
                        <tr>
                          <th style={{ padding: '8px' }}>Date</th>
                          <th style={{ padding: '8px' }}>Currency</th>
                          <th style={{ padding: '8px' }}>Item Code</th>
                          <th style={{ padding: '8px' }}>Description</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>QTY</th>
                          <th style={{ padding: '8px' }}>UOM</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Available QTY</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Return QTY</th>
                        </tr>
                      </thead>
                      <tbody>
                        {transferInvoiceItems.map((item, index) => (
                          <tr key={index}>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{item.invoice_date}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{item.currency}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{item.item_code}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{item.description}</td>
                            <td style={{ padding: '4px', textAlign: 'right', fontSize: '11px' }}>{item.quantity.toFixed(2)}</td>
                            <td style={{ padding: '4px', fontSize: '11px' }}>{item.uom}</td>
                            <td style={{ padding: '4px', textAlign: 'right', fontSize: '11px' }}>{item.available_qty.toFixed(2)}</td>
                            <td style={{ padding: '4px' }}>
                              <input
                                type="number"
                                className="form-control form-control-sm text-end"
                                placeholder="0.00"
                                step="0.01"
                                max={item.available_qty}
                                onChange={(e) => {
                                  const newItems = [...transferInvoiceItems];
                                  (newItems[index] as any).return_qty = e.target.value;
                                  setTransferInvoiceItems(newItems);
                                }}
                                style={{ fontSize: '11px', padding: '2px 4px', width: '100px' }}
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #dee2e6', padding: '12px 16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowTransferModal(false)}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleTransferConfirm}
                  disabled={transferInvoiceItems.length === 0}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  OK
                </button>
              </div>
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

                <div className="mt-3">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={selectedReferenceInvoices.length === 0}
                    style={{ fontSize: '11px', padding: '6px 16px' }}
                  >
                    Add
                  </button>
                </div>
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #dee2e6', padding: '12px 16px' }}>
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
      {showApproveModal && selectedCreditNote && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {approvalData.action === 'approve' ? 'Approve' : 'Reject'} Credit Note
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowApproveModal(false)}></button>
              </div>
              <form onSubmit={handleApprovalSubmit}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Credit Note No.
                    </label>
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedCreditNote.credit_note_no}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Customer
                    </label>
                    <div style={{ fontSize: '12px' }}>{selectedCreditNote.customer_name}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Total Amount
                    </label>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#10b981' }}>
                      MYR {selectedCreditNote.total_amount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}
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
                      Review Remarks
                    </label>
                    <textarea
                      className="form-control"
                      rows={3}
                      value={approvalData.review_remarks}
                      onChange={(e) => setApprovalData({ ...approvalData, review_remarks: e.target.value })}
                      placeholder="Enter review remarks (optional)"
                      style={{ fontSize: '11px', padding: '8px 12px', borderRadius: '2px' }}
                    />
                  </div>
                </div>
                <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                  <button
                    type="button"
                    onClick={() => setShowApproveModal(false)}
                    className="btn btn-outline-secondary"
                    style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className={`btn ${approvalData.action === 'approve' ? 'btn-success' : 'btn-danger'}`}
                    style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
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
      {showLHDNSubmitModal && selectedCreditNote && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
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
                  <p style={{ fontSize: '11px', marginBottom: '8px' }}>
                    <strong>Credit Note No:</strong> {selectedCreditNote.credit_note_no}
                  </p>
                  <p style={{ fontSize: '11px', marginBottom: '8px' }}>
                    <strong>Customer:</strong> {selectedCreditNote.customer_name}
                  </p>
                  <p style={{ fontSize: '11px', marginBottom: '8px' }}>
                    <strong>Total Amount:</strong> {selectedCreditNote.currency} {parseFloat(String(selectedCreditNote.total_amount)).toFixed(2)}
                  </p>
                </div>
                <div className="alert alert-info" style={{ fontSize: '11px', padding: '8px 12px', marginBottom: 0 }}>
                  <strong>Note:</strong> This will submit the credit note to LHDN MyInvois as Document Type 02 (Credit Note).
                </div>
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowLHDNSubmitModal(false)}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleLHDNSubmit}
                  disabled={submittingLHDN}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  {submittingLHDN ? 'Submitting...' : 'Submit to LHDN'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LHDN Cancel Modal */}
      {showLHDNCancelModal && selectedCreditNote && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Cancel e-Invoice
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowLHDNCancelModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <div className="mb-3">
                  <p style={{ fontSize: '11px', marginBottom: '8px' }}>
                    <strong>Credit Note No:</strong> {selectedCreditNote.credit_note_no}
                  </p>
                  <p style={{ fontSize: '11px', marginBottom: '8px' }}>
                    <strong>Customer:</strong> {selectedCreditNote.customer_name}
                  </p>
                </div>
                <div className="mb-3">
                  <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                    Cancellation Reason <span className="text-danger">*</span>
                  </label>
                  <textarea
                    className="form-control form-control-sm"
                    value={cancelReason}
                    onChange={(e) => setCancelReason(e.target.value)}
                    rows={3}
                    required
                    style={{ fontSize: '11px' }}
                  />
                </div>
                <div className="alert alert-warning" style={{ fontSize: '11px', padding: '8px 12px', marginBottom: 0 }}>
                  <strong>Warning:</strong> This action cannot be undone. The e-Invoice will be cancelled in LHDN MyInvois system.
                </div>
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowLHDNCancelModal(false)}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={handleLHDNCancel}
                  disabled={cancellingLHDN || !cancelReason.trim()}
                  style={{ fontSize: '11px', padding: '6px 16px' }}
                >
                  {cancellingLHDN ? 'Cancelling...' : 'Cancel e-Invoice'}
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
                        💡 You must cancel these documents first before cancelling this credit note.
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
                      3. Then return here to cancel this credit note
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

