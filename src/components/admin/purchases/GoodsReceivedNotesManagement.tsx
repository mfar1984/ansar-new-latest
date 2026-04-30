"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface GoodsReceivedNote {
  id: number;
  grn_no: string;
  grn_date: string;
  supplier_code: string;
  supplier_name: string;
  delivery_order_no: string;
  total_amount: number;
  status: string;
  source_type: string;
  source_purchase_order_id: number | null;
  created_at: string;
}

interface PurchaseOrderForTransfer {
  id: number;
  order_no: string;
  order_date: string;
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

export default function GoodsReceivedNotesManagement() {
  const [grns, setGrns] = useState<GoodsReceivedNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedGrn, setSelectedGrn] = useState<GoodsReceivedNote | null>(null);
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

  // Transfer from Purchase Order modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [availablePurchaseOrders, setAvailablePurchaseOrders] = useState<PurchaseOrderForTransfer[]>([]);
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
    grn_date: new Date().toISOString().split('T')[0],
    supplier_id: '',
    delivery_order_no: '',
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
    source_type: 'direct' as 'direct' | 'purchase_order',
    source_purchase_order_id: null as number | null
  });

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

  // Fetch GRNs
  useEffect(() => {
    fetchGrns();
    fetchDropdownData();
  }, []);

  const fetchGrns = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/purchases/goods-received-notes');
      const data = await response.json();
      if (data.success) {
        setGrns(data.grns || []);
      }
    } catch (error) {
      console.error('Error fetching goods received notes:', error);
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
      grn_date: new Date().toISOString().split('T')[0],
      supplier_id: '',
      delivery_order_no: '',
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
      source_purchase_order_id: null
    });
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
  const handleEdit = async (grn: GoodsReceivedNote) => {
    setModalMode('edit');
    setSelectedGrn(grn);

    try {
      const response = await fetch(`/api/accounting/purchases/goods-received-notes?id=${grn.id}`);
      const data = await response.json();

      if (data.success && data.grn) {
        const grnData = data.grn;
        setFormData({
          grn_date: grnData.grn_date || '',
          supplier_id: String(grnData.supplier_id || ''),
          delivery_order_no: grnData.delivery_order_no || '',
          contact_person: grnData.contact_person || '',
          contact_phone: grnData.contact_phone || '',
          currency: grnData.currency || 'MYR',
          exchange_rate: parseFloat(grnData.exchange_rate) || 1.000000,
          payment_term_id: String(grnData.payment_term_id || ''),
          location: grnData.location || '',
          salesperson: grnData.salesperson || '',
          tags: grnData.tags || '',
          remark: grnData.remark || '',
          subtotal: parseFloat(grnData.subtotal) || 0,
          tax_amount: parseFloat(grnData.tax_amount) || 0,
          total_amount: parseFloat(grnData.total_amount) || 0,
          tax_mode: grnData.tax_mode || 'exclusive',
          status: grnData.status || 'draft',
          source_type: grnData.source_type || 'direct',
          source_purchase_order_id: grnData.source_purchase_order_id || null
        });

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
      console.error('Error fetching GRN details:', error);
      alert('Failed to load GRN details');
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

      const url = '/api/accounting/purchases/goods-received-notes';
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert(data.message || 'Goods received note saved successfully');
        setShowModal(false);
        fetchGrns();
      } else {
        alert(data.error || 'Failed to save goods received note');
      }
    } catch (error) {
      console.error('Error saving goods received note:', error);
      alert('Failed to save goods received note');
    } finally {
      setSaving(false);
    }
  };

  // Handle delete
  const handleDelete = async (grn: GoodsReceivedNote) => {
    if (!confirm(`Are you sure you want to delete GRN ${grn.grn_no}?`)) {
      return;
    }

    try {
      const response = await fetch('/api/accounting/purchases/goods-received-notes', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: grn.id })
      });

      const data = await response.json();

      if (response.ok && data.success) {
        alert('Goods received note deleted successfully');
        fetchGrns();
      } else {
        alert(data.error || 'Failed to delete goods received note');
      }
    } catch (error) {
      console.error('Error deleting goods received note:', error);
      alert('Failed to delete goods received note');
    }
  };

  // Handle approve/reject
  const handleApproveReject = (grn: GoodsReceivedNote, action: 'approve' | 'reject') => {
    setSelectedGrn(grn);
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
      const response = await fetch('/api/accounting/purchases/goods-received-notes/approve', {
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
        alert(data.error || `Failed to ${approvalData.action} goods received note`);
      }
    } catch (error) {
      console.error(`Error ${approvalData.action}ing goods received note:`, error);
      alert(`Failed to ${approvalData.action} goods received note`);
    }
  };

  // Handle transfer from Purchase Order
  const handleTransferClick = async () => {
    if (!formData.supplier_id) {
      alert('Please select a supplier first');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/purchases/orders?supplier_id=${formData.supplier_id}&status=approved&available_for_transfer=true`);
      const data = await response.json();

      if (response.ok) {
        const orders = data.success ? data.orders : (Array.isArray(data) ? data : []);
        setAvailablePurchaseOrders(orders);
        setSelectedPurchaseOrderId(null);
        setShowTransferModal(true);
      } else {
        alert(data.error || 'Failed to load purchase orders');
      }
    } catch (error) {
      console.error('Error loading purchase orders:', error);
      alert('Failed to load purchase orders');
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferConfirm = async () => {
    if (!selectedPurchaseOrderId) {
      alert('Please select a purchase order');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/purchases/orders?id=${selectedPurchaseOrderId}`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        alert(data.error || 'Failed to load purchase order details');
        return;
      }

      const order = data.order;
      const orderItems = data.items || [];

      // Populate form data
      setFormData({
        ...formData,
        contact_person: order.contact_person || '',
        contact_phone: order.contact_phone || '',
        currency: order.currency || 'MYR',
        exchange_rate: order.exchange_rate || 1.000000,
        payment_term_id: String(order.payment_term_id || ''),
        location: order.location || '',
        salesperson: order.salesperson || '',
        tags: order.tags || '',
        remark: order.remark || '',
        source_type: 'purchase_order',
        source_purchase_order_id: order.id
      });

      // Transfer line items
      const transferredItems = orderItems.map((item: any, index: number) => ({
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
      alert('Purchase order data transferred successfully');
    } catch (error) {
      console.error('Error transferring purchase order:', error);
      alert('Failed to transfer purchase order');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // Filtered and paginated data
  const filteredGrns = useMemo(() => {
    return grns.filter(grn => {
      if (!grn) return false;

      const matchesSearch = !searchQuery ||
        (grn.grn_no && grn.grn_no.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (grn.supplier_name && grn.supplier_name.toLowerCase().includes(searchQuery.toLowerCase())) ||
        (grn.delivery_order_no && grn.delivery_order_no.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || grn.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [grns, searchQuery, statusFilter]);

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
  const columns: AdminTableColumn<GoodsReceivedNote>[] = useMemo(() => [
    {
      key: 'grn_no',
      label: 'GRN No.',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'grn_date',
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
        const grn = row as GoodsReceivedNote;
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
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '140px',
      render: (value, row) => {
        const grn = row as GoodsReceivedNote;
        if (!grn) return null;
        const actions = [];

        // Show approve button only for draft status
        if (grn.status === 'draft') {
          actions.push({
            type: 'custom' as const,
            icon: 'check_circle',
            color: '#10b981',
            title: 'Approve/Reject',
            onClick: () => handleApproveReject(grn, 'approve')
          });
        }

        // Show edit for all status (like Purchase Orders)
        actions.push(actionPresets.edit(() => handleEdit(grn)));

        // Show delete for all status (like Purchase Orders)
        actions.push(actionPresets.delete(() => handleDelete(grn)));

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
            Goods Received Notes
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage goods received notes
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
          Create GRN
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
                placeholder="Search by GRN No., Supplier, or DO No..."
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
                emptyMessage="No goods received notes found"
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
                  {modalMode === 'create' ? 'Create Goods Received Note' : 'Edit Goods Received Note'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div className="modal-body" style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>

                  {/* Header Section */}
                  <h6 className="mb-3" style={{ fontSize: '11px', fontWeight: 600 }}>GRN Details</h6>
                  <div className="row g-3 mb-4">
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        GRN No.<span style={{ color: '#dc2626' }}>*</span>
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
                        value={formData.grn_date}
                        onChange={(e) => setFormData({ ...formData, grn_date: e.target.value })}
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
                            title="Transfer from Purchase Order"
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
                  {approvalData.action === 'approve' ? 'Approve' : 'Reject'} Goods Received Note
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowApproveModal(false)}></button>
              </div>
              <form onSubmit={(e) => { e.preventDefault(); handleApproveRejectConfirm(); }}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      GRN No.
                    </label>
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedGrn.grn_no}</div>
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

      {/* Transfer from Purchase Order Modal */}
      {showTransferModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}>
          <div className="modal-dialog modal-lg" style={{ maxWidth: '900px' }}>
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Transfer From Purchase Order
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowTransferModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '12px' }}>
                  Select the document(s) that you wish to transfer.
                </p>

                {availablePurchaseOrders.length === 0 ? (
                  <div className="alert alert-info" style={{ fontSize: '11px', padding: '12px', borderRadius: '2px' }}>
                    No approved purchase orders available for this supplier.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm table-hover" style={{ fontSize: '11px' }}>
                      <thead style={{ backgroundColor: '#f9fafb' }}>
                        <tr>
                          <th style={{ padding: '8px', fontWeight: 500, width: '40px' }}></th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Order No.</th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Order Date</th>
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
                            <td style={{ padding: '8px' }}>{order.order_no}</td>
                            <td style={{ padding: '8px' }}>{new Date(order.order_date).toLocaleDateString('en-GB')}</td>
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
    </div>
  );
}
