import React, { useEffect, useState } from 'react';
import {
  Sparkles,
  Trash2,
  Plus,
  Minus,
  AlertTriangle,
  Ban,
  ShieldCheck,
  Truck,
  ArrowRightLeft,
  CheckCircle2,
  ShoppingBag,
  IndianRupee,
  Wallet,
  CalendarClock,
  Info,
  X,
  Receipt,
} from 'lucide-react';
import { formatINR, formatDateIN, formatDateTimeIN } from '../utils/formatters';

export default function SmartSavingBasketPage({
  basket,
  settings,
  onUpdateQty,
  onSwitchMedicine,
  onRemoveItem,
  onApplyOptimization,
  onUpdateSettings,
  onPlaceOrder,
  onGoToCompare,
  onGoToOrders,
}) {
  const [busyAction, setBusyAction] = useState(null);
  const [budgetEditing, setBudgetEditing] = useState(false);
  const [budgetInput, setBudgetInput] = useState(String(settings?.monthlyBudget || 2500));

  // Explicit patient confirmation modal for alternative brand switching
  const [confirmBrandModal, setConfirmBrandModal] = useState(null);
  const [confirmChecked, setConfirmChecked] = useState(false);

  // Checkout review modal & post-order receipt modal
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [checkoutForm, setCheckoutForm] = useState({
    patientName: settings?.patientName || 'Ananya Rao',
    patientPhone: settings?.patientPhone || '+91 98450 11234',
    deliveryAddress:
      settings?.deliveryAddress || 'Flat 402, Palm Grove Residency, Indiranagar, Bengaluru 560038',
    notes: '',
  });
  const [checkoutError, setCheckoutError] = useState('');
  const [placedOrderSummary, setPlacedOrderSummary] = useState(null);

  useEffect(() => {
    setBudgetInput(String(settings?.monthlyBudget || 2500));
    setCheckoutForm((prev) => ({
      ...prev,
      patientName: settings?.patientName || prev.patientName,
      patientPhone: settings?.patientPhone || prev.patientPhone,
      deliveryAddress: settings?.deliveryAddress || prev.deliveryAddress,
    }));
  }, [settings]);

  const items = basket?.items || [];
  const summary = basket?.summary || {};
  const alerts = basket?.alerts || [];
  const restockAlternatives = basket?.restockAlternatives || [];
  const altBrands = basket?.alternativeBrandSuggestions || [];

  const monthlyBudget = Number(summary.monthlyBudget || settings?.monthlyBudget || 2500);
  const monthlySpent = Number(summary.monthlySpent || 0);
  const projectedSpend = monthlySpent + Number(summary.finalPayableAmount || 0);
  const budgetRatio = Math.min(100, Math.round((projectedSpend / Math.max(1, monthlyBudget)) * 100));
  const overBudget = projectedSpend > monthlyBudget;

  async function handleQtyChange(basketItemId, nextQty) {
    setBusyAction(basketItemId);
    try {
      await onUpdateQty(basketItemId, nextQty);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSwitch(basketItemId, newMedicineId) {
    setBusyAction(basketItemId);
    try {
      await onSwitchMedicine(basketItemId, newMedicineId);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleConfirmBrandSwitch() {
    if (!confirmBrandModal || !confirmChecked) return;
    setBusyAction(confirmBrandModal.basketItemId);
    try {
      await onSwitchMedicine(confirmBrandModal.basketItemId, confirmBrandModal.suggestedMedicine.id);
      setConfirmBrandModal(null);
      setConfirmChecked(false);
    } finally {
      setBusyAction(null);
    }
  }

  async function handleSaveBudget(e) {
    e.preventDefault();
    const val = Math.max(100, Number(budgetInput) || 2500);
    await onUpdateSettings({ monthlyBudget: val });
    setBudgetEditing(false);
  }

  async function handleCheckoutSubmit(e) {
    e.preventDefault();
    setCheckoutError('');
    setBusyAction('checkout');
    try {
      const order = await onPlaceOrder(checkoutForm);
      setCheckoutOpen(false);
      setPlacedOrderSummary(order);
    } catch (err) {
      setCheckoutError(err.message || 'Could not place order.');
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div>
      {/* Teal Gradient Header */}
      <section className="teal-header-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Smart Saving Basket
            </h1>
            <p className="teal-header-sub">
              Automatically compares verified pharmacies (including delivery charges), flags expiry or stock
              changes in real time, and helps you manage your monthly medicine budget in INR (₹).
            </p>
          </div>
          <button
            type="button"
            className="btn"
            style={{ background: '#FFFFFF', color: '#087F68' }}
            onClick={onGoToCompare}
          >
            + Add More Medicines
          </button>
        </div>

        {/* Monthly Medicine Expense Tracker */}
        <div
          style={{
            marginTop: '18px',
            background: 'rgba(255, 255, 255, 0.14)',
            borderRadius: '14px',
            padding: '14px 18px',
            border: '1px solid rgba(255, 255, 255, 0.25)',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 700, fontSize: '0.94rem' }}>
              <Wallet size={17} />
              Monthly Medicine Expense Tracker
            </div>

            {budgetEditing ? (
              <form onSubmit={handleSaveBudget} style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="number"
                  min="100"
                  step="100"
                  value={budgetInput}
                  onChange={(e) => setBudgetInput(e.target.value)}
                  style={{
                    width: '120px',
                    padding: '5px 8px',
                    borderRadius: '8px',
                    border: 'none',
                    fontWeight: 700,
                    color: '#263B36',
                  }}
                />
                <button type="submit" className="btn btn-sm" style={{ background: '#FFFFFF', color: '#087F68' }}>
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-sm"
                  style={{ background: 'transparent', color: '#FFFFFF', border: '1px solid rgba(255,255,255,0.4)' }}
                  onClick={() => setBudgetEditing(false)}
                >
                  Cancel
                </button>
              </form>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.86rem' }}>
                <span>
                  Monthly Budget: <strong>{formatINR(monthlyBudget)}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setBudgetEditing(true)}
                  style={{
                    border: '1px solid rgba(255,255,255,0.45)',
                    background: 'rgba(255,255,255,0.16)',
                    color: '#FFFFFF',
                    borderRadius: '7px',
                    padding: '4px 9px',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                  }}
                >
                  Edit Budget
                </button>
              </div>
            )}
          </div>

          <div style={{ display: 'flex', gap: '20px', flexWrap: 'wrap', marginTop: '10px', fontSize: '0.86rem' }}>
            <span>
              Spent This Month: <strong>{formatINR(monthlySpent)}</strong>
            </span>
            <span>
              This Basket: <strong>{formatINR(summary.finalPayableAmount || 0)}</strong>
            </span>
            <span>
              Saved This Month (Orders): <strong>{formatINR(summary.monthlySavedFromOrders || 0)}</strong>
            </span>
          </div>

          <div
            style={{
              marginTop: '10px',
              height: '8px',
              borderRadius: '999px',
              background: 'rgba(255, 255, 255, 0.25)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                width: `${budgetRatio}%`,
                height: '100%',
                background: overBudget ? '#FF806B' : '#FFFFFF',
                borderRadius: '999px',
                transition: 'width 0.25s ease',
              }}
            />
          </div>
        </div>
      </section>

      {items.length === 0 ? (
        <div className="card" style={{ padding: '48px 24px', textAlign: 'center' }}>
          <ShoppingBag size={42} color="#20B69B" style={{ marginBottom: '12px' }} />
          <h2 style={{ fontSize: '1.25rem', fontWeight: 800, marginBottom: '8px' }}>
            Your Smart Saving Basket is empty
          </h2>
          <p style={{ color: '#5A706A', maxWidth: '480px', margin: '0 auto 18px' }}>
            Browse Medicine Price Comparison to add medicines and let Curex optimize pharmacy splits,
            delivery charges, and verified brand savings.
          </p>
          <button type="button" className="btn btn-primary" onClick={onGoToCompare}>
            Browse Medicine Price Comparison
          </button>
        </div>
      ) : (
        <div className="basket-layout">
          {/* Left Column: Optimization, Alerts, Basket Cards, Brand Recommendations */}
          <div>
            {/* Intelligent Price Optimization Card */}
            {summary.canApplyOptimization ? (
              <div
                className="card"
                style={{
                  padding: '18px',
                  marginBottom: '18px',
                  borderColor: '#087F68',
                  background: 'linear-gradient(135deg, #E6F4F0 0%, #FFFFFF 100%)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '14px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#087F68', fontWeight: 800, fontSize: '1.05rem' }}>
                      <Sparkles size={18} />
                      Smart Optimization Found: Save {formatINR(summary.totalSavings)}
                    </div>
                    <p style={{ margin: '6px 0 0', fontSize: '0.86rem', color: '#263B36' }}>
                      Switching to the optimal verified pharmacy combination lowers your final payable amount
                      (medicine prices + pharmacy delivery fees) from{' '}
                      <strong>{formatINR(summary.originalTotal)}</strong> to{' '}
                      <strong style={{ color: '#087F68' }}>{formatINR(summary.optimizedTotal)}</strong>.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busyAction === 'optimize'}
                    onClick={async () => {
                      setBusyAction('optimize');
                      try {
                        await onApplyOptimization();
                      } finally {
                        setBusyAction(null);
                      }
                    }}
                  >
                    <Sparkles size={16} />
                    {busyAction === 'optimize' ? 'Optimizing...' : 'Apply Smart Optimization'}
                  </button>
                </div>

                <div style={{ marginTop: '12px', display: 'grid', gap: '8px' }}>
                  {summary.optimizationSwitches.map((sw) => (
                    <div
                      key={sw.basketItemId}
                      style={{
                        background: '#FFFFFF',
                        border: '1px solid #DCE6E3',
                        borderRadius: '10px',
                        padding: '10px 12px',
                        fontSize: '0.84rem',
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '10px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div>
                        <strong>{sw.medicineName}</strong> (×{sw.quantity}):{' '}
                        <span style={{ color: '#5A706A' }}>{sw.fromPharmacyName}</span> ({formatINR(sw.fromPrice)}) →{' '}
                        <strong style={{ color: '#087F68' }}>{sw.toPharmacyName}</strong> ({formatINR(sw.toPrice)})
                      </div>
                      <span style={{ color: '#087F68', fontWeight: 700 }}>
                        {sw.itemSaving >= 0 ? `-${formatINR(sw.itemSaving)}` : `+${formatINR(Math.abs(sw.itemSaving))}`}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <div
                className="card"
                style={{
                  padding: '14px 18px',
                  marginBottom: '18px',
                  borderColor: 'rgba(8, 127, 104, 0.3)',
                  background: '#F4FBF8',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                }}
              >
                <CheckCircle2 size={19} color="#087F68" />
                <span style={{ fontSize: '0.9rem', fontWeight: 600, color: '#087F68' }}>
                  Your basket is already optimized for the lowest total cost (including pharmacy delivery charges)!
                </span>
              </div>
            )}

            {/* Live Expiry & Availability Alerts */}
            {alerts.length > 0 && (
              <div style={{ marginBottom: '18px', display: 'grid', gap: '10px' }}>
                {alerts.map((alert, idx) => (
                  <div
                    key={`${alert.basketItemId}-${idx}`}
                    style={{
                      background: '#FFF0ED',
                      border: '1px solid #FF806B',
                      borderRadius: '12px',
                      padding: '12px 16px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      color: '#9C2D1B',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                    }}
                  >
                    {alert.severity === 'error' ? <Ban size={18} color="#D9533D" /> : <AlertTriangle size={18} color="#D9533D" />}
                    <span>{alert.message}</span>
                  </div>
                ))}
              </div>
            )}

            {/* Restock / Verified Replacement Pharmacy Suggestions for Unavailable or Expired Items */}
            {restockAlternatives.length > 0 && (
              <div
                className="card"
                style={{
                  padding: '16px',
                  marginBottom: '18px',
                  borderColor: '#FF806B',
                  background: '#FFF5E9',
                }}
              >
                <h3 style={{ fontSize: '1rem', fontWeight: 800, marginBottom: '10px', color: '#263B36' }}>
                  Verified In-Stock Pharmacy Alternatives
                </h3>
                {restockAlternatives.map((alt) => (
                  <div key={alt.basketItemId} style={{ marginBottom: '10px' }}>
                    <div style={{ fontSize: '0.86rem', marginBottom: '8px', color: '#5A706A' }}>
                      Available verified pharmacies for <strong>{alt.medicineName} ({alt.dosage})</strong>:
                    </div>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      {alt.options.map((opt) => (
                        <div
                          key={opt.medicineId}
                          style={{
                            background: '#FFFFFF',
                            border: '1px solid #DCE6E3',
                            borderRadius: '10px',
                            padding: '10px 12px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: '12px',
                          }}
                        >
                          <div style={{ fontSize: '0.82rem' }}>
                            <div style={{ fontWeight: 700 }}>{opt.pharmacyName}</div>
                            <div style={{ color: '#5A706A' }}>
                              {formatINR(opt.price)} · {opt.stock} packs · Exp {formatDateIN(opt.expiryDate)}
                            </div>
                          </div>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={busyAction === alt.basketItemId}
                            onClick={() => handleSwitch(alt.basketItemId, opt.medicineId)}
                          >
                            Switch Pharmacy
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Basket Section Heading */}
            <div className="subtle-teal-heading">
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <ShoppingBag size={18} color="#087F68" />
                <h2 style={{ fontSize: '1.1rem', fontWeight: 800 }}>
                  Selected Medicines ({summary.uniqueMedicinesCount} items · {summary.totalUnitsCount} packs)
                </h2>
              </div>
              <span style={{ fontSize: '0.8rem', color: '#5A706A', fontWeight: 600 }}>
                Live stock &amp; INR prices synced
              </span>
            </div>

            {/* Clean Horizontal Medicine Cards */}
            {items.map((item) => {
              const med = item.medicine;
              const isExpired = Boolean(med.expiryStatus?.isExpired);
              const isNearing = Boolean(med.expiryStatus?.isNearingExpiry);
              const stockCount = Number(med.stock || 0);
              const outOfStock = stockCount === 0;
              const lowForQty = stockCount < item.quantity;

              return (
                <article
                  key={item.basketItemId}
                  className="basket-card-horizontal"
                  style={{
                    borderColor: isExpired || outOfStock || lowForQty ? '#FF806B' : '#DCE6E3',
                  }}
                >
                  <div className="basket-thumb">
                    <img src={med.imageUrl} alt={med.name} />
                  </div>

                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                      <h3 style={{ fontSize: '1.05rem', fontWeight: 800 }}>{med.name}</h3>
                      <span className="badge badge-neutral">
                        {med.prescriptionRequired ? 'Rx' : 'OTC'}
                      </span>
                      {isExpired && (
                        <span className="badge badge-coral">
                          <Ban size={12} /> Expired
                        </span>
                      )}
                      {!isExpired && isNearing && (
                        <span className="badge badge-coral-soft">
                          <AlertTriangle size={12} /> Nearing Expiry ({med.expiryStatus.daysRemaining}d)
                        </span>
                      )}
                      {outOfStock ? (
                        <span className="badge badge-coral">Out of Stock</span>
                      ) : lowForQty ? (
                        <span className="badge badge-coral">Only {stockCount} Left</span>
                      ) : (
                        <span className="badge badge-emerald-soft">{stockCount} in stock</span>
                      )}
                    </div>

                    <div style={{ fontSize: '0.84rem', color: '#5A706A', marginTop: '4px' }}>
                      {med.genericName} · Brand: <strong style={{ color: '#263B36' }}>{med.brandName}</strong>
                    </div>
                    <div style={{ fontSize: '0.84rem', color: '#5A706A', marginTop: '2px' }}>
                      {med.dosage} · {med.packQuantity}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        gap: '16px',
                        flexWrap: 'wrap',
                        marginTop: '8px',
                        fontSize: '0.82rem',
                        color: '#263B36',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                        <ShieldCheck size={14} color="#087F68" />
                        <strong>{item.pharmacy?.name}</strong>
                      </span>
                      <span
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          color: isExpired || isNearing ? '#D9533D' : '#263B36',
                          fontWeight: 600,
                        }}
                      >
                        <CalendarClock size={14} />
                        Exp: {formatDateIN(med.expiryDate)}
                      </span>
                    </div>

                    {item.cheapestExactOption &&
                      item.cheapestExactOption.medicineId !== med.id &&
                      item.cheapestExactOption.price < Number(med.price) && (
                        <div style={{ marginTop: '8px', fontSize: '0.8rem', color: '#087F68', fontWeight: 700 }}>
                          Cheaper at {item.cheapestExactOption.pharmacyName}:{' '}
                          {formatINR(item.cheapestExactOption.price)}/pack
                        </div>
                      )}
                  </div>

                  {/* Right controls: Price, Stepper, Remove */}
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '10px' }}>
                    <div style={{ textAlign: 'right' }}>
                      <div className="price-inr" style={{ fontSize: '1.25rem' }}>
                        {formatINR(item.lineTotal)}
                      </div>
                      <div style={{ fontSize: '0.78rem', color: '#5A706A' }}>
                        {formatINR(med.price)} × {item.quantity}
                      </div>
                    </div>

                    <div className="qty-stepper" aria-label={`Quantity for ${med.name}`}>
                      <button
                        type="button"
                        aria-label="Decrease quantity"
                        disabled={busyAction === item.basketItemId}
                        onClick={() => handleQtyChange(item.basketItemId, item.quantity - 1)}
                      >
                        <Minus size={14} />
                      </button>
                      <span>{item.quantity}</span>
                      <button
                        type="button"
                        aria-label="Increase quantity"
                        disabled={busyAction === item.basketItemId || item.quantity >= stockCount || isExpired}
                        onClick={() => handleQtyChange(item.basketItemId, item.quantity + 1)}
                      >
                        <Plus size={14} />
                      </button>
                    </div>

                    <button
                      type="button"
                      className="btn btn-coral btn-sm"
                      disabled={busyAction === item.basketItemId}
                      onClick={() => onRemoveItem(item.basketItemId)}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </article>
              );
            })}

            {/* Cheaper Alternative Brands (Explicit Confirmation Required) */}
            {altBrands.length > 0 && (
              <div style={{ marginTop: '24px' }}>
                <div className="subtle-teal-heading">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ArrowRightLeft size={18} color="#087F68" />
                    <h2 style={{ fontSize: '1.08rem', fontWeight: 800 }}>
                      Cheaper Alternative Brands (Patient Confirmation Required)
                    </h2>
                  </div>
                </div>

                <div
                  style={{
                    background: '#FFF5E9',
                    border: '1px solid #F2D7B6',
                    borderRadius: '10px',
                    padding: '10px 14px',
                    marginBottom: '12px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '9px',
                    fontSize: '0.82rem',
                    color: '#263B36',
                  }}
                >
                  <Info size={16} color="#087F68" />
                  <span>
                    These alternatives share the exact same active composition and dosage. Curex{' '}
                    <strong>never automatically replaces prescribed medicines</strong> — review and confirm with
                    pharmacist/doctor guidance before switching.
                  </span>
                </div>

                <div style={{ display: 'grid', gap: '12px' }}>
                  {altBrands.map((alt) => (
                    <div
                      key={alt.basketItemId}
                      className="card"
                      style={{
                        padding: '14px 16px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: '14px',
                        flexWrap: 'wrap',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <img
                          src={alt.suggestedMedicine.imageUrl}
                          alt={alt.suggestedMedicine.name}
                          style={{
                            width: '56px',
                            height: '56px',
                            objectFit: 'contain',
                            borderRadius: '8px',
                            border: '1px solid #eef3f1',
                          }}
                        />
                        <div>
                          <div style={{ fontSize: '0.92rem', fontWeight: 800 }}>
                            {alt.currentMedicine.name} ({formatINR(alt.currentMedicine.price)}) →{' '}
                            <span style={{ color: '#087F68' }}>
                              {alt.suggestedMedicine.name} ({formatINR(alt.suggestedMedicine.price)})
                            </span>
                          </div>
                          <div style={{ fontSize: '0.8rem', color: '#5A706A', marginTop: '2px' }}>
                            Composition: {alt.suggestedMedicine.genericName} · {alt.suggestedMedicine.dosage} ·{' '}
                            {alt.suggestedMedicine.pharmacyName}
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#087F68', fontWeight: 700, marginTop: '3px' }}>
                            Save {formatINR(alt.totalSaving)} for {alt.quantity} pack(s) · Exp{' '}
                            {formatDateIN(alt.suggestedMedicine.expiryDate)}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          setConfirmBrandModal(alt);
                          setConfirmChecked(false);
                        }}
                      >
                        Review &amp; Switch Brand
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Right Column: Smart Basket Summary */}
          <aside className="summary-sticky" aria-label="Smart Basket Summary">
            <div
              style={{
                background: 'linear-gradient(135deg, #087F68, #20B69B)',
                color: '#FFFFFF',
                padding: '14px 16px',
                borderRadius: '12px',
                marginBottom: '16px',
              }}
            >
              <div style={{ fontSize: '0.78rem', opacity: 0.9, fontWeight: 600 }}>
                CUREX SMART BASKET SUMMARY
              </div>
              <div style={{ fontSize: '1.2rem', fontWeight: 800, marginTop: '2px' }}>
                {summary.uniqueMedicinesCount} Medicines ({summary.totalUnitsCount} Packs)
              </div>
            </div>

            <div className="summary-row">
              <span>Original Total Price</span>
              <strong>{formatINR(summary.originalTotal)}</strong>
            </div>

            <div className="summary-row">
              <span>Optimized Total Price</span>
              <strong style={{ color: '#087F68' }}>{formatINR(summary.optimizedTotal)}</strong>
            </div>

            <div className="summary-row">
              <span>Current Items Subtotal</span>
              <strong>{formatINR(summary.originalItemsTotal)}</strong>
            </div>

            <div className="summary-row">
              <span>Delivery Charges</span>
              <strong>{formatINR(summary.deliveryCharges)}</strong>
            </div>

            {/* Per-pharmacy delivery breakdown */}
            {(summary.currentPharmacyBreakdown || []).length > 0 && (
              <div
                style={{
                  background: '#F7FAF9',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  margin: '6px 0 10px',
                  fontSize: '0.78rem',
                  color: '#5A706A',
                }}
              >
                {summary.currentPharmacyBreakdown.map((grp) => (
                  <div
                    key={grp.pharmacyId}
                    style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}
                  >
                    <span>{grp.pharmacyName}</span>
                    <strong style={{ color: grp.deliveryFee === 0 ? '#087F68' : '#263B36' }}>
                      {grp.deliveryFee === 0 ? 'FREE' : formatINR(grp.deliveryFee)}
                    </strong>
                  </div>
                ))}
              </div>
            )}

            <div className="savings-highlight-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.88rem', fontWeight: 700, color: '#087F68' }}>
                  Total Potential Savings
                </span>
                <strong style={{ fontSize: '1.15rem', color: '#087F68', fontWeight: 800 }}>
                  {formatINR(summary.totalSavings)}
                </strong>
              </div>
              <div style={{ fontSize: '0.76rem', color: '#5A706A', marginTop: '4px' }}>
                {summary.totalSavings > 0
                  ? 'Click "Apply Smart Optimization" to lock in these savings.'
                  : 'Best verified pharmacy pricing applied.'}
              </div>
            </div>

            <div className="summary-divider" />

            <div className="summary-row" style={{ paddingTop: '6px' }}>
              <span style={{ fontSize: '1rem', fontWeight: 800, color: '#263B36' }}>
                Final Payable Amount
              </span>
              <strong style={{ fontSize: '1.45rem', color: '#087F68', fontWeight: 800 }}>
                {formatINR(summary.finalPayableAmount)}
              </strong>
            </div>

            {summary.hasBlockingIssues && (
              <div
                style={{
                  background: '#FFF0ED',
                  border: '1px solid #FF806B',
                  borderRadius: '10px',
                  padding: '10px 12px',
                  fontSize: '0.8rem',
                  color: '#9C2D1B',
                  marginTop: '10px',
                  fontWeight: 600,
                }}
              >
                Resolve expired or out-of-stock items above before proceeding to checkout.
              </div>
            )}

            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', marginTop: '14px', padding: '13px 16px', fontSize: '0.96rem' }}
              disabled={items.length === 0 || summary.hasBlockingIssues}
              onClick={() => {
                setCheckoutError('');
                setCheckoutOpen(true);
              }}
            >
              <IndianRupee size={17} />
              Proceed to Checkout
            </button>
          </aside>
        </div>
      )}

      {/* Brand Substitution Confirmation Modal */}
      {confirmBrandModal && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Confirm alternative brand">
          <div className="modal-card" style={{ maxWidth: '540px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800 }}>Confirm Brand Substitution</h2>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setConfirmBrandModal(null)}
              >
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: '0.9rem', color: '#5A706A', marginTop: 0 }}>
              You are reviewing a switch from{' '}
              <strong>{confirmBrandModal.currentMedicine.name}</strong> ({confirmBrandModal.currentMedicine.brandName}) to{' '}
              <strong style={{ color: '#087F68' }}>{confirmBrandModal.suggestedMedicine.name}</strong> (
              {confirmBrandModal.suggestedMedicine.brandName}).
            </p>

            <div
              style={{
                background: '#FFF5E9',
                border: '1px solid #FF806B',
                borderRadius: '10px',
                padding: '12px',
                fontSize: '0.84rem',
                color: '#263B36',
                marginBottom: '14px',
              }}
            >
              <strong>Medical Guidance Notice:</strong> Both medicines contain{' '}
              <strong>{confirmBrandModal.suggestedMedicine.genericName}</strong> ({confirmBrandModal.suggestedMedicine.dosage}).
              {(confirmBrandModal.currentMedicine.prescriptionRequired ||
                confirmBrandModal.suggestedMedicine.prescriptionRequired) && (
                <span>
                  {' '}
                  This is a prescription (Rx) medicine — confirm with your prescribing doctor or licensed pharmacist
                  before changing brands.
                </span>
              )}
            </div>

            <label
              style={{
                display: 'flex',
                gap: '10px',
                alignItems: 'flex-start',
                fontSize: '0.86rem',
                cursor: 'pointer',
                marginBottom: '18px',
              }}
            >
              <input
                type="checkbox"
                checked={confirmChecked}
                onChange={(e) => setConfirmChecked(e.target.checked)}
                style={{ marginTop: '3px' }}
              />
              <span>
                I explicitly confirm switching to <strong>{confirmBrandModal.suggestedMedicine.name}</strong> and
                have verified composition &amp; professional guidance.
              </span>
            </label>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setConfirmBrandModal(null)}
              >
                Keep Original
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={!confirmChecked || busyAction === confirmBrandModal.basketItemId}
                onClick={handleConfirmBrandSwitch}
              >
                Confirm &amp; Switch Brand (Save {formatINR(confirmBrandModal.totalSaving)})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Review Modal */}
      {checkoutOpen && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Review and confirm order">
          <div className="modal-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h2 style={{ fontSize: '1.3rem', fontWeight: 800 }}>Review Order &amp; Checkout</h2>
                <p style={{ margin: '3px 0 0', fontSize: '0.85rem', color: '#5A706A' }}>
                  Verify pharmacy fulfillment details and patient delivery information before placing your order.
                </p>
              </div>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => setCheckoutOpen(false)}>
                <X size={16} />
              </button>
            </div>

            {/* Pharmacy-wise item breakdown */}
            <div style={{ display: 'grid', gap: '12px', marginBottom: '18px' }}>
              {(summary.currentPharmacyBreakdown || []).map((group) => (
                <div
                  key={group.pharmacyId}
                  style={{
                    border: '1px solid #DCE6E3',
                    borderRadius: '12px',
                    padding: '12px 14px',
                    background: '#F9FCFB',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '10px', marginBottom: '8px' }}>
                    <div>
                      <div style={{ fontWeight: 800, fontSize: '0.95rem' }}>{group.pharmacyName}</div>
                      <div style={{ fontSize: '0.78rem', color: '#5A706A' }}>{group.pharmacyLocation}</div>
                    </div>
                    <div style={{ textAlign: 'right', fontSize: '0.82rem' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', color: '#087F68', fontWeight: 700 }}>
                        <Truck size={14} /> Delivery: {group.deliveryFee === 0 ? 'FREE' : formatINR(group.deliveryFee)}
                      </span>
                    </div>
                  </div>
                  {group.items.map((it) => (
                    <div
                      key={it.basketItemId}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.85rem',
                        padding: '4px 0',
                        borderTop: '1px dashed #DCE6E3',
                      }}
                    >
                      <span>
                        {it.name} × {it.quantity}
                      </span>
                      <strong>{formatINR(it.lineTotal)}</strong>
                    </div>
                  ))}
                </div>
              ))}
            </div>

            <form onSubmit={handleCheckoutSubmit}>
              <div className="form-grid">
                <div className="form-field">
                  <label htmlFor="patientName">Patient Name</label>
                  <input
                    id="patientName"
                    required
                    value={checkoutForm.patientName}
                    onChange={(e) => setCheckoutForm((p) => ({ ...p, patientName: e.target.value }))}
                  />
                </div>
                <div className="form-field">
                  <label htmlFor="patientPhone">Mobile Number</label>
                  <input
                    id="patientPhone"
                    required
                    value={checkoutForm.patientPhone}
                    onChange={(e) => setCheckoutForm((p) => ({ ...p, patientPhone: e.target.value }))}
                  />
                </div>
              </div>

              <div className="form-field" style={{ marginTop: '12px' }}>
                <label htmlFor="deliveryAddress">Delivery Address</label>
                <textarea
                  id="deliveryAddress"
                  rows={2}
                  required
                  value={checkoutForm.deliveryAddress}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, deliveryAddress: e.target.value }))}
                />
              </div>

              <div className="form-field" style={{ marginTop: '12px' }}>
                <label htmlFor="orderNotes">Delivery / Prescription Notes (Optional)</label>
                <input
                  id="orderNotes"
                  placeholder="e.g., Call on arrival, Rx uploaded at clinic..."
                  value={checkoutForm.notes}
                  onChange={(e) => setCheckoutForm((p) => ({ ...p, notes: e.target.value }))}
                />
              </div>

              {checkoutError && (
                <div
                  style={{
                    marginTop: '12px',
                    padding: '10px 12px',
                    background: '#FFF0ED',
                    border: '1px solid #FF806B',
                    borderRadius: '8px',
                    color: '#9C2D1B',
                    fontSize: '0.85rem',
                    fontWeight: 600,
                  }}
                >
                  {checkoutError}
                </div>
              )}

              <div
                style={{
                  marginTop: '16px',
                  paddingTop: '14px',
                  borderTop: '1px solid #DCE6E3',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '12px',
                }}
              >
                <div>
                  <div style={{ fontSize: '0.82rem', color: '#5A706A' }}>Final Payable (INR)</div>
                  <div className="price-inr">{formatINR(summary.finalPayableAmount)}</div>
                </div>
                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="button" className="btn btn-outline" onClick={() => setCheckoutOpen(false)}>
                    Back to Basket
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={busyAction === 'checkout'}
                  >
                    {busyAction === 'checkout' ? 'Placing Order...' : 'Confirm & Place Order'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Generated Order Summary Receipt Modal */}
      {placedOrderSummary && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Order Confirmation Summary">
          <div className="modal-card" style={{ maxWidth: '620px' }}>
            <div style={{ textAlign: 'center', marginBottom: '18px' }}>
              <div
                style={{
                  width: '54px',
                  height: '54px',
                  borderRadius: '50%',
                  background: '#E6F4F0',
                  color: '#087F68',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginBottom: '10px',
                }}
              >
                <Receipt size={26} />
              </div>
              <h2 style={{ fontSize: '1.35rem', fontWeight: 800 }}>Order Placed Successfully!</h2>
              <p style={{ margin: '4px 0 0', fontSize: '0.88rem', color: '#5A706A' }}>
                Order ID: <strong>{placedOrderSummary.id}</strong> ·{' '}
                {formatDateTimeIN(placedOrderSummary.createdAt)}
              </p>
            </div>

            <div
              style={{
                background: '#F7FAF9',
                border: '1px solid #DCE6E3',
                borderRadius: '12px',
                padding: '14px',
                fontSize: '0.86rem',
                marginBottom: '14px',
              }}
            >
              <div>
                <strong>Deliver To:</strong> {placedOrderSummary.patientName} ({placedOrderSummary.patientPhone})
              </div>
              <div style={{ color: '#5A706A', marginTop: '3px' }}>{placedOrderSummary.deliveryAddress}</div>
            </div>

            {placedOrderSummary.pharmacyOrders.map((po) => (
              <div
                key={po.pharmacyId}
                style={{
                  border: '1px solid #DCE6E3',
                  borderRadius: '12px',
                  padding: '12px 14px',
                  marginBottom: '10px',
                }}
              >
                <div style={{ fontWeight: 800, fontSize: '0.92rem', marginBottom: '6px' }}>
                  {po.pharmacyName}
                </div>
                {po.items.map((it, i) => (
                  <div key={i} style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.84rem', padding: '3px 0' }}>
                    <span>
                      {it.name} ({it.dosage}) × {it.quantity}
                    </span>
                    <strong>{formatINR(it.lineTotal)}</strong>
                  </div>
                ))}
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: '#5A706A', marginTop: '6px', paddingTop: '6px', borderTop: '1px dashed #DCE6E3' }}>
                  <span>Delivery Fee</span>
                  <span>{po.deliveryFee === 0 ? 'FREE' : formatINR(po.deliveryFee)}</span>
                </div>
              </div>
            ))}

            <div className="savings-highlight-box">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem' }}>
                <span>Total Savings Achieved</span>
                <strong style={{ color: '#087F68' }}>{formatINR(placedOrderSummary.totalSavings)}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.08rem', fontWeight: 800, marginTop: '6px' }}>
                <span>Final Paid (INR)</span>
                <span style={{ color: '#087F68' }}>{formatINR(placedOrderSummary.finalTotal)}</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '16px' }}>
              <button
                type="button"
                className="btn btn-outline"
                onClick={() => setPlacedOrderSummary(null)}
              >
                Stay in Basket
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => {
                  setPlacedOrderSummary(null);
                  onGoToOrders();
                }}
              >
                View in Order Management
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
