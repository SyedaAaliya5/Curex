import React from 'react';
import {
  Activity,
  ShoppingBasket,
  ClipboardList,
  Search,
  Building2,
  UserCheck,
  Sparkles,
} from 'lucide-react';
import { formatINR } from '../utils/formatters';

export default function Navbar({
  role,
  onRoleChange,
  patientTab,
  onPatientTabChange,
  basketCount,
  potentialSavings,
  ordersCount,
  liveConnected,
}) {
  return (
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand-lockup">
          <div className="brand-icon" aria-hidden="true">
            <Activity size={22} strokeWidth={2.4} />
          </div>
          <div>
            <div className="brand-title">Curex</div>
            <div className="brand-sub">Verified Indian Pharmacy Network · Live INR Pricing</div>
          </div>
        </div>

        <div className="topbar-controls">
          <div className="live-pill" title="Real-time synchronization with Pharmacist Dashboard">
            <span className="live-dot" />
            {liveConnected ? 'Live Pharmacist Sync Active' : 'Connecting Live Sync...'}
          </div>

          <div className="role-switch" role="tablist" aria-label="Dashboard role switcher">
            <button
              type="button"
              className={`role-btn ${role === 'patient' ? 'active' : ''}`}
              onClick={() => onRoleChange('patient')}
            >
              <UserCheck size={16} />
              Patient Dashboard
            </button>
            <button
              type="button"
              className={`role-btn ${role === 'pharmacist' ? 'active' : ''}`}
              onClick={() => onRoleChange('pharmacist')}
            >
              <Building2 size={16} />
              Pharmacist Dashboard
            </button>
          </div>
        </div>
      </div>

      {role === 'patient' && (
        <div className="subnav-bar">
          <div className="subnav-inner">
            <nav className="subnav-tabs" aria-label="Patient dashboard sections">
              <button
                type="button"
                className={`subnav-tab ${patientTab === 'compare' ? 'active' : ''}`}
                onClick={() => onPatientTabChange('compare')}
              >
                <Search size={16} />
                Medicine Price Comparison
              </button>

              <button
                type="button"
                className={`subnav-tab ${patientTab === 'basket' ? 'active' : ''}`}
                onClick={() => onPatientTabChange('basket')}
              >
                <ShoppingBasket size={16} />
                Smart Saving Basket
                <span className="tab-badge">{basketCount}</span>
              </button>

              <button
                type="button"
                className={`subnav-tab ${patientTab === 'orders' ? 'active' : ''}`}
                onClick={() => onPatientTabChange('orders')}
              >
                <ClipboardList size={16} />
                Order Management
                {ordersCount > 0 && <span className="tab-badge">{ordersCount}</span>}
              </button>
            </nav>

            {potentialSavings > 0 && (
              <button
                type="button"
                className="savings-chip"
                onClick={() => onPatientTabChange('basket')}
                style={{ cursor: 'pointer' }}
              >
                <Sparkles size={14} />
                Save {formatINR(potentialSavings)} in Smart Basket
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
