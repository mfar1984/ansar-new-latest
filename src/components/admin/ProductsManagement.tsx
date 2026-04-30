"use client";

import React, { useState, useEffect, useMemo } from 'react';
import Pagination from '@/components/Pagination';
import { AdminTable, AdminTableColumn } from '@/components/admin/AdminTable';
import { AdminTableActions, actionPresets } from '@/components/admin/AdminTableActions';

interface Product {
  id: number;
  code: string;
  name: string;
  description: string | null;
  category: string | null;
  stock_group_id: number | null;
  stock_group_code: string | null;
  stock_group_name: string | null;
  classification_id: number | null;
  classification_code_name: string | null;
  classification_name: string | null;
  base_uom_id: number | null;
  base_uom_name: string | null;
  unit_price: number;
  selling_price: number;
  purchase_price: number;
  standard_cost: number;
  supply_tax_id: number | null;
  supply_tax_code: string | null;
  purchase_tax_id: number | null;
  purchase_tax_code: string | null;
  stock_control: boolean;
  costing_method: string;
  contain_serial_no: boolean;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

interface StockGroup {
  id: number;
  code: string;
  name: string;
}

interface Classification {
  id: number;
  code: string;
  name: string;
}

interface UOM {
  id: number;
  code: string;
  name: string;
}

interface TaxCode {
  id: number;
  tax_code: string;
  description: string;
  rate: number;
}

export default function ProductsManagement() {
  const [products, setProducts] = useState<Product[]>([]);
  const [stockGroups, setStockGroups] = useState<StockGroup[]>([]);
  const [classifications, setClassifications] = useState<Classification[]>([]);
  const [uoms, setUoms] = useState<UOM[]>([]);
  const [supplyTaxCodes, setSupplyTaxCodes] = useState<TaxCode[]>([]);
  const [purchaseTaxCodes, setPurchaseTaxCodes] = useState<TaxCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [saving, setSaving] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize] = useState(10);

  const [formData, setFormData] = useState({
    code: '',
    name: '',
    description: '',
    stock_group_id: '',
    classification_id: '',
    base_uom_id: '',
    selling_price: '0.00',
    purchase_price: '0.00',
    standard_cost: '0.00',
    supply_tax_id: '',
    purchase_tax_id: '',
    stock_control: false,
    costing_method: 'Fixed Cost',
    contain_serial_no: false,
    is_active: true
  });

  useEffect(() => {
    fetchProducts();
    fetchDropdownData();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, statusFilter]);

  const fetchProducts = async () => {
    try {
      setLoading(true);
      const response = await fetch('/api/accounting/products');
      const data = await response.json();
      setProducts(data);
    } catch (error) {
      console.error('Error fetching products:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDropdownData = async () => {
    try {
      const [stockGroupsRes, classificationsRes, uomsRes, supplyTaxRes, purchaseTaxRes] = await Promise.all([
        fetch('/api/accounting/stock-groups'),
        fetch('/api/accounting/product-classifications'),
        fetch('/api/accounting/uom'),
        fetch('/api/accounting/tax?type=Supply'),
        fetch('/api/accounting/tax?type=Purchase')
      ]);

      const [stockGroupsData, classificationsData, uomsData, supplyTaxData, purchaseTaxData] = await Promise.all([
        stockGroupsRes.json(),
        classificationsRes.json(),
        uomsRes.json(),
        supplyTaxRes.json(),
        purchaseTaxRes.json()
      ]);

      // Stock Groups API returns direct array
      setStockGroups(Array.isArray(stockGroupsData) ? stockGroupsData : []);

      // Classifications API returns direct array
      setClassifications(Array.isArray(classificationsData) ? classificationsData : []);

      // UOM API returns { success: true, uoms: [...] }
      if (uomsData && uomsData.success && Array.isArray(uomsData.uoms)) {
        setUoms(uomsData.uoms);
      } else {
        setUoms([]);
      }

      // Tax API returns { success: true, taxes: [...] }
      if (supplyTaxData && supplyTaxData.success && Array.isArray(supplyTaxData.taxes)) {
        setSupplyTaxCodes(supplyTaxData.taxes);
      } else {
        setSupplyTaxCodes([]);
      }

      if (purchaseTaxData && purchaseTaxData.success && Array.isArray(purchaseTaxData.taxes)) {
        setPurchaseTaxCodes(purchaseTaxData.taxes);
      } else {
        setPurchaseTaxCodes([]);
      }
    } catch (error) {
      console.error('Error fetching dropdown data:', error);
      setStockGroups([]);
      setClassifications([]);
      setUoms([]);
      setSupplyTaxCodes([]);
      setPurchaseTaxCodes([]);
    }
  };

  const handleCreate = () => {
    setModalMode('create');
    setFormData({
      code: '',
      name: '',
      description: '',
      stock_group_id: '',
      classification_id: '',
      base_uom_id: '',
      selling_price: '0.00',
      purchase_price: '0.00',
      standard_cost: '0.00',
      supply_tax_id: '',
      purchase_tax_id: '',
      stock_control: false,
      costing_method: 'Fixed Cost',
      contain_serial_no: false,
      is_active: true
    });
    setShowModal(true);
  };

  const handleEdit = (product: Product) => {
    setModalMode('edit');
    setSelectedProduct(product);
    setFormData({
      code: product.code,
      name: product.name,
      description: product.description || '',
      stock_group_id: product.stock_group_id?.toString() || '',
      classification_id: product.classification_id?.toString() || '',
      base_uom_id: product.base_uom_id?.toString() || '',
      selling_price: product.selling_price?.toString() || '0.00',
      purchase_price: product.purchase_price?.toString() || '0.00',
      standard_cost: product.standard_cost?.toString() || '0.00',
      supply_tax_id: product.supply_tax_id?.toString() || '',
      purchase_tax_id: product.purchase_tax_id?.toString() || '',
      stock_control: product.stock_control || false,
      costing_method: product.costing_method || 'Fixed Cost',
      contain_serial_no: product.contain_serial_no || false,
      is_active: product.is_active
    });
    setShowModal(true);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this Product?')) return;

    try {
      const response = await fetch('/api/accounting/product', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id }),
      });

      const data = await response.json();
      if (data.success) {
        fetchProducts();
      } else {
        alert(data.message || 'Failed to delete Product');
      }
    } catch (error) {
      console.error('Error deleting Product:', error);
      alert('Error deleting Product');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const url = modalMode === 'create'
        ? '/api/accounting/products'
        : `/api/accounting/products?id=${selectedProduct?.id}`;

      // Convert string values to proper types
      const payload = {
        ...formData,
        stock_group_id: formData.stock_group_id ? parseInt(formData.stock_group_id) : null,
        classification_id: formData.classification_id ? parseInt(formData.classification_id) : null,
        base_uom_id: formData.base_uom_id ? parseInt(formData.base_uom_id) : null,
        selling_price: parseFloat(formData.selling_price) || 0,
        purchase_price: parseFloat(formData.purchase_price) || 0,
        standard_cost: parseFloat(formData.standard_cost) || 0,
        supply_tax_id: formData.supply_tax_id ? parseInt(formData.supply_tax_id) : null,
        purchase_tax_id: formData.purchase_tax_id ? parseInt(formData.purchase_tax_id) : null,
        stock_control: formData.stock_control,
        costing_method: formData.costing_method,
        contain_serial_no: formData.contain_serial_no,
        is_active: formData.is_active
      };

      const response = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || 'Failed to save Product');
      }

      const data = await response.json();
      setShowModal(false);
      fetchProducts();
    } catch (error: any) {
      console.error('Error saving Product:', error);
      alert(error.message || 'Error saving Product');
    } finally {
      setSaving(false);
    }
  };

  // Filter and search logic
  const filteredProducts = useMemo(() => {
    return products.filter(product => {
      const matchesSearch = searchQuery === '' ||
        product.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        product.code.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (product.description && product.description.toLowerCase().includes(searchQuery.toLowerCase()));

      const matchesStatus = statusFilter === 'all' ||
        (statusFilter === 'active' && product.is_active) ||
        (statusFilter === 'inactive' && !product.is_active);

      return matchesSearch && matchesStatus;
    });
  }, [products, searchQuery, statusFilter]);

  // Pagination
  const paginatedProducts = useMemo(() => {
    const startIdx = (page - 1) * pageSize;
    const endIdx = startIdx + pageSize;
    return filteredProducts.slice(startIdx, endIdx);
  }, [filteredProducts, page, pageSize]);

  const totalPages = Math.ceil(filteredProducts.length / pageSize);

  // Table columns configuration
  const tableColumns: AdminTableColumn<Product>[] = useMemo(() => [
    {
      key: 'name',
      label: 'Name',
      sortable: true,
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#1f2937', fontWeight: 500 }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'code',
      label: 'Symbol',
      align: 'center',
      render: (value) => (
        <span style={{ fontSize: '12px', color: '#6b7280' }}>
          {String(value)}
        </span>
      )
    },
    {
      key: 'is_active',
      label: 'Status',
      align: 'center',
      render: (value) => {
        const isActive = Boolean(value);
        return (
          <span
            className={`badge ${isActive ? 'bg-success' : 'bg-secondary'}`}
            style={{ fontSize: '11px', padding: '4px 8px', borderRadius: '2px' }}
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
      render: (_, row: Product) => (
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
          <div className="spinner-border text-primary" role="is_active" style={{ width: "3rem", height: "3rem" }}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="text-muted mt-3" style={{ fontSize: '12px' }}>Loading Product...</p>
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
            Unit of Measurement (Product)
          </h1>
          <p style={{ fontSize: '12px', color: '#6b7280', margin: 0 }}>
            Manage units of measurement for products and services
          </p>
        </div>
        <div className="d-flex gap-2">
          <button
            className="btn btn-primary d-flex align-items-center"
            onClick={handleCreate}
            style={{
              fontSize: '12px',
              padding: '8px 16px',
              borderRadius: '8px',
              fontWeight: 500
          }}
          >
            <span className="material-symbols-outlined me-2" style={{ fontSize: '16px' }}>add_circle</span>
            Create Product
          </button>
        </div>
      </div>

      {/* Filter Section */}
      <form className="row g-3 mb-4">
        <div className="col-md-6">
          <input
            type="text"
            className="form-control"
            placeholder="Search by name, code, or description..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
            }}
          />
        </div>
        <div className="col-md-4">
          <select
            className="form-select"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            style={{
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              border: '1px solid #d1d5db',
              backgroundColor: '#ffffff'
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
              fontSize: '12px',
              padding: '8px 12px',
              borderRadius: '6px',
              fontWeight: 500
            }}
          >
            Reset
          </button>
        </div>
      </form>

      {/* Table */}
      <div style={{ marginBottom: '24px' }}>
        <AdminTable<Product>
          columns={tableColumns}
          data={paginatedProducts}
          emptyMessage="No Product found."
        />
      </div>

      {/* Pagination */}
      <div className="d-flex flex-column flex-sm-row align-items-center justify-content-between" style={{ marginTop: '24px', gap: '12px' }}>
        <div style={{ fontSize: '12px', color: '#6b7280' }}>
          Showing {filteredProducts.length > 0 ? (page - 1) * pageSize + 1 : 0} to {Math.min(page * pageSize, filteredProducts.length)} of {filteredProducts.length} Product
        </div>
        <Pagination
          currentPage={page}
          totalPages={totalPages}
          onPageChange={setPage}
        />
      </div>

      {/* Create/Edit Modal */}
      {showModal && (
        <div className="modal show d-block" style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content" style={{ borderRadius: '2px', border: 'none' }}>
              <div className="modal-header" style={{ borderBottom: '1px solid #e5e7eb', padding: '16px 24px' }}>
                <h5 className="modal-title" style={{ fontSize: '14px', fontWeight: 600, color: '#1f2937' }}>
                  {modalMode === 'create' ? 'Quick Add - Stock Item' : 'Edit Stock Item'}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                  style={{ fontSize: '12px' }}
                ></button>
              </div>
              <form onSubmit={handleSubmit}>
                <div className="modal-body" style={{ padding: '24px' }}>
                  <div className="row g-3">
                    {/* Name */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#dc2626' }}>
                        Name<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        required
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      />
                    </div>

                    {/* Code */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#dc2626' }}>
                        Code<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control"
                        value={formData.code}
                        onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                        required
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      />
                    </div>

                    {/* Stock Group */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500, color: '#dc2626' }}>
                        Stock Group<span style={{ color: '#dc2626' }}>*</span>
                      </label>
                      <select
                        className="form-select"
                        value={formData.stock_group_id}
                        onChange={(e) => setFormData({ ...formData, stock_group_id: e.target.value })}
                        required
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      >
                        <option value="">Select Stock Group</option>
                        {stockGroups.map(group => (
                          <option key={group.id} value={group.id}>
                            {group.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Classification */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Classification
                      </label>
                      <select
                        className="form-select"
                        value={formData.classification_id}
                        onChange={(e) => setFormData({ ...formData, classification_id: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      >
                        <option value="">Select Classification</option>
                        {classifications.map(classification => (
                          <option key={classification.id} value={classification.id}>
                            {classification.code} - {classification.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Supply Tax */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Supply Tax
                      </label>
                      <select
                        className="form-select"
                        value={formData.supply_tax_id}
                        onChange={(e) => setFormData({ ...formData, supply_tax_id: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      >
                        <option value="">(None)</option>
                        {supplyTaxCodes.map(tax => (
                          <option key={tax.id} value={tax.id}>
                            {tax.tax_code}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Purchase Tax */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Purchase Tax
                      </label>
                      <select
                        className="form-select"
                        value={formData.purchase_tax_id}
                        onChange={(e) => setFormData({ ...formData, purchase_tax_id: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      >
                        <option value="">(None)</option>
                        {purchaseTaxCodes.map(tax => (
                          <option key={tax.id} value={tax.id}>
                            {tax.tax_code}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Stock Control */}
                    <div className="col-md-12">
                      <div className="form-check">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="stock_control"
                          checked={formData.stock_control}
                          onChange={(e) => setFormData({ ...formData, stock_control: e.target.checked })}
                          style={{ borderRadius: '2px' }}
                        />
                        <label className="form-check-label" htmlFor="stock_control" style={{ fontSize: '11px' }}>
                          Stock Control
                        </label>
                      </div>
                    </div>

                    {/* Costing Method */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Costing Method
                      </label>
                      <select
                        className="form-select"
                        value={formData.costing_method}
                        onChange={(e) => setFormData({ ...formData, costing_method: e.target.value })}
                        disabled={!formData.stock_control}
                        style={{
                          fontSize: '11px',
                          padding: '6px 10px',
                          borderRadius: '2px',
                          backgroundColor: !formData.stock_control ? '#e9ecef' : 'white',
                          cursor: !formData.stock_control ? 'not-allowed' : 'pointer'
                        }}
                      >
                        <option value="Fixed Cost">Fixed Cost</option>
                        <option value="Weighted Average">Weighted Average</option>
                        <option value="FIFO">FIFO</option>
                      </select>
                    </div>

                    {/* Contain Serial No */}
                    <div className="col-md-12">
                      <div className="form-check">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="contain_serial_no"
                          checked={formData.contain_serial_no}
                          onChange={(e) => setFormData({ ...formData, contain_serial_no: e.target.checked })}
                          style={{ borderRadius: '2px' }}
                        />
                        <label className="form-check-label" htmlFor="contain_serial_no" style={{ fontSize: '11px' }}>
                          Contain Serial No
                        </label>
                      </div>
                    </div>

                    {/* Base UOM */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Base UOM
                      </label>
                      <select
                        className="form-select"
                        value={formData.base_uom_id}
                        onChange={(e) => setFormData({ ...formData, base_uom_id: e.target.value })}
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      >
                        <option value="">Select UOM</option>
                        {uoms.map(uom => (
                          <option key={uom.id} value={uom.id}>
                            {uom.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Selling Price */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Selling Price
                      </label>
                      <input
                        type="number"
                        className="form-control"
                        value={formData.selling_price}
                        onChange={(e) => setFormData({ ...formData, selling_price: e.target.value })}
                        step="0.01"
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      />
                    </div>

                    {/* Purchase Price */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Purchase Price
                      </label>
                      <input
                        type="number"
                        className="form-control"
                        value={formData.purchase_price}
                        onChange={(e) => setFormData({ ...formData, purchase_price: e.target.value })}
                        step="0.01"
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      />
                    </div>

                    {/* Standard Cost */}
                    <div className="col-md-12">
                      <label className="form-label" style={{ fontSize: '11px', fontWeight: 500 }}>
                        Standard Cost
                      </label>
                      <input
                        type="number"
                        className="form-control"
                        value={formData.standard_cost}
                        onChange={(e) => setFormData({ ...formData, standard_cost: e.target.value })}
                        step="0.01"
                        style={{ fontSize: '11px', padding: '6px 10px', borderRadius: '2px' }}
                      />
                    </div>

                    {/* Set to Inactive */}
                    <div className="col-md-12">
                      <div className="form-check">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          id="setInactive"
                          checked={!formData.is_active}
                          onChange={(e) => setFormData({ ...formData, is_active: !e.target.checked })}
                          style={{ borderRadius: '2px' }}
                        />
                        <label className="form-check-label" htmlFor="setInactive" style={{ fontSize: '11px' }}>
                          Set to inactive
                        </label>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer" style={{ borderTop: '1px solid #e5e7eb', padding: '16px 24px' }}>
                  <button
                    type="button"
                    className="btn btn-outline-secondary"
                    onClick={() => setShowModal(false)}
                    disabled={saving}
                    style={{
                      fontSize: '12px',
                      padding: '8px 16px',
                      borderRadius: '2px',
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
                      fontSize: '12px',
                      padding: '8px 16px',
                      borderRadius: '2px',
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

