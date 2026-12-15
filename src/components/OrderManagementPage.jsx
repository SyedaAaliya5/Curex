import React from 'react';
import { ClipboardList, CheckCircle2, Truck, PackageCheck, MapPin } from 'lucide-react';
import { formatINR, formatDateTimeIN, formatDateIN } from '../utils/formatters';

const ORDER_STEPS = ['Confirmed', 'Packed', 'Out for Delivery', 'Delivered'];

export default function OrderManagementPage({ orders, onGoToCompare }) {
  const totalOrdersSpend = orders.reduce((s, o) => s + Number(o.finalTotal || 0), 0);
  const totalOrdersSavings = orders.reduce((s, o) => s + Number(o.totalSavings || 0), 0);

  return (
    <div>
      <section className="teal-header-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800 }}>Order Management</h1>
            <p className="teal-header-sub">
              Track your medicine orders placed from Smart Saving Basket, pharmacy fulfillment status, and
              cumulative INR savings.
            </p>
          </div>
          <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap' }}>
            <div style={{ background: 'rgba(255,255,255,0.16)', padding: '10px 16px', borderRadius: '12px' }}>
              <div style={{ fontSize: '0.76rem', opacity: 0.9 }}>Total Ordered</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{formatINR(totalOrdersSpend)}</div>
            </div>
            <div style={{ background: 'rgba(255,255,255,0.16)', padding: '10px 16px', borderRadius: '12px' }}>
              <div style={{ fontSize: '0.76rem', opacity: 0.9 }}>Total Saved</div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800 }}>{formatINR(totalOrdersSavings)}</div>
            </div>
          </div>
        </div>
      </section>

      {orders.length === 0 ? (
        <div className="card" style={{ padding: '44px 24px', textAlign: 'center' }}>
          <ClipboardList size={40} color="#20B69B" style={{ marginBottom: '10px' }} />
          <h2 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>No medicine orders yet</h2>
          <p style={{ color: '#5A706A', marginBottom: '16px' }}>
            Add medicines from Price Comparison and checkout through Smart Saving Basket to see your orders here.
          </p>
          <button type="button" className="btn btn-primary" onClick={onGoToCompare}>
            Browse Medicines
          </button>
        </div>
      ) : (
        <div style={{ display: 'grid', gap: '18px' }}>
          {orders.map((order) => {
            const currentIdx = ORDER_STEPS.indexOf(order.status);
            return (
              <article key={order.id} className="card" style={{ padding: '20px' }}>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'flex-start',
                    gap: '14px',
                    flexWrap: 'wrap',
                    paddingBottom: '14px',
                    borderBottom: '1px solid #eef3f1',
                  }}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                      <h2 style={{ fontSize: '1.15rem', fontWeight: 800 }}>{order.id}</h2>
                      <span className="badge badge-emerald">
                        <CheckCircle2 size={12} /> {order.status}
                      </span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#5A706A', marginTop: '4px' }}>
                      Placed on {formatDateTimeIN(order.createdAt)} · {order.patientName} ({order.patientPhone})
                    </div>
                    <div style={{ fontSize: '0.82rem', color: '#5A706A', marginTop: '3px', display: 'flex', alignItems: 'center', gap: '5px' }}>
                      <MapPin size={13} color="#087F68" /> {order.deliveryAddress}
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <div className="price-inr" style={{ fontSize: '1.35rem' }}>
                      {formatINR(order.finalTotal)}
                    </div>
                    {Number(order.totalSavings) > 0 && (
                      <div className="badge badge-emerald-soft" style={{ marginTop: '4px' }}>
                        Saved {formatINR(order.totalSavings)}
                      </div>
                    )}
                  </div>
                </div>

                {/* Progress Steps */}
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4, 1fr)',
                    gap: '8px',
                    margin: '16px 0',
                  }}
                >
                  {ORDER_STEPS.map((step, idx) => {
                    const reached = idx <= currentIdx;
                    return (
                      <div
                        key={step}
                        style={{
                          padding: '8px 10px',
                          borderRadius: '10px',
                          background: reached ? '#E6F4F0' : '#F6F8F7',
                          border: `1px solid ${reached ? '#087F68' : '#DCE6E3'}`,
                          color: reached ? '#087F68' : '#5A706A',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          textAlign: 'center',
                        }}
                      >
                        {step}
                      </div>
                    );
                  })}
                </div>

                {/* Pharmacy Fulfillment Breakdown */}
                <div style={{ display: 'grid', gap: '12px' }}>
                  {(order.pharmacyOrders || []).map((po) => (
                    <div
                      key={po.pharmacyId}
                      style={{
                        background: '#F9FCFB',
                        border: '1px solid #DCE6E3',
                        borderRadius: '12px',
                        padding: '12px 14px',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap', gap: '8px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '7px', fontWeight: 700, fontSize: '0.92rem' }}>
                          <PackageCheck size={16} color="#087F68" />
                          {po.pharmacyName}
                        </div>
                        <span style={{ fontSize: '0.8rem', color: '#5A706A', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <Truck size={14} /> Delivery: {po.deliveryFee === 0 ? 'FREE' : formatINR(po.deliveryFee)}
                        </span>
                      </div>

                      {po.items.map((it, idx) => (
                        <div
                          key={idx}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: '10px',
                            padding: '6px 0',
                            borderTop: '1px dashed #DCE6E3',
                            fontSize: '0.84rem',
                          }}
                        >
                          <div>
                            <strong>{it.name}</strong> ({it.brandName}) · {it.dosage} · Qty: {it.quantity}
                            {it.expiryDate && (
                              <span style={{ color: '#5A706A', marginLeft: '8px' }}>
                                Exp: {formatDateIN(it.expiryDate)}
                              </span>
                            )}
                          </div>
                          <strong>{formatINR(it.lineTotal)}</strong>
                        </div>
                      ))}
                    </div>
                  ))}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
