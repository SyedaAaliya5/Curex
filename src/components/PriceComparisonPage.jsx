import React, { useMemo, useState } from 'react';
import {
  Search,
  MapPin,
  CalendarClock,
  ShieldCheck,
  AlertTriangle,
  Ban,
  ShoppingBasket,
  ArrowUpDown,
  Columns3,
  CheckCircle2,
  X,
  Tag,
  PackageCheck,
} from 'lucide-react';
import { formatINR, formatDateIN } from '../utils/formatters';

const CATEGORIES = ['All', 'Tablets', 'Capsules', 'Syrups', 'Inhalers', 'Supplements', 'Eye Drops'];
const QUICK_SEARCHES = [
  'Paracetamol 650',
  'Azithromycin',
  'Atorvastatin',
  'Metformin',
  'Omeprazole',
  'Ascoril',
  'Inhaler',
  'Refresh Tears',
];

export default function PriceComparisonPage({
  medicines,
  basket,
  onAddToBasket,
  onOpenBasket,
  busyId,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [hideExpired, setHideExpired] = useState(false);
  const [sortBy, setSortBy] = useState('price_asc');
  const [brandFilterByGroup, setBrandFilterByGroup] = useState({});
  const [compareModalGroup, setCompareModalGroup] = useState(null);

  const basketQtyMap = useMemo(() => {
    const map = new Map();
    for (const item of basket?.items || []) {
      map.set(item.medicineId, item.quantity);
    }
    return map;
  }, [basket]);

  const filteredMedicines = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return medicines.filter((m) => {
      if (selectedCategory !== 'All' && m.category !== selectedCategory) return false;
      if (inStockOnly && Number(m.stock) <= 0) return false;
      if (hideExpired && m.expiryStatus?.isExpired) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.genericName.toLowerCase().includes(q) ||
        m.brandName.toLowerCase().includes(q) ||
        m.dosage.toLowerCase().includes(q) ||
        (m.pharmacy?.name || '').toLowerCase().includes(q) ||
        (m.pharmacy?.location || '').toLowerCase().includes(q)
      );
    });
  }, [medicines, searchQuery, selectedCategory, inStockOnly, hideExpired]);

  // Group by Generic Molecule + Dosage so patients can compare BOTH different pharmacists AND different brands of the same medicine
  const medicineGroups = useMemo(() => {
    const groupMap = new Map();
    for (const med of filteredMedicines) {
      const key = `${med.genericName.trim().toLowerCase()}__${med.dosage.trim().toLowerCase()}`;
      if (!groupMap.has(key)) {
        groupMap.set(key, {
          key,
          genericName: med.genericName,
          dosage: med.dosage,
          category: med.category,
          offers: [],
        });
      }
      groupMap.get(key).offers.push(med);
    }

    const groups = Array.from(groupMap.values()).map((group) => {
      const brandNames = Array.from(new Set(group.offers.map((o) => o.name)));
      const selectedBrand = brandFilterByGroup[group.key] || 'ALL';
      const visibleOffers =
        selectedBrand === 'ALL'
          ? [...group.offers]
          : group.offers.filter((o) => o.name === selectedBrand);

      // Sort visible offers
      visibleOffers.sort((a, b) => {
        if (sortBy === 'distance_asc') {
          return Number(a.pharmacy?.distanceKm ?? 999) - Number(b.pharmacy?.distanceKm ?? 999);
        }
        if (sortBy === 'expiry_asc') {
          return new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime();
        }
        // Default: lowest price first (push expired/out of stock to end only if tied, or keep pure price order with clear badges)
        return Number(a.price) - Number(b.price);
      });

      const validOffers = visibleOffers.filter(
        (o) => !o.expiryStatus?.isExpired && Number(o.stock) > 0
      );
      const lowestValidPrice =
        validOffers.length > 0 ? Math.min(...validOffers.map((o) => Number(o.price))) : null;
      const highestValidPrice =
        validOffers.length > 0 ? Math.max(...validOffers.map((o) => Number(o.price))) : null;
      const maxGroupSavings =
        lowestValidPrice !== null && highestValidPrice !== null
          ? Number((highestValidPrice - lowestValidPrice).toFixed(2))
          : 0;

      return {
        ...group,
        brandNames,
        selectedBrand,
        visibleOffers,
        lowestValidPrice,
        highestValidPrice,
        maxGroupSavings,
      };
    });

    // Sort groups by relevance / lowest available price
    groups.sort((a, b) => (a.lowestValidPrice ?? Infinity) - (b.lowestValidPrice ?? Infinity));
    return groups;
  }, [filteredMedicines, sortBy, brandFilterByGroup]);

  return (
    <div>
      {/* Teal Gradient Header & Search */}
      <section className="teal-header-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', gap: '16px', flexWrap: 'wrap' }}>
          <div>
            <h1 style={{ fontSize: '1.65rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
              Medicine Price Comparison
            </h1>
            <p className="teal-header-sub">
              Search any medicine to compare live prices in Indian Rupees (₹), stock availability,
              pharmacy distance, and actual expiry dates across verified pharmacies &amp; brands.
            </p>
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
            <button
              type="button"
              className="btn"
              style={{ background: '#FFFFFF', color: '#087F68' }}
              onClick={onOpenBasket}
            >
              <ShoppingBasket size={17} />
              Smart Basket ({basket?.summary?.totalUnitsCount || 0})
            </button>
          </div>
        </div>

        <div className="search-bar-wrap">
          <div className="search-input-box">
            <Search size={19} color="#087F68" />
            <input
              type="text"
              aria-label="Search medicines, generic salts, brands, or pharmacies"
              placeholder="Search by medicine (e.g. Dolo 650), generic salt (Paracetamol), brand, or pharmacy..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  color: '#5A706A',
                  display: 'flex',
                }}
              >
                <X size={16} />
              </button>
            )}
          </div>
        </div>

        <div className="quick-chips">
          <span style={{ fontSize: '0.78rem', opacity: 0.9, fontWeight: 600 }}>Popular:</span>
          {QUICK_SEARCHES.map((term) => (
            <button
              key={term}
              type="button"
              className="quick-chip"
              onClick={() => setSearchQuery(term)}
            >
              {term}
            </button>
          ))}
        </div>
      </section>

      {/* Filter & Sort Toolbar */}
      <div className="filter-toolbar">
        <div className="pill-group" role="group" aria-label="Filter by medicine form">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              className={`filter-pill ${selectedCategory === cat ? 'active' : ''}`}
              onClick={() => setSelectedCategory(cat)}
            >
              {cat}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flexWrap: 'wrap' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
            />
            In Stock Only
          </label>

          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={hideExpired}
              onChange={(e) => setHideExpired(e.target.checked)}
            />
            Hide Expired
          </label>

          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '7px' }}>
            <ArrowUpDown size={15} color="#087F68" />
            <select
              className="sort-select"
              aria-label="Sort comparison offers"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
            >
              <option value="price_asc">Sort: Lowest Price (₹)</option>
              <option value="distance_asc">Sort: Nearest Pharmacy</option>
              <option value="expiry_asc">Sort: Earliest Expiry</option>
            </select>
          </div>
        </div>
      </div>

      {/* Results */}
      {medicineGroups.length === 0 ? (
        <div className="card" style={{ padding: '44px 24px', textAlign: 'center' }}>
          <h3 style={{ fontSize: '1.15rem', marginBottom: '8px' }}>
            No matching medicines found
          </h3>
          <p style={{ color: '#5A706A', margin: '0 0 16px' }}>
            Try clearing your filters or searching by generic name (e.g., Paracetamol, Atorvastatin, Metformin).
          </p>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setSearchQuery('');
              setSelectedCategory('All');
              setInStockOnly(false);
              setHideExpired(false);
            }}
          >
            Reset All Filters
          </button>
        </div>
      ) : (
        medicineGroups.map((group) => (
          <section key={group.key} className="comparison-group">
            <div className="group-header">
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                  <h2 style={{ fontSize: '1.22rem', fontWeight: 800 }}>
                    {group.genericName} · {group.dosage}
                  </h2>
                  <span className="badge badge-teal">{group.category}</span>
                  <span className="badge badge-neutral">
                    {group.visibleOffers.length} pharmacy listing{group.visibleOffers.length === 1 ? '' : 's'}
                  </span>
                  {group.maxGroupSavings > 0 && (
                    <span className="badge badge-emerald-soft">
                      <Tag size={12} />
                      Save up to {formatINR(group.maxGroupSavings)} by comparing
                    </span>
                  )}
                </div>

                {/* Multi-brand comparison tabs within the same medicine composition */}
                {group.brandNames.length > 1 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginTop: '12px' }}>
                    <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#5A706A' }}>
                      Compare Brands:
                    </span>
                    <button
                      type="button"
                      className={`filter-pill ${group.selectedBrand === 'ALL' ? 'active' : ''}`}
                      onClick={() =>
                        setBrandFilterByGroup((prev) => ({ ...prev, [group.key]: 'ALL' }))
                      }
                    >
                      All Brands ({group.offers.length})
                    </button>
                    {group.brandNames.map((bName) => (
                      <button
                        key={bName}
                        type="button"
                        className={`filter-pill ${group.selectedBrand === bName ? 'active' : ''}`}
                        onClick={() =>
                          setBrandFilterByGroup((prev) => ({ ...prev, [group.key]: bName }))
                        }
                      >
                        {bName}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {group.visibleOffers.length > 1 && (
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => setCompareModalGroup(group)}
                >
                  <Columns3 size={15} />
                  Side-by-Side Table
                </button>
              )}
            </div>

            <div className="offer-grid">
              {group.visibleOffers.map((offer) => {
                const isExpired = Boolean(offer.expiryStatus?.isExpired);
                const isNearing = Boolean(offer.expiryStatus?.isNearingExpiry);
                const outOfStock = Number(offer.stock) <= 0;
                const isLowest =
                  !isExpired &&
                  !outOfStock &&
                  group.lowestValidPrice !== null &&
                  Number(offer.price) === group.lowestValidPrice;
                const savingsVsHighest =
                  !isExpired &&
                  !outOfStock &&
                  group.highestValidPrice !== null &&
                  group.highestValidPrice > Number(offer.price)
                    ? Number((group.highestValidPrice - Number(offer.price)).toFixed(2))
                    : 0;
                const savingsPct =
                  savingsVsHighest > 0 && group.highestValidPrice
                    ? Math.round((savingsVsHighest / group.highestValidPrice) * 100)
                    : 0;
                const inBasketQty = basketQtyMap.get(offer.id) || 0;
                const cannotOrder = isExpired || outOfStock || inBasketQty >= Number(offer.stock);

                return (
                  <article
                    key={offer.id}
                    className={`offer-card ${isLowest ? 'lowest-price' : ''} ${
                      isExpired ? 'expired-card' : ''
                    }`}
                  >
                    <div>
                      {/* Top badges */}
                      <div
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: '6px',
                          flexWrap: 'wrap',
                          marginBottom: '10px',
                        }}
                      >
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          {isLowest && (
                            <span className="badge badge-emerald">
                              <CheckCircle2 size={12} /> Lowest Price
                            </span>
                          )}
                          <span className="badge badge-neutral">
                            {offer.prescriptionRequired ? 'Rx Required' : 'OTC'}
                          </span>
                        </div>

                        {isExpired ? (
                          <span className="badge badge-coral">
                            <Ban size={12} /> EXPIRED
                          </span>
                        ) : isNearing ? (
                          <span className="badge badge-coral-soft">
                            <AlertTriangle size={12} /> Expiring Soon ({offer.expiryStatus.daysRemaining}d)
                          </span>
                        ) : null}
                      </div>

                      {/* Realistic Product Photography */}
                      <div className="med-photo-wrap">
                        <img src={offer.imageUrl} alt={`${offer.name} (${offer.dosage}) product`} />
                      </div>

                      {/* Title & Brand */}
                      <div style={{ marginTop: '12px' }}>
                        <h3 style={{ fontSize: '1.05rem', fontWeight: 800, lineHeight: 1.3 }}>
                          {offer.name}
                        </h3>
                        <div style={{ fontSize: '0.82rem', color: '#5A706A', marginTop: '3px' }}>
                          Brand: <strong style={{ color: '#263B36' }}>{offer.brandName}</strong>
                        </div>
                        <div style={{ fontSize: '0.82rem', color: '#5A706A', marginTop: '2px' }}>
                          {offer.dosage} · {offer.packQuantity}
                        </div>
                      </div>

                      {/* INR Price + Potential Savings */}
                      <div style={{ marginTop: '12px', display: 'flex', alignItems: 'baseline', flexWrap: 'wrap', gap: '6px' }}>
                        <span className="price-inr">{formatINR(offer.price)}</span>
                        {offer.mrp > offer.price && (
                          <span className="mrp-strike">{formatINR(offer.mrp)}</span>
                        )}
                      </div>

                      {savingsVsHighest > 0 && (
                        <div
                          style={{
                            marginTop: '6px',
                            fontSize: '0.79rem',
                            fontWeight: 700,
                            color: '#087F68',
                            background: '#E6F4F0',
                            padding: '5px 9px',
                            borderRadius: '8px',
                            display: 'inline-block',
                          }}
                        >
                          Save {formatINR(savingsVsHighest)} ({savingsPct}% cheaper vs highest)
                        </div>
                      )}

                      {/* Pharmacy, Location, Stock, Expiry */}
                      <div className="meta-rows" style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #eef3f1' }}>
                        <div className="meta-row">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <ShieldCheck size={14} color="#087F68" /> Pharmacy
                          </span>
                          <strong style={{ textAlign: 'right' }}>{offer.pharmacy?.name}</strong>
                        </div>

                        <div className="meta-row">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <MapPin size={14} color="#20B69B" /> Location
                          </span>
                          <span style={{ textAlign: 'right', color: '#263B36', fontWeight: 500 }}>
                            {offer.pharmacy?.location} ({offer.pharmacy?.distanceKm} km)
                          </span>
                        </div>

                        <div className="meta-row">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <PackageCheck size={14} color={outOfStock ? '#D9533D' : '#087F68'} /> Stock
                          </span>
                          <strong style={{ color: outOfStock ? '#D9533D' : Number(offer.stock) <= 10 ? '#D9533D' : '#087F68' }}>
                            {outOfStock ? 'Out of Stock' : `${offer.stock} packs available`}
                          </strong>
                        </div>

                        <div className="meta-row">
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                            <CalendarClock size={14} color={isExpired || isNearing ? '#D9533D' : '#5A706A'} /> Expiry Date
                          </span>
                          <strong style={{ color: isExpired || isNearing ? '#D9533D' : '#263B36' }}>
                            {formatDateIN(offer.expiryDate)}
                          </strong>
                        </div>
                      </div>
                    </div>

                    {/* Action Area */}
                    <div style={{ marginTop: '4px' }}>
                      {isExpired ? (
                        <button type="button" className="btn btn-coral" style={{ width: '100%' }} disabled>
                          <Ban size={15} /> Expired — Ordering Blocked
                        </button>
                      ) : outOfStock ? (
                        <button type="button" className="btn btn-outline" style={{ width: '100%' }} disabled>
                          Out of Stock at Pharmacy
                        </button>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '7px' }}>
                          <button
                            type="button"
                            className="btn btn-primary"
                            style={{ width: '100%' }}
                            disabled={cannotOrder || busyId === offer.id}
                            onClick={() => onAddToBasket(offer.id)}
                          >
                            <ShoppingBasket size={16} />
                            {busyId === offer.id
                              ? 'Adding...'
                              : inBasketQty > 0
                              ? `Add Another (${inBasketQty} in Basket)`
                              : 'Add to Basket'}
                          </button>
                          {inBasketQty > 0 && (
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              style={{ width: '100%' }}
                              onClick={onOpenBasket}
                            >
                              View in Smart Saving Basket
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))
      )}

      {/* Side-by-Side Comparison Matrix Modal */}
      {compareModalGroup && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="Side by side medicine comparison">
          <div className="modal-card" style={{ maxWidth: '960px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
              <div>
                <h2 style={{ fontSize: '1.25rem', fontWeight: 800 }}>
                  Side-by-Side Comparison: {compareModalGroup.genericName} ({compareModalGroup.dosage})
                </h2>
                <p style={{ margin: '4px 0 0', fontSize: '0.86rem', color: '#5A706A' }}>
                  Compare pharmacies, brands, INR prices, stock, distance, and expiry dates side by side.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => setCompareModalGroup(null)}
              >
                <X size={16} /> Close
              </button>
            </div>

            <div className="inventory-table-wrap">
              <table className="inventory-table">
                <thead>
                  <tr>
                    <th>Medicine &amp; Photo</th>
                    <th>Brand</th>
                    <th>Dosage &amp; Pack</th>
                    <th>Pharmacy &amp; Location</th>
                    <th>Price (₹)</th>
                    <th>Stock</th>
                    <th>Expiry Date</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {compareModalGroup.visibleOffers.map((offer) => {
                    const isExpired = Boolean(offer.expiryStatus?.isExpired);
                    const isNearing = Boolean(offer.expiryStatus?.isNearingExpiry);
                    const outOfStock = Number(offer.stock) <= 0;
                    const isLowest =
                      !isExpired &&
                      !outOfStock &&
                      compareModalGroup.lowestValidPrice === Number(offer.price);

                    return (
                      <tr key={offer.id} style={{ background: isLowest ? '#F4FBF8' : undefined }}>
                        <td>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: '180px' }}>
                            <img
                              src={offer.imageUrl}
                              alt={offer.name}
                              style={{ width: '48px', height: '48px', objectFit: 'contain', borderRadius: '8px', border: '1px solid #eef3f1' }}
                            />
                            <div>
                              <div style={{ fontWeight: 700 }}>{offer.name}</div>
                              {isLowest && <span className="badge badge-emerald">Lowest Price</span>}
                            </div>
                          </div>
                        </td>
                        <td>{offer.brandName}</td>
                        <td>
                          <div>{offer.dosage}</div>
                          <div style={{ fontSize: '0.78rem', color: '#5A706A' }}>{offer.packQuantity}</div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{offer.pharmacy?.name}</div>
                          <div style={{ fontSize: '0.78rem', color: '#5A706A' }}>
                            {offer.pharmacy?.location} ({offer.pharmacy?.distanceKm} km)
                          </div>
                        </td>
                        <td>
                          <strong style={{ color: '#087F68', fontSize: '1rem' }}>{formatINR(offer.price)}</strong>
                        </td>
                        <td>
                          <strong style={{ color: outOfStock ? '#D9533D' : '#087F68' }}>
                            {outOfStock ? 'Out of Stock' : `${offer.stock} packs`}
                          </strong>
                        </td>
                        <td>
                          <span style={{ color: isExpired || isNearing ? '#D9533D' : '#263B36', fontWeight: 600 }}>
                            {formatDateIN(offer.expiryDate)}
                          </span>
                          {isExpired && <div className="badge badge-coral">Expired</div>}
                          {!isExpired && isNearing && (
                            <div className="badge badge-coral-soft">Nearing Expiry</div>
                          )}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
                            disabled={isExpired || outOfStock || busyId === offer.id}
                            onClick={() => onAddToBasket(offer.id)}
                          >
                            {isExpired ? 'Expired' : outOfStock ? 'Unavailable' : 'Add to Basket'}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
