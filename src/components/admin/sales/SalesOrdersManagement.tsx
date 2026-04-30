"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface SalesOrder {
  id: number;
  order_no: string;
  order_date: string;
  po_no: string;
  customer_code: string;
  customer_name: string;
  total_amount: number;
  status: string;
  source_quotation_id: number | null;
  created_at: string;
}

interface QuotationForTransfer {
  id: number;
  quotation_no: string;
  quotation_date: string;
  total_amount: number;
  status: string;
  converted_to_so_id: number | null;
}

interface Customer {
  id: number;
  code: string;
  name: string;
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
  selling_price: number;
  uom_name: string;
  base_uom_name: string;
  supply_tax_id: number | null;
  tax_code_id: number | null;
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

export default function SalesOrdersManagement() {
  const [salesOrders, setSalesOrders] = useState<SalesOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedOrder, setSelectedOrder] = useState<SalesOrder | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalData, setApprovalData] = useState({
    action: 'approve' as 'approve' | 'reject',
    review_remarks: ''
  });

  // Transfer from Quotation modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [availableQuotations, setAvailableQuotations] = useState<QuotationForTransfer[]>([]);
  const [selectedQuotationId, setSelectedQuotationId] = useState<number | null>(null);
  const [loadingTransfer, setLoadingTransfer] = useState(false);

  // Dropdown data
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);

  // Form data
  const [formData, setFormData] = useState({
    order_no: '',
    order_date: new Date().toISOString().split('T')[0],
    po_no: '',
    customer_id: '',
    contact_person: '',
    contact_phone: '',
    currency: 'MYR',
    exchange_rate: '1.000000',
    payment_term_id: '',
    location: '',
    salesperson: '',
    tags: '',
    remark: '',
    tax_mode: 'exclusive' as 'exclusive' | 'inclusive',
    status: 'draft',
    source_quotation_id: null as number | null
  });

  // Line items
  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  // Fetch sales orders
  useEffect(() => {
    fetchSalesOrders();
    fetchDropdownData();
  }, []);

  const fetchSalesOrders = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/sales/orders');
      if (response.ok) {
        const data = await response.json();
        setSalesOrders(data);
      }
    } catch (error) {
      console.error('Error fetching sales orders:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdownData = async () => {
    try {
      const [customersRes, paymentTermsRes, productsRes, taxCodesRes, uomsRes] = await Promise.all([
        fetch('/api/accounting/customers'),
        fetch('/api/accounting/payment-terms'),
        fetch('/api/accounting/products'),
        fetch('/api/accounting/tax'),
        fetch('/api/accounting/uom')
      ]);

      const customersData = customersRes.ok ? await customersRes.json() : [];
      const paymentTermsData = paymentTermsRes.ok ? await paymentTermsRes.json() : null;
      const productsData = productsRes.ok ? await productsRes.json() : [];
      const taxCodesData = taxCodesRes.ok ? await taxCodesRes.json() : null;
      const uomsData = uomsRes.ok ? await uomsRes.json() : null;

      // Customers API returns direct array
      setCustomers(Array.isArray(customersData) ? customersData : []);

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
      setCustomers([]);
      setPaymentTerms([]);
      setProducts([]);
      setTaxCodes([]);
      setUoms([]);
    }
  };

  // Filter and search
  const filteredOrders = useMemo(() => {
    return salesOrders.filter(order => {
      const matchesSearch = 
        order.order_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        order.customer_name.toLowerCase().includes(searchQuery.toLowerCase());
      
      const matchesStatus = statusFilter === 'all' || order.status === statusFilter;
      
      return matchesSearch && matchesStatus;
    });
  }, [salesOrders, searchQuery, statusFilter]);

  // Pagination
  const paginatedOrders = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return filteredOrders.slice(startIndex, startIndex + pageSize);
  }, [filteredOrders, page, pageSize]);

  const totalPages = Math.ceil(filteredOrders.length / pageSize);

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      order_no: '',
      order_date: new Date().toISOString().split('T')[0],
      po_no: '',
      customer_id: '',
      contact_person: '',
      contact_phone: '',
      currency: 'MYR',
      exchange_rate: '1.000000',
      payment_term_id: '',
      location: '',
      salesperson: '',
      tags: '',
      remark: '',
      tax_mode: 'exclusive',
      status: 'draft',
      source_quotation_id: null
    });
    setLineItems([]);
    setShowModal(true);
  };

  const handleEdit = async (order: SalesOrder) => {
    setModalMode('edit');
    setSelectedOrder(order);

    try {
      // Fetch order details with line items
      const response = await fetch(`/api/accounting/sales/orders?id=${order.id}`);
      if (response.ok) {
        const data = await response.json();

        // Populate form data
        setFormData({
          order_no: data.order_no || '',
          order_date: data.order_date ? data.order_date.split('T')[0] : '',
          po_no: data.po_no || '',
          customer_id: String(data.customer_id || ''),
          contact_person: data.contact_person || '',
          contact_phone: data.contact_phone || '',
          currency: data.currency || 'MYR',
          exchange_rate: String(data.exchange_rate || '1.000000'),
          payment_term_id: data.payment_term_id ? String(data.payment_term_id) : '',
          location: data.location || '',
          salesperson: data.salesperson || '',
          tags: data.tags || '',
          remark: data.remark || '',
          tax_mode: data.tax_mode || 'exclusive',
          status: data.status || 'draft',
          source_quotation_id: data.source_quotation_id || null
        });

        // Populate line items
        if (data.items && Array.isArray(data.items)) {
          const items: LineItem[] = data.items.map((item: any) => ({
            id: item.id,
            line_no: item.line_no,
            product_id: item.product_id,
            item_code: item.item_code || '',
            description: item.description || '',
            quantity: item.quantity || 1,
            uom: item.uom || '',
            unit_price: item.unit_price || 0,
            discount_percent: item.discount_percent || 0,
            discount_amount: item.discount_amount || 0,
            tax_code_id: item.tax_code_id,
            tax_code: item.tax_code || '',
            tax_rate: item.tax_rate || 0,
            tax_amount: item.tax_amount || 0,
            line_total: item.line_total || 0
          }));
          setLineItems(items);
        } else {
          setLineItems([]);
        }
      }
    } catch (error) {
      console.error('Error loading order details:', error);
      alert('Error loading order details');
    }

    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this sales order?')) return;

    try {
      const response = await fetch(`/api/accounting/sales/orders?id=${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        fetchSalesOrders();
      } else {
        alert('Failed to delete sales order');
      }
    } catch (error) {
      console.error('Error deleting sales order:', error);
      alert('Error deleting sales order');
    }
  };

  const handleView = (order: SalesOrder) => {
    // TODO: Implement view modal
    console.log('View order:', order);
  };

  // Line item functions
  const addLineItem = () => {
    const newItem: LineItem = {
      line_no: lineItems.length + 1,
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
    setLineItems([...lineItems, newItem]);
  };

  const insertLineItem = (index: number) => {
    const newItem: LineItem = {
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
    const updatedItems = [...lineItems];
    updatedItems.splice(index, 0, newItem);
    // Renumber all line_no
    updatedItems.forEach((item, i) => {
      item.line_no = i + 1;
    });
    setLineItems(updatedItems);
  };

  const deleteLineItem = (index: number) => {
    const updatedItems = lineItems.filter((_, i) => i !== index);
    // Renumber line_no
    updatedItems.forEach((item, i) => {
      item.line_no = i + 1;
    });
    setLineItems(updatedItems);
  };

  const updateLineItem = (index: number, field: keyof LineItem, value: any) => {
    const updatedItems = [...lineItems];
    updatedItems[index] = { ...updatedItems[index], [field]: value };

    // Auto-populate product details
    if (field === 'product_id' && value) {
      const product = products.find(p => p.id === parseInt(value));
      if (product) {
        updatedItems[index].item_code = product.code;
        updatedItems[index].description = product.name;
        updatedItems[index].unit_price = product.selling_price || product.unit_price;
        updatedItems[index].uom = product.base_uom_name || product.uom_name;

        // Use supply_tax_id for sales transactions
        const taxId = product.supply_tax_id || product.tax_code_id;
        updatedItems[index].tax_code_id = taxId;

        // Get tax details
        if (taxId) {
          const tax = taxCodes.find(t => t.id === taxId);
          if (tax) {
            updatedItems[index].tax_code = tax.tax_code;
            updatedItems[index].tax_rate = tax.rate;
          }
        }
      }
    }

    // Auto-populate tax details
    if (field === 'tax_code_id' && value) {
      const tax = taxCodes.find(t => t.id === parseInt(value));
      if (tax) {
        updatedItems[index].tax_code = tax.tax_code;
        updatedItems[index].tax_rate = tax.rate;
      }
    }

    // Calculate discount amount from percent
    if (field === 'discount_percent') {
      const qty = updatedItems[index].quantity;
      const price = updatedItems[index].unit_price;
      updatedItems[index].discount_amount = (qty * price * parseFloat(value)) / 100;
    }

    // Calculate line total
    const item = updatedItems[index];
    const qty = parseFloat(String(item.quantity)) || 0;
    const price = parseFloat(String(item.unit_price)) || 0;
    const discAmt = parseFloat(String(item.discount_amount)) || 0;
    const taxRate = parseFloat(String(item.tax_rate)) || 0;

    let subtotal = (qty * price) - discAmt;

    if (formData.tax_mode === 'exclusive') {
      item.tax_amount = (subtotal * taxRate) / 100;
      item.line_total = subtotal + item.tax_amount;
    } else {
      // Tax inclusive
      item.line_total = subtotal;
      item.tax_amount = (subtotal * taxRate) / (100 + taxRate);
    }

    setLineItems(updatedItems);
  };

  // Calculate totals
  const calculateTotals = () => {
    const subtotal = lineItems.reduce((sum, item) => {
      const qty = parseFloat(String(item.quantity)) || 0;
      const price = parseFloat(String(item.unit_price)) || 0;
      const discAmt = parseFloat(String(item.discount_amount)) || 0;
      return sum + ((qty * price) - discAmt);
    }, 0);

    const taxAmount = lineItems.reduce((sum, item) => sum + (parseFloat(String(item.tax_amount)) || 0), 0);
    const totalAmount = subtotal + taxAmount;

    return { subtotal, taxAmount, totalAmount };
  };

  // Save sales order
  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.customer_id) {
      alert('Please select a customer');
      return;
    }

    if (lineItems.length === 0) {
      alert('Please add at least one line item');
      return;
    }

    try {
      setSaving(true);
      const { subtotal, taxAmount, totalAmount } = calculateTotals();

      const payload: any = {
        ...formData,
        subtotal,
        tax_amount: taxAmount,
        total_amount: totalAmount,
        items: lineItems,
        created_by: 1 // TODO: Get from session
      };

      // Remove order_no for create mode (will be auto-generated by API)
      if (modalMode === 'create') {
        delete payload.order_no;
      }

      const url = '/api/accounting/sales/orders';
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      if (modalMode === 'edit' && selectedOrder) {
        payload.id = selectedOrder.id;
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      if (response.ok) {
        setShowModal(false);
        fetchSalesOrders();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to save sales order');
      }
    } catch (error) {
      console.error('Error saving sales order:', error);
      alert('Error saving sales order');
    } finally {
      setSaving(false);
    }
  };

  // Approve/Reject handlers
  const handleApproveClick = (order: SalesOrder) => {
    setSelectedOrder(order);
    setApprovalData({ action: 'approve', review_remarks: '' });
    setShowApproveModal(true);
  };

  const handleRejectClick = (order: SalesOrder) => {
    setSelectedOrder(order);
    setApprovalData({ action: 'reject', review_remarks: '' });
    setShowApproveModal(true);
  };

  const handleApprovalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedOrder) return;

    try {
      const response = await fetch('/api/accounting/sales/orders/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedOrder.id,
          action: approvalData.action,
          review_remarks: approvalData.review_remarks
        })
      });

      if (response.ok) {
        alert(`Sales order ${approvalData.action}d successfully`);
        setShowApproveModal(false);
        fetchSalesOrders();
      } else {
        const error = await response.json();
        alert(`Error: ${error.error}`);
      }
    } catch (error) {
      console.error('Error processing sales order:', error);
      alert('Failed to process sales order');
    }
  };

  // Transfer from Quotation handlers
  const handleTransferClick = async () => {
    if (!formData.customer_id) {
      alert('Please select a customer first');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/sales/orders/transfer-from-quotation?customer_id=${formData.customer_id}`);

      if (response.ok) {
        const data = await response.json();
        setAvailableQuotations(data);
        setShowTransferModal(true);
      } else {
        alert('Failed to load quotations');
      }
    } catch (error) {
      console.error('Error loading quotations:', error);
      alert('Error loading quotations');
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferSubmit = async () => {
    if (!selectedQuotationId) {
      alert('Please select a quotation');
      return;
    }

    try {
      setLoadingTransfer(true);
      const response = await fetch(`/api/accounting/sales/orders/transfer-from-quotation?quotation_id=${selectedQuotationId}`);

      if (response.ok) {
        const data = await response.json();
        const { header, items } = data;

        // Populate form data from quotation
        setFormData({
          order_no: '',
          order_date: new Date().toISOString().split('T')[0],
          po_no: '',
          customer_id: String(header.customer_id || ''),
          contact_person: header.contact_person || '',
          contact_phone: header.contact_phone || '',
          currency: header.currency || 'MYR',
          exchange_rate: String(header.exchange_rate || '1.000000'),
          payment_term_id: header.payment_term_id ? String(header.payment_term_id) : '',
          location: header.location || '',
          salesperson: header.salesperson || '',
          tags: header.tags || '',
          remark: header.remark || '',
          tax_mode: (header.tax_mode || 'exclusive') as 'exclusive' | 'inclusive',
          status: 'draft',
          source_quotation_id: selectedQuotationId
        });

        // Populate line items
        if (Array.isArray(items)) {
          const transferredItems: LineItem[] = items.map((item: any, index: number) => ({
            line_no: index + 1,
            product_id: item.product_id || null,
            item_code: item.item_code || '',
            description: item.description || '',
            quantity: parseFloat(item.quantity) || 1,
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
          setLineItems(transferredItems);
        } else {
          setLineItems([]);
        }

        setShowTransferModal(false);
        setSelectedQuotationId(null);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to transfer quotation');
      }
    } catch (error) {
      console.error('Error transferring quotation:', error);
      alert('Error transferring quotation');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // Table columns
  const columns: AdminTableColumn<SalesOrder>[] = useMemo(() => [
    {
      key: 'order_no',
      label: 'Order No.',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'order_date',
      label: 'Order Date',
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
          processing: 'bg-info',
          completed: 'bg-primary',
          cancelled: 'bg-danger'
        };
        const statusLabels: Record<string, string> = {
          draft: 'Draft',
          approved: 'Approved',
          processing: 'Processing',
          completed: 'Completed',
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
      render: (_, row: SalesOrder) => {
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

        // Always show edit and delete
        actions.push(actionPresets.edit(() => handleEdit(row)));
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
          <p className="text-muted mt-3" style={{ fontSize: '11px' }}>Loading sales orders...</p>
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
            Sales Orders
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage sales orders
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
            Create Sales Order
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by order no. or customer name..."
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
            <option value="processing">Processing</option>
            <option value="completed">Completed</option>
            <option value="cancelled">Cancelled</option>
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
            style={{ fontSize: '11px', padding: '6px 10px' }}
          >
            Clear
          </button>
        </div>
      </form>

      {/* Table */}
      <AdminTable
        columns={columns}
        data={paginatedOrders}
        emptyMessage="No sales orders found"
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="d-flex justify-content-center mt-4">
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
                  {modalMode === 'create' ? 'Create Sales Order' : 'Edit Sales Order'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div className="modal-body" style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>

                  {/* Header Section */}
                  <h6 className="mb-3" style={{ fontSize: '11px', fontWeight: 600 }}>Order Details</h6>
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
                        Customer<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div className="d-flex gap-2">
                        <select
                          className="form-select"
                          value={formData.customer_id}
                          onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                          required
                          style={{ fontSize: '11px', padding: '6px 10px', flex: 1 }}
                        >
                          <option value="">Select Customer</option>
                          {customers.map(customer => (
                            <option key={customer.id} value={customer.id}>
                              {customer.code} - {customer.name}
                            </option>
                          ))}
                        </select>
                        {modalMode === 'create' && formData.customer_id && (
                          <button
                            type="button"
                            className="btn btn-outline-primary d-flex align-items-center"
                            onClick={handleTransferClick}
                            disabled={loadingTransfer}
                            style={{ fontSize: '11px', padding: '6px 12px', whiteSpace: 'nowrap' }}
                            title="Transfer from Quotation"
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
                        P.O No
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.po_no}
                        onChange={(e) => setFormData({ ...formData, po_no: e.target.value })}
                        placeholder="Purchase Order Number"
                        style={{ fontSize: '11px', padding: '6px 10px' }}
                      />
                    </div>
                    <div className="col-md-12">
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
                    <div className="col-md-6">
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
                    <div className="col-md-6">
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

                  {/* Line Items Section - NO HEADING */}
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
                        onClick={addLineItem}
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
                          <th style={{ width: '80px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Disc.</th>
                          <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'center' }}>Tax</th>
                          <th style={{ width: '120px', padding: '8px', fontSize: '10px', fontWeight: 500, color: '#374151', textAlign: 'right' }}>
                            Amount (RM)<span style={{ color: '#dc2626' }}>*</span>
                          </th>
                          <th style={{ width: '40px', padding: '8px' }}></th>
                        </tr>
                      </thead>
                      <tbody>
                        {lineItems.length === 0 ? (
                          <tr>
                            <td colSpan={10} style={{ textAlign: 'center', padding: '20px', color: '#9ca3af', fontSize: '10px' }}>
                              No line items. Click "Add" to add a new line.
                            </td>
                          </tr>
                        ) : (
                          lineItems.map((item, index) => (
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
                              <td style={{ padding: '4px' }}>
                                <select
                                  className="form-select form-select-sm"
                                  value={item.product_id || ''}
                                  onChange={(e) => updateLineItem(index, 'product_id', e.target.value)}
                                  style={{ fontSize: '10px', padding: '4px 6px', minWidth: '120px' }}
                                >
                                  <option value="">Select Item</option>
                                  {products.map(product => (
                                    <option key={product.id} value={product.id}>
                                      {product.code}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td style={{ padding: '4px' }}>
                                <input
                                  type="text"
                                  className="form-control form-control-sm"
                                  value={item.description}
                                  onChange={(e) => updateLineItem(index, 'description', e.target.value)}
                                  style={{ fontSize: '10px', padding: '4px 6px', minWidth: '250px' }}
                                />
                              </td>
                              <td style={{ padding: '4px' }}>
                                <input
                                  type="number"
                                  className="form-control form-control-sm text-center"
                                  value={item.quantity}
                                  onChange={(e) => updateLineItem(index, 'quantity', e.target.value)}
                                  step="0.01"
                                  min="0"
                                  style={{ fontSize: '10px', padding: '4px 6px', width: '80px' }}
                                />
                              </td>
                              <td style={{ padding: '4px' }}>
                                <input
                                  type="text"
                                  className="form-control form-control-sm text-center"
                                  value={item.uom}
                                  onChange={(e) => updateLineItem(index, 'uom', e.target.value)}
                                  style={{ fontSize: '10px', padding: '4px 6px', width: '80px' }}
                                />
                              </td>
                              <td style={{ padding: '4px' }}>
                                <input
                                  type="number"
                                  className="form-control form-control-sm text-end"
                                  value={item.unit_price}
                                  onChange={(e) => updateLineItem(index, 'unit_price', e.target.value)}
                                  step="0.01"
                                  min="0"
                                  style={{ fontSize: '10px', padding: '4px 6px', width: '100px' }}
                                />
                              </td>
                              <td style={{ padding: '4px' }}>
                                <input
                                  type="number"
                                  className="form-control form-control-sm text-center"
                                  value={item.discount_percent}
                                  onChange={(e) => updateLineItem(index, 'discount_percent', e.target.value)}
                                  step="0.01"
                                  min="0"
                                  max="100"
                                  placeholder="%"
                                  style={{ fontSize: '10px', padding: '4px 6px', width: '80px' }}
                                />
                              </td>
                              <td style={{ padding: '4px' }}>
                                <select
                                  className="form-select form-select-sm"
                                  value={item.tax_code_id || ''}
                                  onChange={(e) => updateLineItem(index, 'tax_code_id', e.target.value)}
                                  style={{ fontSize: '10px', padding: '4px 6px', minWidth: '120px' }}
                                >
                                  <option value="">No Tax</option>
                                  {taxCodes.map(tax => (
                                    <option key={tax.id} value={tax.id}>
                                      {tax.tax_code} ({tax.rate}%)
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td style={{ padding: '4px' }}>
                                <input
                                  type="text"
                                  className="form-control form-control-sm text-end"
                                  value={item.line_total.toFixed(2)}
                                  disabled
                                  style={{
                                    fontSize: '10px',
                                    padding: '4px 6px',
                                    width: '120px',
                                    backgroundColor: '#f9fafb',
                                    fontWeight: 500
                                  }}
                                />
                              </td>
                              <td style={{ padding: '4px', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  onClick={() => deleteLineItem(index)}
                                  style={{
                                    fontSize: '10px',
                                    padding: '2px 4px',
                                    border: 'none',
                                    backgroundColor: 'transparent',
                                    color: '#dc2626'
                                  }}
                                  title="Delete line"
                                >
                                  <span className="material-symbols-outlined" style={{ fontSize: '14px' }}>delete</span>
                                </button>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                    </div>

                    {/* Totals Section - Vertical Layout */}
                    <div className="d-flex justify-content-end">
                      <div style={{ width: '300px' }}>
                        <div className="d-flex justify-content-between align-items-center mb-2" style={{
                          padding: '8px 12px',
                          backgroundColor: '#f9fafb',
                          borderRadius: '2px'
                        }}>
                          <span style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>Subtotal:</span>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#1f2937' }}>
                            RM {calculateTotals().subtotal.toFixed(2)}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center mb-2" style={{
                          padding: '8px 12px',
                          backgroundColor: '#f9fafb',
                          borderRadius: '2px'
                        }}>
                          <span style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>Tax:</span>
                          <span style={{ fontSize: '11px', fontWeight: 600, color: '#1f2937' }}>
                            RM {calculateTotals().taxAmount.toFixed(2)}
                          </span>
                        </div>
                        <div className="d-flex justify-content-between align-items-center" style={{
                          padding: '10px 12px',
                          backgroundColor: '#dbeafe',
                          borderRadius: '2px',
                          border: '1px solid #93c5fd'
                        }}>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: '#1e40af' }}>Total:</span>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: '#1e40af' }}>
                            RM {calculateTotals().totalAmount.toFixed(2)}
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
                    style={{ fontSize: '11px', padding: '6px 12px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{ fontSize: '11px', padding: '6px 12px' }}
                  >
                    {saving ? 'Saving...' : 'Save Sales Order'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Approve/Reject Modal */}
      {showApproveModal && selectedOrder && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog" style={{ maxWidth: '500px' }}>
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {approvalData.action === 'approve' ? 'Approve' : 'Reject'} Sales Order
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowApproveModal(false)}></button>
              </div>
              <form onSubmit={handleApprovalSubmit}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Order No.
                    </label>
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedOrder.order_no}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Customer
                    </label>
                    <div style={{ fontSize: '12px' }}>{selectedOrder.customer_name}</div>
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

      {/* Transfer from Quotation Modal */}
      {showTransferModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg" style={{ maxWidth: '900px' }}>
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Transfer From Sales Quotation
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowTransferModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '12px' }}>
                  Select the quotation that you wish to transfer.
                </p>

                {loadingTransfer ? (
                  <div className="text-center py-4">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : availableQuotations.length === 0 ? (
                  <div className="alert alert-info" style={{ fontSize: '11px' }}>
                    No approved quotations available for this customer.
                  </div>
                ) : (
                  <div className="table-responsive">
                    <table className="table table-sm" style={{ fontSize: '11px' }}>
                      <thead style={{ backgroundColor: '#f9fafb' }}>
                        <tr>
                          <th style={{ width: '40px', padding: '8px' }}></th>
                          <th style={{ padding: '8px' }}>Date</th>
                          <th style={{ padding: '8px' }}>Quotation No</th>
                          <th style={{ padding: '8px' }}>Status</th>
                          <th style={{ padding: '8px', textAlign: 'right' }}>Amount</th>
                        </tr>
                      </thead>
                      <tbody>
                        {availableQuotations.map((quotation) => (
                          <tr key={quotation.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                            <td style={{ padding: '8px', textAlign: 'center' }}>
                              <input
                                type="radio"
                                name="selected_quotation"
                                checked={selectedQuotationId === quotation.id}
                                onChange={() => setSelectedQuotationId(quotation.id)}
                                style={{ cursor: 'pointer' }}
                              />
                            </td>
                            <td style={{ padding: '8px' }}>
                              {new Date(quotation.quotation_date).toLocaleDateString('en-GB')}
                            </td>
                            <td style={{ padding: '8px', fontWeight: 500 }}>
                              {quotation.quotation_no}
                            </td>
                            <td style={{ padding: '8px' }}>
                              <span className="badge bg-success" style={{ fontSize: '10px' }}>
                                {quotation.status === 'sent' ? 'Approved' : quotation.status}
                              </span>
                            </td>
                            <td style={{ padding: '8px', textAlign: 'right', fontWeight: 500 }}>
                              {parseFloat(quotation.total_amount.toString()).toFixed(2)}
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
                  onClick={handleTransferSubmit}
                  className="btn btn-primary"
                  disabled={!selectedQuotationId || loadingTransfer}
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


