import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { api, subscribeToLiveEvents } from './api/client';
import Navbar from './components/Navbar';
import PriceComparisonPage from './components/PriceComparisonPage';
import SmartSavingBasketPage from './components/SmartSavingBasketPage';
import OrderManagementPage from './components/OrderManagementPage';
import PharmacistDashboard from './components/PharmacistDashboard';

export default function App() {
  const [role, setRole] = useState('patient');
  const [patientTab, setPatientTab] = useState('compare');

  const [pharmacies, setPharmacies] = useState([]);
  const [medicines, setMedicines] = useState([]);
  const [basket, setBasket] = useState({ items: [], summary: {}, alerts: [] });
  const [orders, setOrders] = useState([]);
  const [settings, setSettings] = useState({});
  const [loading, setLoading] = useState(true);
  const [liveConnected, setLiveConnected] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((text, type = 'success') => {
    setToast({ text, type });
    setTimeout(() => {
      setToast((prev) => (prev?.text === text ? null : prev));
    }, 3400);
  }, []);

  const refreshAll = useCallback(async () => {
    const [phList, medList, bskData, ordList, cfg] = await Promise.all([
      api.getPharmacies(),
      api.getMedicines(),
      api.getBasket(),
      api.getOrders(),
      api.getSettings(),
    ]);
    setPharmacies(phList);
    setMedicines(medList);
    setBasket(bskData);
    setOrders(ordList);
    setSettings(cfg);
  }, []);

  useEffect(() => {
    let mounted = true;
    refreshAll()
      .catch((err) => showToast(err.message, 'error'))
      .finally(() => {
        if (mounted) setLoading(false);
      });

    const unsubscribe = subscribeToLiveEvents((eventName) => {
      if (eventName === 'connected') {
        setLiveConnected(true);
        return;
      }
      refreshAll().catch(() => {});
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [refreshAll, showToast]);

  async function handleAddToBasket(medicineId) {
    setBusyId(medicineId);
    try {
      const updatedBasket = await api.addToBasket(medicineId, 1);
      setBasket(updatedBasket);
      showToast('Added medicine to Smart Saving Basket');
    } catch (err) {
      showToast(err.message, 'error');
    } finally {
      setBusyId(null);
    }
  }

  async function handleUpdateQty(basketItemId, quantity) {
    try {
      const updatedBasket = await api.updateBasketItem(basketItemId, { quantity });
      setBasket(updatedBasket);
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleSwitchMedicine(basketItemId, medicineId) {
    try {
      const updatedBasket = await api.updateBasketItem(basketItemId, { medicineId });
      setBasket(updatedBasket);
      showToast('Updated medicine pharmacy/brand selection');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleRemoveItem(basketItemId) {
    try {
      const updatedBasket = await api.removeFromBasket(basketItemId);
      setBasket(updatedBasket);
      showToast('Removed medicine from basket');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleApplyOptimization() {
    try {
      const updatedBasket = await api.applyOptimization();
      setBasket(updatedBasket);
      showToast('Smart pharmacy optimization applied!');
    } catch (err) {
      showToast(err.message, 'error');
    }
  }

  async function handleUpdateSettings(payload) {
    const updated = await api.updateSettings(payload);
    setSettings(updated);
    await refreshAll();
    showToast('Patient preferences updated');
  }

  async function handlePlaceOrder(payload) {
    const order = await api.placeOrder(payload);
    await refreshAll();
    showToast(`Order ${order.id} placed successfully!`);
    return order;
  }

  async function handleCreateMedicine(payload) {
    await api.createMedicine(payload);
    await refreshAll();
    showToast('New medicine published to Patient Dashboard');
  }

  async function handleUpdateMedicine(id, payload) {
    await api.updateMedicine(id, payload);
    await refreshAll();
    showToast('Inventory updated — Patient Dashboard synced');
  }

  async function handleDeleteMedicine(id) {
    await api.deleteMedicine(id);
    await refreshAll();
    showToast('Medicine listing removed');
  }

  async function handleUpdatePharmacy(id, payload) {
    await api.updatePharmacy(id, payload);
    await refreshAll();
    showToast('Pharmacy delivery settings updated');
  }

  async function handleUpdateOrderStatus(orderId, status) {
    await api.updateOrderStatus(orderId, status);
    await refreshAll();
    showToast(`Order ${orderId} marked as ${status}`);
  }

  return (
    <div className="app-shell">
      <Navbar
        role={role}
        onRoleChange={setRole}
        patientTab={patientTab}
        onPatientTabChange={setPatientTab}
        basketCount={basket?.summary?.totalUnitsCount || 0}
        potentialSavings={basket?.summary?.totalSavings || 0}
        ordersCount={orders.length}
        liveConnected={liveConnected}
      />

      <main className="main-container">
        {loading ? (
          <div className="card" style={{ padding: '48px', textAlign: 'center', color: '#5A706A' }}>
            Loading live Curex pharmacy network...
          </div>
        ) : role === 'patient' ? (
          <>
            {patientTab === 'compare' && (
              <PriceComparisonPage
                medicines={medicines}
                basket={basket}
                onAddToBasket={handleAddToBasket}
                onOpenBasket={() => setPatientTab('basket')}
                busyId={busyId}
              />
            )}

            {patientTab === 'basket' && (
              <SmartSavingBasketPage
                basket={basket}
                settings={settings}
                onUpdateQty={handleUpdateQty}
                onSwitchMedicine={handleSwitchMedicine}
                onRemoveItem={handleRemoveItem}
                onApplyOptimization={handleApplyOptimization}
                onUpdateSettings={handleUpdateSettings}
                onPlaceOrder={handlePlaceOrder}
                onGoToCompare={() => setPatientTab('compare')}
                onGoToOrders={() => setPatientTab('orders')}
              />
            )}

            {patientTab === 'orders' && (
              <OrderManagementPage
                orders={orders}
                onGoToCompare={() => setPatientTab('compare')}
              />
            )}
          </>
        ) : (
          <PharmacistDashboard
            pharmacies={pharmacies}
            medicines={medicines}
            orders={orders}
            onCreateMedicine={handleCreateMedicine}
            onUpdateMedicine={handleUpdateMedicine}
            onDeleteMedicine={handleDeleteMedicine}
            onUpdatePharmacy={handleUpdatePharmacy}
            onUpdateOrderStatus={handleUpdateOrderStatus}
          />
        )}
      </main>

      {toast && (
        <div
          className="toast-banner"
          role="status"
          style={{
            background: toast.type === 'error' ? '#9C2D1B' : '#263B36',
          }}
        >
          {toast.type === 'error' ? <AlertCircle size={18} /> : <CheckCircle2 size={18} color="#20B69B" />}
          <span>{toast.text}</span>
        </div>
      )}
    </div>
  );
}
