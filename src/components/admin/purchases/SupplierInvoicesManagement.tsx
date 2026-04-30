"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface SupplierInvoice {
  id: number;
  invoice_no: string;
  invoice_date: string;
  supplier_code: string;
  supplier_name: string;
  delivery_order_no: string;
  supplier_invoice_no: string;
  total_amount: number;
  status: string;
  source_type: string;
  source_grn_id: number | null;
  lhdn_document_id: string | null;
  lhdn_status: string | null;
  lhdn_qr_code: string | null;
  lhdn_validation_link: string | null;
  lhdn_validated_at: string | null;
  created_at: string;
}

interface GRNForTransfer {
  id: number;
  grn_no: string;
  grn_date: string;
  total_amount: number;
  status: string;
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

export default function SupplierInvoicesManagement() {
  const [invoices, setGrns] = useState<SupplierInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedGrn, setSelectedGrn] = useState<SupplierInvoice | null>(null);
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

  // Transfer from GRN modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [availablePurchaseOrders, setAvailablePurchaseOrders] = useState<GRNForTransfer[]>([]);
  const [selectedPurchaseOrderId, setSelectedPurchaseOrderId] = useState<number | null>(null);
  const [loadingTransfer, setLoadingTransfer] = useState(false);

  // Dropdown data
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);

  // Form data
  const [formData, setFormData] = useState({
    invoice_date: new Date().toISOString().split('T')[0],
    supplier_id: '',
    delivery_order_no: '',
    supplier_invoice_no: '',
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
    source_grn_id: null as number | null,
    has_lhdn_einvoice: false,
    lhdn_document_id: '',
    lhdn_status: 'not_applicable' as string
  });

  // LHDN state
  const [validatingLHDN, setValidatingLHDN] = useState(false);
  const [showLHDNQRModal, setShowLHDNQRModal] = useState(false);
  const [showLHDNDetailsModal, setShowLHDNDetailsModal] = useState(false);
  const [selectedLHDNInvoice, setSelectedLHDNInvoice] = useState<SupplierInvoice | null>(null);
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
      const response = await fetch('/api/accounting/purchases/supplier-invoices');
      const data = await response.json();
      if (data.success) {
        setGrns(data.invoices || []);
      }
    } catch (error) {
      console.error('Error fetching supplier invoices:', error);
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
      invoice_date: new Date().toISOString().split('T')[0],
      supplier_id: '',
      delivery_order_no: '',
      supplier_invoice_no: '',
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
      source_grn_id: null,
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
  const handleEdit = async (invoice: SupplierInvoice) => {
    setModalMode('edit');
    setSelectedGrn(invoice);

    try {
      const response = await fetch(`/api/accounting/purchases/supplier-invoices?id=${invoice.id}`);
      const data = await response.json();

      if (data.success && data.invoice) {
        const invoiceData = data.invoice;
        setFormData({
          invoice_date: invoiceData.invoice_date || '',
          supplier_id: String(invoiceData.supplier_id || ''),
          delivery_order_no: invoiceData.delivery_order_no || '',
          supplier_invoice_no: invoiceData.supplier_invoice_no || '',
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
          source_grn_id: invoiceData.source_grn_id || null,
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

      if (modalMode === 'edit' && selectedGrn) {
        (payload as any).id = selectedGrn.id;
      }

      const url = '/api/accounting/purchases/supplier-invoices';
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
        alert(data.error || 'Failed to save supplier invoice');
      }
    } catch (error) {
      console.error('Error saving supplier invoice:', error);
      alert('Failed to save supplier invoice');
    } finally {
      setSaving(false);
    }
  };

  // Handle delete
  const handleDelete = async (invoice: SupplierInvoice) => {
    if (!confirm(`Are you sure you want to delete Invoice ${invoice.invoice_no}?`)) {
      return;
    }

    try {
      const response = await fetch('/api/accounting/purchases/supplier-invoices', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: invoice.id })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert('Supplier invoice deleted successfully');
        fetchGrns();
      } else {
        alert(data.error || 'Failed to delete supplier invoice');
      }
    } catch (error) {
      console.error('Error deleting supplier invoice:', error);
      alert('Failed to delete supplier invoice');
    }
  };

  // Handle approve/reject
  const handleApproveReject = (invoice: SupplierInvoice, action: 'approve' | 'reject') => {
    setSelectedGrn(invoice);
    setApprovalData({ action, rejection_reason: '' });
    setShowApproveModal(true);
  };

  const handleApproveRejectConfirm = async () => {
    if (!selectedGrn) return;

    if (approvalData.action === 'reject' && !approvalData.rejection_reason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      const response = await fetch('/api/accounting/purchases/supplier-invoices/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedGrn.id,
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
        alert(data.error || `Failed to ${approvalData.action} supplier invoice`);
      }
    } catch (error) {
      console.error(`Error ${approvalData.action}ing supplier invoice:`, error);
      alert(`Failed to ${approvalData.action} supplier invoice`);
    }
  };

  // Handle view LHDN details
  const handleViewLHDN = (invoice: SupplierInvoice) => {
    setSelectedLHDNInvoice(invoice);
    setShowLHDNDetailsModal(true);
  };

  // Handle LHDN validation
  const handleLHDNValidate = async () => {
    if (!selectedGrn) return;

    if (!formData.lhdn_document_id || !formData.lhdn_document_id.trim()) {
      alert('Please enter LHDN Document ID');
      return;
    }

    try {
      setValidatingLHDN(true);
      const response = await fetch('/api/accounting/purchases/supplier-invoices/lhdn-validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedGrn.id,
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
          supplier_invoice_no: data.document?.documentNumber || formData.supplier_invoice_no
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

  // Handle transfer from GRN
  const handleTransferClick = async () => {
    if (!formData.supplier_id) {
      alert('Please select a supplier first');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/purchases/goods-received-notes?supplier_id=${formData.supplier_id}&status=approved&available_for_invoice=true`);
      const data = await response.json();

      if (response.ok) {
        const grns = data.success ? data.grns : (Array.isArray(data) ? data : []);
        setAvailablePurchaseOrders(grns);
        setSelectedPurchaseOrderId(null);
        setShowTransferModal(true);
      } else {
        alert(data.error || 'Failed to load grns');
      }
    } catch (error) {
      console.error('Error loading grns:', error);
      alert('Failed to load grns');
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferConfirm = async () => {
    if (!selectedPurchaseOrderId) {
      alert('Please select a grn');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/purchases/goods-received-notes?id=${selectedPurchaseOrderId}`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        alert(data.error || 'Failed to load grn details');
        return;
      }

      const grn = data.grn;
      const grnItems = data.items || [];

      // Populate form data
      setFormData({
        ...formData,
        delivery_order_no: grn.delivery_order_no || '',
        contact_person: grn.contact_person || '',
        contact_phone: grn.contact_phone || '',
        currency: grn.currency || 'MYR',
        exchange_rate: grn.exchange_rate || 1.000000,
        payment_term_id: String(grn.payment_term_id || ''),
        location: grn.location || '',
        salesperson: grn.salesperson || '',
        tags: grn.tags || '',
        remark: grn.remark || '',
        source_type: 'from_grn',
        source_grn_id: grn.id
      });

      // Transfer line items
      const transferredItems = grnItems.map((item: any, index: number) => ({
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

      setItems(transferredItems);
      calculateTotals(transferredItems);
      setShowTransferModal(false);
      alert('GRN data transferred successfully');
    } catch (error) {
      console.error('Error transferring grn:', error);
      alert('Failed to transfer grn');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // Filtered and paginated data
  const filteredGrns = useMemo(() => {
    return invoices.filter(invoice => {
      if (!invoice) return false;

      const matchesSearch = !searchQuery ||
        (invoice.invoice_no && invoice.invoice_no.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (invoice.supplier_name && invoice.supplier_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (invoice.delivery_order_no && invoice.delivery_order_no.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [invoices, searchQuery, statusFilter]);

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
  const columns: AdminTableColumn<SupplierInvoice>[] = useMemo(() => [
    {
      key: 'invoice_no',
      label: 'Invoice No.',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'invoice_date',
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
      key: 'delivery_order_no',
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
        const invoice = row as SupplierInvoice;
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
        const invoice = row as SupplierInvoice;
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
        const invoice = row as SupplierInvoice;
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
            Supplier Invoices
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage supplier invoices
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
                emptyMessage="No supplier invoices found"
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
                  {modalMode === 'create' ? 'Create Supplier Invoice' : 'Edit Supplier Invoice'}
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
                        value={formData.invoice_date}
                        onChange={(e) => setFormData({ ...formData, invoice_date: e.target.value })}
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
                        {modalMode === 'create' && formData.supplier_id && (
                          <button
                            type="button"
                            className="btn btn-outline-primary d-flex align-items-center"
                            onClick={handleTransferClick}
                            disabled={loadingTransfer}
                            style={{ fontSize: '11px', padding: '6px 12px', whiteSpace: 'nowrap' }}
                            title="Transfer from GRN"
                          >
                            <span className="material-symbols-outlined me-1" style={{ fontSize: '14px' }}>
                              swap_horiz
                            </span>
                            Transfer
                          </button>
                        )}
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

                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Delivery Order No.
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.delivery_order_no}
                        onChange={(e) => setFormData({ ...formData, delivery_order_no: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                        placeholder="Enter DO number"
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Supplier Invoice No.
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.supplier_invoice_no}
                        onChange={(e) => setFormData({ ...formData, supplier_invoice_no: e.target.value })}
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
      {showApproveModal && selectedGrn && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {approvalData.action === 'approve' ? 'Approve' : 'Reject'} Supplier Invoice
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowApproveModal(false)}></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); handleApproveRejectConfirm(); }}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Invoice No.
                    </label>
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedGrn.invoice_no}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Supplier
                    </label>
                    <div style={{ fontSize: '12px' }}>{selectedGrn.supplier_name}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Total Amount
                    </label>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#10b981' }}>
                      MYR {selectedGrn.total_amount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}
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

      {/* Transfer from GRN Modal */}
      {showTransferModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}>
          <div className="modal-dialog modal-lg" style={{ maxWidth: '900px' }}>
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Transfer From GRN
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowTransferModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '12px' }}>
                  Select the document(s) that you wish to transfer.
                </p>

                {availablePurchaseOrders.length === 0 ? (
                  <div className="alert alert-info" style={{ fontSize: '11px', padding: '12px', borderRadius: '2px' }}>
                    No approved grns available for this supplier.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm table-hover" style={{ fontSize: '11px' }}>
                      <thead style={{ backgroundColor: '#f9fafb' }}>
                        <tr>
                          <th style={{ padding: '8px', fontWeight: 500, width: '40px' }}></th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>GRN No.</th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>GRN Date</th>
                          <th style={{ padding: '8px', fontWeight: 500, textAlign: 'right' }}>Total Amount</th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {availablePurchaseOrders.map((order) => (
                          <tr
                            key={order.id}
                            onClick={() => setSelectedPurchaseOrderId(order.id)}
                            style={{ cursor: 'pointer' }}
                          >
                            <td style={{ padding: '8px' }}>
                              <input
                                type="radio"
                                name="selectedOrder"
                                checked={selectedPurchaseOrderId === order.id}
                                onChange={() => setSelectedPurchaseOrderId(order.id)}
                                style={{ cursor: 'pointer' }}
                              />
                            </td>
                            <td style={{ padding: '8px' }}>{order.grn_no}</td>
                            <td style={{ padding: '8px' }}>{new Date(order.grn_date).toLocaleDateString('en-GB')}</td>
                            <td style={{ padding: '8px', textAlign: 'right' }}>
                              RM {parseFloat(String(order.total_amount || 0)).toFixed(2)}
                            </td>
                            <td style={{ padding: '8px' }}>
                              <span style={{
                                padding: '2px 8px',
                                borderRadius: '4px',
                                fontSize: '10px',
                                fontWeight: 500,
                                backgroundColor: '#10b98120',
                                color: '#10b981'
                              }}>
                                {order.status}
                              </span>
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
                  onClick={() => setShowTransferModal(false)}
                  className="btn btn-outline-secondary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleTransferConfirm}
                  disabled={!selectedPurchaseOrderId || loadingTransfer}
                  className="btn btn-primary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                >
                  {loadingTransfer ? 'Transferring...' : 'Transfer'}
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
                    Invoice: {selectedLHDNInvoice.invoice_no}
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
                      Supplier Invoice No.
                    </label>
                    <p style={{ fontSize: '12px', color: '#1f2937', margin: 0 }}>
                      {selectedLHDNInvoice.supplier_invoice_no || '-'}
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
                              link.download = `LHDN_QR_${selectedLHDNInvoice.invoice_no}.png`;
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
