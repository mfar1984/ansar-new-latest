"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface PurchaseOrder {
  id: number;
  order_no: string;
  order_date: string;
  delivery_date: string;
  supplier_code: string;
  supplier_name: string;
  total_amount: number;
  status: string;
  created_at: string;
}

interface Supplier {
  id: number;
  code: string;
  name: string;
  billing_address: string;
  contact_name: string;
  phone_1: string;
  payment_term_id: number | null;
}

interface PaymentTerm {
  id: number;
  code: string;
  term_type: string;
  due_in_days: number;
  description: string | null;
  is_default: number;
  status: string;
}

interface Product {
  id: number;
  code: string;
  name: string;
  unit_price: number;
  cost_price: number;
  uom_name: string;
  base_uom_name: string;
  purchase_tax_id: number | null;
  tax_code_id: number | null;
}

interface PurchaseRequestForTransfer {
  id: number;
  request_no: string;
  request_date: string;
  required_date: string;
  supplier_name: string;
  total_amount: number;
  status: string;
}

interface TaxCode {
  id: number;
  tax_code: string;
  description: string;
  rate: number;
}

interface UOM {
  id: number;
  code: string;
  name: string;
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
  discount_percent: number;
  discount_amount: number;
  tax_code_id: number | null;
  tax_code: string;
  tax_rate: number;
  tax_amount: number;
  line_total: number;
}

export default function PurchaseOrdersManagement() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedOrder, setSelectedOrder] = useState<PurchaseOrder | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalData, setApprovalData] = useState({
    action: 'approve' as 'approve' | 'reject',
    review_remarks: '',
    rejection_reason: ''
  });

  // Transfer from Purchase Request modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [availablePurchaseRequests, setAvailablePurchaseRequests] = useState<PurchaseRequestForTransfer[]>([]);
  const [selectedPurchaseRequestId, setSelectedPurchaseRequestId] = useState<number | null>(null);
  const [loadingTransfer, setLoadingTransfer] = useState(false);

  // Dropdown data
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);

  // Form data
  const [formData, setFormData] = useState({
    order_date: new Date().toISOString().split('T')[0],
    delivery_date: '',
    supplier_id: '',
    contact_person: '',
    contact_phone: '',
    currency: 'MYR',
    exchange_rate: 1.000000,
    payment_term_id: '',
    location: '',
    department: '',
    requester: '',
    tags: '',
    remark: '',
    purpose: '',
    subtotal: 0,
    tax_amount: 0,
    total_amount: 0,
    tax_mode: 'exclusive' as 'inclusive' | 'exclusive',
    status: 'draft'
  });

  const [items, setItems] = useState<LineItem[]>([
    {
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
    }
  ]);

  // Fetch purchase orders
  const fetchOrders = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchQuery) params.append('search', searchQuery);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const response = await fetch(`/api/accounting/purchases/orders?${params}`);
      const data = await response.json();

      if (data.success) {
        setOrders(data.orders || []);
      } else {
        setOrders(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching purchase orders:', error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  // Fetch dropdown data
  const fetchDropdownData = async () => {
    try {
      const [suppliersRes, paymentTermsRes, productsRes, taxCodesRes, uomsRes] = await Promise.all([
        fetch('/api/accounting/suppliers'),
        fetch('/api/accounting/payment-terms'),
        fetch('/api/accounting/products'),
        fetch('/api/accounting/tax?tax_type=Purchase'),
        fetch('/api/accounting/uom')
      ]);

      const [suppliersData, paymentTermsData, productsData, taxCodesData, uomsData] = await Promise.all([
        suppliersRes.json(),
        paymentTermsRes.json(),
        productsRes.json(),
        taxCodesRes.json(),
        uomsRes.json()
      ]);

      // Suppliers API returns direct array
      setSuppliers(Array.isArray(suppliersData) ? suppliersData : []);

      // Payment Terms API returns { success: true, paymentTerms: [...] }
      if (paymentTermsData && paymentTermsData.success && Array.isArray(paymentTermsData.paymentTerms)) {
        setPaymentTerms(paymentTermsData.paymentTerms);
      } else {
        setPaymentTerms([]);
      }

      // Products API returns direct array
      setProducts(Array.isArray(productsData) ? productsData : []);

      // UOM API returns { success: true, uoms: [...] }
      if (uomsData && uomsData.success && Array.isArray(uomsData.uoms)) {
        setUoms(uomsData.uoms);
      } else {
        setUoms([]);
      }

      // Tax API returns { success: true, taxes: [...] }
      if (taxCodesData && taxCodesData.success && Array.isArray(taxCodesData.taxes)) {
        setTaxCodes(taxCodesData.taxes);
      } else {
        setTaxCodes([]);
      }
    } catch (error) {
      console.error('Error fetching dropdown data:', error);
      setSuppliers([]);
      setPaymentTerms([]);
      setProducts([]);
      setTaxCodes([]);
      setUoms([]);
    }
  };

  useEffect(() => {
    fetchOrders();
    fetchDropdownData();
  }, [searchQuery, statusFilter]);

  // Calculate line item totals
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

  // Handle item change
  const handleItemChange = (index: number, field: keyof LineItem, value: any) => {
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
    setItems([...items, newLine]);
  };

  // Insert line at specific position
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
    setSelectedOrder(null);
    setFormData({
      order_date: new Date().toISOString().split('T')[0],
      delivery_date: '',
      supplier_id: '',
      contact_person: '',
      contact_phone: '',
      currency: 'MYR',
      exchange_rate: 1.000000,
      payment_term_id: '',
      location: '',
      department: '',
      requester: '',
      tags: '',
      remark: '',
      purpose: '',
      subtotal: 0,
      tax_amount: 0,
      total_amount: 0,
      tax_mode: 'exclusive',
      status: 'draft'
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
  const handleEdit = async (order: PurchaseOrder) => {
    try {
      const response = await fetch(`/api/accounting/purchases/orders?id=${order.id}`);
      const data = await response.json();

      console.log('API Response:', data);

      if (data.success) {
        console.log('Request data:', data.order);
        console.log('Items data:', data.items);

        // Format date fields - ensure they are in YYYY-MM-DD format
        const requestDate = data.order.order_date ? String(data.order.order_date).split('T')[0] : '';
        const requiredDate = data.order.delivery_date ? String(data.order.delivery_date).split('T')[0] : '';

        setModalMode('edit');
        setSelectedOrder(order);
        setFormData({
          order_date: requestDate,
          delivery_date: requiredDate,
          supplier_id: String(data.order.supplier_id || ''),
          contact_person: data.order.contact_person || '',
          contact_phone: data.order.contact_phone || '',
          currency: data.order.currency || 'MYR',
          exchange_rate: parseFloat(data.order.exchange_rate) || 1.000000,
          payment_term_id: String(data.order.payment_term_id || ''),
          location: data.order.location || '',
          department: data.order.department || '',
          requester: data.order.requester || '',
          tags: data.order.tags || '',
          remark: data.order.remark || '',
          purpose: data.order.purpose || '',
          subtotal: parseFloat(data.order.subtotal) || 0,
          tax_amount: parseFloat(data.order.tax_amount) || 0,
          total_amount: parseFloat(data.order.total_amount) || 0,
          tax_mode: data.order.tax_mode || 'exclusive',
          status: data.order.status || 'draft'
        });

        // Format items to ensure proper data types
        const formattedItems = (data.items || []).map((item: any, index: number) => ({
          id: item.id,
          line_no: index + 1,
          product_id: item.product_id || null,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: parseFloat(item.quantity) || 0,
          uom: item.uom || '',
          unit_price: parseFloat(item.unit_price) || 0,
          discount_percent: parseFloat(item.discount_percent) || 0,
          discount_amount: parseFloat(item.discount_amount) || 0,
          tax_code_id: item.tax_code_id || null,
          tax_code: item.tax_code || '',
          tax_rate: parseFloat(item.tax_rate) || 0,
          tax_amount: parseFloat(item.tax_amount) || 0,
          line_total: parseFloat(item.line_total) || 0
        }));

        console.log('Formatted items:', formattedItems);

        setItems(formattedItems);
        setShowModal(true);
      } else {
        alert('Failed to load purchase order: ' + (data.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Error loading purchase order:', error);
      alert('Failed to load purchase order: ' + error);
    }
  };

  // Handle submit
  const handleSubmit = async (e: React.FormEvent) => {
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

      const payload: any = {
        ...formData,
        items,
        created_by: 1 // TODO: Get from session
      };

      const url = '/api/accounting/purchases/orders';
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      if (modalMode === 'edit' && selectedOrder) {
        payload.id = selectedOrder.id;
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const result = await response.json();

      if (response.ok && result.success) {
        alert(result.message || 'Purchase request saved successfully');
        setShowModal(false);
        fetchOrders();
      } else {
        alert(result.error || 'Failed to save purchase order');
      }
    } catch (error) {
      console.error('Error saving purchase order:', error);
      alert('Error saving purchase order');
    } finally {
      setSaving(false);
    }
  };

  // Handle approve/reject
  const handleApproveClick = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setApprovalData({ action: 'approve', review_remarks: '', rejection_reason: '' });
    setShowApproveModal(true);
  };

  const handleRejectClick = (order: PurchaseOrder) => {
    setSelectedOrder(order);
    setApprovalData({ action: 'reject', review_remarks: '', rejection_reason: '' });
    setShowApproveModal(true);
  };

  const handleApprovalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedOrder) return;

    if (approvalData.action === 'reject' && !approvalData.rejection_reason) {
      alert('Please provide a rejection reason');
      return;
    }

    try {
      const response = await fetch('/api/accounting/purchases/orders/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedOrder.id,
          action: approvalData.action,
          review_remarks: approvalData.review_remarks,
          rejection_reason: approvalData.rejection_reason,
          approved_by: 1 // TODO: Get from session
        })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        alert(result.message || `Purchase request ${approvalData.action}d successfully`);
        setShowApproveModal(false);
        fetchOrders();
      } else {
        alert(result.error || `Failed to ${approvalData.action} purchase order`);
      }
    } catch (error) {
      console.error('Error processing purchase order:', error);
      alert('Failed to process purchase order');
    }
  };

  // Handle delete
  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this purchase order?')) return;

    try {
      const response = await fetch('/api/accounting/purchases/orders', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });

      const result = await response.json();

      if (response.ok && result.success) {
        alert(result.message || 'Purchase request deleted successfully');
        fetchOrders();
      } else {
        alert(result.error || 'Failed to delete purchase order');
      }
    } catch (error) {
      console.error('Error deleting purchase order:', error);
      alert('Failed to delete purchase order');
    }
  };

  // Handle transfer from Purchase Request
  const handleTransferClick = async () => {
    if (!formData.supplier_id) {
      alert('Please select a supplier first');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/purchases/requests?supplier_id=${formData.supplier_id}&status=approved&available_for_transfer=true`);
      const data = await response.json();

      if (response.ok) {
        const requests = data.success ? data.requests : (Array.isArray(data) ? data : []);
        setAvailablePurchaseRequests(requests);
        setSelectedPurchaseRequestId(null);
        setShowTransferModal(true);
      } else {
        alert(data.error || 'Failed to load purchase requests');
      }
    } catch (error) {
      console.error('Error loading purchase requests:', error);
      alert('Failed to load purchase requests');
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferConfirm = async () => {
    if (!selectedPurchaseRequestId) {
      alert('Please select a purchase request');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/purchases/requests?id=${selectedPurchaseRequestId}`);
      const data = await response.json();

      if (!response.ok || !data.success) {
        alert(data.error || 'Failed to load purchase request details');
        return;
      }

      const request = data.request;
      const items = data.items || [];

      // Populate form data
      setFormData({
        ...formData,
        delivery_date: request.required_date || '',
        contact_person: request.contact_person || '',
        contact_phone: request.contact_phone || '',
        currency: request.currency || 'MYR',
        exchange_rate: request.exchange_rate || 1.000000,
        payment_term_id: String(request.payment_term_id || ''),
        location: request.location || '',
        department: request.department || '',
        requester: request.requester || '',
        tags: request.tags || '',
        remark: request.remark || '',
        purpose: request.purpose || '',
        tax_mode: request.tax_mode || 'exclusive'
      });

      // Transfer line items
      const transferredItems = items.map((item: any, index: number) => ({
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
      alert('Purchase request data transferred successfully');
    } catch (error) {
      console.error('Error transferring purchase request:', error);
      alert('Failed to transfer purchase request');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // Filtered and paginated data
  const filteredOrders = useMemo(() => {
    return orders.filter(order => {
      const matchesSearch = !searchQuery ||
        order.order_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (order.supplier_name && order.supplier_name.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [orders, searchQuery, statusFilter]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize);
  const paginatedOrders = filteredOrders.slice((page - 1) * pageSize, page * pageSize);

  // Table columns
  const tableColumns: AdminTableColumn<PurchaseOrder>[] = useMemo(() => [
    {
      key: 'order_no',
      label: 'Request No.',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'order_date',
      label: 'Request Date',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          {value ? new Date(String(value)).toLocaleDateString('en-GB') : '-'}
        </span>
      )
    },
    {
      key: 'delivery_date',
      label: 'Required Date',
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
      key: 'total_amount',
      label: 'Total Amount',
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
      render: (value) => {
        const status = String(value);
        const statusColors: Record<string, string> = {
          draft: 'bg-secondary',
          approved: 'bg-success',
          rejected: 'bg-danger',
          cancelled: 'bg-warning'
        };
        const statusLabels: Record<string, string> = {
          draft: 'Draft',
          approved: 'Approved',
          rejected: 'Rejected',
          cancelled: 'Cancelled'
        };
        return (
          <span
            className={`badge ${statusColors[status] || 'bg-secondary'}`}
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
      render: (_, row: PurchaseOrder) => {
        const actions = [];

        // Show approve/reject for draft status
        if (row.status === 'draft') {
          actions.push({
            type: 'custom' as const,
            icon: 'check_circle',
            color: '#10b981',
            title: 'Approve/Reject',
            onClick: () => handleApproveClick(row)
          });
        }

        // Show edit for all status (like Sales Pre-Quotation)
        actions.push(actionPresets.edit(() => handleEdit(row)));

        // Show delete for all status (like Sales Pre-Quotation)
        actions.push(actionPresets.delete(() => handleDelete(row.id)));

        return <AdminTableActions actions={actions} />;
      }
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
          <p className="text-muted mt-3" style={{ fontSize: '11px' }}>Loading purchase orders...</p>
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
            Purchase Orders
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage purchase orders
          </p>
        </div>
        <div className="d-flex gap-2">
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
            Create Purchase Order
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by request no. or supplier name..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{ fontSize: '11px', padding: '6px 10px' }}
          />
        </div>
        <div className="col-md-4">
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{ fontSize: '11px', padding: '6px 10px' }}
          >
            <option value="all">All Status</option>
            <option value="draft">Draft</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
            <option value="cancelled">Cancelled</option>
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
              fontSize: '11px',
              padding: '6px 10px',
              fontWeight: 500
            }}
          >
            Reset
          </button>
        </div>
      </form>

      {/* Table */}
      <div style={{ marginBottom: '24px' }}>
        <AdminTable<PurchaseOrder>
          columns={tableColumns}
          data={paginatedOrders}
          emptyMessage="No purchase orders found."
        />
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      )}

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-xl" style={{ maxWidth: '1400px', margin: '1.75rem auto' }}>
            <div className="modal-content" style={{ fontSize: '11px', maxHeight: 'calc(100vh - 3.5rem)', display: 'flex', flexDirection: 'column' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px', flexShrink: 0 }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {modalMode === 'create' ? 'Create Purchase Order' : 'Edit Purchase Order'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div className="modal-body" style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>

                  {/* Header Section */}
                  <h6 className="mb-3" style={{ fontSize: '11px', fontWeight: 600 }}>Purchase Order Details</h6>
                  <div className="row g-3 mb-4">
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Order No.<span style={{ color: '#dc2626' }}>*</span>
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
                        value={formData.order_date}
                        onChange={(e) => setFormData({ ...formData, order_date: e.target.value })}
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
                          onChange={(e) => {
                            const supplierId = e.target.value;
                            setFormData({ ...formData, supplier_id: supplierId });

                            // Auto-populate supplier info
                            if (supplierId) {
                              const supplier = suppliers.find(s => s.id === parseInt(supplierId));
                              if (supplier) {
                                // Auto-populate contact person and phone if available
                                setFormData(prev => ({
                                  ...prev,
                                  supplier_id: supplierId,
                                  contact_person: supplier.contact_name || prev.contact_person,
                                  contact_phone: supplier.phone_1 || prev.contact_phone,
                                  payment_term_id: supplier.payment_term_id ? String(supplier.payment_term_id) : prev.payment_term_id
                                }));
                              }
                            }
                          }}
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
                            title="Transfer from Purchase Request"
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
                        placeholder="e.g. HQ"
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                  </div>

                  {/* Department, Requester, Tags, Purpose, Remark */}
                  <div className="row g-3 mt-3">
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Department
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.department}
                        onChange={(e) => setFormData({ ...formData, department: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Requester
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.requester}
                        onChange={(e) => setFormData({ ...formData, requester: e.target.value })}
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
                        placeholder="Comma-separated tags"
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Purpose
                      </label>
                      <textarea
                        className="form-control"
                        value={formData.purpose}
                        onChange={(e) => setFormData({ ...formData, purpose: e.target.value })}
                        rows={2}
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
                        rows={3}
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
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={addLine}
                        style={{
                          fontSize: '10px',
                          padding: '4px 8px',
                          border: '1px solid #d1d5db',
                          backgroundColor: 'white',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '4px'
                        }}
                        title="Add new line at the end"
                      >
                        <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>add_circle</span>
                        <span>Add</span>
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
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
                        title="Insert new line at the top"
                      >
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
                            <th style={{ width: '250px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151' }}>Description</th>
                            <th style={{ width: '80px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Qty</th>
                            <th style={{ width: '80px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>UOM</th>
                            <th style={{ width: '100px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>Unit Price</th>
                            <th style={{ width: '80px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Disc.%</th>
                            <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Tax</th>
                            <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>
                              Amount (RM)<span style={{ color: '#dc2626' }}>*</span>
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
                                    color: '#3b82f6'
                                  }}
                                  title="Insert line above"
                                >
                                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>add_circle</span>
                                </button>
                              </td>
                              <td style={{ padding: '6px 8px', verticalAlign: 'middle' }}>
                                <select
                                  className="form-select form-select-sm"
                                  value={item.product_id || ''}
                                  onChange={(e) => handleItemChange(index, 'product_id', e.target.value)}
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
                                  onChange={(e) => handleItemChange(index, 'description', e.target.value)}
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
                                  onChange={(e) => handleItemChange(index, 'quantity', parseFloat(e.target.value) || 0)}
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
                                  onChange={(e) => handleItemChange(index, 'unit_price', parseFloat(e.target.value) || 0)}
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
                                  value={item.discount_percent}
                                  onChange={(e) => handleItemChange(index, 'discount_percent', parseFloat(e.target.value) || 0)}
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
                                  onChange={(e) => handleItemChange(index, 'tax_code_id', e.target.value)}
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
                                      {tax.rate}% - {tax.description}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td style={{
                                padding: '6px 8px',
                                textAlign: 'right',
                                verticalAlign: 'middle',
                                fontSize: '10px',
                                fontWeight: 500
                              }}>
                                {item.line_total.toFixed(2)}
                              </td>
                              <td style={{ padding: '6px 8px', textAlign: 'center', verticalAlign: 'middle' }}>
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
                                  title="Delete line"
                                >
                                  <span className="material-symbols-outlined" style={{ fontSize: '16px' }}>close</span>
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    {/* Totals Section */}
                    <div style={{
                      display: 'flex',
                      justifyContent: 'flex-end',
                      marginTop: '12px'
                    }}>
                      <div style={{
                        minWidth: '250px',
                        border: '1px solid #e5e7eb',
                        borderRadius: '2px',
                        backgroundColor: '#f9fafb'
                      }}>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          borderBottom: '1px solid #e5e7eb'
                        }}>
                          <span style={{ fontSize: '10px', fontWeight: 500, color: '#6b7280' }}>Subtotal</span>
                          <span style={{ fontSize: '10px', fontWeight: 500 }}>
                            {formData.subtotal.toFixed(2)}
                          </span>
                        </div>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          borderBottom: '1px solid #e5e7eb'
                        }}>
                          <span style={{ fontSize: '10px', fontWeight: 500, color: '#6b7280' }}>Tax</span>
                          <span style={{ fontSize: '10px', fontWeight: 500 }}>
                            {formData.tax_amount.toFixed(2)}
                          </span>
                        </div>
                        <div style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          backgroundColor: '#f3f4f6'
                        }}>
                          <span style={{ fontSize: '11px', fontWeight: 600 }}>Total</span>
                          <span style={{ fontSize: '11px', fontWeight: 600 }}>
                            {formData.total_amount.toFixed(2)}
                          </span>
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
                    style={{ fontSize: '11px', padding: '8px 16px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{ fontSize: '11px', padding: '8px 16px' }}
                  >
                    {saving ? 'Saving...' : modalMode === 'create' ? 'Create' : 'Update'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Approve/Reject Modal */}
      {showApproveModal && selectedOrder && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex={-1}>
          <div className="modal-dialog">
            <div className="modal-content">
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px' }}>
                <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600 }}>
                  <span className="material-symbols-outlined" style={{ fontSize: '20px', verticalAlign: 'middle', marginRight: '8px' }}>
                    check_circle
                  </span>
                  Review Purchase Order
                </h5>
                <button onClick={() => setShowApproveModal(false)} className="btn-close" style={{ fontSize: '10px' }}></button>
              </div>
              <form onSubmit={handleApprovalSubmit}>
                <div className="modal-body" style={{ padding: '24px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Request Number
                    </label>
                    <div style={{ fontSize: '13px', fontWeight: 600 }}>{selectedOrder.order_no}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Supplier
                    </label>
                    <div style={{ fontSize: '12px' }}>{selectedOrder.supplier_name}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Total Amount
                    </label>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#10b981' }}>
                      MYR {selectedOrder.total_amount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}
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
                        rows={3}
                        value={approvalData.rejection_reason}
                        onChange={(e) => setApprovalData({ ...approvalData, rejection_reason: e.target.value })}
                        placeholder="Enter rejection reason"
                        required
                        style={{ fontSize: '11px', padding: '8px 12px', borderRadius: '2px' }}
                      />
                    </div>
                  )}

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

      {/* Transfer from Purchase Request Modal */}
      {showTransferModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg" style={{ maxWidth: '900px' }}>
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Transfer From Purchase Request
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowTransferModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '12px' }}>
                  Select the document(s) that you wish to transfer.
                </p>

                {availablePurchaseRequests.length === 0 ? (
                  <div className="alert alert-info" style={{ fontSize: '11px', padding: '12px', borderRadius: '2px' }}>
                    No approved purchase requests available for this supplier.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm table-hover" style={{ fontSize: '11px' }}>
                      <thead style={{ backgroundColor: '#f9fafb' }}>
                        <tr>
                          <th style={{ padding: '8px', fontWeight: 500, width: '40px' }}></th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Request No.</th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Request Date</th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Required Date</th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Supplier</th>
                          <th style={{ padding: '8px', fontWeight: 500, textAlign: 'right' }}>Total Amount</th>
                          <th style={{ padding: '8px', fontWeight: 500 }}>Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {availablePurchaseRequests.map((request) => (
                          <tr
                            key={request.id}
                            onClick={() => setSelectedPurchaseRequestId(request.id)}
                            style={{ cursor: 'pointer' }}
                          >
                            <td style={{ padding: '8px' }}>
                              <input
                                type="radio"
                                name="selectedRequest"
                                checked={selectedPurchaseRequestId === request.id}
                                onChange={() => setSelectedPurchaseRequestId(request.id)}
                                style={{ cursor: 'pointer' }}
                              />
                            </td>
                            <td style={{ padding: '8px' }}>{request.request_no}</td>
                            <td style={{ padding: '8px' }}>{new Date(request.request_date).toLocaleDateString()}</td>
                            <td style={{ padding: '8px' }}>{request.required_date ? new Date(request.required_date).toLocaleDateString() : '-'}</td>
                            <td style={{ padding: '8px' }}>{request.supplier_name}</td>
                            <td style={{ padding: '8px', textAlign: 'right' }}>
                              {new Intl.NumberFormat('en-MY', { style: 'currency', currency: 'MYR' }).format(request.total_amount)}
                            </td>
                            <td style={{ padding: '8px' }}>
                              <span className="badge bg-success" style={{ fontSize: '10px' }}>
                                {request.status}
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
                  disabled={!selectedPurchaseRequestId || loadingTransfer}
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

