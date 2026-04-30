"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface SalesInvoice {
  id: number;
  invoice_no: string;
  invoice_date: string;
  due_date: string | null;
  customer_code: string;
  customer_name: string;
  total_amount: number;
  status: string;
  einvoice_status: string;
  einvoice_qr_code: string | null;
  einvoice_validation_link: string | null;
  einvoice_submitted_at: string | null;
  source_type: string;
  source_pre_quotation_id: number | null;
  source_quotation_id: number | null;
  source_sales_order_id: number | null;
  source_delivery_order_id: number | null;
  source_proforma_invoice_id: number | null;
  created_at: string;
}

interface PreQuotationForTransfer {
  id: number;
  quotation_no: string;
  quotation_date: string;
  total_amount: number;
  status: string;
  converted_to_invoice_id: number | null;
}

interface QuotationForTransfer {
  id: number;
  quotation_no: string;
  quotation_date: string;
  total_amount: number;
  status: string;
  converted_to_invoice_id: number | null;
}

interface SalesOrderForTransfer {
  id: number;
  order_no: string;
  order_date: string;
  po_no: string;
  total_amount: number;
  status: string;
  converted_to_invoice_id: number | null;
}

interface DeliveryOrderForTransfer {
  id: number;
  do_no: string;
  do_date: string;
  total_amount: number;
  status: string;
  converted_to_invoice_id: number | null;
}

interface ProformaInvoiceForTransfer {
  id: number;
  proforma_no: string;
  proforma_date: string;
  total_amount: number;
  status: string;
  converted_to_invoice_id: number | null;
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

export default function SalesInvoicesManagement() {
  const [invoices, setInvoices] = useState<SalesInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedInvoice, setSelectedInvoice] = useState<SalesInvoice | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [einvoiceStatusFilter, setEinvoiceStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);
  const [showApproveModal, setShowApproveModal] = useState(false);
  const [approvalData, setApprovalData] = useState({
    action: 'approve' as 'approve' | 'reject',
    review_remarks: ''
  });

  // LHDN modals
  const [showLHDNSubmitModal, setShowLHDNSubmitModal] = useState(false);
  const [showQRCodeModal, setShowQRCodeModal] = useState(false);
  const [showLHDNCancelModal, setShowLHDNCancelModal] = useState(false);
  const [lhdnCancelReason, setLhdnCancelReason] = useState('');
  const [submittingLHDN, setSubmittingLHDN] = useState(false);
  const [checkingLHDNStatus, setCheckingLHDNStatus] = useState(false);

  // LHDN Error Modal
  const [showLHDNErrorModal, setShowLHDNErrorModal] = useState(false);
  const [lhdnErrorData, setLhdnErrorData] = useState<{
    title: string;
    message: string;
    errorCode?: string;
    details?: string;
    activeDocuments?: string[];
  } | null>(null);

  // Transfer modal
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferSourceType, setTransferSourceType] = useState<'pre_quotation' | 'quotation' | 'sales_order' | 'delivery_order' | 'proforma_invoice'>('quotation');
  const [availablePreQuotations, setAvailablePreQuotations] = useState<PreQuotationForTransfer[]>([]);
  const [availableQuotations, setAvailableQuotations] = useState<QuotationForTransfer[]>([]);
  const [availableSalesOrders, setAvailableSalesOrders] = useState<SalesOrderForTransfer[]>([]);
  const [availableDeliveryOrders, setAvailableDeliveryOrders] = useState<DeliveryOrderForTransfer[]>([]);
  const [availableProformaInvoices, setAvailableProformaInvoices] = useState<ProformaInvoiceForTransfer[]>([]);
  const [selectedPreQuotationId, setSelectedPreQuotationId] = useState<number | null>(null);
  const [selectedQuotationId, setSelectedQuotationId] = useState<number | null>(null);
  const [selectedSalesOrderId, setSelectedSalesOrderId] = useState<number | null>(null);
  const [selectedDeliveryOrderId, setSelectedDeliveryOrderId] = useState<number | null>(null);
  const [selectedProformaInvoiceId, setSelectedProformaInvoiceId] = useState<number | null>(null);
  const [loadingTransfer, setLoadingTransfer] = useState(false);

  // Dropdown data
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);

  // Form data
  const [formData, setFormData] = useState({
    invoice_no: '',
    invoice_date: new Date().toISOString().split('T')[0],
    due_date: '',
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
    control_account_id: '',
    source_type: 'direct' as 'pre_quotation' | 'quotation' | 'sales_order' | 'delivery_order' | 'proforma_invoice' | 'direct',
    source_pre_quotation_id: null as number | null,
    source_quotation_id: null as number | null,
    source_sales_order_id: null as number | null,
    source_delivery_order_id: null as number | null,
    source_proforma_invoice_id: null as number | null
  });

  // Line items
  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  // Fetch sales invoices
  useEffect(() => {
    fetchInvoices();
    fetchDropdownData();
  }, []);

  const fetchInvoices = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchQuery) params.append('search', searchQuery);
      if (statusFilter !== 'all') params.append('status', statusFilter);
      if (einvoiceStatusFilter !== 'all') params.append('einvoice_status', einvoiceStatusFilter);

      const response = await fetch(`/api/accounting/sales/invoices?${params}`);
      const data = await response.json();

      if (data.success) {
        setInvoices(data.invoices || []);
      }
    } catch (error) {
      console.error('Error fetching sales invoices:', error);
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

      const [customersData, paymentTermsData, productsData, taxCodesData, uomsData] = await Promise.all([
        customersRes.json(),
        paymentTermsRes.json(),
        productsRes.json(),
        taxCodesRes.json(),
        uomsRes.json()
      ]);

      // Customers API returns array directly
      if (Array.isArray(customersData)) {
        setCustomers(customersData);
      }

      // Products API returns array directly
      if (Array.isArray(productsData)) {
        setProducts(productsData);
      }

      if (paymentTermsData.success) setPaymentTerms(paymentTermsData.paymentTerms || []);
      if (taxCodesData.success) setTaxCodes(taxCodesData.taxes || []);
      if (uomsData.success) setUoms(uomsData.uoms || []);
    } catch (error) {
      console.error('Error fetching dropdown data:', error);
    }
  };

  useEffect(() => {
    fetchInvoices();
  }, [searchQuery, statusFilter, einvoiceStatusFilter]);

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      invoice_no: '',
      invoice_date: new Date().toISOString().split('T')[0],
      due_date: '',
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
      control_account_id: '',
      source_type: 'direct',
      source_pre_quotation_id: null,
      source_quotation_id: null,
      source_sales_order_id: null,
      source_delivery_order_id: null,
      source_proforma_invoice_id: null
    });
    setLineItems([]);
    setShowModal(true);
  };

  const handleEdit = (invoice: SalesInvoice) => {
    setModalMode('edit');
    setSelectedInvoice(invoice);
    fetchInvoiceDetails(invoice.id);
    setShowModal(true);
  };

  const fetchInvoiceDetails = async (id: number) => {
    try {
      const response = await fetch(`/api/accounting/sales/invoices?id=${id}`);
      const data = await response.json();

      if (data.success && data.invoice) {
        const invoice = data.invoice;
        setFormData({
          invoice_no: invoice.invoice_no || '',
          invoice_date: invoice.invoice_date || '',
          due_date: invoice.due_date || '',
          customer_id: String(invoice.customer_id || ''),
          contact_person: invoice.contact_person || '',
          contact_phone: invoice.contact_phone || '',
          currency: invoice.currency || 'MYR',
          exchange_rate: String(invoice.exchange_rate || '1.000000'),
          payment_term_id: String(invoice.payment_term_id || ''),
          location: invoice.location || '',
          salesperson: invoice.salesperson || '',
          tags: invoice.tags || '',
          remark: invoice.remark || '',
          tax_mode: invoice.tax_mode || 'exclusive',
          status: invoice.status || 'draft',
          control_account_id: String(invoice.control_account_id || ''),
          source_type: invoice.source_type || 'direct',
          source_pre_quotation_id: invoice.source_pre_quotation_id || null,
          source_quotation_id: invoice.source_quotation_id || null,
          source_sales_order_id: invoice.source_sales_order_id || null,
          source_delivery_order_id: invoice.source_delivery_order_id || null,
          source_proforma_invoice_id: invoice.source_proforma_invoice_id || null
        });
        setLineItems(data.items || []);
      }
    } catch (error) {
      console.error('Error fetching sales invoice details:', error);
    }
  };



  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this sales invoice?')) return;

    try {
      const response = await fetch(`/api/accounting/sales/invoices?id=${id}`, {
        method: 'DELETE'
      });

      const data = await response.json();
      if (data.success) {
        fetchInvoices();
      } else {
        alert(data.error || 'Failed to delete sales invoice');
      }
    } catch (error) {
      console.error('Error deleting sales invoice:', error);
      alert('Error deleting sales invoice');
    }
  };

  // Approve/Reject handlers
  const handleApproveClick = (invoice: SalesInvoice) => {
    setSelectedInvoice(invoice);
    setApprovalData({ action: 'approve', review_remarks: '' });
    setShowApproveModal(true);
  };

  const handleRejectClick = (invoice: SalesInvoice) => {
    setSelectedInvoice(invoice);
    setApprovalData({ action: 'reject', review_remarks: '' });
    setShowApproveModal(true);
  };

  const handleApprovalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!selectedInvoice) return;

    try {
      const response = await fetch('/api/accounting/sales/invoices/approve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedInvoice.id,
          action: approvalData.action,
          review_remarks: approvalData.review_remarks
        })
      });

      if (response.ok) {
        alert(`Sales invoice ${approvalData.action}d successfully`);
        setShowApproveModal(false);
        fetchInvoices();
      } else {
        const error = await response.json();
        alert(`Error: ${error.error}`);
      }
    } catch (error) {
      console.error('Error approving/rejecting sales invoice:', error);
      alert('Error processing approval');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const payload = {
        ...formData,
        customer_id: parseInt(formData.customer_id),
        payment_term_id: formData.payment_term_id ? parseInt(formData.payment_term_id) : null,
        exchange_rate: parseFloat(formData.exchange_rate),
        subtotal: calculateSubtotal(),
        tax_amount: calculateTaxAmount(),
        total_amount: calculateTotal(),
        items: lineItems,
        created_by: 1
      };

      const url = '/api/accounting/sales/invoices';
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      if (modalMode === 'edit' && selectedInvoice) {
        (payload as any).id = selectedInvoice.id;
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        fetchInvoices();
      } else {
        alert(data.error || 'Failed to save sales invoice');
      }
    } catch (error) {
      console.error('Error saving sales invoice:', error);
      alert('Error saving sales invoice');
    } finally {
      setSaving(false);
    }
  };

  // Transfer from 5 sources
  const handleTransferClick = async () => {
    if (!formData.customer_id) {
      alert('Please select a customer first');
      return;
    }

    setShowTransferModal(true);
    setLoadingTransfer(true);

    try {
      // Fetch all 5 sources
      const [preQuotationsRes, quotationsRes, ordersRes, deliveryOrdersRes, proformaInvoicesRes] = await Promise.all([
        fetch(`/api/accounting/sales/invoices/transfer-from-pre-quotation?customer_id=${formData.customer_id}`),
        fetch(`/api/accounting/sales/invoices/transfer-from-quotation?customer_id=${formData.customer_id}`),
        fetch(`/api/accounting/sales/invoices/transfer-from-sales-order?customer_id=${formData.customer_id}`),
        fetch(`/api/accounting/sales/invoices/transfer-from-delivery-order?customer_id=${formData.customer_id}`),
        fetch(`/api/accounting/sales/invoices/transfer-from-proforma-invoice?customer_id=${formData.customer_id}`)
      ]);

      if (preQuotationsRes.ok) {
        const data = await preQuotationsRes.json();
        setAvailablePreQuotations(Array.isArray(data) ? data : []);
      }
      if (quotationsRes.ok) {
        const data = await quotationsRes.json();
        setAvailableQuotations(Array.isArray(data) ? data : []);
      }
      if (ordersRes.ok) {
        const data = await ordersRes.json();
        setAvailableSalesOrders(Array.isArray(data) ? data : []);
      }
      if (deliveryOrdersRes.ok) {
        const data = await deliveryOrdersRes.json();
        setAvailableDeliveryOrders(Array.isArray(data) ? data : []);
      }
      if (proformaInvoicesRes.ok) {
        const data = await proformaInvoicesRes.json();
        setAvailableProformaInvoices(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching transfer sources:', error);
      alert('Error loading transfer sources');
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferFromQuotation = async () => {
    if (!selectedQuotationId) {
      alert('Please select a quotation');
      return;
    }

    setLoadingTransfer(true);
    try {
      const response = await fetch(`/api/accounting/sales/invoices/transfer-from-quotation?quotation_id=${selectedQuotationId}`);

      if (response.ok) {
        const data = await response.json();
        const { header, items } = data;

        // Populate form data from quotation
        setFormData({
          invoice_no: '',
          invoice_date: new Date().toISOString().split('T')[0],
          due_date: '',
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
          control_account_id: '',
          source_type: 'quotation',
          source_pre_quotation_id: null,
          source_quotation_id: selectedQuotationId,
          source_sales_order_id: null,
          source_delivery_order_id: null,
          source_proforma_invoice_id: null
        });

        // Populate line items
        if (Array.isArray(items)) {
          setLineItems(items.map((item: any, index: number) => ({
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
          })));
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

  const handleTransferFromSalesOrder = async () => {
    if (!selectedSalesOrderId) {
      alert('Please select a sales order');
      return;
    }

    setLoadingTransfer(true);
    try {
      const response = await fetch(`/api/accounting/sales/invoices/transfer-from-sales-order?sales_order_id=${selectedSalesOrderId}`);

      if (response.ok) {
        const data = await response.json();
        const { header, items } = data;

        // Populate form data from sales order
        setFormData({
          invoice_no: '',
          invoice_date: new Date().toISOString().split('T')[0],
          due_date: '',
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
          control_account_id: '',
          source_type: 'sales_order',
          source_pre_quotation_id: null,
          source_quotation_id: null,
          source_sales_order_id: selectedSalesOrderId,
          source_delivery_order_id: null,
          source_proforma_invoice_id: null
        });

        // Populate line items
        if (Array.isArray(items)) {
          setLineItems(items.map((item: any, index: number) => ({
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
          })));
        }

        setShowTransferModal(false);
        setSelectedSalesOrderId(null);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to transfer sales order');
      }
    } catch (error) {
      console.error('Error transferring sales order:', error);
      alert('Error transferring sales order');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // Transfer from Pre-Quotation
  const handleTransferFromPreQuotation = async () => {
    if (!selectedPreQuotationId) {
      alert('Please select a pre-quotation');
      return;
    }

    setLoadingTransfer(true);
    try {
      const response = await fetch(`/api/accounting/sales/invoices/transfer-from-pre-quotation?pre_quotation_id=${selectedPreQuotationId}`);

      if (response.ok) {
        const data = await response.json();
        const { header, items } = data;

        setFormData({
          invoice_no: '',
          invoice_date: new Date().toISOString().split('T')[0],
          due_date: '',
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
          control_account_id: '',
          source_type: 'pre_quotation',
          source_pre_quotation_id: selectedPreQuotationId,
          source_quotation_id: null,
          source_sales_order_id: null,
          source_delivery_order_id: null,
          source_proforma_invoice_id: null
        });

        if (Array.isArray(items)) {
          setLineItems(items.map((item: any, index: number) => ({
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
          })));
        }

        setShowTransferModal(false);
        setSelectedPreQuotationId(null);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to transfer pre-quotation');
      }
    } catch (error) {
      console.error('Error transferring pre-quotation:', error);
      alert('Error transferring pre-quotation');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // Transfer from Delivery Order
  const handleTransferFromDeliveryOrder = async () => {
    if (!selectedDeliveryOrderId) {
      alert('Please select a delivery order');
      return;
    }

    setLoadingTransfer(true);
    try {
      const response = await fetch(`/api/accounting/sales/invoices/transfer-from-delivery-order?delivery_order_id=${selectedDeliveryOrderId}`);

      if (response.ok) {
        const data = await response.json();
        const { header, items } = data;

        setFormData({
          invoice_no: '',
          invoice_date: new Date().toISOString().split('T')[0],
          due_date: '',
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
          control_account_id: '',
          source_type: 'delivery_order',
          source_pre_quotation_id: null,
          source_quotation_id: null,
          source_sales_order_id: null,
          source_delivery_order_id: selectedDeliveryOrderId,
          source_proforma_invoice_id: null
        });

        if (Array.isArray(items)) {
          setLineItems(items.map((item: any, index: number) => ({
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
          })));
        }

        setShowTransferModal(false);
        setSelectedDeliveryOrderId(null);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to transfer delivery order');
      }
    } catch (error) {
      console.error('Error transferring delivery order:', error);
      alert('Error transferring delivery order');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // Transfer from Pro-forma Invoice
  const handleTransferFromProformaInvoice = async () => {
    if (!selectedProformaInvoiceId) {
      alert('Please select a pro-forma invoice');
      return;
    }

    setLoadingTransfer(true);
    try {
      const response = await fetch(`/api/accounting/sales/invoices/transfer-from-proforma-invoice?proforma_invoice_id=${selectedProformaInvoiceId}`);

      if (response.ok) {
        const data = await response.json();
        const { header, items } = data;

        setFormData({
          invoice_no: '',
          invoice_date: new Date().toISOString().split('T')[0],
          due_date: '',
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
          control_account_id: '',
          source_type: 'proforma_invoice',
          source_pre_quotation_id: null,
          source_quotation_id: null,
          source_sales_order_id: null,
          source_delivery_order_id: null,
          source_proforma_invoice_id: selectedProformaInvoiceId
        });

        if (Array.isArray(items)) {
          setLineItems(items.map((item: any, index: number) => ({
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
          })));
        }

        setShowTransferModal(false);
        setSelectedProformaInvoiceId(null);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to transfer pro-forma invoice');
      }
    } catch (error) {
      console.error('Error transferring pro-forma invoice:', error);
      alert('Error transferring pro-forma invoice');
    } finally {
      setLoadingTransfer(false);
    }
  };

  // LHDN Functions
  const handleLHDNSubmit = async () => {
    if (!selectedInvoice) return;

    if (selectedInvoice.status !== 'approved') {
      alert('Only approved invoices can be submitted to LHDN');
      setShowLHDNSubmitModal(false);
      return;
    }

    setSubmittingLHDN(true);
    try {
      const response = await fetch('/api/accounting/sales/invoices/lhdn-submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedInvoice.id })
      });

      const data = await response.json();
      if (data.success) {
        alert('Invoice submitted to LHDN successfully');
        setShowLHDNSubmitModal(false);
        fetchInvoices();
        if (data.qr_code) {
          setShowQRCodeModal(true);
        }
      } else {
        alert(data.error || 'Failed to submit to LHDN');
      }
    } catch (error) {
      console.error('Error submitting to LHDN:', error);
      alert('Error submitting to LHDN');
    } finally {
      setSubmittingLHDN(false);
    }
  };

  const handleLHDNStatusCheck = async () => {
    if (!selectedInvoice) return;

    setCheckingLHDNStatus(true);
    try {
      const response = await fetch(`/api/accounting/sales/invoices/lhdn-status?id=${selectedInvoice.id}`);

      const data = await response.json();
      if (data.success) {
        alert(`LHDN Status: ${data.status}`);
        fetchInvoices();
      } else {
        alert(data.error || 'Failed to check LHDN status');
      }
    } catch (error) {
      console.error('Error checking LHDN status:', error);
      alert('Error checking LHDN status');
    } finally {
      setCheckingLHDNStatus(false);
    }
  };

  const handleLHDNCancel = async () => {
    if (!selectedInvoice || !lhdnCancelReason) {
      alert('Please provide a cancellation reason');
      return;
    }

    if (!confirm('Cancel this e-Invoice in LHDN? This action cannot be undone.')) return;

    try {
      const response = await fetch('/api/accounting/sales/invoices/lhdn-cancel', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: selectedInvoice.id, reason: lhdnCancelReason })
      });

      const data = await response.json();
      if (data.success) {
        alert('e-Invoice cancelled in LHDN successfully');
        setShowLHDNCancelModal(false);
        setLhdnCancelReason('');
        fetchInvoices();
      } else {
        // Close cancel modal first
        setShowLHDNCancelModal(false);
        setLhdnCancelReason('');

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
    }
  };

  // Line item handlers
  const handleAddLine = () => {
    const newLineNo = lineItems.length > 0 ? Math.max(...lineItems.map(item => item.line_no)) + 1 : 1;
    setLineItems([...lineItems, {
      line_no: newLineNo,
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
    const newItems = [...lineItems];
    newItems.splice(index, 0, newItem);
    // Renumber all items
    const renumbered = newItems.map((item, idx) => ({
      ...item,
      line_no: idx + 1
    }));
    setLineItems(renumbered);
  };

  const removeLineItem = (index: number) => {
    const newItems = lineItems.filter((_, idx) => idx !== index);
    // Renumber remaining items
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
        newItems[index].unit_price = product.selling_price || product.unit_price;
        newItems[index].uom = product.uom_name || product.base_uom_name;
        newItems[index].tax_code_id = product.tax_code_id;

        const taxCode = taxCodes.find(t => t.id === product.tax_code_id);
        if (taxCode) {
          newItems[index].tax_code = taxCode.tax_code;
          newItems[index].tax_rate = taxCode.rate;
        }
      }
    }

    // Recalculate line totals
    const item = newItems[index];
    const subtotal = item.quantity * item.unit_price;
    const discountAmount = formData.tax_mode === 'exclusive'
      ? (subtotal * item.discount_percent / 100)
      : (subtotal * item.discount_percent / 100);
    const afterDiscount = subtotal - discountAmount;
    const taxAmount = formData.tax_mode === 'exclusive'
      ? (afterDiscount * item.tax_rate / 100)
      : 0;
    const lineTotal = formData.tax_mode === 'exclusive'
      ? afterDiscount + taxAmount
      : afterDiscount;

    newItems[index].discount_amount = discountAmount;
    newItems[index].tax_amount = taxAmount;
    newItems[index].line_total = lineTotal;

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
            updated.unit_price = product.selling_price || product.unit_price;
            updated.uom = product.uom_name || product.base_uom_name;
            updated.tax_code_id = product.tax_code_id;

            const taxCode = taxCodes.find(t => t.id === product.tax_code_id);
            if (taxCode) {
              updated.tax_code = taxCode.tax_code;
              updated.tax_rate = taxCode.rate;
            }
          }
        }

        // Recalculate line total
        const qty = parseFloat(String(updated.quantity)) || 0;
        const price = parseFloat(String(updated.unit_price)) || 0;
        const discPct = parseFloat(String(updated.discount_percent)) || 0;
        const discAmt = parseFloat(String(updated.discount_amount)) || 0;
        const taxRate = parseFloat(String(updated.tax_rate)) || 0;

        const lineSubtotal = (qty * price) - discAmt - ((qty * price) * discPct / 100);

        if (formData.tax_mode === 'exclusive') {
          updated.tax_amount = lineSubtotal * taxRate / 100;
          updated.line_total = lineSubtotal + updated.tax_amount;
        } else {
          updated.line_total = lineSubtotal;
          updated.tax_amount = lineSubtotal * taxRate / (100 + taxRate);
        }

        return updated;
      }
      return item;
    }));
  };

  // Calculation functions
  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => {
      const qty = parseFloat(String(item.quantity)) || 0;
      const price = parseFloat(String(item.unit_price)) || 0;
      const discPct = parseFloat(String(item.discount_percent)) || 0;
      const discAmt = parseFloat(String(item.discount_amount)) || 0;
      return sum + ((qty * price) - discAmt - ((qty * price) * discPct / 100));
    }, 0);
  };

  const calculateTaxAmount = () => {
    return lineItems.reduce((sum, item) => sum + (parseFloat(String(item.tax_amount)) || 0), 0);
  };

  const calculateTotal = () => {
    if (formData.tax_mode === 'exclusive') {
      return calculateSubtotal() + calculateTaxAmount();
    } else {
      return calculateSubtotal();
    }
  };


  // Filtered and paginated data
  const filteredInvoices = useMemo(() => {
    return invoices.filter(invoice => {
      const matchesSearch = !searchQuery ||
        invoice.invoice_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        invoice.customer_name.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'all' || invoice.status === statusFilter;
      const matchesEinvoiceStatus = einvoiceStatusFilter === 'all' || invoice.einvoice_status === einvoiceStatusFilter;

      return matchesSearch && matchesStatus && matchesEinvoiceStatus;
    });
  }, [invoices, searchQuery, statusFilter, einvoiceStatusFilter]);

  const paginatedInvoices = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return filteredInvoices.slice(startIndex, startIndex + pageSize);
  }, [filteredInvoices, page, pageSize]);

  const totalPages = Math.ceil(filteredInvoices.length / pageSize);

  // Table columns
  const columns: AdminTableColumn<SalesInvoice>[] = useMemo(() => [
    {
      key: 'invoice_no',
      label: 'INVOICE NO',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'invoice_date',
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
          paid: 'bg-primary',
          cancelled: 'bg-danger'
        };
        const statusLabels: Record<string, string> = {
          draft: 'Draft',
          approved: 'Approved',
          paid: 'Paid',
          cancelled: 'Cancelled'
        };
        const bgColor = statusColors[status] || 'bg-secondary';
        const isSuccess = bgColor === 'bg-success';
        return (
          <span
            className={`badge ${bgColor} ${isSuccess ? 'text-white' : ''}`}
            style={{ 
              fontSize: '11px', 
              padding: '4px 8px', 
              borderRadius: '2px',
              backgroundColor: isSuccess ? '#10b981' : undefined,
              color: isSuccess ? '#ffffff' : undefined
            }}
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
      width: '100px',
      render: (_, row: SalesInvoice) => {
        const actions = [];

        // Show approve button only for draft status
        if (row.status === 'draft') {
          actions.push({
            type: 'custom' as const,
            icon: 'check_circle',
            color: '#10b981',
            title: 'Approve/Reject',
            onClick: () => handleApproveClick(row)
          });
        }

        // Show Submit to LHDN button for approved invoices that haven't been submitted
        if (row.status === 'approved' && row.einvoice_status === 'not_submitted') {
          actions.push({
            type: 'custom' as const,
            icon: 'cloud_upload',
            color: '#3b82f6',
            title: 'Submit to LHDN',
            onClick: () => {
              setSelectedInvoice(row);
              setShowLHDNSubmitModal(true);
            }
          });
        }

        // Show Cancel e-Invoice button for submitted/validated invoices
        if (row.status === 'approved' && (row.einvoice_status === 'submitted' || row.einvoice_status === 'validated')) {
          actions.push({
            type: 'custom' as const,
            icon: 'cancel',
            color: '#ef4444',
            title: 'Cancel e-Invoice',
            onClick: () => {
              setSelectedInvoice(row);
              setShowLHDNCancelModal(true);
            }
          });
        }

        // Always show edit and delete
        actions.push(actionPresets.edit(() => handleEdit(row)));
        actions.push(actionPresets.delete(() => handleDelete(row.id)));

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
          <p className="text-muted mt-3" style={{ fontSize: '11px' }}>Loading sales invoices...</p>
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
            Sales Invoices
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage sales invoices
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
          Create Sales Invoice
        </button>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by invoice no. or customer name..."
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
            <option value="delivered">Delivered</option>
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
        data={paginatedInvoices}
        emptyMessage="No sales invoices found"
      />

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="d-flex justify-content-between align-items-center mt-4">
          <div style={{ fontSize: '11px', color: '#6b7280' }}>
            Showing {((page - 1) * pageSize) + 1} to {Math.min(page * pageSize, filteredInvoices.length)} of {filteredInvoices.length} entries
          </div>
          <Pagination
            currentPage={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}


      {/* Transfer Modal */}
      {showTransferModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg" style={{ maxWidth: '900px' }}>
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Transfer from Delivery Order
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowTransferModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                {/* Source Type Selection */}
                <div className="mb-3">
                  <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                    Transfer From<span style={{ color: '#dc2626' }}>*</span>
                  </label>
                  <div className="btn-group w-100" role="group">
                    <button
                      type="button"
                      className={`btn ${transferSourceType === 'quotation' ? 'btn-primary' : 'btn-outline-primary'}`}
                      onClick={() => {
                        setTransferSourceType('quotation');
                        setSelectedQuotationId(null);
                        setSelectedSalesOrderId(null);
                      }}
                      style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px 0 0 2px' }}
                    >
                      Quotation
                    </button>
                    <button
                      type="button"
                      className={`btn ${transferSourceType === 'sales_order' ? 'btn-primary' : 'btn-outline-primary'}`}
                      onClick={() => {
                        setTransferSourceType('sales_order');
                        setSelectedQuotationId(null);
                        setSelectedSalesOrderId(null);
                      }}
                      style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '0 2px 2px 0' }}
                    >
                      Sales Order
                    </button>
                  </div>
                </div>

                <p style={{ fontSize: '11px', color: '#6b7280', marginBottom: '12px' }}>
                  Select the {transferSourceType === 'quotation' ? 'quotation' : 'sales order'} that you wish to transfer.
                </p>

                {loadingTransfer ? (
                  <div className="text-center py-4">
                    <div className="spinner-border text-primary" role="status">
                      <span className="visually-hidden">Loading...</span>
                    </div>
                  </div>
                ) : transferSourceType === 'quotation' ? (
                  availableQuotations.length === 0 ? (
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
                                <span className="badge bg-success text-white" style={{ fontSize: '10px', backgroundColor: '#10b981', color: '#ffffff' }}>
                                  {quotation.status}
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
                  )
                ) : (
                  availableSalesOrders.length === 0 ? (
                    <div className="alert alert-info" style={{ fontSize: '11px' }}>
                      No approved sales orders available for this customer.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm" style={{ fontSize: '11px' }}>
                        <thead style={{ backgroundColor: '#f9fafb' }}>
                          <tr>
                            <th style={{ width: '40px', padding: '8px' }}></th>
                            <th style={{ padding: '8px' }}>Date</th>
                            <th style={{ padding: '8px' }}>Order No</th>
                            <th style={{ padding: '8px' }}>PO No</th>
                            <th style={{ padding: '8px' }}>Status</th>
                            <th style={{ padding: '8px', textAlign: 'right' }}>Amount</th>
                          </tr>
                        </thead>
                        <tbody>
                          {availableSalesOrders.map((order) => (
                            <tr key={order.id} style={{ borderBottom: '1px solid #e5e7eb' }}>
                              <td style={{ padding: '8px', textAlign: 'center' }}>
                                <input
                                  type="radio"
                                  name="selected_sales_order"
                                  checked={selectedSalesOrderId === order.id}
                                  onChange={() => setSelectedSalesOrderId(order.id)}
                                  style={{ cursor: 'pointer' }}
                                />
                              </td>
                              <td style={{ padding: '8px' }}>
                                {new Date(order.order_date).toLocaleDateString('en-GB')}
                              </td>
                              <td style={{ padding: '8px', fontWeight: 500 }}>
                                {order.order_no}
                              </td>
                              <td style={{ padding: '8px' }}>
                                {order.po_no || '-'}
                              </td>
                              <td style={{ padding: '8px' }}>
                                <span className="badge bg-success text-white" style={{ fontSize: '10px', backgroundColor: '#10b981', color: '#ffffff' }}>
                                  {order.status}
                                </span>
                              </td>
                              <td style={{ padding: '8px', textAlign: 'right', fontWeight: 500 }}>
                                {parseFloat(order.total_amount.toString()).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #dee2e6', padding: '12px 16px' }}>
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => setShowTransferModal(false)}
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => {
                    if (transferSourceType === 'quotation') {
                      handleTransferFromQuotation();
                    } else {
                      handleTransferFromSalesOrder();
                    }
                  }}
                  disabled={
                    loadingTransfer ||
                    (transferSourceType === 'quotation' && !selectedQuotationId) ||
                    (transferSourceType === 'sales_order' && !selectedSalesOrderId)
                  }
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '2px' }}
                >
                  OK
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-xl" style={{ maxWidth: '1400px', margin: '1.75rem auto' }}>
            <div className="modal-content" style={{ fontSize: '11px', maxHeight: 'calc(100vh - 3.5rem)', display: 'flex', flexDirection: 'column' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px', flexShrink: 0 }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {modalMode === 'create' ? 'Create Sales Invoice' : 'Edit Sales Invoice'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div className="modal-body" style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>

                  {/* Header Section */}
                  <h6 className="mb-3" style={{ fontSize: '11px', fontWeight: 600 }}>Sales Invoice Details</h6>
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
                            title="Transfer from Quotation or Sales Order"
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
                                  value={item.discount_percent}
                                  onChange={(e) => updateLineItem(index, 'discount_percent', parseFloat(e.target.value) || 0)}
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
                                {item.line_total.toFixed(2)}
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
                          <span>MYR {calculateTotal().toFixed(2)}</span>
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
                    {saving ? 'Saving...' : (modalMode === 'create' ? 'Create' : 'Update')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Approve/Reject Modal */}
      {showApproveModal && selectedInvoice && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {approvalData.action === 'approve' ? 'Approve' : 'Reject'} Sales Invoice
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowApproveModal(false)}></button>
              </div>
              <form onSubmit={handleApprovalSubmit}>
                <div className="modal-body" style={{ padding: '16px' }}>
                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Invoice No.
                    </label>
                    <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedInvoice.invoice_no}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Customer
                    </label>
                    <div style={{ fontSize: '12px' }}>{selectedInvoice.customer_name}</div>
                  </div>

                  <div className="mb-3">
                    <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                      Total Amount
                    </label>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: '#10b981' }}>
                      MYR {selectedInvoice.total_amount.toLocaleString('en-MY', { minimumFractionDigits: 2 })}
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
      {showLHDNSubmitModal && selectedInvoice && (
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
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Invoice No.
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedInvoice.invoice_no}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Customer
                  </label>
                  <div style={{ fontSize: '12px' }}>{selectedInvoice.customer_name}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Total Amount
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: '#10b981' }}>
                    MYR {Number(selectedInvoice.total_amount || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="alert alert-info" style={{ fontSize: '11px', padding: '10px 12px', marginBottom: '16px', borderRadius: '2px' }}>
                  <strong>Note:</strong> This invoice will be submitted to LHDN MyInvois as an e-Invoice (Document Type 01). 
                  After submission, you will receive a QR code and validation link.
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

      {/* QR Code Modal */}
      {showQRCodeModal && selectedInvoice && selectedInvoice.einvoice_qr_code && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1070 }}>
          <div className="modal-dialog">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  e-Invoice QR Code
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowQRCodeModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px', textAlign: 'center' }}>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Invoice No.
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedInvoice.invoice_no}</div>
                </div>
                <div className="mb-3">
                  <div style={{
                    display: 'inline-block',
                    padding: '16px',
                    backgroundColor: '#ffffff',
                    border: '1px solid #e5e7eb',
                    borderRadius: '2px'
                  }}>
                    {selectedInvoice.einvoice_qr_code && (
                      <img
                      src={selectedInvoice.einvoice_qr_code.startsWith('data:')
                        ? selectedInvoice.einvoice_qr_code
                        : `data:image/png;base64,${selectedInvoice.einvoice_qr_code}`}
                      alt="QR Code"
                      style={{ maxWidth: '200px', height: 'auto' }}
                      onError={(e) => {
                        // If image fails to load, try as SVG
                        const target = e.target as HTMLImageElement;
                        if (!selectedInvoice.einvoice_qr_code?.startsWith('data:image/svg')) {
                          target.src = `data:image/svg+xml;base64,${selectedInvoice.einvoice_qr_code}`;
                        }
                      }}
                    />
                    )}
                  </div>
                </div>
                {selectedInvoice.einvoice_validation_link && (
                  <div className="mb-3">
                    <a
                      href={selectedInvoice.einvoice_validation_link}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '11px', color: '#3b82f6', textDecoration: 'none' }}
                    >
                      Open Validation Link
                    </a>
                  </div>
                )}
              </div>
              <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '12px 16px' }}>
                <button
                  type="button"
                  onClick={() => setShowQRCodeModal(false)}
                  className="btn btn-primary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Cancel e-Invoice Modal */}
      {showLHDNCancelModal && selectedInvoice && (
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
                    Invoice No.
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>{selectedInvoice.invoice_no}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Customer
                  </label>
                  <div style={{ fontSize: '12px' }}>{selectedInvoice.customer_name}</div>
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Total Amount
                  </label>
                  <div style={{ fontSize: '12px', fontWeight: 600 }}>
                    MYR {Number(selectedInvoice.total_amount || 0).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div className="alert alert-warning" style={{ fontSize: '11px', padding: '10px 12px', marginBottom: '16px', borderRadius: '2px' }}>
                  <strong>⚠️ Warning:</strong> This will permanently cancel the e-Invoice in LHDN MyInvois. This action cannot be undone.
                  <br /><br />
                  <strong>Note:</strong> Cancellation is only allowed within 72 hours of submission and if there are no active Credit/Debit Notes.
                </div>
                <div className="mb-3">
                  <label style={{ fontSize: '11px', fontWeight: 500, color: '#374151', marginBottom: '6px' }}>
                    Reason for Cancellation <span style={{ color: '#ef4444' }}>*</span>
                  </label>
                  <textarea
                    className="form-control"
                    value={lhdnCancelReason}
                    onChange={(e) => setLhdnCancelReason(e.target.value)}
                    placeholder="Enter reason for cancellation (e.g., Wrong buyer details, Wrong invoice details, Duplicate submission)"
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
                    setLhdnCancelReason('');
                  }}
                  className="btn btn-outline-secondary"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleLHDNCancel}
                  className="btn btn-danger"
                  style={{ fontSize: '11px', padding: '8px 16px', borderRadius: '6px' }}
                  disabled={!lhdnCancelReason.trim()}
                >
                  <span className="material-symbols-outlined" style={{ fontSize: '16px', verticalAlign: 'middle', marginRight: '4px' }}>
                    cancel
                  </span>
                  Confirm Cancellation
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
                        💡 You must cancel these documents first before cancelling this invoice.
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
                      1. Go to <strong>Credit Notes</strong> or <strong>Debit Notes</strong> page<br />
                      2. Find documents that reference this invoice<br />
                      3. Cancel those documents in LHDN first<br />
                      4. Then return here to cancel this invoice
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

