import React, { useState, useEffect, useMemo } from 'react';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';
import Pagination from '@/components/Pagination';

interface CashSale {
  id: number;
  receipt_no: string;
  receipt_date: string;
  customer_id: number;
  customer_code: string;
  customer_name: string;
  customer_address: string;
  contact_person: string;
  contact_phone: string;
  currency: string;
  exchange_rate: number;
  payment_method: 'Cash' | 'Cheque' | 'Credit Card' | 'EFT' | 'E-Wallet' | 'Others';
  reference_no: string;
  deposit_to_account_id: number;
  deposit_to_account_code: string;
  deposit_to_account_name: string;
  control_account_id?: number;
  location: string;
  salesperson: string;
  tags: string;
  remark: string;
  subtotal: number;
  tax_amount: number;
  total_amount: number;
  tax_mode: 'inclusive' | 'exclusive';
  status: 'draft' | 'approved' | 'cancelled';
  source_type: 'direct' | 'quotation' | 'sales_order' | 'delivery_order';
  source_quotation_id: number | null;
  source_sales_order_id: number | null;
  source_delivery_order_id: number | null;
  einvoice_status: string;
  created_at: string;
  updated_at: string;
  items?: LineItem[];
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

interface Customer {
  id: number;
  code: string;
  name: string;
}

interface Product {
  id: number;
  code: string;
  name: string;
  uom: string;
  unit_price: number;
}

interface TaxCode {
  id: number;
  tax_code: string;
  description: string;
  rate: number;
}

interface ChartOfAccount {
  id: number;
  code: string;
  name: string;
  account_type: string;
}

export default function CashSalesManagement() {
  const [cashSales, setCashSales] = useState<CashSale[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCashSale, setSelectedCashSale] = useState<CashSale | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  // Transfer modal states
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferSourceType, setTransferSourceType] = useState<'quotation' | 'sales_order' | 'delivery_order'>('quotation');
  const [loadingTransfer, setLoadingTransfer] = useState(false);
  const [availableQuotations, setAvailableQuotations] = useState<any[]>([]);
  const [availableSalesOrders, setAvailableSalesOrders] = useState<any[]>([]);
  const [availableDeliveryOrders, setAvailableDeliveryOrders] = useState<any[]>([]);
  const [selectedQuotationId, setSelectedQuotationId] = useState<number | null>(null);
  const [selectedSalesOrderId, setSelectedSalesOrderId] = useState<number | null>(null);
  const [selectedDeliveryOrderId, setSelectedDeliveryOrderId] = useState<number | null>(null);

  // Dropdown data
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [taxCodes, setTaxCodes] = useState<TaxCode[]>([]);
  const [cashBankAccounts, setCashBankAccounts] = useState<ChartOfAccount[]>([]);

  // Form data
  const [formData, setFormData] = useState({
    receipt_no: '',
    receipt_date: new Date().toISOString().split('T')[0],
    customer_id: '',
    contact_person: '',
    contact_phone: '',
    currency: 'MYR',
    exchange_rate: '1.000000',
    payment_method: 'Cash' as 'Cash' | 'Cheque' | 'Credit Card' | 'EFT' | 'E-Wallet' | 'Others',
    reference_no: '',
    deposit_to_account_id: '',
    location: '',
    salesperson: '',
    tags: '',
    remark: '',
    tax_mode: 'exclusive' as 'exclusive' | 'inclusive',
    status: 'draft',
    control_account_id: '',
    source_type: 'direct' as 'quotation' | 'sales_order' | 'delivery_order' | 'direct',
    source_quotation_id: null as number | null,
    source_sales_order_id: null as number | null,
    source_delivery_order_id: null as number | null
  });

  const [lineItems, setLineItems] = useState<LineItem[]>([]);

  // Fetch data
  useEffect(() => {
    fetchCashSales();
    fetchCustomers();
    fetchProducts();
    fetchTaxCodes();
    fetchCashBankAccounts();
  }, []);

  const fetchCashSales = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (searchQuery) params.append('search', searchQuery);
      if (statusFilter !== 'all') params.append('status', statusFilter);

      const response = await fetch(`/api/accounting/sales/cash-sales?${params}`);
      const data = await response.json();
      if (data.success) {
        setCashSales(data.cashSales || []);
      }
    } catch (error) {
      console.error('Error fetching cash sales:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      const response = await fetch('/api/accounting/customers');
      const data = await response.json();
      // API returns array directly, not wrapped in success object
      if (Array.isArray(data)) {
        setCustomers(data);
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await fetch('/api/accounting/products');
      const data = await response.json();
      // Products API returns array directly
      setProducts(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error('Error fetching products:', error);
    }
  };

  const fetchTaxCodes = async () => {
    try {
      const response = await fetch('/api/accounting/tax?tax_type=Supply');
      const data = await response.json();
      if (data.success) {
        setTaxCodes(data.taxes || []);
      }
    } catch (error) {
      console.error('Error fetching tax codes:', error);
    }
  };

  const fetchCashBankAccounts = async () => {
    try {
      const response = await fetch('/api/accounting/chart-of-accounts?account_type=Cash and bank');
      const data = await response.json();
      if (data.success) {
        setCashBankAccounts(data.accounts || []);
      }
    } catch (error) {
      console.error('Error fetching cash/bank accounts:', error);
    }
  };

  useEffect(() => {
    fetchCashSales();
  }, [searchQuery, statusFilter]);

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      receipt_no: '',
      receipt_date: new Date().toISOString().split('T')[0],
      customer_id: '',
      contact_person: '',
      contact_phone: '',
      currency: 'MYR',
      exchange_rate: '1.000000',
      payment_method: 'Cash',
      reference_no: '',
      deposit_to_account_id: '',
      location: '',
      salesperson: '',
      tags: '',
      remark: '',
      tax_mode: 'exclusive',
      status: 'draft',
      control_account_id: '',
      source_type: 'direct',
      source_quotation_id: null,
      source_sales_order_id: null,
      source_delivery_order_id: null
    });
    setLineItems([]);
    setShowModal(true);
  };

  const handleEdit = (cashSale: CashSale) => {
    setModalMode('edit');
    setSelectedCashSale(cashSale);
    setFormData({
      receipt_no: cashSale.receipt_no,
      receipt_date: cashSale.receipt_date,
      customer_id: String(cashSale.customer_id),
      contact_person: cashSale.contact_person || '',
      contact_phone: cashSale.contact_phone || '',
      currency: cashSale.currency || 'MYR',
      exchange_rate: String(cashSale.exchange_rate || '1.000000'),
      payment_method: cashSale.payment_method || 'Cash',
      reference_no: cashSale.reference_no || '',
      deposit_to_account_id: String(cashSale.deposit_to_account_id || ''),
      location: cashSale.location || '',
      salesperson: cashSale.salesperson || '',
      tags: cashSale.tags || '',
      remark: cashSale.remark || '',
      tax_mode: cashSale.tax_mode || 'exclusive',
      status: cashSale.status || 'draft',
      control_account_id: String(cashSale.control_account_id || ''),
      source_type: cashSale.source_type || 'direct',
      source_quotation_id: cashSale.source_quotation_id,
      source_sales_order_id: cashSale.source_sales_order_id,
      source_delivery_order_id: cashSale.source_delivery_order_id
    });
    setLineItems(cashSale.items || []);
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this cash sale?')) return;

    try {
      const response = await fetch(`/api/accounting/sales/cash-sales?id=${id}`, {
        method: 'DELETE'
      });
      const data = await response.json();
      if (data.success) {
        fetchCashSales();
      } else {
        alert(data.error || 'Failed to delete cash sale');
      }
    } catch (error) {
      console.error('Error deleting cash sale:', error);
      alert('Error deleting cash sale');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validation
    if (!formData.customer_id) {
      alert('Please select a customer');
      return;
    }

    if (!formData.payment_method) {
      alert('Please select a payment method');
      return;
    }

    if (!formData.deposit_to_account_id) {
      alert('Please select a deposit to account');
      return;
    }

    if (lineItems.length === 0) {
      alert('Please add at least one line item');
      return;
    }

    setSaving(true);

    try {
      const payload = {
        ...formData,
        customer_id: parseInt(formData.customer_id),
        deposit_to_account_id: parseInt(formData.deposit_to_account_id),
        exchange_rate: parseFloat(formData.exchange_rate),
        subtotal: calculateSubtotal(),
        tax_amount: calculateTaxAmount(),
        total_amount: calculateTotal(),
        items: lineItems,
        created_by: 1
      };

      const url = '/api/accounting/sales/cash-sales';
      const method = modalMode === 'create' ? 'POST' : 'PUT';

      if (modalMode === 'edit' && selectedCashSale) {
        (payload as any).id = selectedCashSale.id;
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });

      const data = await response.json();
      if (data.success) {
        setShowModal(false);
        fetchCashSales();
      } else {
        alert(data.error || 'Failed to save cash sale');
      }
    } catch (error) {
      console.error('Error saving cash sale:', error);
      alert('Error saving cash sale');
    } finally {
      setSaving(false);
    }
  };

  // Transfer handlers
  const handleTransferClick = async () => {
    if (!formData.customer_id) {
      alert('Please select a customer first');
      return;
    }

    setShowTransferModal(true);
    setLoadingTransfer(true);

    try {
      if (transferSourceType === 'quotation') {
        const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-quotation?customer_id=${formData.customer_id}`);
        const data = await response.json();
        setAvailableQuotations(Array.isArray(data) ? data : []);
      } else if (transferSourceType === 'sales_order') {
        const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-sales-order?customer_id=${formData.customer_id}`);
        const data = await response.json();
        setAvailableSalesOrders(Array.isArray(data) ? data : []);
      } else if (transferSourceType === 'delivery_order') {
        const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-delivery-order?customer_id=${formData.customer_id}`);
        const data = await response.json();
        setAvailableDeliveryOrders(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching transfer sources:', error);
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferSourceTypeChange = async (type: 'quotation' | 'sales_order' | 'delivery_order') => {
    setTransferSourceType(type);
    setLoadingTransfer(true);

    try {
      if (type === 'quotation') {
        const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-quotation?customer_id=${formData.customer_id}`);
        const data = await response.json();
        setAvailableQuotations(Array.isArray(data) ? data : []);
      } else if (type === 'sales_order') {
        const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-sales-order?customer_id=${formData.customer_id}`);
        const data = await response.json();
        setAvailableSalesOrders(Array.isArray(data) ? data : []);
      } else if (type === 'delivery_order') {
        const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-delivery-order?customer_id=${formData.customer_id}`);
        const data = await response.json();
        setAvailableDeliveryOrders(Array.isArray(data) ? data : []);
      }
    } catch (error) {
      console.error('Error fetching transfer sources:', error);
    } finally {
      setLoadingTransfer(false);
    }
  };

  const handleTransferFromQuotation = async (quotationId: number) => {
    try {
      const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-quotation?quotation_id=${quotationId}`);
      const data = await response.json();

      if (data) {
        // Map line items from quotation to cash sale format
        const mappedItems = (data.items || []).map((item: any) => ({
          line_no: item.line_no,
          product_id: item.product_id,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: item.quantity || 0,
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

        setFormData({
          ...formData,
          customer_id: String(data.customer_id || ''),
          contact_person: data.contact_person || '',
          contact_phone: data.contact_phone || '',
          currency: data.currency || 'MYR',
          exchange_rate: String(data.exchange_rate || '1.000000'),
          location: data.location || '',
          salesperson: data.salesperson || '',
          tags: data.tags || '',
          remark: data.remark || '',
          tax_mode: (data.tax_mode || 'exclusive') as 'exclusive' | 'inclusive',
          source_type: 'quotation',
          source_quotation_id: quotationId,
          source_sales_order_id: null,
          source_delivery_order_id: null
        });

        setLineItems(mappedItems);
        setShowTransferModal(false);
      }
    } catch (error) {
      console.error('Error transferring from quotation:', error);
      alert('Error transferring from quotation');
    }
  };

  const handleTransferFromSalesOrder = async (salesOrderId: number) => {
    try {
      const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-sales-order?sales_order_id=${salesOrderId}`);
      const data = await response.json();

      if (data) {
        // Map line items from sales order to cash sale format
        const mappedItems = (data.items || []).map((item: any) => ({
          line_no: item.line_no,
          product_id: item.product_id,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: item.quantity || 0,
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

        setFormData({
          ...formData,
          customer_id: String(data.customer_id || ''),
          contact_person: data.contact_person || '',
          contact_phone: data.contact_phone || '',
          currency: data.currency || 'MYR',
          exchange_rate: String(data.exchange_rate || '1.000000'),
          location: data.location || '',
          salesperson: data.salesperson || '',
          tags: data.tags || '',
          remark: data.remark || '',
          tax_mode: (data.tax_mode || 'exclusive') as 'exclusive' | 'inclusive',
          source_type: 'sales_order',
          source_quotation_id: null,
          source_sales_order_id: salesOrderId,
          source_delivery_order_id: null
        });

        setLineItems(mappedItems);
        setShowTransferModal(false);
      }
    } catch (error) {
      console.error('Error transferring from sales order:', error);
      alert('Error transferring from sales order');
    }
  };

  const handleTransferFromDeliveryOrder = async (deliveryOrderId: number) => {
    try {
      const response = await fetch(`/api/accounting/sales/cash-sales/transfer-from-delivery-order?delivery_order_id=${deliveryOrderId}`);
      const data = await response.json();

      if (data) {
        // Map line items from delivery order to cash sale format
        const mappedItems = (data.items || []).map((item: any) => ({
          line_no: item.line_no,
          product_id: item.product_id,
          item_code: item.item_code || '',
          description: item.description || '',
          quantity: item.quantity || 0,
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

        setFormData({
          ...formData,
          customer_id: String(data.customer_id || ''),
          contact_person: data.contact_person || '',
          contact_phone: data.contact_phone || '',
          currency: data.currency || 'MYR',
          exchange_rate: String(data.exchange_rate || '1.000000'),
          location: data.location || '',
          salesperson: data.salesperson || '',
          tags: data.tags || '',
          remark: data.remark || '',
          tax_mode: (data.tax_mode || 'exclusive') as 'exclusive' | 'inclusive',
          source_type: 'delivery_order',
          source_quotation_id: null,
          source_sales_order_id: null,
          source_delivery_order_id: deliveryOrderId
        });

        setLineItems(mappedItems);
        setShowTransferModal(false);
      }
    } catch (error) {
      console.error('Error transferring from delivery order:', error);
      alert('Error transferring from delivery order');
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

    // Auto-fill from product
    if (field === 'product_id' && value) {
      const product = products.find(p => p.id === parseInt(value));
      if (product) {
        newItems[index].item_code = product.code;
        newItems[index].description = product.name;
        newItems[index].unit_price = product.unit_price;
        newItems[index].uom = product.uom;
      }
    }

    // Recalculate line totals
    const item = newItems[index];
    const subtotal = item.quantity * item.unit_price;
    const discountAmount = (subtotal * item.discount_percent / 100);
    const afterDiscount = subtotal - discountAmount;
    const taxAmount = formData.tax_mode === 'exclusive'
      ? (afterDiscount * item.tax_rate / 100)
      : 0;
    const lineTotal = afterDiscount + taxAmount;

    newItems[index].discount_amount = discountAmount;
    newItems[index].tax_amount = taxAmount;
    newItems[index].line_total = lineTotal;

    setLineItems(newItems);
  };

  const handleLineChange = (lineNo: number, field: keyof LineItem, value: any) => {
    setLineItems(lineItems.map(item => {
      if (item.line_no === lineNo) {
        const updatedItem = { ...item, [field]: value };

        // Auto-fill from product
        if (field === 'product_id' && value) {
          const product = products.find(p => p.id === parseInt(value));
          if (product) {
            updatedItem.item_code = product.code;
            updatedItem.description = product.name;
            updatedItem.uom = product.uom;
            updatedItem.unit_price = product.unit_price;
          }
        }

        // Auto-fill from tax code
        if (field === 'tax_code_id' && value) {
          const taxCode = taxCodes.find(t => t.id === parseInt(value));
          if (taxCode) {
            updatedItem.tax_code = taxCode.tax_code;
            updatedItem.tax_rate = taxCode.rate;
          }
        }

        // Recalculate line total
        const quantity = parseFloat(String(updatedItem.quantity)) || 0;
        const unitPrice = parseFloat(String(updatedItem.unit_price)) || 0;
        const discountPercent = parseFloat(String(updatedItem.discount_percent)) || 0;
        const discountAmount = parseFloat(String(updatedItem.discount_amount)) || 0;
        const taxRate = parseFloat(String(updatedItem.tax_rate)) || 0;

        const lineSubtotal = (quantity * unitPrice) - discountAmount - ((quantity * unitPrice) * discountPercent / 100);
        const lineTaxAmount = formData.tax_mode === 'exclusive' ? (lineSubtotal * taxRate / 100) : 0;
        const lineTotal = lineSubtotal + lineTaxAmount;

        updatedItem.tax_amount = lineTaxAmount;
        updatedItem.line_total = lineTotal;

        return updatedItem;
      }
      return item;
    }));
  };

  // Calculations
  const calculateSubtotal = () => {
    return lineItems.reduce((sum, item) => {
      const quantity = parseFloat(String(item.quantity)) || 0;
      const unitPrice = parseFloat(String(item.unit_price)) || 0;
      const discountPercent = parseFloat(String(item.discount_percent)) || 0;
      const discountAmount = parseFloat(String(item.discount_amount)) || 0;
      return sum + ((quantity * unitPrice) - discountAmount - ((quantity * unitPrice) * discountPercent / 100));
    }, 0);
  };

  const calculateTaxAmount = () => {
    if (formData.tax_mode === 'inclusive') return 0;
    return lineItems.reduce((sum, item) => sum + (parseFloat(String(item.tax_amount)) || 0), 0);
  };

  const calculateTotal = () => {
    return calculateSubtotal() + calculateTaxAmount();
  };

  // Table columns
  const columns: AdminTableColumn<CashSale>[] = useMemo(() => [
    {
      key: 'receipt_no',
      label: 'Receipt No',
      width: '120px',
      render: (value) => <div style={{ fontSize: '11px', fontWeight: 500 }}>{String(value)}</div>
    },
    {
      key: 'receipt_date',
      label: 'Date',
      width: '100px',
      render: (value) => <div style={{ fontSize: '11px' }}>{new Date(value as string).toLocaleDateString('en-GB')}</div>
    },
    {
      key: 'customer_name',
      label: 'Customer',
      width: '200px',
      render: (value) => <div style={{ fontSize: '11px' }}>{String(value)}</div>
    },
    {
      key: 'payment_method',
      label: 'Payment Method',
      width: '120px',
      render: (value) => <div style={{ fontSize: '11px' }}>{String(value)}</div>
    },
    {
      key: 'reference_no',
      label: 'Reference No',
      width: '120px',
      render: (value) => <div style={{ fontSize: '11px' }}>{String(value || '-')}</div>
    },
    {
      key: 'deposit_to_account_name',
      label: 'Deposit To',
      width: '150px',
      render: (value) => <div style={{ fontSize: '11px' }}>{String(value)}</div>
    },
    {
      key: 'total_amount',
      label: 'Total Amount',
      align: 'right',
      width: '120px',
      render: (value) => <div style={{ fontSize: '11px', fontWeight: 500 }}>{Number(value).toFixed(2)}</div>
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      width: '100px',
      render: (value) => {
        const statusColors: Record<string, string> = {
          draft: '#6b7280',
          approved: '#10b981',
          cancelled: '#ef4444'
        };
        const statusLabels: Record<string, string> = {
          draft: 'Draft',
          approved: 'Approved',
          cancelled: 'Cancelled'
        };
        const statusValue = String(value);
        return (
          <span style={{
            padding: '4px 8px',
            borderRadius: '2px',
            fontSize: '10px',
            fontWeight: 500,
            backgroundColor: `${statusColors[statusValue]}20`,
            color: statusColors[statusValue]
          }}>
            {statusLabels[statusValue] || statusValue}
          </span>
        );
      }
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '80px',
      render: (_, row: CashSale) => {
        const actions = [];
        actions.push(actionPresets.edit(() => handleEdit(row)));
        actions.push(actionPresets.delete(() => handleDelete(row.id)));
        return <AdminTableActions actions={actions} />;
      }
    }
  ], []);

  const filteredData = useMemo(() => {
    return cashSales.filter(cs => {
      const matchesSearch = !searchQuery ||
        cs.receipt_no.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cs.customer_name.toLowerCase().includes(searchQuery.toLowerCase());
      const matchesStatus = statusFilter === 'all' || cs.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [cashSales, searchQuery, statusFilter]);

  const paginatedData = useMemo(() => {
    const startIndex = (page - 1) * pageSize;
    return filteredData.slice(startIndex, startIndex + pageSize);
  }, [filteredData, page, pageSize]);

  if (loading) {
    return (
      <div className="d-flex align-items-center justify-content-center" style={{ minHeight: "50vh" }}>
        <div className="text-center">
          <div className="spinner-border text-primary" role="status" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mt-3" style={{ fontSize: '11px' }}>Loading cash sales...</p>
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
            Cash Sales
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage cash sales receipts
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
          Create Cash Sale
        </button>
      </div>

      {/* Filters */}
      <div className="card mb-4" style={{ border: '1px solid #e5e7eb', borderRadius: '2px' }}>
        <div className="card-body" style={{ padding: '16px' }}>
          <div className="row g-3">
            <div className="col-md-6">
              <input
                type="text"
                className="form-control form-control-sm"
                placeholder="Search by receipt no or customer..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ fontSize: '11px' }}
              />
            </div>
            <div className="col-md-3">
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
          </div>
        </div>
      </div>

      {/* Table */}
      <AdminTable
        columns={columns}
        data={paginatedData}
        emptyMessage="No cash sales found."
      />

      {/* Pagination */}
      {filteredData.length > 0 && (
        <div className="mt-4">
          <Pagination
            currentPage={page}
            totalPages={Math.ceil(filteredData.length / pageSize)}
            onPageChange={setPage}
          />
        </div>
      )}

      {/* Create/Edit Modal - Simplified version focusing on key features */}
      {showModal && (
        <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-xl" style={{ maxWidth: '1400px', margin: '1.75rem auto' }}>
            <div className="modal-content" style={{ fontSize: '11px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {modalMode === 'create' ? 'Create Cash Sale' : 'Edit Cash Sale'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body" style={{ padding: '16px', maxHeight: 'calc(100vh - 200px)', overflowY: 'auto' }}>
                  {/* Header Section */}
                  <div className="row g-3 mb-4">
                    <div className="col-md-3">
                      <label style={{ fontSize: '11px', fontWeight: 500, marginBottom: '4px' }}>Receipt No</label>
                      <input
                        type="text"
                        className="form-control form-control-sm"
                        value={formData.receipt_no || 'Auto-generated'}
                        disabled
                        style={{ fontSize: '11px', backgroundColor: '#f3f4f6' }}
                      />
                    </div>
                    <div className="col-md-3">
                      <label style={{ fontSize: '11px', fontWeight: 500, marginBottom: '4px' }}>Date *</label>
                      <input
                        type="date"
                        className="form-control form-control-sm"
                        value={formData.receipt_date}
                        onChange={(e) => setFormData({ ...formData, receipt_date: e.target.value })}
                        required
                        style={{ fontSize: '11px' }}
                      />
                    </div>
                    <div className="col-md-6">
                      <label style={{ fontSize: '11px', fontWeight: 500, marginBottom: '4px' }}>Customer *</label>
                      <div className="d-flex gap-2">
                        <select
                          className="form-select form-select-sm"
                          value={formData.customer_id}
                          onChange={(e) => setFormData({ ...formData, customer_id: e.target.value })}
                          required
                          style={{ fontSize: '11px', flex: 1 }}
                        >
                          <option value="">Select Customer</option>
                          {customers.map(customer => (
                            <option key={customer.id} value={customer.id}>
                              {customer.code} - {customer.name}
                            </option>
                          ))}
                        </select>
                        {formData.customer_id && (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            onClick={handleTransferClick}
                            style={{ fontSize: '11px', whiteSpace: 'nowrap' }}
                          >
                            Transfer
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Payment Details Section */}
                  <div className="card mb-4" style={{ border: '1px solid #e5e7eb', borderRadius: '2px' }}>
                    <div className="card-header" style={{ backgroundColor: '#f9fafb', padding: '8px 12px', borderBottom: '1px solid #e5e7eb' }}>
                      <h6 style={{ fontSize: '11px', fontWeight: 600, margin: 0 }}>Payment Details</h6>
                    </div>
                    <div className="card-body" style={{ padding: '12px' }}>
                      <div className="row g-3">
                        <div className="col-md-3">
                          <label style={{ fontSize: '11px', fontWeight: 500, marginBottom: '4px' }}>Payment Method *</label>
                          <select
                            className="form-select form-select-sm"
                            value={formData.payment_method}
                            onChange={(e) => setFormData({ ...formData, payment_method: e.target.value as any })}
                            required
                            style={{ fontSize: '11px' }}
                          >
                            <option value="Cash">Cash</option>
                            <option value="Cheque">Cheque</option>
                            <option value="Credit Card">Credit Card</option>
                            <option value="EFT">EFT</option>
                            <option value="E-Wallet">E-Wallet</option>
                            <option value="Others">Others</option>
                          </select>
                        </div>
                        <div className="col-md-3">
                          <label style={{ fontSize: '11px', fontWeight: 500, marginBottom: '4px' }}>
                            Reference No {['Cheque', 'Credit Card', 'EFT', 'E-Wallet'].includes(formData.payment_method) && '*'}
                          </label>
                          <input
                            type="text"
                            className="form-control form-control-sm"
                            value={formData.reference_no}
                            onChange={(e) => setFormData({ ...formData, reference_no: e.target.value })}
                            placeholder="Cheque No, Transaction ID, etc."
                            required={['Cheque', 'Credit Card', 'EFT', 'E-Wallet'].includes(formData.payment_method)}
                            style={{ fontSize: '11px' }}
                          />
                        </div>
                        <div className="col-md-6">
                          <label style={{ fontSize: '11px', fontWeight: 500, marginBottom: '4px' }}>Deposit To *</label>
                          <select
                            className="form-select form-select-sm"
                            value={formData.deposit_to_account_id}
                            onChange={(e) => setFormData({ ...formData, deposit_to_account_id: e.target.value })}
                            required
                            style={{ fontSize: '11px' }}
                          >
                            <option value="">Select Cash/Bank Account</option>
                            {cashBankAccounts.map(account => (
                              <option key={account.id} value={account.id}>
                                {account.code} - {account.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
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
                <div className="modal-footer" style={{ borderTop: '1px solid #dee2e6', padding: '12px 16px' }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => setShowModal(false)}
                    style={{ fontSize: '11px' }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-sm btn-primary"
                    disabled={saving}
                    style={{ fontSize: '11px' }}
                  >
                    {saving ? 'Saving...' : (modalMode === 'create' ? 'Create' : 'Update')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Transfer Modal - Simplified */}
      {showTransferModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1060 }}>
          <div className="modal-dialog modal-lg">
            <div className="modal-content" style={{ borderRadius: '2px' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px' }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  Transfer from {transferSourceType === 'quotation' ? 'Quotation' : transferSourceType === 'sales_order' ? 'Sales Order' : 'Delivery Order'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowTransferModal(false)}></button>
              </div>
              <div className="modal-body" style={{ padding: '16px' }}>
                {/* Source Type Selection */}
                <div className="mb-3">
                  <div className="btn-group w-100" role="group">
                    <button
                      type="button"
                      className={`btn btn-sm ${transferSourceType === 'quotation' ? 'btn-primary' : 'btn-outline-primary'}`}
                      onClick={() => handleTransferSourceTypeChange('quotation')}
                      style={{ fontSize: '11px' }}
                    >
                      Quotation
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${transferSourceType === 'sales_order' ? 'btn-primary' : 'btn-outline-primary'}`}
                      onClick={() => handleTransferSourceTypeChange('sales_order')}
                      style={{ fontSize: '11px' }}
                    >
                      Sales Order
                    </button>
                    <button
                      type="button"
                      className={`btn btn-sm ${transferSourceType === 'delivery_order' ? 'btn-primary' : 'btn-outline-primary'}`}
                      onClick={() => handleTransferSourceTypeChange('delivery_order')}
                      style={{ fontSize: '11px' }}
                    >
                      Delivery Order
                    </button>
                  </div>
                </div>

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
                      <table className="table table-sm table-hover" style={{ fontSize: '11px' }}>
                        <thead style={{ backgroundColor: '#f9fafb' }}>
                          <tr>
                            <th style={{ padding: '8px' }}>Quotation No</th>
                            <th style={{ padding: '8px' }}>Date</th>
                            <th style={{ padding: '8px', textAlign: 'right' }}>Amount</th>
                            <th style={{ padding: '8px', textAlign: 'center' }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {availableQuotations.map(q => (
                            <tr key={q.id}>
                              <td style={{ padding: '8px' }}>{q.quotation_no}</td>
                              <td style={{ padding: '8px' }}>{new Date(q.quotation_date).toLocaleDateString('en-GB')}</td>
                              <td style={{ padding: '8px', textAlign: 'right' }}>{Number(q.total_amount).toFixed(2)}</td>
                              <td style={{ padding: '8px', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={() => handleTransferFromQuotation(q.id)}
                                  style={{ fontSize: '10px' }}
                                >
                                  Transfer
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : transferSourceType === 'sales_order' ? (
                  availableSalesOrders.length === 0 ? (
                    <div className="alert alert-info" style={{ fontSize: '11px' }}>
                      No approved sales orders available for this customer.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm table-hover" style={{ fontSize: '11px' }}>
                        <thead style={{ backgroundColor: '#f9fafb' }}>
                          <tr>
                            <th style={{ padding: '8px' }}>Order No</th>
                            <th style={{ padding: '8px' }}>Date</th>
                            <th style={{ padding: '8px', textAlign: 'right' }}>Amount</th>
                            <th style={{ padding: '8px', textAlign: 'center' }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {availableSalesOrders.map(so => (
                            <tr key={so.id}>
                              <td style={{ padding: '8px' }}>{so.order_no}</td>
                              <td style={{ padding: '8px' }}>{new Date(so.order_date).toLocaleDateString('en-GB')}</td>
                              <td style={{ padding: '8px', textAlign: 'right' }}>{Number(so.total_amount).toFixed(2)}</td>
                              <td style={{ padding: '8px', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={() => handleTransferFromSalesOrder(so.id)}
                                  style={{ fontSize: '10px' }}
                                >
                                  Transfer
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                ) : (
                  availableDeliveryOrders.length === 0 ? (
                    <div className="alert alert-info" style={{ fontSize: '11px' }}>
                      No approved delivery orders available for this customer.
                    </div>
                  ) : (
                    <div className="table-responsive">
                      <table className="table table-sm table-hover" style={{ fontSize: '11px' }}>
                        <thead style={{ backgroundColor: '#f9fafb' }}>
                          <tr>
                            <th style={{ padding: '8px' }}>DO No</th>
                            <th style={{ padding: '8px' }}>Date</th>
                            <th style={{ padding: '8px', textAlign: 'right' }}>Amount</th>
                            <th style={{ padding: '8px', textAlign: 'center' }}>Action</th>
                          </tr>
                        </thead>
                        <tbody>
                          {availableDeliveryOrders.map(dorder => (
                            <tr key={dorder.id}>
                              <td style={{ padding: '8px' }}>{dorder.do_no}</td>
                              <td style={{ padding: '8px' }}>{new Date(dorder.do_date).toLocaleDateString('en-GB')}</td>
                              <td style={{ padding: '8px', textAlign: 'right' }}>{Number(dorder.total_amount).toFixed(2)}</td>
                              <td style={{ padding: '8px', textAlign: 'center' }}>
                                <button
                                  type="button"
                                  className="btn btn-sm btn-primary"
                                  onClick={() => handleTransferFromDeliveryOrder(dorder.id)}
                                  style={{ fontSize: '10px' }}
                                >
                                  Transfer
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

