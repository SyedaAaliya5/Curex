export function getTodayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getExpiryInfo(expiryDateStr) {
  if (!expiryDateStr) {
    return { status: 'unknown', daysRemaining: null, isExpired: false, isNearingExpiry: false };
  }
  const today = new Date(`${getTodayISO()}T00:00:00`);
  const expiry = new Date(`${expiryDateStr}T00:00:00`);
  const diffDays = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  const isExpired = diffDays < 0;
  const isNearingExpiry = !isExpired && diffDays <= 90;
  return {
    status: isExpired ? 'expired' : isNearingExpiry ? 'nearing' : 'valid',
    daysRemaining: diffDays,
    isExpired,
    isNearingExpiry,
  };
}

function calcPharmacyDelivery(pharmacy, subtotal) {
  if (!pharmacy || subtotal <= 0) return 0;
  if (pharmacy.freeDeliveryAbove && subtotal >= pharmacy.freeDeliveryAbove) return 0;
  return Number(pharmacy.deliveryCharge || 0);
}

function calculateAssignmentTotals(chosenListings, basketItems, pharmacyMap) {
  const byPharmacy = new Map();
  let itemsSubtotal = 0;

  for (let i = 0; i < basketItems.length; i += 1) {
    const basketItem = basketItems[i];
    const listing = chosenListings[i];
    const lineTotal = Number(listing.price) * Number(basketItem.quantity);
    itemsSubtotal += lineTotal;

    const current = byPharmacy.get(listing.pharmacyId) || {
      pharmacy: pharmacyMap.get(listing.pharmacyId),
      items: [],
      subtotal: 0,
    };
    current.items.push({
      basketItemId: basketItem.id,
      medicineId: listing.id,
      name: listing.name,
      brandName: listing.brandName,
      quantity: basketItem.quantity,
      unitPrice: Number(listing.price),
      lineTotal,
    });
    current.subtotal += lineTotal;
    byPharmacy.set(listing.pharmacyId, current);
  }

  let deliveryTotal = 0;
  const pharmacyBreakdown = [];
  for (const entry of byPharmacy.values()) {
    const deliveryFee = calcPharmacyDelivery(entry.pharmacy, entry.subtotal);
    deliveryTotal += deliveryFee;
    pharmacyBreakdown.push({
      pharmacyId: entry.pharmacy?.id,
      pharmacyName: entry.pharmacy?.name || 'Verified Pharmacy',
      pharmacyLocation: entry.pharmacy?.location || '',
      freeDeliveryAbove: entry.pharmacy?.freeDeliveryAbove || null,
      subtotal: Number(entry.subtotal.toFixed(2)),
      deliveryFee: Number(deliveryFee.toFixed(2)),
      items: entry.items,
    });
  }

  return {
    itemsSubtotal: Number(itemsSubtotal.toFixed(2)),
    deliveryTotal: Number(deliveryTotal.toFixed(2)),
    grandTotal: Number((itemsSubtotal + deliveryTotal).toFixed(2)),
    pharmacyBreakdown,
  };
}

function isExactSameProduct(a, b) {
  return (
    a.name.trim().toLowerCase() === b.name.trim().toLowerCase() &&
    a.dosage.trim().toLowerCase() === b.dosage.trim().toLowerCase() &&
    a.packQuantity.trim().toLowerCase() === b.packQuantity.trim().toLowerCase()
  );
}

function isGenericEquivalent(a, b) {
  return (
    a.genericName.trim().toLowerCase() === b.genericName.trim().toLowerCase() &&
    a.dosage.trim().toLowerCase() === b.dosage.trim().toLowerCase() &&
    !isExactSameProduct(a, b)
  );
}

export function analyzeBasket(db) {
  const pharmacyMap = new Map(db.pharmacies.map((p) => [p.id, p]));
  const medicineMap = new Map(db.medicines.map((m) => [m.id, m]));

  const detailedItems = [];
  const alerts = [];
  const alternativeBrandSuggestions = [];
  const restockAlternatives = [];

  for (const bItem of db.basket) {
    const med = medicineMap.get(bItem.medicineId);
    if (!med) continue;
    const pharmacy = pharmacyMap.get(med.pharmacyId);
    const expiry = getExpiryInfo(med.expiryDate);
    const availableStock = Number(med.stock || 0);
    const hasSufficientStock = availableStock >= bItem.quantity && availableStock > 0;
    const isOrderable = !expiry.isExpired && hasSufficientStock;

    if (expiry.isExpired) {
      alerts.push({
        type: 'expired',
        severity: 'error',
        basketItemId: bItem.id,
        medicineId: med.id,
        medicineName: med.name,
        message: `${med.name} at ${pharmacy?.name || 'selected pharmacy'} expired on ${med.expiryDate} and cannot be ordered.`,
      });
    } else if (availableStock === 0) {
      alerts.push({
        type: 'out_of_stock',
        severity: 'error',
        basketItemId: bItem.id,
        medicineId: med.id,
        medicineName: med.name,
        message: `${med.name} is currently out of stock at ${pharmacy?.name || 'selected pharmacy'}.`,
      });
    } else if (availableStock < bItem.quantity) {
      alerts.push({
        type: 'insufficient_stock',
        severity: 'error',
        basketItemId: bItem.id,
        medicineId: med.id,
        medicineName: med.name,
        message: `Only ${availableStock} pack(s) of ${med.name} left at ${pharmacy?.name || 'selected pharmacy'} (basket has ${bItem.quantity}).`,
      });
    } else if (expiry.isNearingExpiry) {
      alerts.push({
        type: 'nearing_expiry',
        severity: 'warning',
        basketItemId: bItem.id,
        medicineId: med.id,
        medicineName: med.name,
        message: `${med.name} at ${pharmacy?.name || 'selected pharmacy'} expires in ${expiry.daysRemaining} day(s) (${med.expiryDate}).`,
      });
    }

    // Valid exact matches at other verified pharmacies
    const exactCandidates = db.medicines
      .filter((candidate) => {
        const cExp = getExpiryInfo(candidate.expiryDate);
        return (
          isExactSameProduct(med, candidate) &&
          !cExp.isExpired &&
          Number(candidate.stock) >= bItem.quantity
        );
      })
      .sort((a, b) => Number(a.price) - Number(b.price));

    if (!isOrderable && exactCandidates.length > 0) {
      restockAlternatives.push({
        basketItemId: bItem.id,
        medicineName: med.name,
        dosage: med.dosage,
        reason: expiry.isExpired ? 'expired' : availableStock === 0 ? 'out_of_stock' : 'insufficient_stock',
        options: exactCandidates.map((c) => ({
          medicineId: c.id,
          pharmacyId: c.pharmacyId,
          pharmacyName: pharmacyMap.get(c.pharmacyId)?.name || 'Verified Pharmacy',
          pharmacyLocation: pharmacyMap.get(c.pharmacyId)?.location || '',
          distanceKm: pharmacyMap.get(c.pharmacyId)?.distanceKm || null,
          price: Number(c.price),
          stock: Number(c.stock),
          expiryDate: c.expiryDate,
          expiryStatus: getExpiryInfo(c.expiryDate),
        })),
      });
    }

    // Cheaper alternative brands (never auto-replaced!)
    const cheaperBrands = db.medicines
      .filter((candidate) => {
        const cExp = getExpiryInfo(candidate.expiryDate);
        return (
          isGenericEquivalent(med, candidate) &&
          !cExp.isExpired &&
          Number(candidate.stock) >= bItem.quantity &&
          Number(candidate.price) < Number(med.price)
        );
      })
      .sort((a, b) => Number(a.price) - Number(b.price));

    if (cheaperBrands.length > 0) {
      const bestAlt = cheaperBrands[0];
      const altPharmacy = pharmacyMap.get(bestAlt.pharmacyId);
      const unitSaving = Number((Number(med.price) - Number(bestAlt.price)).toFixed(2));
      const totalSaving = Number((unitSaving * bItem.quantity).toFixed(2));
      alternativeBrandSuggestions.push({
        basketItemId: bItem.id,
        currentMedicine: {
          id: med.id,
          name: med.name,
          brandName: med.brandName,
          genericName: med.genericName,
          dosage: med.dosage,
          packQuantity: med.packQuantity,
          price: Number(med.price),
          prescriptionRequired: Boolean(med.prescriptionRequired),
        },
        suggestedMedicine: {
          id: bestAlt.id,
          name: bestAlt.name,
          brandName: bestAlt.brandName,
          genericName: bestAlt.genericName,
          dosage: bestAlt.dosage,
          packQuantity: bestAlt.packQuantity,
          price: Number(bestAlt.price),
          stock: Number(bestAlt.stock),
          expiryDate: bestAlt.expiryDate,
          imageUrl: bestAlt.imageUrl,
          pharmacyId: bestAlt.pharmacyId,
          pharmacyName: altPharmacy?.name || 'Verified Pharmacy',
          pharmacyLocation: altPharmacy?.location || '',
          prescriptionRequired: Boolean(bestAlt.prescriptionRequired),
        },
        quantity: bItem.quantity,
        unitSaving,
        totalSaving,
        requiresConfirmation: true,
      });
    }

    detailedItems.push({
      basketItemId: bItem.id,
      medicineId: med.id,
      quantity: bItem.quantity,
      lineTotal: Number((Number(med.price) * bItem.quantity).toFixed(2)),
      medicine: {
        ...med,
        expiryStatus: expiry,
      },
      pharmacy,
      hasSufficientStock,
      isOrderable,
      cheapestExactOption: exactCandidates[0]
        ? {
            medicineId: exactCandidates[0].id,
            price: Number(exactCandidates[0].price),
            pharmacyId: exactCandidates[0].pharmacyId,
            pharmacyName: pharmacyMap.get(exactCandidates[0].pharmacyId)?.name || '',
          }
        : null,
    });
  }

  // Current totals (even if some items have issues, show accurate math for selected items)
  const currentTotals = calculateAssignmentTotals(
    detailedItems.map((d) => d.medicine),
    detailedItems.map((d) => ({ id: d.basketItemId, quantity: d.quantity })),
    pharmacyMap
  );

  // Exact optimization across valid pharmacies (exact product match only, never expired/unavailable, never auto-swaps brand)
  const candidateLists = detailedItems.map((d) => {
    const validExact = db.medicines.filter((candidate) => {
      const cExp = getExpiryInfo(candidate.expiryDate);
      return (
        isExactSameProduct(d.medicine, candidate) &&
        !cExp.isExpired &&
        Number(candidate.stock) >= d.quantity
      );
    });
    if (validExact.length > 0) {
      return validExact.sort((a, b) => Number(a.price) - Number(b.price)).slice(0, 6);
    }
    return [d.medicine];
  });

  let bestAssignment = detailedItems.map((d) => d.medicine);
  let bestTotals = currentTotals;

  if (detailedItems.length > 0) {
    // Bound search space safely for larger baskets using greedy fallback if combinations > 4000
    const totalCombos = candidateLists.reduce((acc, list) => acc * Math.max(list.length, 1), 1);
    if (totalCombos <= 4000) {
      let currentBestCost = Infinity;
      const working = new Array(detailedItems.length);
      const bMeta = detailedItems.map((d) => ({ id: d.basketItemId, quantity: d.quantity }));

      const search = (idx) => {
        if (idx === detailedItems.length) {
          const totals = calculateAssignmentTotals(working, bMeta, pharmacyMap);
          if (totals.grandTotal < currentBestCost) {
            currentBestCost = totals.grandTotal;
            bestAssignment = [...working];
            bestTotals = totals;
          }
          return;
        }
        for (const cand of candidateLists[idx]) {
          working[idx] = cand;
          search(idx + 1);
        }
      };
      search(0);
    } else {
      bestAssignment = candidateLists.map((list) => list[0]);
      bestTotals = calculateAssignmentTotals(
        bestAssignment,
        detailedItems.map((d) => ({ id: d.basketItemId, quantity: d.quantity })),
        pharmacyMap
      );
    }
  }

  const optimizationSwitches = [];
  for (let i = 0; i < detailedItems.length; i += 1) {
    const cur = detailedItems[i];
    const opt = bestAssignment[i];
    if (opt && opt.id !== cur.medicine.id) {
      const optPharm = pharmacyMap.get(opt.pharmacyId);
      const itemDiff = Number(((Number(cur.medicine.price) - Number(opt.price)) * cur.quantity).toFixed(2));
      optimizationSwitches.push({
        basketItemId: cur.basketItemId,
        medicineName: cur.medicine.name,
        fromMedicineId: cur.medicine.id,
        fromPharmacyName: cur.pharmacy?.name || '',
        fromPrice: Number(cur.medicine.price),
        toMedicineId: opt.id,
        toPharmacyName: optPharm?.name || '',
        toPharmacyLocation: optPharm?.location || '',
        toPrice: Number(opt.price),
        toStock: Number(opt.stock),
        toExpiryDate: opt.expiryDate,
        quantity: cur.quantity,
        itemSaving: itemDiff,
      });
    }
  }

  const totalSavings = Number(Math.max(0, currentTotals.grandTotal - bestTotals.grandTotal).toFixed(2));
  const canApplyOptimization = optimizationSwitches.length > 0;
  const hasBlockingIssues = alerts.some((a) => a.severity === 'error');

  // Monthly expense calculation from delivered/active orders
  const now = new Date();
  const currentMonth = now.getMonth();
  const currentYear = now.getFullYear();
  const monthlySpent = db.orders
    .filter((ord) => {
      const d = new Date(ord.createdAt);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    })
    .reduce((sum, ord) => sum + Number(ord.finalTotal || 0), 0);

  const monthlySavedFromOrders = db.orders
    .filter((ord) => {
      const d = new Date(ord.createdAt);
      return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
    })
    .reduce((sum, ord) => sum + Number(ord.totalSavings || 0), 0);

  return {
    items: detailedItems,
    summary: {
      uniqueMedicinesCount: detailedItems.length,
      totalUnitsCount: detailedItems.reduce((sum, i) => sum + Number(i.quantity), 0),
      originalItemsTotal: currentTotals.itemsSubtotal,
      originalDeliveryTotal: currentTotals.deliveryTotal,
      originalTotal: currentTotals.grandTotal,
      optimizedItemsTotal: bestTotals.itemsSubtotal,
      optimizedDeliveryTotal: bestTotals.deliveryTotal,
      optimizedTotal: bestTotals.grandTotal,
      totalSavings,
      deliveryCharges: currentTotals.deliveryTotal,
      finalPayableAmount: currentTotals.grandTotal,
      currentPharmacyBreakdown: currentTotals.pharmacyBreakdown,
      optimizedPharmacyBreakdown: bestTotals.pharmacyBreakdown,
      canApplyOptimization,
      optimizationSwitches,
      hasBlockingIssues,
      monthlyBudget: Number(db.patientSettings?.monthlyBudget || 3500),
      monthlySpent: Number(monthlySpent.toFixed(2)),
      monthlySavedFromOrders: Number(monthlySavedFromOrders.toFixed(2)),
    },
    alerts,
    restockAlternatives,
    alternativeBrandSuggestions,
  };
}
