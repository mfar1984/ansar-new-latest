"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface Customer {
  id: number;
  name: string;
  code: string;
  registration_no_type: string | null;
  registration_no: string | null;
  tin: string | null;
  gst_no: string | null;
  sst_no: string | null;
  sst_exempted_no: string | null;
  industry_code: string | null;
  description: string | null;
  default_currency: string;
  control_account_id: number;
  control_account_code: string | null;
  control_account_name: string | null;
  customer_group_id: number | null;
  customer_group_code: string | null;
  customer_group_description: string | null;
  payment_term_id: number | null;
  payment_term_code: string | null;
  payment_term_description: string | null;
  salesperson: string | null;
  credit_limit: number;
  is_inactive: boolean;
  suspended_reason: string | null;
  contact_name: string | null;
  phone_no_1: string | null;
  phone_no_2: string | null;
  fax_no: string | null;
  email: string | null;
  website: string | null;
  status: string;
  created_at: string;
  updated_at: string;
  addresses?: any[];
  contacts?: any[];
}

interface CustomerGroup {
  id: number;
  code: string;
  description: string;
}

interface PaymentTerm {
  id: number;
  code: string;
  description: string | null;
}

interface ChartOfAccount {
  id: number;
  code: string;
  name: string;
}

interface MsicCode {
  id: number;
  code: string;
  description: string;
  category: string;
}

interface AdditionalContact {
  name: string;
  phone_no: string;
  email: string;
  job_title: string;
}

const REGISTRATION_TYPES = ['BRN', 'NRIC', 'Passport', 'Army'];
const CURRENCIES = ['MYR', 'USD', 'EUR', 'GBP', 'SGD', 'THB', 'IDR', 'PHP', 'CNY', 'JPY'];
const MALAYSIAN_STATES = [
  'Johor', 'Kedah', 'Kelantan', 'Kuala Lumpur', 'Labuan', 'Malacca', 'Negeri Sembilan',
  'Pahang', 'Penang', 'Perak', 'Perlis', 'Putrajaya', 'Sabah', 'Sarawak', 'Selangor', 'Terengganu'
];
const COUNTRIES = ['Malaysia', 'Singapore', 'Thailand', 'Indonesia', 'Philippines', 'Brunei', 'Vietnam', 'Myanmar', 'Cambodia', 'Laos', 'Other'];

export default function CustomersManagement() {
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  // Dropdown data
  const [customerGroups, setCustomerGroups] = useState<CustomerGroup[]>([]);
  const [paymentTerms, setPaymentTerms] = useState<PaymentTerm[]>([]);
  const [chartOfAccounts, setChartOfAccounts] = useState<ChartOfAccount[]>([]);
  const [msicCodes, setMsicCodes] = useState<MsicCode[]>([]);
  const [baseCurrency, setBaseCurrency] = useState('MYR');
  const [defaultReceivableAccountId, setDefaultReceivableAccountId] = useState('');
  const [defaultCreditLimit, setDefaultCreditLimit] = useState('30000.00');

  // TIN Validation
  const [validatingTin, setValidatingTin] = useState(false);
  const [tinValidationResult, setTinValidationResult] = useState<any>(null);

  // Form data
  const [isSuspended, setIsSuspended] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    registration_no_type: 'BRN',
    registration_no: '',
    tin: '',
    gst_no: '',
    sst_no: '',
    sst_exempted_no: '',
    industry_code: '',
    description: '',
    default_currency: 'MYR',
    control_account_id: '',
    customer_group_id: '',
    payment_term_id: '',
    salesperson: '',
    credit_limit: '30000.00',
    is_inactive: false,
    suspended_reason: '',
    contact_name: '',
    phone_no_1: '',
    phone_no_2: '',
    fax_no: '',
    email: '',
    website: '',
    billing_address: {
      address_line_1: '',
      address_line_2: '',
      city: '',
      state: '',
      postcode: '',
      country: 'Malaysia',
      is_default: true
    },
    delivery_address: {
      address_line_1: '',
      address_line_2: '',
      city: '',
      state: '',
      postcode: '',
      country: 'Malaysia',
      is_default: false
    },
    additional_contacts: [] as AdditionalContact[]
  });

  useEffect(() => {
    fetchCustomers();
    fetchDropdownData();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const fetchDropdownData = async () => {
    try {
      // Fetch customer groups
      const cgResponse = await fetch('/api/accounting/customer-groups');
      const cgData = await cgResponse.json();
      setCustomerGroups(cgData || []);

      // Fetch payment terms
      const ptResponse = await fetch('/api/accounting/payment-terms');
      const ptData = await ptResponse.json();
      if (ptData.success) {
        setPaymentTerms(ptData.paymentTerms || []);
      }

      // Fetch chart of accounts
      const coaResponse = await fetch('/api/accounting/chart-of-accounts');
      const coaData = await coaResponse.json();
      if (coaData.success) {
        setChartOfAccounts(coaData.accounts || []);
      }

      // Fetch MSIC codes
      const msicResponse = await fetch('/api/accounting/msic-codes');
      const msicData = await msicResponse.json();
      setMsicCodes(msicData || []);

      // Fetch preferences for default currency, credit limit, and receivable account
      const prefResponse = await fetch('/api/accounting/preferences');
      const prefData = await prefResponse.json();
      if (prefData.success && prefData.preferences) {
        if (prefData.preferences.base_currency) {
          setBaseCurrency(prefData.preferences.base_currency);
        }
        if (prefData.preferences.credit_limit) {
          setDefaultCreditLimit(prefData.preferences.credit_limit.toString());
        }
        // Store default control account from receivable_account_id
        if (prefData.preferences.receivable_account_id) {
          setDefaultReceivableAccountId(prefData.preferences.receivable_account_id.toString());
        }
      }
    } catch (error) {
      console.error('Error fetching dropdown data:', error);
    }
  };

  const fetchCustomers = async () => {
    try {
      setLoading(true);
      const url = `/api/accounting/customers?${statusFilter !== 'all' ? `status=${statusFilter}&` : ''}${searchQuery ? `search=${encodeURIComponent(searchQuery)}` : ''}`;
      const response = await fetch(url);
      const data = await response.json();
      setCustomers(data || []);
    } catch (error) {
      console.error('Error fetching customers:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCustomers();
  }, [statusFilter]);

  const handleCreate = () => {
    setModalMode('create');
    setIsSuspended(false);
    setTinValidationResult(null);
    setFormData({
      name: '',
      code: '',
      registration_no_type: 'BRN',
      registration_no: '',
      tin: '',
      gst_no: '',
      sst_no: '',
      sst_exempted_no: '',
      industry_code: '',
      description: '',
      default_currency: baseCurrency,
      control_account_id: defaultReceivableAccountId,
      customer_group_id: '',
      payment_term_id: '',
      salesperson: '',
      credit_limit: defaultCreditLimit,
      is_inactive: false,
      suspended_reason: '',
      contact_name: '',
      phone_no_1: '',
      phone_no_2: '',
      fax_no: '',
      email: '',
      website: '',
      billing_address: {
        address_line_1: '',
        address_line_2: '',
        city: '',
        state: '',
        postcode: '',
        country: 'Malaysia',
        is_default: true
      },
      delivery_address: {
        address_line_1: '',
        address_line_2: '',
        city: '',
        state: '',
        postcode: '',
        country: 'Malaysia',
        is_default: false
      },
      additional_contacts: []
    });
    setShowModal(true);
  };

  const handleEdit = (customer: Customer) => {
    setModalMode('edit');
    setSelectedCustomer(customer);

    const billingAddr = customer.addresses?.find(a => a.address_type === 'billing') || {};
    const deliveryAddr = customer.addresses?.find(a => a.address_type === 'delivery') || {};

    setIsSuspended(!!customer.suspended_reason);
    setTinValidationResult(null);
    setFormData({
      name: customer.name || '',
      code: customer.code || '',
      registration_no_type: customer.registration_no_type || 'BRN',
      registration_no: customer.registration_no || '',
      tin: customer.tin || '',
      gst_no: customer.gst_no || '',
      sst_no: customer.sst_no || '',
      sst_exempted_no: customer.sst_exempted_no || '',
      industry_code: customer.industry_code || '',
      description: customer.description || '',
      default_currency: customer.default_currency || baseCurrency,
      control_account_id: customer.control_account_id?.toString() || '',
      customer_group_id: customer.customer_group_id?.toString() || '',
      payment_term_id: customer.payment_term_id?.toString() || '',
      salesperson: customer.salesperson || '',
      credit_limit: customer.credit_limit?.toString() || '30000.00',
      is_inactive: customer.is_inactive || false,
      suspended_reason: customer.suspended_reason || '',
      contact_name: customer.contact_name || '',
      phone_no_1: customer.phone_no_1 || '',
      phone_no_2: customer.phone_no_2 || '',
      fax_no: customer.fax_no || '',
      email: customer.email || '',
      website: customer.website || '',
      billing_address: {
        address_line_1: billingAddr.address_line_1 || '',
        address_line_2: billingAddr.address_line_2 || '',
        city: billingAddr.city || '',
        state: billingAddr.state || '',
        postcode: billingAddr.postcode || '',
        country: billingAddr.country || 'Malaysia',
        is_default: billingAddr.is_default || true
      },
      delivery_address: {
        address_line_1: deliveryAddr.address_line_1 || '',
        address_line_2: deliveryAddr.address_line_2 || '',
        city: deliveryAddr.city || '',
        state: deliveryAddr.state || '',
        postcode: deliveryAddr.postcode || '',
        country: deliveryAddr.country || 'Malaysia',
        is_default: deliveryAddr.is_default || false
      },
      additional_contacts: (customer.contacts || []).map(c => ({
        name: c.name || '',
        phone_no: c.phone_no || '',
        email: c.email || '',
        job_title: c.job_title || ''
      }))
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this customer?')) return;

    try {
      const response = await fetch('/api/accounting/customers', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });

      const data = await response.json();
      if (response.ok) {
        fetchCustomers();
      } else {
        alert(data.error || 'Failed to delete customer');
      }
    } catch (error) {
      console.error('Error deleting customer:', error);
      alert('Error deleting customer');
    }
  };

  const generateCode = () => {
    const prefix = 'CUST';
    const timestamp = Date.now().toString().slice(-6);
    const random = Math.floor(Math.random() * 1000).toString().padStart(3, '0');
    setFormData({ ...formData, code: `${prefix}-${timestamp}-${random}` });
  };

  const handleAddContact = () => {
    setFormData({
      ...formData,
      additional_contacts: [
        ...formData.additional_contacts,
        { name: '', phone_no: '', email: '', job_title: '' }
      ]
    });
  };

  const handleRemoveContact = (index: number) => {
    const newContacts = formData.additional_contacts.filter((_, i) => i !== index);
    setFormData({ ...formData, additional_contacts: newContacts });
  };

  const handleContactChange = (index: number, field: keyof AdditionalContact, value: string) => {
    const newContacts = [...formData.additional_contacts];
    newContacts[index] = { ...newContacts[index], [field]: value };
    setFormData({ ...formData, additional_contacts: newContacts });
  };

  const handleValidateTin = async () => {
    if (!formData.tin || !formData.registration_no) {
      alert('Please enter both TIN and Registration No to validate');
      return;
    }

    setValidatingTin(true);
    setTinValidationResult(null);

    try {
      const response = await fetch('/api/lhdn/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tin: formData.tin.trim(),
          idType: formData.registration_no_type || 'BRN',
          idValue: formData.registration_no.trim()
        })
      });

      const data = await response.json();
      setTinValidationResult(data);

      if (data.success) {
        alert(`✓ TIN is valid!\n\nTIN: ${data.data.tin}\nStatus: ${data.data.status}`);
      } else {
        alert(`✗ TIN validation failed\n\n${data.data?.message || data.error || 'Unknown error'}`);
      }
    } catch (error) {
      console.error('Error validating TIN:', error);
      alert('Network error. Please check your connection and try again.');
      setTinValidationResult({
        success: false,
        data: { message: 'Network error' }
      });
    } finally {
      setValidatingTin(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const url = '/api/accounting/customers';
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const body: any = {
        name: formData.name,
        code: formData.code,
        registration_no_type: formData.registration_no_type,
        registration_no: formData.registration_no || null,
        tin: formData.tin || null,
        gst_no: formData.gst_no || null,
        sst_no: formData.sst_no || null,
        sst_exempted_no: formData.sst_exempted_no || null,
        industry_code: formData.industry_code || null,
        description: formData.description || null,
        default_currency: formData.default_currency,
        control_account_id: parseInt(formData.control_account_id),
        customer_group_id: formData.customer_group_id ? parseInt(formData.customer_group_id) : null,
        payment_term_id: formData.payment_term_id ? parseInt(formData.payment_term_id) : null,
        salesperson: formData.salesperson || null,
        credit_limit: parseFloat(formData.credit_limit),
        is_inactive: formData.is_inactive,
        suspended_reason: isSuspended ? (formData.suspended_reason || null) : null,
        contact_name: formData.contact_name || null,
        phone_no_1: formData.phone_no_1 || null,
        phone_no_2: formData.phone_no_2 || null,
        fax_no: formData.fax_no || null,
        email: formData.email || null,
        website: formData.website || null,
        billing_address: formData.billing_address,
        delivery_address: formData.delivery_address,
        contacts: formData.additional_contacts.filter(c => c.name)
      };

      if (modalMode === 'edit') {
        body.id = selectedCustomer?.id;
      }

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });

      const data = await response.json();
      if (response.ok) {
        setShowModal(false);
        fetchCustomers();
      } else {
        alert(data.error || 'Failed to save customer');
      }
    } catch (error) {
      console.error('Error saving customer:', error);
      alert('Error saving customer');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredCustomers = useMemo(() => {
    return customers.filter(customer => {
      const matchesSearch = searchQuery === '' ||
        customer.name?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        customer.code?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        customer.registration_no?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        customer.tin?.toLowerCase().includes(searchQuery.toLowerCase());

      const matchesStatus = statusFilter === 'all' || customer.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [customers, searchQuery, statusFilter]);

  // Pagination
  const paginatedCustomers = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredCustomers.slice(startIdx, endIdx);
  }, [filteredCustomers, page, pageSize]);

  const totalPages = Math.ceil(filteredCustomers.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<Customer>[] = useMemo(() => [
    {
      key: 'code',
      label: 'Code',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'name',
      label: 'Name',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'customer_group_description',
      label: 'Customer Group',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'payment_term_description',
      label: 'Payment Term',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#6b7280' }}>
          {value ? String(value) : '-'}
        </span>
      )
    },
    {
      key: 'credit_limit',
      label: 'Credit Limit',
      align: 'right',
      render: (value) => (
        <span style={{ fontSize: '11px', color: '#1f2937' }}>
          {parseFloat(String(value || 0)).toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
        </span>
      )
    },
    {
      key: 'status',
      label: 'Status',
      align: 'center',
      render: (value) => {
        const status = String(value);
        const isActive = status === 'active' && !(customers.find(c => c.id === (value as any))?.is_inactive);
        return (
          <span
            style={{
              fontSize: '11px',
                            padding: '4px 8px',
                            backgroundColor: isActive ? '#d1fae5' : '#fee2e2',
                            color: isActive ? '#065f46' : '#991b1b',
                            fontWeight: 500
            }}
          >
            {isActive ? 'Active' : 'Inactive'}
          </span>
        );
      }
    },
    {
      key: 'actions',
      label: 'Actions',
      align: 'center',
      width: '140px',
      render: (_, row: Customer) => (
        <AdminTableActions
          actions={[
            actionPresets.edit(() => handleEdit(row)),
            actionPresets.delete(() => handleDelete(row.id))
          ]}
        />
      )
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
          <p className="text-muted mt-3" style={{ fontSize: '11px' }}>Loading customers...</p>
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
            Customers
          </h1>
          <p style={{ fontSize: '11px', color: '#6b7280', margin: 0 }}>
            Manage customers for account receivable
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
            <i className="bi bi-plus-circle me-2" style={{ fontSize: '14px' }}></i>
            Create Customer
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-8">
          <input
            type="text"
            className="form-control"
            placeholder="Search by name, code, registration no, or TIN..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              fontSize: '11px',
              padding: '6px 10px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
            }}
          />
        </div>
        <div className="col-md-2">
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
            }}
          >
            <option value="all">All Status</option>
            <option value="active">Active</option>
            <option value="inactive">Inactive</option>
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
        <AdminTable<Customer>
          columns={tableColumns}
          data={paginatedCustomers}
          emptyMessage="No customers found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '11px', color: '#6b7280' }}>
          Showing {filteredCustomers.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredCustomers.length)} of {filteredCustomers.length} customers
        </div>
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" tabIndex={-1} style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1050 }}>
          <div className="modal-dialog modal-xl" style={{ maxWidth: '1200px', margin: '1.75rem auto' }}>
            <div className="modal-content" style={{ fontSize: '11px', maxHeight: 'calc(100vh - 3.5rem)', display: 'flex', flexDirection: 'column' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #dee2e6', padding: '12px 16px', flexShrink: 0 }}>
                <h5 className="modal-title" style={{ fontSize: '13px', fontWeight: 500 }}>
                  {modalMode === 'create' ? 'Add New Customer' : 'Edit Customer'}
                </h5>
                <button type="button" className="btn-close" style={{ fontSize: '10px' }} onClick={() => setShowModal(false)}></button>
              </div>
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                <div className="modal-body" style={{ padding: '16px', overflowY: 'auto', flex: 1 }}>
                  {/* Customer Details */}
                  <h6 className="mb-3" style={{ fontSize: '11px', fontWeight: 600 }}>Customer Details</h6>
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Name<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px'
                        }}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Code<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <div className="d-flex gap-2">
                        <input
                          type="text"
                          className="form-control"
                          value={formData.code}
                          onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                          required
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px'
                          }}
                        />
                        <button
                          type="button"
                          className="btn btn-outline-primary"
                          onClick={generateCode}
                          style={{
                            fontSize: '11px',
                            padding: '8px 16px',
    whiteSpace: 'nowrap'
                          }}
                        >
                          Generate Code
                        </button>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Registration No.
                      </label>
                      <div className="d-flex gap-2">
                        <select
                          className="form-select"
                          value={formData.registration_no_type}
                          onChange={(e) => setFormData({ ...formData, registration_no_type: e.target.value })}
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db',
                            width: '120px'
                          }}
                        >
                          {REGISTRATION_TYPES.map(type => (
                            <option key={type} value={type}>{type}</option>
                          ))}
                        </select>
                        <input
                          type="text"
                          className="form-control"
                          value={formData.registration_no}
                          onChange={(e) => setFormData({ ...formData, registration_no: e.target.value })}
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px'
                          }}
                        />
                      </div>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        TIN
                      </label>
                      <div className="d-flex gap-2">
                        <input
                          type="text"
                          className="form-control"
                          value={formData.tin}
                          onChange={(e) => {
                            setFormData({ ...formData, tin: e.target.value.toUpperCase() });
                            setTinValidationResult(null);
                          }}
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px',
                            borderColor: tinValidationResult?.success ? '#86efac' : tinValidationResult?.success === false ? '#fca5a5' : undefined
                          }}
                        />
                        <button
                          type="button"
                          onClick={handleValidateTin}
                          disabled={validatingTin || !formData.tin || !formData.registration_no}
                          className={`btn ${tinValidationResult?.success ? 'btn-success' : 'btn-outline-primary'}`}
                          style={{
                            fontSize: '11px',
                            padding: '8px 16px',
                            whiteSpace: 'nowrap',
                            opacity: validatingTin || !formData.tin || !formData.registration_no ? 0.6 : 1
                          }}
                        >
                          {validatingTin ? (
                            <>
                              <span className="spinner-border spinner-border-sm me-1" role="status" aria-hidden="true"></span>
                              Validating...
                            </>
                          ) : tinValidationResult?.success ? (
                            <>
                              <i className="bi bi-check-circle me-1"></i>
                              Valid
                            </>
                          ) : (
                            <>
                              <i className="bi bi-shield-check me-1"></i>
                              Validate TIN
                            </>
                          )}
                        </button>
                      </div>
                      {tinValidationResult && (
                        <div style={{
                          marginTop: '8px',
                          padding: '8px 12px',
                          background: tinValidationResult.success ? '#f0fdf4' : '#fef2f2',
                          border: `1px solid ${tinValidationResult.success ? '#86efac' : '#fca5a5'}`,
                          borderRadius: '2px'
                        }}>
                          <small style={{
                            fontSize: '10px',
                            color: tinValidationResult.success ? '#15803d' : '#b91c1c',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '4px'
                          }}>
                            <i className={`bi ${tinValidationResult.success ? 'bi-check-circle-fill' : 'bi-x-circle-fill'}`}></i>
                            {tinValidationResult.data?.message || (tinValidationResult.success ? 'TIN is valid' : 'TIN is invalid')}
                          </small>
                        </div>
                      )}
                      <small style={{ fontSize: '10px', color: '#6b7280', marginTop: '4px', display: 'block' }}>
                        Enter customer TIN or select from the list. You can enter "NA" to Registration No. field for General Public, Foreign Buyer and Government.
                      </small>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        GST No.
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.gst_no}
                        onChange={(e) => setFormData({ ...formData, gst_no: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        SST No.
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.sst_no}
                        onChange={(e) => setFormData({ ...formData, sst_no: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        SST Exempted No.
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.sst_exempted_no}
                        onChange={(e) => setFormData({ ...formData, sst_exempted_no: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Industry Code (MSIC)
                      </label>
                      <select
                        className="form-select"
                        value={formData.industry_code}
                        onChange={(e) => setFormData({ ...formData, industry_code: e.target.value })}
                        style={{
                          fontSize: '11px',
                          padding: '6px 10px',
                          border: '1px solid #d1d5db'
                        }}
                      >
                        <option value="">Select MSIC Code</option>
                        {msicCodes.map(msic => (
                          <option key={msic.id} value={msic.code}>
                            {msic.code} - {msic.description}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Description
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.description}
                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Default Currency<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        className="form-select"
                        value={formData.default_currency}
                        onChange={(e) => setFormData({ ...formData, default_currency: e.target.value })}
                        required
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      >
                        {CURRENCIES.map(currency => (
                          <option key={currency} value={currency}>{currency}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Control Account<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        className="form-select"
                        value={formData.control_account_id}
                        onChange={(e) => setFormData({ ...formData, control_account_id: e.target.value })}
                        required
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      >
                        <option value="">Select Account</option>
                        {chartOfAccounts.map(account => (
                          <option key={account.id} value={account.id}>{account.code} - {account.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Customer Group
                      </label>
                      <select
                        className="form-select"
                        value={formData.customer_group_id}
                        onChange={(e) => setFormData({ ...formData, customer_group_id: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      >
                        <option value="">Select Group</option>
                        {customerGroups.map(group => (
                          <option key={group.id} value={group.id}>{group.code} - {group.description}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Default Payment Term
                      </label>
                      <select
                        className="form-select"
                        value={formData.payment_term_id}
                        onChange={(e) => setFormData({ ...formData, payment_term_id: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      >
                        <option value="">Select Payment Term</option>
                        {paymentTerms.map(term => (
                          <option key={term.id} value={term.id}>{term.code} - {term.description || ''}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Salesperson
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.salesperson}
                        onChange={(e) => setFormData({ ...formData, salesperson: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Credit Limit
                      </label>
                      <input
                        type="number"
                        className="form-control"
                        value={formData.credit_limit}
                        onChange={(e) => setFormData({ ...formData, credit_limit: e.target.value })}
                        step="0.01"
                        min="0"
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-3">
                      <div className="form-check mt-4">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={formData.is_inactive}
                          onChange={(e) => setFormData({ ...formData, is_inactive: e.target.checked })}
                          style={{ fontSize: '11px' }}
                        />
                        <label className="form-check-label" style={{ fontSize: '11px', color: '#374151' }}>
                          Set to inactive
                        </label>
                      </div>
                    </div>
                    <div className="col-md-3">
                      <div className="form-check mt-4">
                        <input
                          className="form-check-input"
                          type="checkbox"
                          checked={isSuspended}
                          onChange={(e) => {
                            setIsSuspended(e.target.checked);
                            if (!e.target.checked) {
                              setFormData({ ...formData, suspended_reason: '' });
                            }
                          }}
                          style={{ fontSize: '11px' }}
                        />
                        <label className="form-check-label" style={{ fontSize: '11px', color: '#374151' }}>
                          Suspended due to
                        </label>
                      </div>
                    </div>
                    {isSuspended && (
                      <div className="col-md-12">
                        <input
                          type="text"
                          className="form-control"
                          value={formData.suspended_reason}
                          onChange={(e) => setFormData({ ...formData, suspended_reason: e.target.value })}
                          placeholder="Enter suspension reason"
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px'
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Contact Details */}
                  <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginTop: '24px', marginBottom: '16px', borderTop: '1px solid #e5e7eb', paddingTop: '16px', borderBottom: '1px solid #e5e7eb', paddingBottom: '8px' }}>
                    Contact Details
                  </h6>
                  <div className="row g-3 mb-4">
                    <div className="col-md-6">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Contact Name
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.contact_name}
                        onChange={(e) => setFormData({ ...formData, contact_name: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Phone No. (1)
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.phone_no_1}
                        onChange={(e) => setFormData({ ...formData, phone_no_1: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-3">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Phone No. (2)
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.phone_no_2}
                        onChange={(e) => setFormData({ ...formData, phone_no_2: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Fax No.
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.fax_no}
                        onChange={(e) => setFormData({ ...formData, fax_no: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Email
                      </label>
                      <input
                        type="email"
                        className="form-control"
                        value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                    <div className="col-md-4">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#374151' }}>
                        Website
                      </label>
                      <input
                        type="url"
                        className="form-control"
                        value={formData.website}
                        onChange={(e) => setFormData({ ...formData, website: e.target.value })}
                        style={{
                          fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                        }}
                      />
                    </div>
                  </div>

                  {/* Addresses */}
                  <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginTop: '24px', marginBottom: '16px', borderTop: '1px solid #e5e7eb', paddingTop: '16px', borderBottom: '1px solid #e5e7eb', paddingBottom: '8px' }}>
                    Addresses
                  </h6>
                  <div className="row g-3 mb-4">
                    {/* Billing Address */}
                    <div className="col-md-6">
                      <div className="d-flex align-items-center mb-2">
                        <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', margin: 0 }}>Billing Address</h6>
                        <div className="form-check ms-3">
                          <input
                            className="form-check-input"
                            type="radio"
                            name="defaultAddress"
                            checked={formData.billing_address.is_default}
                            onChange={() => setFormData({
                              ...formData,
                              billing_address: { ...formData.billing_address, is_default: true },
                              delivery_address: { ...formData.delivery_address, is_default: false }
                            })}
                            style={{ fontSize: '11px' }}
                          />
                          <label className="form-check-label" style={{ fontSize: '11px', color: '#374151' }}>
                            Set as default
                          </label>
                        </div>
                      </div>
                      <div className="mb-2">
                        <input
                          type="text"
                          className="form-control mb-2"
                          placeholder="Address Line 1"
                          value={formData.billing_address.address_line_1}
                          onChange={(e) => setFormData({
                            ...formData,
                            billing_address: { ...formData.billing_address, address_line_1: e.target.value }
                          })}
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px'
                          }}
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Address Line 2"
                          value={formData.billing_address.address_line_2}
                          onChange={(e) => setFormData({
                            ...formData,
                            billing_address: { ...formData.billing_address, address_line_2: e.target.value }
                          })}
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px'
                          }}
                        />
                      </div>
                      <div className="row g-2">
                        <div className="col-12">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="City"
                            value={formData.billing_address.city}
                            onChange={(e) => setFormData({
                              ...formData,
                              billing_address: { ...formData.billing_address, city: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          />
                        </div>
                        <div className="col-12">
                          <select
                            className="form-select"
                            value={formData.billing_address.state}
                            onChange={(e) => setFormData({
                              ...formData,
                              billing_address: { ...formData.billing_address, state: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          >
                            <option value="">Select State</option>
                            {MALAYSIAN_STATES.map(state => (
                              <option key={state} value={state}>{state}</option>
                            ))}
                          </select>
                        </div>
                        <div className="col-6">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Post Code"
                            value={formData.billing_address.postcode}
                            onChange={(e) => setFormData({
                              ...formData,
                              billing_address: { ...formData.billing_address, postcode: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          />
                        </div>
                        <div className="col-6">
                          <select
                            className="form-select"
                            value={formData.billing_address.country}
                            onChange={(e) => setFormData({
                              ...formData,
                              billing_address: { ...formData.billing_address, country: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          >
                            {COUNTRIES.map(country => (
                              <option key={country} value={country}>{country}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    {/* Delivery Address */}
                    <div className="col-md-6">
                      <div className="d-flex align-items-center mb-2">
                        <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', margin: 0 }}>Delivery Address</h6>
                        <div className="form-check ms-3">
                          <input
                            className="form-check-input"
                            type="radio"
                            name="defaultAddress"
                            checked={formData.delivery_address.is_default}
                            onChange={() => setFormData({
                              ...formData,
                              billing_address: { ...formData.billing_address, is_default: false },
                              delivery_address: { ...formData.delivery_address, is_default: true }
                            })}
                            style={{ fontSize: '11px' }}
                          />
                          <label className="form-check-label" style={{ fontSize: '11px', color: '#374151' }}>
                            Set as default
                          </label>
                        </div>
                      </div>
                      <div className="mb-2">
                        <input
                          type="text"
                          className="form-control mb-2"
                          placeholder="Address Line 1"
                          value={formData.delivery_address.address_line_1}
                          onChange={(e) => setFormData({
                            ...formData,
                            delivery_address: { ...formData.delivery_address, address_line_1: e.target.value }
                          })}
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px'
                          }}
                        />
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Address Line 2"
                          value={formData.delivery_address.address_line_2}
                          onChange={(e) => setFormData({
                            ...formData,
                            delivery_address: { ...formData.delivery_address, address_line_2: e.target.value }
                          })}
                          style={{
                            fontSize: '11px',
                            padding: '6px 10px'
                          }}
                        />
                      </div>
                      <div className="row g-2">
                        <div className="col-12">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="City"
                            value={formData.delivery_address.city}
                            onChange={(e) => setFormData({
                              ...formData,
                              delivery_address: { ...formData.delivery_address, city: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          />
                        </div>
                        <div className="col-12">
                          <select
                            className="form-select"
                            value={formData.delivery_address.state}
                            onChange={(e) => setFormData({
                              ...formData,
                              delivery_address: { ...formData.delivery_address, state: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          >
                            <option value="">Select State</option>
                            {MALAYSIAN_STATES.map(state => (
                              <option key={state} value={state}>{state}</option>
                            ))}
                          </select>
                        </div>
                        <div className="col-6">
                          <input
                            type="text"
                            className="form-control"
                            placeholder="Post Code"
                            value={formData.delivery_address.postcode}
                            onChange={(e) => setFormData({
                              ...formData,
                              delivery_address: { ...formData.delivery_address, postcode: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          />
                        </div>
                        <div className="col-6">
                          <select
                            className="form-select"
                            value={formData.delivery_address.country}
                            onChange={(e) => setFormData({
                              ...formData,
                              delivery_address: { ...formData.delivery_address, country: e.target.value }
                            })}
                            style={{
                              fontSize: '11px',
                            padding: '6px 10px',
    border: '1px solid #d1d5db'
                            }}
                          >
                            {COUNTRIES.map(country => (
                              <option key={country} value={country}>{country}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Additional Contact Person */}
                  <h6 style={{ fontSize: '13px', fontWeight: 600, color: '#1f2937', marginTop: '24px', marginBottom: '16px', borderTop: '1px solid #e5e7eb', paddingTop: '16px', borderBottom: '1px solid #e5e7eb', paddingBottom: '8px' }}>
                    Additional Contact Person
                  </h6>
                  <div className="mb-4">
                    <div className="d-flex gap-2 mb-3">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm"
                        onClick={handleAddContact}
                        style={{
                          fontSize: '11px',
                            padding: '6px 12px'

                        }}
                      >
                        <i className="bi bi-plus-circle me-1"></i>Add
                      </button>
                    </div>
                    {formData.additional_contacts.length > 0 && (
                      <div className="table-responsive">
                        <table className="table table-bordered" style={{ fontSize: '11px' }}>
                          <thead>
                            <tr>
                              <th style={{ padding: '8px', backgroundColor: '#f9fafb' }}>Name</th>
                              <th style={{ padding: '8px', backgroundColor: '#f9fafb' }}>Phone No.</th>
                              <th style={{ padding: '8px', backgroundColor: '#f9fafb' }}>Email</th>
                              <th style={{ padding: '8px', backgroundColor: '#f9fafb' }}>Job Title</th>
                              <th style={{ padding: '8px', backgroundColor: '#f9fafb', width: '60px' }}>Action</th>
                            </tr>
                          </thead>
                          <tbody>
                            {formData.additional_contacts.map((contact, index) => (
                              <tr key={index}>
                                <td>
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={contact.name}
                                    onChange={(e) => handleContactChange(index, 'name', e.target.value)}
                                    style={{
                                      fontSize: '11px',
                            padding: '6px 8px',
    border: '1px solid #d1d5db'
                                    }}
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={contact.phone_no}
                                    onChange={(e) => handleContactChange(index, 'phone_no', e.target.value)}
                                    style={{
                                      fontSize: '11px',
                            padding: '6px 8px',
    border: '1px solid #d1d5db'
                                    }}
                                  />
                                </td>
                                <td>
                                  <input
                                    type="email"
                                    className="form-control form-control-sm"
                                    value={contact.email}
                                    onChange={(e) => handleContactChange(index, 'email', e.target.value)}
                                    style={{
                                      fontSize: '11px',
                            padding: '6px 8px',
    border: '1px solid #d1d5db'
                                    }}
                                  />
                                </td>
                                <td>
                                  <input
                                    type="text"
                                    className="form-control form-control-sm"
                                    value={contact.job_title}
                                    onChange={(e) => handleContactChange(index, 'job_title', e.target.value)}
                                    style={{
                                      fontSize: '11px',
                            padding: '6px 8px',
    border: '1px solid #d1d5db'
                                    }}
                                  />
                                </td>
                                <td className="text-center">
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger"
                                    onClick={() => handleRemoveContact(index)}
                                    style={{
                                      fontSize: '11px',
                            padding: '4px 8px'

                                    }}
                                  >
                                    <i className="bi bi-x"></i>
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
                <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '16px 24px' }}>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowModal(false)}
                    disabled={saving}
                    style={{
                      fontSize: '11px',
                            padding: '8px 16px',
    fontWeight: 500
                    }}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{
                      fontSize: '11px',
                            padding: '8px 16px',
    fontWeight: 500
                    }}
                  >
                    {saving ? 'Saving...' : (modalMode === 'create' ? 'Create' : 'Update')}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

