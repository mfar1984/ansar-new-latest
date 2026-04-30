"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface SupplierCreditNote {
  id: number;
  credit_note_no: string;
  credit_note_date: string;
  supplier_code: string;
  supplier_name: string;
  original_invoice_no: string;
  supplier_credit_note_no: string;
  total_amount: number;
  status: string;
  source_type: string;
  original_invoice_id: number | null;
  lhdn_document_id: string | null;
  lhdn_status: string | null;
  lhdn_qr_code: string | null;
  lhdn_validation_link: string | null;
  lhdn_validated_at: string | null;
  created_at: string;
}

interface ReferenceInvoice {
  date: string;
  doc_no: string;
  einvoice: string;
  currency: string;
  amount: number;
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

interface LineItem {
  line_no: number;
  product_id: number | null;
  item_code: string;
  description: string;
  quantity: number;
  uom: string;
  unit_price: number;
  discount_percent: number;
  discount_amount: number;
  tax_code_id: number | null;
  tax_code: string;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

interface Supplier {
  id: number;
  code: string;
  name: string;
  status: string;
}

interface PaymentTerm {
  id: number;
  code: string;
  description: string;
  status: string;
}

interface Product {
  id: number;
  code: string;
  name: string;
  base_uom_name: string;
  uom_name: string;
  unit_price: number;
  cost_price: number;
  purchase_tax_id: number | null;
  tax_code_id: number | null;
}

interface TaxCode {
  id: number;
  tax_code: string;
  description: string;
  rate: number;
  status: string;
}

interface UOM {
  id: number;
  code: string;
  name: string;
}

export default function SupplierCreditNotesManagement() {
  const [creditNotes, setCreditNotes] = useState<SupplierCreditNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCreditNote, setSelectedGrn] = useState<SupplierCreditNote | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalData, setApprovalData] = useState({
    action: 'approve' as 'approve' | 'reject',
    rejection_reason: ''
  });

  // Transfer from Invoice modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferInvoiceNo, setTransferInvoiceNo] = useState('');
  const [transferInvoiceItems, setTransferInvoiceItems] = useState<InvoiceItem[]>([]);
  const [loadingTransfer, setLoadingTransfer] = useState(false);

  // Reference Document modal (Select Invoice)
  const [showReferenceModal, setShowReferenceModal] = useState(false);
  const [referenceInvoiceNo, setReferenceInvoiceNo] = useState('');
  const [referenceInvoices, setReferenceInvoices] = useState<ReferenceInvoice[]>([]);
  const [selectedReferenceInvoices, setSelectedReferenceInvoices] = useState<ReferenceInvoice[]>([]);

  // Dropdown data
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);

  // Form data
  const [formData, setFormData] = useState({
    credit_note_date: new Date().toISOString().split('T')[0],
    supplier_id: '',
    original_invoice_no: '',
    supplier_credit_note_no: '',
    contact_person: '',
    contact_phone: '',
    currency: 'MYR',
    exchange_rate: 1.000000,
    payment_term_id: '',
    location: '',
    salesperson: '',
    tags: '',
    remark: '',
    subtotal: 0,
    tax_amount: 0,
    total_amount: 0,
    tax_mode: 'exclusive' as 'inclusive' | 'exclusive',
    status: 'draft',
    source_type: 'direct' as 'direct' | 'from_grn',
    original_invoice_id: null as number | null,
    has_lhdn_einvoice: false,
    lhdn_document_id: '',
    lhdn_status: 'not_applicable' as string
  });

  // LHDN state
  const [validatingLHDN, setValidatingLHDN] = useState(false);
  const [showLHDNQRModal, setShowLHDNQRModal] = useState(false);
  const [showLHDNDetailsModal, setShowLHDNDetailsModal] = useState(false);
  const [selectedLHDNInvoice, setSelectedLHDNInvoice] = useState<SupplierCreditNote | null>(null);
  const [lhdnQRCode, setLhdnQRCode] = useState<string | null>(null);
  const [lhdnValidationLink, setLhdnValidationLink] = useState<string | null>(null);

  // Line items
  const [items, setItems] = useState<LineItem[]>([{
    line_no: 1,
    product_id: null,
    item_code: '',
    description: '',
    quantity: 1,
    uom: '',
    unit_price: 0,
    discount_percent: 0,
    discount_amount: 0,
    tax_code_id: null,
    tax_code: '',
    tax_rate: 0,
    tax_amount: 0,
    line_total: 0
  }]);

  // Fetch Invoices
  useEffect(() => {
    fetchGrns();
    fetchDropdownData();
  }, []);

  const fetchGrns = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/purchases/supplier-creditNotes');
      const data = await response.json();
      if (data.success) {
        setCreditNotes(data.creditNotes || []);
      }
    } catch (error) {
      console.error('Error fetching supplier credit notes:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdownData = async () => {
    try {
      const [suppliersRes, paymentTermsRes, productsRes, taxCodesRes] = await Promise.all([
        fetch('/api/accounting/suppliers'),
        fetch('/api/accounting/payment-terms'),
        fetch('/api/accounting/products'),
        fetch('/api/accounting/tax')
      ]);

      const suppliersData = await suppliersRes.json();
      const paymentTermsData = await paymentTermsRes.json();
      const productsData = await productsRes.json();
      const taxCodesData = await taxCodesRes.json();

      // Suppliers API returns array directly
      if (Array.isArray(suppliersData)) {
        setSuppliers(suppliersData);
      } else {
        setSuppliers([]);
      }

      // Payment Terms API returns { success: true, paymentTerms: [...] }
      if (paymentTermsData && paymentTermsData.success && Array.isArray(paymentTermsData.paymentTerms)) {
        setPaymentTerms(paymentTermsData.paymentTerms);
      } else {
        setPaymentTerms([]);
      }

      // Products API returns array directly
      if (Array.isArray(productsData)) {
        setProducts(productsData);
      } else {
        setProducts([]);
      }

      // Tax API returns { success: true, taxes: [...] }
      if (taxCodesData && taxCodesData.success && Array.isArray(taxCodesData.taxes)) {
        setTaxCodes(taxCodesData.taxes);
      } else {
        setTaxCodes([]);
      }
    } catch (error) {
      console.error('Error fetching dropdown data:', error);
    }
  };

  // Calculate line total
  const calculateLineTotal = (item: LineItem): LineItem => {
    const quantity = item.quantity || 0;
    const unitPrice = item.unit_price || 0;
    const discountPercent = item.discount_percent || 0;
    const taxRate = item.tax_rate || 0;

    // Calculate discount amount
    const discountAmount = (unitPrice * quantity * discountPercent) / 100;

    // Calculate subtotal after discount
    const subtotal = (unitPrice * quantity) - discountAmount;

    // Calculate tax
    let taxAmount = 0;
    if (formData.tax_mode === 'exclusive') {
      taxAmount = (subtotal * taxRate) / 100;
    } else {
      // Inclusive: tax is already in the price
      taxAmount = subtotal - (subtotal / (1 + taxRate / 100));
    }

    // Calculate line total
    const lineTotal = formData.tax_mode === 'exclusive' ? subtotal + taxAmount : subtotal;

    return {
      ...item,
      discount_amount: parseFloat(discountAmount.toFixed(2)),
      tax_amount: parseFloat(taxAmount.toFixed(2)),
      line_total: parseFloat(lineTotal.toFixed(2))
    };
  };

  // Calculate document totals
  const calculateTotals = (lineItems: LineItem[]) => {
    let subtotal = 0;
    let taxAmount = 0;

    lineItems.forEach(item => {
      const quantity = item.quantity || 0;
      const unitPrice = item.unit_price || 0;
      const discountAmount = item.discount_amount || 0;

      const itemSubtotal = (unitPrice * quantity) - discountAmount;
      subtotal += itemSubtotal;
      taxAmount += item.tax_amount || 0;
    });

    const totalAmount = formData.tax_mode === 'exclusive' ? subtotal + taxAmount : subtotal;

    setFormData(prev => ({
      ...prev,
      subtotal: parseFloat(subtotal.toFixed(2)),
      tax_amount: parseFloat(taxAmount.toFixed(2)),
      total_amount: parseFloat(totalAmount.toFixed(2))
    }));
  };

  // Handle line item change
  const handleLineItemChange = (index: number, field: keyof LineItem, value: any) => {
    const updatedItems = [...items];
    updatedItems[index] = { ...updatedItems[index], [field]: value };

    // Auto-populate from product
    if (field === 'product_id' && value) {
      const product = products.find(p => p.id === parseInt(value));
      if (product) {
        updatedItems[index].item_code = product.code;
        updatedItems[index].description = product.name;
        updatedItems[index].unit_price = product.cost_price || product.unit_price || 0;
        updatedItems[index].uom = product.uom_name || product.base_uom_name || '';

        // Auto-populate tax
        const taxId = product.purchase_tax_id || product.tax_code_id;
        if (taxId) {
          const tax = taxCodes.find(t => t.id === taxId);
          if (tax) {
            updatedItems[index].tax_code_id = tax.id;
            updatedItems[index].tax_code = tax.tax_code;
            updatedItems[index].tax_rate = tax.rate;
          }
        }
      }
    }

    // Auto-populate from tax
    if (field === 'tax_code_id' && value) {
      const tax = taxCodes.find(t => t.id === parseInt(value));
      if (tax) {
        updatedItems[index].tax_code = tax.tax_code;
        updatedItems[index].tax_rate = tax.rate;
      }
    }

    // Recalculate line total
    updatedItems[index] = calculateLineTotal(updatedItems[index]);

    setItems(updatedItems);
    calculateTotals(updatedItems);
  };

  // Add new line
  const addLine = () => {
    const newLine: LineItem = {
      line_no: items.length + 1,
      product_id: null,
      item_code: '',
      description: '',
      quantity: 1,
      uom: '',
      unit_price: 0,
      discount_percent: 0,
      discount_amount: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    };
    const updatedItems = [...items, newLine];
    setItems(updatedItems);
  };

  // Insert line
  const insertLine = (index: number) => {
    const newLine: LineItem = {
      line_no: index + 1,
      product_id: null,
      item_code: '',
      description: '',
      quantity: 1,
      uom: '',
      unit_price: 0,
      discount_percent: 0,
      discount_amount: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    };
    const updatedItems = [...items];
    updatedItems.splice(index, 0, newLine);
    // Renumber lines
    updatedItems.forEach((item, idx) => {
      item.line_no = idx + 1;
    });
    setItems(updatedItems);
    calculateTotals(updatedItems);
  };

  // Remove line
  const removeLine = (index: number) => {
    if (items.length === 1) {
      alert('At least one line item is required');
      return;
    }
    const updatedItems = items.filter((_, i) => i !== index);
    // Renumber lines
    updatedItems.forEach((item, idx) => {
      item.line_no = idx + 1;
    });
    setItems(updatedItems);
    calculateTotals(updatedItems);
  };

  // Handle create
  const handleCreate = () => {
    setModalMode('create');
    setSelectedGrn(null);
    setFormData({
      credit_note_date: new Date().toISOString().split('T')[0],
      supplier_id: '',
      original_invoice_no: '',
      supplier_credit_note_no: '',
      contact_person: '',
      contact_phone: '',
      currency: 'MYR',
      exchange_rate: 1.000000,
      payment_term_id: '',
      location: '',
      salesperson: '',
      tags: '',
      remark: '',
      subtotal: 0,
      tax_amount: 0,
      total_amount: 0,
      tax_mode: 'exclusive',
      status: 'draft',
      source_type: 'direct',
      original_invoice_id: null,
      has_lhdn_einvoice: false,
      lhdn_document_id: '',
      lhdn_status: 'not_applicable'
    });
    setLhdnQRCode(null);
    setLhdnValidationLink(null);
    setItems([{
      line_no: 1,
      product_id: null,
      item_code: '',
      description: '',
      quantity: 1,
      uom: '',
      unit_price: 0,
      discount_percent: 0,
      discount_amount: 0,
      tax_code_id: null,
      tax_code: '',
      tax_rate: 0,
      tax_amount: 0,
      line_total: 0
    }]);
    setShowModal(true);
  };

  // Handle edit
  const handleEdit = async (invoice: SupplierCreditNote) => {
    setModalMode('edit');
    setSelectedGrn(invoice);

    try {
      const response = await fetch(`/api/accounting/purchases/supplier-creditNotes?id=${invoice.id}`);
      const data = await response.json();

      if (data.success && data.invoice) {
        const invoiceData = data.invoice;
        setFormData({
          credit_note_date: invoiceData.credit_note_date || '',
          supplier_id: String(invoiceData.supplier_id || ''),
          original_invoice_no: invoiceData.original_invoice_no || '',
          supplier_credit_note_no: invoiceData.supplier_credit_note_no || '',
          contact_person: invoiceData.contact_person || '',
          contact_phone: invoiceData.contact_phone || '',
          currency: invoiceData.currency || 'MYR',
          exchange_rate: parseFloat(invoiceData.exchange_rate) || 1.000000,
          payment_term_id: String(invoiceData.payment_term_id || ''),
          location: invoiceData.location || '',
          salesperson: invoiceData.salesperson || '',
          tags: invoiceData.tags || '',
          remark: invoiceData.remark || '',
          subtotal: parseFloat(invoiceData.subtotal) || 0,
          tax_amount: parseFloat(invoiceData.tax_amount) || 0,
          total_amount: parseFloat(invoiceData.total_amount) || 0,
          tax_mode: invoiceData.tax_mode || 'exclusive',
          status: invoiceData.status || 'draft',
          source_type: invoiceData.source_type || 'direct',
          original_invoice_id: invoiceData.original_invoice_id || null,
          has_lhdn_einvoice: !!(invoiceData.lhdn_document_id),
          lhdn_document_id: invoiceData.lhdn_document_id || '',
          lhdn_status: invoiceData.lhdn_status || 'not_applicable'
        });

        // Load LHDN QR code and validation link if available
        if (invoiceData.lhdn_qr_code) {
          setLhdnQRCode(invoiceData.lhdn_qr_code);
        }
        if (invoiceData.lhdn_validation_link) {
          setLhdnValidationLink(invoiceData.lhdn_validation_link);
        }

        const itemsData = data.items || [];
        const formattedItems = itemsData.map((item: any, index: number) => ({
          line_no: index + 1,
          product_id: item.product_id,
          item_code: item.item_code,
          description: item.description,
          quantity: parseFloat(item.quantity) || 0,
          uom: item.uom,
          unit_price: parseFloat(item.unit_price) || 0,
          discount_percent: parseFloat(item.discount_percent) || 0,
          discount_amount: parseFloat(item.discount_amount) || 0,
          tax_code_id: item.tax_code_id,
          tax_code: item.tax_code,
          tax_rate: parseFloat(item.tax_rate) || 0,
          tax_amount: parseFloat(item.tax_amount) || 0,
          line_total: parseFloat(item.line_total) || 0
        }));
        setItems(formattedItems);
      }
    } catch (error) {
      console.error('Error fetching Invoice details:', error);
      alert('Failed to load Invoice details');
    }

    setShowModal(true);
  };

  // Handle save
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.supplier_id) {
      alert('Please select a supplier');
      return;
    }

    if (items.length === 0) {
      alert('Please add at least one line item');
      return;
    }

    try {
      setSaving(true);
      const payload = {
        ...formData,
        supplier_id: parseInt(formData.supplier_id),
        payment_term_id: formData.payment_term_id ? parseInt(formData.payment_term_id) : null,
        items,
        created_by: 1
      };

      if (modalMode === 'edit' && selectedCreditNote) {
        (payload as any).id = selectedCreditNote.id;
      }

      const url = '/api/accounting/purchases/supplier-creditNotes';
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert(data.message || 'Supplier invoice saved successfully');
        setShowModal(false);
        fetchGrns();
      } else {
        alert(data.error || 'Failed to save supplier credit note');
      }
    } catch (error) {
      console.error('Error saving supplier credit note:', error);
      alert('Failed to save supplier credit note');
    } finally {
      setSaving(false);
    }
  };

  // Handle delete
  const handleDelete = async (invoice: SupplierCreditNote) => {
    if (!confirm(`Are you sure you want to delete Invoice ${invoice.credit_note_no}?`)) {
      return;
    }

    try {
      const response = await fetch('/api/accounting/purchases/supplier-creditNotes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: invoice.id })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert('Supplier invoice deleted successfully');
        fetchGrns();
      } else {
        alert(data.error || 'Failed to delete supplier credit note');
      }
    } catch (error) {
      console.error('Error deleting supplier credit note:', error);
      alert('Failed to delete supplier credit note');
    }
  };

  // Handle approve/reject
  const handleApproveReject = (invoice: SupplierCreditNote, action: 'approve' | 'reject') => {
    setSelectedGrn(invoice);
    setApprovalData({ action, rejection_reason: '' });
    setShowApproveModal(true);
  };

  const handleApproveRejectConfirm = async () => {
    if (!selectedCreditNote) return;

    if (approvalData.action === 'reject' && !approvalData.rejection_reason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      const response = await fetch('/api/accounting/purchases/supplier-creditNotes/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedCreditNote.id,
          action: approvalData.action,
          rejection_reason: approvalData.rejection_reason,
          user_id: 1
        })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert(data.message);
        setShowApproveModal(false);
        fetchGrns();
      } else {
        alert(data.error || `Failed to ${approvalData.action} supplier credit note`);
      }
    } catch (error) {
      console.error(`Error ${approvalData.action}ing supplier credit note:`, error);
      alert(`Failed to ${approvalData.action} supplier credit note`);
    }
  };

  // Handle view LHDN details
  const handleViewLHDN = (invoice: SupplierCreditNote) => {
    setSelectedLHDNInvoice(invoice);
    setShowLHDNDetailsModal(true);
  };

  // Handle LHDN validation
  const handleLHDNValidate = async () => {
    if (!selectedCreditNote) return;

    if (!formData.lhdn_document_id || !formData.lhdn_document_id.trim()) {
      alert('Please enter LHDN Document ID');
      return;
    }

    try {
      setValidatingLHDN(true);
      const response = await fetch('/api/accounting/purchases/supplier-creditNotes/lhdn-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedCreditNote.id,
          lhdn_document_id: formData.lhdn_document_id.trim()
        })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert('Document validated successfully with LHDN!');

        // Update form data with validated info
        setFormData({
          ...formData,
          lhdn_status: 'validated',
          supplier_credit_note_no: data.document?.documentNumber || formData.supplier_credit_note_no
        });

        // Store QR code and validation link for modal
        if (data.document?.qrCode) {
          setLhdnQRCode(data.document.qrCode);
        }
        if (data.document?.validationLink) {
          setLhdnValidationLink(data.document.validationLink);
        }

        // Refresh invoice list
        fetchGrns();
      } else {
        alert(data.error || 'Failed to validate document with LHDN');
        setFormData({
          ...formData,
          lhdn_status: 'invalid'
        });
      }
    } catch (error) {
      console.error('Error validating with LHDN:', error);
      alert('Error validating with LHDN');
    } finally {
      setValidatingLHDN(false);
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
      const response = await fetch(`/api/accounting/purchases/supplier-credit-notes/transfer-from-invoice?invoice_no=${transferInvoiceNo}`);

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
        const taxRate = parseFloat(item.tax_rate || 0);
        const lineTotal = returnQty * unitPrice;
        const taxAmount = lineTotal * (taxRate / 100);

        return {
          line_no: items.length + index + 1,
          product_id: item.product_id || null,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: returnQty,
          uom: item.uom || '',
          unit_price: unitPrice,
          discount_percent: 0,
          discount_amount: 0,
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

    setItems([...items, ...newItems]);
    calculateTotals([...items, ...newItems]);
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

    if (!formData.supplier_id) {
      alert('Please select a supplier first');
      return;
    }

    try {
      const response = await fetch(`/api/accounting/purchases/supplier-invoices?search=${referenceInvoiceNo}&supplier_id=${formData.supplier_id}`);

      if (response.ok) {
        const data = await response.json();
        const invoices = data.invoices || [];

        const converted: ReferenceInvoice[] = invoices.map((inv: any) => ({
          date: inv.invoice_date,
          doc_no: inv.invoice_no,
          einvoice: inv.lhdn_status === 'validated' ? 'Yes' : 'No',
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

  // Filtered and paginated data
  const filteredGrns = useMemo(() => {
    return creditNotes.filter(invoice => {
      if (!invoice) return false;

      const matchesSearch = !searchQuery ||
        (invoice.credit_note_no && invoice.credit_note_no.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (invoice.supplier_name && invoice.supplier_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (invoice.original_invoice_no && invoice.original_invoice_no.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [creditNotes, searchQuery, statusFilter]);

  const paginatedGrns = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return filteredGrns.slice(startIndex, startIndex + pageSize);
  }, [filteredGrns, page, pageSize]);

  const totalPages = Math.ceil(filteredGrns.length / pageSize);

  // Status colors
  const statusColors: Record<string, string> = {
    draft: '#6b7280',
    pending: '#f59e0b',
    approved: '#10b981',
    rejected: '#ef4444'
  };

  // Status labels
  const statusLabels: Record<string, string> = {
    draft: 'Draft',
    pending: 'Pending',
    approved: 'Approved',
    rejected: 'Rejected'
  };

  // Table columns
  const columns: AdminTableColumn<SupplierCreditNote>[] = useMemo(() => [
    {
      key: 'credit_note_no',
      label: 'Invoice No.',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'credit_note_date',
      label: 'Date',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          {value ? new Date(String(value)).toLocaleDateString('en-GB') : '-'}
        </span>
      )
    },
    {
      key: 'supplier_name',
      label: 'Supplier',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937' }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'original_invoice_no',
      label: 'DO No.',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'total_amount',
      label: 'Amount',
      align: 'right',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {Number(value || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (value, row) => {
        const invoice = row as SupplierCreditNote;
        const status = String(value);
        return (
          <span
            className={`badge ${status === 'draft' ? 'bg-secondary' : status === 'approved' ? 'bg-success' : status === 'rejected' ? 'bg-danger' : 'bg-warning'}`}
            style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '2px' }}
          >
            {statusLabels[status] || status.charAt(0).toUpperCase() + status.slice(1)}
          </span>
        );
      }
    },
    {
      key: 'lhdn_status',
      label: 'LHDN',
      align: 'center',
      render: (value, row) => {
        const invoice = row as SupplierCreditNote;
        const lhdnStatus = invoice.lhdn_status;

        if (!lhdnStatus || lhdnStatus === 'not_applicable') {
          return <span style={{ fontSize: '11px', color: '#9ca3af' }}>-</span>;
        }

        return (
          <span
            className={`badge ${
              lhdnStatus === 'validated' ? 'bg-success' :
              lhdnStatus === 'invalid' ? 'bg-danger' :
              lhdnStatus === 'pending_validation' ? 'bg-warning' :
              'bg-secondary'
            }`}
            style={{ fontSize: '10px', padding: '3px 6px', borderRadius: '2px' }}
          >
            {lhdnStatus === 'validated' ? '✓ Valid' :
             lhdnStatus === 'invalid' ? '✗ Invalid' :
             lhdnStatus === 'pending_validation' ? 'Pending' :
             lhdnStatus}
          </span>
        );
      }
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '180px',
      render: (value, row) => {
        const invoice = row as SupplierCreditNote;
        if (!invoice) return null;
        const actions = [];

        // Show LHDN view button if invoice has LHDN data
        if (invoice.lhdn_status && invoice.lhdn_status !== 'not_applicable') {
          actions.push({
            type: 'custom' as const,
            icon: 'qr_code_2',
            color: '#3b82f6',
            title: 'View LHDN Details',
            onClick: () => handleViewLHDN(invoice)
          });
        }

        // Show approve button only for draft status
        if (invoice.status === 'draft') {
          actions.push({
            type: 'custom' as const,
            icon: 'check_circle',
            color: '#10b981',
            title: 'Approve/Reject',
            onClick: () => handleApproveReject(invoice, 'approve')
          });
        }

        // Show edit for all status (like GRNs)
        actions.push(actionPresets.edit(() => handleEdit(invoice)));

        // Show delete for all status (like GRNs)
        actions.push(actionPresets.delete(() => handleDelete(invoice)));

        return <AdminTableActions actions={actions} />;
      }
    }
  ], []);

  return (
    <div style={{ fontFamily: 'Poppins, sans-serif' }}>
      {/* Page Header */}
      <div className="d-flex justify-content-between align-items-center mb-4">
        <div>
          <h1 style={{ fontSize: '18px', fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>
            Supplier Credit Notes
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage supplier credit notes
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
          Create Invoice
        </button>
      </div>

      {/* Filters */}
      <div className="card mb-4" style={{ border: '1px solid #e5e7eb', borderRadius: '8px' }}>
        <div className="card-body" style={{ padding: '16px' }}>
          <div className="row g-3">
            <div className="col-md-6">
              <input
                type="text"
                className="form-control"
                placeholder="Search by Invoice No., Supplier, or DO No..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ fontSize: '11px', padding: '8px 12px' }}
              />
            </div>
            <div className="col-md-3">
              <select
                className="form-select"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                style={{ fontSize: '11px', padding: '8px 12px' }}
              >
                <option value="all">All Status</option>
                <option value="draft">Draft</option>
                <option value="pending">Pending</option>
                <option value="approved">Approved</option>
                <option value="rejected">Rejected</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="card" style={{ border: '1px solid #e5e7eb', borderRadius: '8px' }}>
        <div className="card-body" style={{ padding: 0 }}>
          {loading ? (
            <div style={{ padding: '48px', textAlign: 'center' }}>
              <div className="spinner-border text-primary" role="status">
                <span className="visually-hidden">Loading...</span>
              </div>
            </div>
          ) : (
            <>
              <AdminTable
                columns={columns}
                data={paginatedGrns}
                emptyMessage="No supplier credit notes found"
              />
              {totalPages > 1 && (
                <div style={{ padding: '16px', borderTop: '1px solid #e5e7eb' }}>
                  <Pagination
                    currentPage={page}
                    totalPages={totalPages}
                    onPageChange={setPage}
                  />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-xl" style={{ maxWidth: '1400px', margin: '1.75rem auto' }}>
            <div className="modal-content" style={{ fontSize: '11px', maxHeight: 'calc(100vh - 3.5rem)', display: 'flex', flexDirection: 'column' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px', flexShrink: 0 }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {modalMode === 'create' ? 'Create Supplier Credit Note' : 'Edit Supplier Credit Note'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div className="modal-body" style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>

                  {/* Header Section */}
                  <h6 className="mb-3" style={{ fontSize: '11px', fontWeight: 600 }}>Invoice Details</h6>
                  <div className="row g-3 mb-4">
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Invoice No.<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value="Auto-Generate"
                        disabled
                        style={{
                          fontSize: '11px',
                          padding: '6px 10px',
                          backgroundColor: '#f3f4f6',
                          color: '#6b7280',
                          cursor: 'not-allowed'
                        }}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Date<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="date"
                        className="form-control"
                        value={formData.credit_note_date}
                        onChange={(e) => setFormData({ ...formData, credit_note_date: e.target.value })}
                        required
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Currency
                      </label>
                      <select
                        className="form-select"
                        value={formData.currency}
                        onChange={(e) => setFormData({ ...formData, currency: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      >
                        <option value="MYR">MYR</option>
                        <option value="USD">USD</option>
                        <option value="SGD">SGD</option>
                      </select>
                    </div>
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Tax Mode<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        className="form-select"
                        value={formData.tax_mode}
                        onChange={(e) => setFormData({ ...formData, tax_mode: e.target.value as 'exclusive' | 'inclusive' })}
                        required
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      >
                        <option value="exclusive">Tax Exclusive</option>
                        <option value="inclusive">Tax Inclusive</option>
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Supplier<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div className="d-flex gap-2">
                        <select
                          className="form-select"
                          value={formData.supplier_id}
                          onChange={(e) => setFormData({ ...formData, supplier_id: e.target.value })}
                          required
                          style={{ fontSize: '11px', padding: '6px 10px', flex: 1 }}
                        >
                          <option value="">Select Supplier</option>
                          {suppliers.map(supplier => (
                            <option key={supplier.id} value={supplier.id}>
                              {supplier.code} - {supplier.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Payment Terms
                      </label>
                      <select
                        className="form-select"
                        value={formData.payment_term_id}
                        onChange={(e) => setFormData({ ...formData, payment_term_id: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      >
                        <option value="">Select Payment Terms</option>
                        {paymentTerms
                          .filter(term => term.status === 'active')
                          .map(term => (
                            <option key={term.id} value={term.id}>
                              {term.code} - {term.description}
                            </option>
                          ))}
                      </select>
                    </div>

                    {/* Transfer From Invoice Button */}
                    {modalMode === 'create' && formData.supplier_id && (
                      <div className="col-12 mb-3">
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

                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Invoice No.
                      </label>
                      <div className="d-flex gap-2">
                        <input
                          type="text"
                          className="form-control"
                          value={formData.original_invoice_no}
                          onChange={(e) => setFormData({ ...formData, original_invoice_no: e.target.value })}
                          style={{ fontSize: '11px', padding: '6px 10px' }}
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
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Supplier Credit Note No.
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.supplier_credit_note_no}
                        onChange={(e) => setFormData({ ...formData, supplier_credit_note_no: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                        placeholder="Invoice no. from supplier"
                      />
                    </div>

                    {/* LHDN e-Invoice Section */}
                    <div className="col-12">
                      <div className="border-top pt-3 mt-2">
                        <div className="form-check mb-3">
                          <input
                            className="form-check-input"
                            type="checkbox"
                            id="hasLHDNEInvoice"
                            checked={formData.has_lhdn_einvoice}
                            onChange={(e) => {
                              setFormData({
                                ...formData,
                                has_lhdn_einvoice: e.target.checked,
                                lhdn_status: e.target.checked ? 'pending_validation' : 'not_applicable',
                                lhdn_document_id: e.target.checked ? formData.lhdn_document_id : ''
                              });
                            }}
                            style={{ fontSize: '11px' }}
                          />
                          <label className="form-check-label" htmlFor="hasLHDNEInvoice" style={{ fontSize: '11px', fontWeight: 500 }}>
                            This invoice has LHDN e-Invoice
                          </label>
                        </div>

                        {formData.has_lhdn_einvoice && (
                          <div className="row g-3">
                            <div className="col-md-8">
                              <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                                LHDN Document ID / UUID
                              </label>
                              <input
                                type="text"
                                className="form-control"
                                value={formData.lhdn_document_id}
                                onChange={(e) => setFormData({ ...formData, lhdn_document_id: e.target.value })}
                                style={{ fontSize: '11px', padding: '6px 10px' }}
                                placeholder="Enter LHDN document ID from supplier"
                              />
                            </div>
                            <div className="col-md-4 d-flex align-items-end">
                              <button
                                type="button"
                                className="btn btn-primary w-100"
                                onClick={handleLHDNValidate}
                                disabled={validatingLHDN || !formData.lhdn_document_id}
                                style={{ fontSize: '11px', padding: '6px 12px' }}
                              >
                                {validatingLHDN ? (
                                  <>
                                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                                    Validating...
                                  </>
                                ) : (
                                  <>
                                    <span className="material-symbols-outlined me-1" style={{ fontSize: '14px', verticalAlign: 'middle' }}>
                                      verified
                                    </span>
                                    Validate with LHDN
                                  </>
                                )}
                              </button>
                            </div>
                            {formData.lhdn_status && formData.lhdn_status !== 'not_applicable' && (
                              <div className="col-12">
                                <div className={`alert ${formData.lhdn_status === 'validated' ? 'alert-success' : formData.lhdn_status === 'invalid' ? 'alert-danger' : 'alert-warning'} mb-0`} style={{ fontSize: '11px', padding: '8px 12px' }}>
                                  <strong>LHDN Status:</strong> {formData.lhdn_status === 'validated' ? '✓ Validated' : formData.lhdn_status === 'invalid' ? '✗ Invalid' : 'Pending Validation'}
                                  {lhdnValidationLink && formData.lhdn_status === 'validated' && (
                                    <>
                                      {' | '}
                                      <a href={lhdnValidationLink} target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>
                                        View on LHDN
                                      </a>
                                      {lhdnQRCode && (
                                        <>
                                          {' | '}
                                          <button
                                            type="button"
                                            className="btn btn-link p-0"
                                            onClick={() => setShowLHDNQRModal(true)}
                                            style={{ fontSize: '11px', textDecoration: 'underline' }}
                                          >
                                            View QR Code
                                          </button>
                                        </>
                                      )}
                                    </>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Contact Person
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.contact_person}
                        onChange={(e) => setFormData({ ...formData, contact_person: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Contact Phone
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.contact_phone}
                        onChange={(e) => setFormData({ ...formData, contact_phone: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>

                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Location
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.location}
                        onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Salesperson
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.salesperson}
                        onChange={(e) => setFormData({ ...formData, salesperson: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Tags
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.tags}
                        onChange={(e) => setFormData({ ...formData, tags: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>

                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Remark
                      </label>
                      <textarea
                        className="form-control"
                        value={formData.remark}
                        onChange={(e) => setFormData({ ...formData, remark: e.target.value })}
                        rows={2}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                  </div>

                  {/* Line Items Section */}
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
                      <button type="button" className="btn btn-sm" onClick={addLine}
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
                        onClick={() => items.length > 0 && insertLine(0)}
                        disabled={items.length === 0}
                        style={{
                          fontSize: '10px',
                          padding: '4px 8px',
                          border: '1px solid #d1d5db',
                          backgroundColor: 'white',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px',
                          opacity: items.length === 0 ? 0.5 : 1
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
                            <th style={{ width: '150px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151' }}>
                              Item Code<span style={{ color: '#dc2626' }}>*</span>
                            </th>
                            <th style={{ padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151' }}>Description</th>
                            <th style={{ width: '100px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>QTY</th>
                            <th style={{ width: '100px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>UOM</th>
                            <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>Unit Price</th>
                            <th style={{ width: '100px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Disc.</th>
                            <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Tax</th>
                            <th style={{ width: '150px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>
                              Amount*
                            </th>
                            <th style={{ width: '40px', padding: '8px' }}></th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((item, index) => (
                            <tr key={index} style={{
                              backgroundColor: index % 2 === 0 ? '#f0f9ff' : 'white',
                              borderBottom: '1px solid #e5e7eb'
                            }}>
                              <td style={{ padding: '6px 4px', verticalAlign: 'middle', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => insertLine(index)}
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
                                  onChange={(e) => handleLineItemChange(index, 'product_id', e.target.value)}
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
                                  onChange={(e) => handleLineItemChange(index, 'description', e.target.value)}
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
                                  onChange={(e) => handleLineItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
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
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle', textAlign: 'center' }}>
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
                                    textAlign: 'center',
                                    backgroundColor: '#f9fafb'
                                  }}
                                />
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle', textAlign: 'right' }}>
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  value={item.unit_price}
                                  onChange={(e) => handleLineItemChange(index, 'unit_price', parseFloat(e.target.value) || 0)}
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
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle', textAlign: 'center' }}>
                                <input
                                  type="number"
                                  className="form-control form-control-sm"
                                  value={item.discount_percent}
                                  onChange={(e) => handleLineItemChange(index, 'discount_percent', parseFloat(e.target.value) || 0)}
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
                                <select
                                  className="form-select form-select-sm"
                                  value={item.tax_code_id || ''}
                                  onChange={(e) => handleLineItemChange(index, 'tax_code_id', e.target.value)}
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
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle', textAlign: 'right' }}>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.line_total.toFixed(2)}
                                  readOnly
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 8px',
                                    border: '1px solid #d1d5db',
                                    borderRadius: '2px',
                                    textAlign: 'right',
                                    backgroundColor: '#f9fafb',
                                    fontWeight: 500
                                  }}
                                />
                              </td>
                              <td style={{ padding: '6px 4px', verticalAlign: 'middle', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => removeLine(index)}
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
                          <span style={{ fontWeight: 500 }}>{formData.subtotal.toFixed(2)}</span>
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
                            <span style={{ fontWeight: 500 }}>{formData.tax_amount.toFixed(2)}</span>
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
                          <span>{formData.currency} {formData.total_amount.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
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
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                </div>
              </form>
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
                  {approvalData.action === 'approve' ? 'Approve' : 'Reject'} Supplier Credit Note
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowApproveModal(false)}></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); handleApproveRejectConfirm(); }}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Invoice No.
                    </label>
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedCreditNote.credit_note_no}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Supplier
                    </label>
                    <div style={{ fontSize: '12px' }}>{selectedCreditNote.supplier_name}</div>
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

                  {approvalData.action === 'reject' && (
                    <div className="mb-3">
                      <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                        Rejection Reason <span style={{ color: '#ef4444' }}>*</span>
                      </label>
                      <textarea
                        className="form-control"
                        required
                        value={approvalData.rejection_reason}
                        onChange={(e) => setApprovalData({ ...approvalData, rejection_reason: e.target.value })}
                        rows={3}
                        style={{ fontSize: '11px', padding: '8px 12px', borderRadius: '2px' }}
                        placeholder="Enter reason for rejection"
                      />
                    </div>
                  )}
                </div>
                <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowApproveModal(false)}
                    style={{ fontSize: '11px', padding: '6px 12px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    style={{ fontSize: '11px', padding: '6px 12px' }}
                  >
                    Confirm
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

      {/* LHDN Details Modal */}
      {showLHDNDetailsModal && selectedLHDNInvoice && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 20px', backgroundColor: '#f9fafb' }}>
                <div>
                  <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937', marginBottom: '4px' }}>
                    LHDN e-Invoice Details
                  </h5>
                  <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
                    Invoice: {selectedLHDNInvoice.credit_note_no}
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => {
                    setShowLHDNDetailsModal(false);
                    setSelectedLHDNInvoice(null);
                  }}
                  style={{ fontSize: '10px' }}
                ></button>
              </div>
              <div className="modal-body" style={{ padding: '24px' }}>
                <div className="row g-3">
                  {/* LHDN Status */}
                  <div className="col-12">
                    <div className={`alert ${
                      selectedLHDNInvoice.lhdn_status === 'validated' ? 'alert-success' :
                      selectedLHDNInvoice.lhdn_status === 'invalid' ? 'alert-danger' :
                      'alert-warning'
                    } mb-0`} style={{ fontSize: '12px', padding: '12px 16px', borderRadius: '2px' }}>
                      <div className="d-flex align-items-center">
                        <span className="material-symbols-outlined me-2" style={{ fontSize: '20px' }}>
                          {selectedLHDNInvoice.lhdn_status === 'validated' ? 'check_circle' :
                           selectedLHDNInvoice.lhdn_status === 'invalid' ? 'cancel' : 'pending'}
                        </span>
                        <div>
                          <strong>Status: </strong>
                          {selectedLHDNInvoice.lhdn_status === 'validated' ? 'Validated with LHDN' :
                           selectedLHDNInvoice.lhdn_status === 'invalid' ? 'Invalid Document' :
                           'Pending Validation'}
                          {selectedLHDNInvoice.lhdn_validated_at && (
                            <span style={{ marginLeft: '8px', fontSize: '11px', opacity: 0.8 }}>
                              ({new Date(selectedLHDNInvoice.lhdn_validated_at).toLocaleString('en-GB')})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Invoice Details */}
                  <div className="col-md-6">
                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', marginBottom: '4px', display: 'block' }}>
                      Supplier Credit Note No.
                    </label>
                    <p style={{ fontSize: '12px', color: '#1f2937', margin: 0 }}>
                      {selectedLHDNInvoice.supplier_credit_note_no || '-'}
                    </p>
                  </div>

                  <div className="col-md-6">
                    <label style={{ fontSize: '11px', fontWeight: 600, color: '#6b7280', marginBottom: '4px', display: 'block' }}>
                      LHDN Document ID
                    </label>
                    <p style={{ fontSize: '11px', color: '#1f2937', margin: 0, fontFamily: 'monospace', wordBreak: 'break-all' }}>
                      {selectedLHDNInvoice.lhdn_document_id || '-'}
                    </p>
                  </div>

                  {/* QR Code Section */}
                  {selectedLHDNInvoice.lhdn_qr_code && (
                    <div className="col-12">
                      <div className="border-top pt-3 mt-2">
                        <label style={{ fontSize: '12px', fontWeight: 600, color: '#1f2937', marginBottom: '12px', display: 'block' }}>
                          QR Code
                        </label>
                        <div className="text-center">
                          <img
                            src={selectedLHDNInvoice.lhdn_qr_code}
                            alt="LHDN QR Code"
                            style={{ maxWidth: '250px', width: '100%', border: '1px solid #e5e7eb', borderRadius: '2px', padding: '8px' }}
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Validation Link */}
                  {selectedLHDNInvoice.lhdn_validation_link && (
                    <div className="col-12">
                      <div className="d-flex justify-content-center gap-2">
                        <a
                          href={selectedLHDNInvoice.lhdn_validation_link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-primary"
                          style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                        >
                          <span className="material-symbols-outlined me-1" style={{ fontSize: '14px', verticalAlign: 'middle' }}>
                            open_in_new
                          </span>
                          Verify on LHDN Portal
                        </a>
                        {selectedLHDNInvoice.lhdn_qr_code && (
                          <button
                            type="button"
                            className="btn btn-outline-primary"
                            onClick={() => {
                              const link = document.createElement('a');
                              link.href = selectedLHDNInvoice.lhdn_qr_code!;
                              link.download = `LHDN_QR_${selectedLHDNInvoice.credit_note_no}.png`;
                              link.click();
                            }}
                            style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                          >
                            <span className="material-symbols-outlined me-1" style={{ fontSize: '14px', verticalAlign: 'middle' }}>
                              download
                            </span>
                            Download QR Code
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 20px' }}>
                <button
                  type="button"
                  onClick={() => {
                    setShowLHDNDetailsModal(false);
                    setSelectedLHDNInvoice(null);
                  }}
                  className="btn btn-secondary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* LHDN QR Code Modal (for form validation) */}
      {showLHDNQRModal && lhdnQRCode && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 20px' }}>
                <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937' }}>
                  LHDN e-Invoice QR Code
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowLHDNQRModal(false)}
                  style={{ fontSize: '10px' }}
                ></button>
              </div>
              <div className="modal-body text-center" style={{ padding: '24px' }}>
                <img
                  src={lhdnQRCode}
                  alt="LHDN QR Code"
                  style={{ maxWidth: '300px', width: '100%' }}
                />
                {lhdnValidationLink && (
                  <div className="mt-3">
                    <a
                      href={lhdnValidationLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-outline-primary btn-sm"
                      style={{ fontSize: '11px' }}
                    >
                      <span className="material-symbols-outlined me-1" style={{ fontSize: '14px', verticalAlign: 'middle' }}>
                        open_in_new
                      </span>
                      Verify on LHDN Portal
                    </a>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
