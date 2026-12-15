import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Plus,
  Save,
  Trash2,
  Search,
  Truck,
  ClipboardList,
  AlertTriangle,
  Ban,
  X,
} from 'lucide-react';
import { formatINR, formatDateTimeIN } from '../utils/formatters';

const PRODUCT_PHOTOS = [
  { label: 'Paracetamol Strip & Box', url: '/images/medicines/paracetamol-strip.jpg' },
  { label: 'Analgesic Strip & Box', url: '/images/medicines/analgesic-strip.jpg' },
  { label: 'Antibiotic Tablets Strip', url: '/images/medicines/antibiotic-tablets.jpg' },
  { label: 'Metformin / Cardiac Tablets', url: '/images/medicines/diabetes-tablets.jpg' },
  { label: 'Capsules Blister Strip', url: '/images/medicines/capsules-strip.png' },
  { label: 'Cough Syrup Bottle', url: '/images/medicines/cough-syrup.jpg' },
  { label: 'Antacid Oral Suspension', url: '/images/medicines/antacid-suspension.jpg' },
  { label: 'Asthma Inhaler', url: '/images/medicines/asthma-inhaler.jpg' },
  { label: 'Vitamin D3 Softgels', url: '/images/medicines/vitamin-softgels.jpg' },
  { label: 'Lubricating Eye Drops', url: '/images/medicines/eye-drops.jpg' },
];

const ORDER_STATUSES = ['Confirmed', 'Packed', 'Out for Delivery', 'Delivered'];

export default function PharmacistDashboard({
  pharmacies,
  medicines,
  orders,
  onCreateMedicine,
  onUpdateMedicine,
  onDeleteMedicine,
  onUpdatePharmacy,
  onUpdateOrderStatus,
}) {
  const [selectedPharmacyId, setSelectedPharmacyId] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [drafts, setDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);
  const [addModalOpen, setAddModalOpen] = useState(false);

  const [newMed, setNewMed] = useState({
    pharmacyId: pharmacies[0]?.id || 'pharm-apollo',
    name: '',
    genericName: '',
    brandName: '',
    category: 'Tablets',
    dosage: '',
    packQuantity: '',
    price: '',
    mrp: '',
    stock: '25',
    expiryDate: '2028-03-31',
    prescriptionRequired: false,
    imageUrl: '/images/medicines/paracetamol-strip.jpg',
  });

  // Sync draft rows when medicines load or change
  useEffect(() => {
    const next = {};
    for (const m of medicines) {
      next[m.id] = {
        price: String(m.price),
        stock: String(m.stock),
        expiryDate: m.expiryDate,
      };
    }
    setDrafts(next);
  }, [medicines]);

  const activePharmacy = useMemo(
    () => pharmacies.find((p) => p.id === selectedPharmacyId) || null,
    [pharmacies, selectedPharmacyId]
  );

  const [deliveryDraft, setDeliveryDraft] = useState({ deliveryCharge: '35', freeDeliveryAbove: '499' });
  useEffect(() => {
    if (activePharmacy) {
      setDeliveryDraft({
        deliveryCharge: String(activePharmacy.deliveryCharge),
        freeDeliveryAbove: String(activePharmacy.freeDeliveryAbove || ''),
      });
    }
  }, [activePharmacy]);

  const visibleMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((m) => {
      if (selectedPharmacyId !== 'ALL' && m.pharmacyId !== selectedPharmacyId) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.brandName.toLowerCase().includes(q) ||
        (m.pharmacy?.name || '').toLowerCase().includes(q)
      );
    });
  }, [medicines, selectedPharmacyId, searchQuery]);

  async function handleSaveRow(med) {
    const draft = drafts[med.id];
    if (!draft) return;
    setSavingId(med.id);
    try {
      await onUpdateMedicine(med.id, {
        price: Number(draft.price),
        stock: Math.max(0, parseInt(draft.stock, 10) || 0),
        expiryDate: draft.expiryDate,
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleCreateSubmit(e) {
    e.preventDefault();
    setSavingId('create');
    try {
      await onCreateMedicine({
        ...newMed,
        price: Number(newMed.price),
        mrp: newMed.mrp ? Number(newMed.mrp) : Number(newMed.price),
        stock: Math.max(0, parseInt(newMed.stock, 10) || 0),
      });
      setAddModalOpen(false);
      setNewMed({
        pharmacyId: selectedPharmacyId !== 'ALL' ? selectedPharmacyId : pharmacies[0]?.id || 'pharm-apollo',
        name: '',
        genericName: '',
        brandName: '',
        category: 'Tablets',
        dosage: '',
        packQuantity: '',
        price: '',
        mrp: '',
        stock: '25',
        expiryDate: '2028-03-31',
        prescriptionRequired: false,
        imageUrl: '/images/medicines/paracetamol-strip.jpg',
      });
    } finally {
      setSavingId(null);
    }
  }

  async function handleSavePharmacyDelivery(e) {
    e.preventDefault();
    if (!activePharmacy) return;
    setSavingId(`pharm-${activePharmacy.id}`);
    try {
      await onUpdatePharmacy(activePharmacy.id, {
        deliveryCharge: Number(deliveryDraft.deliveryCharge || 0),
        freeDeliveryAbove: deliveryDraft.freeDeliveryAbove ? Number(deliveryDraft.freeDeliveryAbove) : null,
      });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div>
      <section className="teal-header-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800 }}>
              Pharmacist Inventory &amp; Live Pricing Console
            </h1>
            <p className="teal-header-sub">
              Update medicine prices (₹), available stock, and expiry dates here. All changes sync
              immediately to the Patient Dashboard&apos;s Price Comparison and Smart Saving Basket.
            </p>
          </div>
          <button
            type="button"
            className="btn"
            style={{ background: '#FFFFFF', color: '#087F68' }}
            onClick={() => setAddModalOpen(true)}
          >
            <Plus size={17} /> Add Medicine Listing
          </button>
        </div>
      </section>

      {/* Pharmacy Filter & Search */}
      <div className="filter-toolbar">
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <Building2 size={18} color="#087F68" />
          <select
            className="sort-select"
            aria-label="Filter by pharmacy"
            value={selectedPharmacyId}
            onChange={(e) => setSelectedPharmacyId(e.target.value)}
          >
            <option value="ALL">All Verified Pharmacies ({medicines.length} listings)</option>
            {pharmacies.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>

        <div className="search-input-box" style={{ maxWidth: '380px', border: '1px solid #DCE6E3', boxShadow: 'none' }}>
          <Search size={16} color="#087F68" />
          <input
            type="text"
            placeholder="Filter inventory by medicine, brand, salt..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* Selected Pharmacy Delivery Charge Editor */}
      {activePharmacy && (
        <form
          onSubmit={handleSavePharmacyDelivery}
          className="card"
          style={{
            padding: '16px 18px',
            marginBottom: '18px',
            display: 'flex',
            alignItems: 'flex-end',
            justifyContent: 'space-between',
            gap: '14px',
            flexWrap: 'wrap',
            background: '#F9FCFB',
          }}
        >
          <div>
            <div style={{ fontWeight: 800, fontSize: '0.96rem', display: 'flex', alignItems: 'center', gap: '7px' }}>
              <Truck size={17} color="#087F68" />
              {activePharmacy.name} — Delivery Settings
            </div>
            <div style={{ fontSize: '0.8rem', color: '#5A706A', marginTop: '2px' }}>
              {activePharmacy.location} · License: {activePharmacy.licenseNo}
            </div>
          </div>

          <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
            <div className="form-field">
              <label>Delivery Fee (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={deliveryDraft.deliveryCharge}
                onChange={(e) => setDeliveryDraft((p) => ({ ...p, deliveryCharge: e.target.value }))}
                style={{ width: '110px' }}
              />
            </div>
            <div className="form-field">
              <label>Free Delivery Above (₹)</label>
              <input
                type="number"
                min="0"
                step="10"
                value={deliveryDraft.freeDeliveryAbove}
                onChange={(e) => setDeliveryDraft((p) => ({ ...p, freeDeliveryAbove: e.target.value }))}
                style={{ width: '130px' }}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={savingId === `pharm-${activePharmacy.id}`}
            >
              <Save size={14} /> Update Delivery
            </button>
          </div>
        </form>
      )}

      {/* Inventory Table with Live Inline Edits */}
      <div className="inventory-table-wrap" style={{ marginBottom: '28px' }}>
        <table className="inventory-table">
          <thead>
            <tr>
              <th>Medicine &amp; Photo</th>
              <th>Pharmacy</th>
              <th>Dosage &amp; Pack</th>
              <th>Price (₹ INR)</th>
              <th>Available Stock</th>
              <th>Actual Expiry Date</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {visibleMedicines.map((med) => {
              const draft = drafts[med.id] || {
                price: String(med.price),
                stock: String(med.stock),
                expiryDate: med.expiryDate,
              };
              const dirty =
                Number(draft.price) !== Number(med.price) ||
                Number(draft.stock) !== Number(med.stock) ||
                draft.expiryDate !== med.expiryDate;
              const isExpired = Boolean(med.expiryStatus?.isExpired);
              const isNearing = Boolean(med.expiryStatus?.isNearingExpiry);

              return (
                <tr key={med.id}>
                  <td>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '210px' }}>
                      <img
                        src={med.imageUrl}
                        alt={med.name}
                        style={{
                          width: '46px',
                          height: '46px',
                          objectFit: 'contain',
                          borderRadius: '8px',
                          border: '1px solid #eef3f1',
                        }}
                      />
                      <div>
                        <div style={{ fontWeight: 700 }}>{med.name}</div>
                        <div style={{ fontSize: '0.76rem', color: '#5A706A' }}>
                          {med.genericName} · {med.brandName}
                        </div>
                      </div>
                    </div>
                  </td>
                  <td>
                    <div style={{ fontWeight: 600 }}>{med.pharmacy?.name}</div>
                    <div style={{ fontSize: '0.75rem', color: '#5A706A' }}>{med.pharmacy?.distanceKm} km</div>
                  </td>
                  <td>
                    <div>{med.dosage}</div>
                    <div style={{ fontSize: '0.76rem', color: '#5A706A' }}>{med.packQuantity}</div>
                  </td>
                  <td>
                    <input
                      type="number"
                      min="1"
                      step="0.5"
                      aria-label={`Price in INR for ${med.name}`}
                      className="inline-input"
                      value={draft.price}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [med.id]: { ...draft, price: e.target.value },
                        }))
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      aria-label={`Stock count for ${med.name}`}
                      className="inline-input"
                      style={{ width: '80px' }}
                      value={draft.stock}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [med.id]: { ...draft, stock: e.target.value },
                        }))
                      }
                    />
                  </td>
                  <td>
                    <input
                      type="date"
                      aria-label={`Expiry date for ${med.name}`}
                      className="inline-input"
                      style={{ width: '138px' }}
                      value={draft.expiryDate}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [med.id]: { ...draft, expiryDate: e.target.value },
                        }))
                      }
                    />
                  </td>
                  <td>
                    {isExpired ? (
                      <span className="badge badge-coral">
                        <Ban size={12} /> Expired
                      </span>
                    ) : Number(med.stock) === 0 ? (
                      <span className="badge badge-coral">Out of Stock</span>
                    ) : isNearing ? (
                      <span className="badge badge-coral-soft">
                        <AlertTriangle size={12} /> Near Expiry
                      </span>
                    ) : (
                      <span className="badge badge-emerald-soft">Active</span>
                    )}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: '6px' }}>
                      <button
                        type="button"
                        className={`btn btn-sm ${dirty ? 'btn-primary' : 'btn-outline'}`}
                        disabled={!dirty || savingId === med.id}
                        onClick={() => handleSaveRow(med)}
                      >
                        <Save size={13} /> {savingId === med.id ? 'Saving...' : 'Save'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-coral btn-sm"
                        aria-label={`Delete ${med.name}`}
                        onClick={() => onDeleteMedicine(med.id)}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Incoming Orders Queue (Connected to Order Management) */}
      <div className="subtle-teal-heading">
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ClipboardList size={18} color="#087F68" />
          <h2 style={{ fontSize: '1.12rem', fontWeight: 800 }}>
            Incoming Patient Orders ({orders.length})
          </h2>
        </div>
      </div>

      <div style={{ display: 'grid', gap: '12px' }}>
        {orders.map((order) => (
          <div
            key={order.id}
            className="card"
            style={{
              padding: '16px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '14px',
              flexWrap: 'wrap',
            }}
          >
            <div>
              <div style={{ fontWeight: 800 }}>
                {order.id} · {order.patientName} ({order.patientPhone})
              </div>
              <div style={{ fontSize: '0.82rem', color: '#5A706A', marginTop: '2px' }}>
                {formatDateTimeIN(order.createdAt)} · Total: <strong>{formatINR(order.finalTotal)}</strong>
              </div>
              <div style={{ fontSize: '0.8rem', color: '#263B36', marginTop: '4px' }}>
                {order.pharmacyOrders
                  ?.map((po) => `${po.pharmacyName} (${po.items.length} item${po.items.length > 1 ? 's' : ''})`)
                  .join(' · ')}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <label htmlFor={`status-${order.id}`} style={{ fontSize: '0.82rem', fontWeight: 600 }}>
                Status:
              </label>
              <select
                id={`status-${order.id}`}
                className="sort-select"
                value={order.status}
                onChange={(e) => onUpdateOrderStatus(order.id, e.target.value)}
              >
                {ORDER_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        ))}
      </div>

      {/* Add Medicine Modal */}
      {addModalOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Add new medicine listing">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>Add Medicine to Pharmacy Inventory</h2>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setAddModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleCreateSubmit}>
              <div className="form-grid">
                <div className="form-field">
                  <label>Pharmacy</label>
                  <select
                    value={newMed.pharmacyId}
                    onChange={(e) => setNewMed((p) => ({ ...p, pharmacyId: e.target.value }))}
                  >
                    {pharmacies.map((ph) => (
                      <option key={ph.id} value={ph.id}>
                        {ph.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>Category</label>
                  <select
                    value={newMed.category}
                    onChange={(e) => setNewMed((p) => ({ ...p, category: e.target.value }))}
                  >
                    {['Tablets', 'Capsules', 'Syrups', 'Inhalers', 'Supplements', 'Eye Drops'].map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>Medicine Name</label>
                  <input
                    required
                    placeholder="e.g., Crocin Advance 650"
                    value={newMed.name}
                    onChange={(e) => setNewMed((p) => ({ ...p, name: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Generic Salt / Composition</label>
                  <input
                    required
                    placeholder="e.g., Paracetamol / Acetaminophen"
                    value={newMed.genericName}
                    onChange={(e) => setNewMed((p) => ({ ...p, genericName: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Brand / Manufacturer</label>
                  <input
                    required
                    placeholder="e.g., Haleon / GSK"
                    value={newMed.brandName}
                    onChange={(e) => setNewMed((p) => ({ ...p, brandName: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Dosage</label>
                  <input
                    required
                    placeholder="e.g., 650 mg"
                    value={newMed.dosage}
                    onChange={(e) => setNewMed((p) => ({ ...p, dosage: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Pack Quantity</label>
                  <input
                    required
                    placeholder="e.g., Strip of 15 Tablets"
                    value={newMed.packQuantity}
                    onChange={(e) => setNewMed((p) => ({ ...p, packQuantity: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Product Photograph</label>
                  <select
                    value={newMed.imageUrl}
                    onChange={(e) => setNewMed((p) => ({ ...p, imageUrl: e.target.value }))}
                  >
                    {PRODUCT_PHOTOS.map((photo) => (
                      <option key={photo.url} value={photo.url}>
                        {photo.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-field">
                  <label>Selling Price (₹ INR)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.5"
                    value={newMed.price}
                    onChange={(e) => setNewMed((p) => ({ ...p, price: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>MRP (₹ INR)</label>
                  <input
                    type="number"
                    min="1"
                    step="0.5"
                    value={newMed.mrp}
                    onChange={(e) => setNewMed((p) => ({ ...p, mrp: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Available Stock</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="1"
                    value={newMed.stock}
                    onChange={(e) => setNewMed((p) => ({ ...p, stock: e.target.value }))}
                  />
                </div>

                <div className="form-field">
                  <label>Actual Expiry Date</label>
                  <input
                    required
                    type="date"
                    value={newMed.expiryDate}
                    onChange={(e) => setNewMed((p) => ({ ...p, expiryDate: e.target.value }))}
                  />
                </div>
              </div>

              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '14px', fontSize: '0.88rem', fontWeight: 600 }}>
                <input
                  type="checkbox"
                  checked={newMed.prescriptionRequired}
                  onChange={(e) => setNewMed((p) => ({ ...p, prescriptionRequired: e.target.checked }))}
                />
                Prescription Required (Rx)
              </label>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '18px' }}>
                <button type="button" className="btn btn-outline" onClick={() => setAddModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={savingId === 'create'}>
                  {savingId === 'create' ? 'Publishing...' : 'Publish to Curex Network'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
