import express from 'express';
import cors from 'cors';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createInitialDatabase } from './seed.js';
import { analyzeBasket, getExpiryInfo } from './optimizer.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'db.json');
const DIST_DIR = path.join(ROOT_DIR, 'dist');

const app = express();
app.use(cors());
app.use(express.json({ limit: '2mb' }));

// SSE clients for live Pharmacist -> Patient Dashboard updates
const sseClients = new Set();

function loadDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
  try {
    const raw = fs.readFileSync(DB_PATH, 'utf8');
    return JSON.parse(raw);
  } catch {
    const initial = createInitialDatabase();
    fs.writeFileSync(DB_PATH, JSON.stringify(initial, null, 2), 'utf8');
    return initial;
  }
}

function saveDb(db) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_PATH, JSON.stringify(db, null, 2), 'utf8');
}

function broadcastUpdate(eventType, payload = {}) {
  const message = `event: ${eventType}\ndata: ${JSON.stringify({ ...payload, timestamp: Date.now() })}\n\n`;
  for (const res of sseClients) {
    try {
      res.write(message);
    } catch {
      sseClients.delete(res);
    }
  }
}

// SSE stream
app.get('/api/events', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();
  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);
  sseClients.add(res);

  const keepAlive = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(keepAlive);
      sseClients.delete(res);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(keepAlive);
    sseClients.delete(res);
  });
});

// Pharmacies
app.get('/api/pharmacies', (req, res) => {
  const db = loadDb();
  res.json(db.pharmacies);
});

app.patch('/api/pharmacies/:id', (req, res) => {
  const db = loadDb();
  const idx = db.pharmacies.findIndex((p) => p.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Pharmacy not found' });

  const updates = req.body || {};
  db.pharmacies[idx] = {
    ...db.pharmacies[idx],
    name: updates.name ?? db.pharmacies[idx].name,
    location: updates.location ?? db.pharmacies[idx].location,
    distanceKm: updates.distanceKm !== undefined ? Number(updates.distanceKm) : db.pharmacies[idx].distanceKm,
    deliveryCharge:
      updates.deliveryCharge !== undefined ? Number(updates.deliveryCharge) : db.pharmacies[idx].deliveryCharge,
    freeDeliveryAbove:
      updates.freeDeliveryAbove !== undefined
        ? Number(updates.freeDeliveryAbove)
        : db.pharmacies[idx].freeDeliveryAbove,
    estimatedDelivery: updates.estimatedDelivery ?? db.pharmacies[idx].estimatedDelivery,
  };

  saveDb(db);
  broadcastUpdate('inventory_updated', { pharmacyId: req.params.id });
  res.json(db.pharmacies[idx]);
});

// Medicines (Pharmacist Inventory + Patient Catalog)
app.get('/api/medicines', (req, res) => {
  const db = loadDb();
  const pharmacyMap = new Map(db.pharmacies.map((p) => [p.id, p]));
  const enriched = db.medicines.map((m) => ({
    ...m,
    pharmacy: pharmacyMap.get(m.pharmacyId) || null,
    expiryStatus: getExpiryInfo(m.expiryDate),
  }));
  res.json(enriched);
});

app.post('/api/medicines', (req, res) => {
  const db = loadDb();
  const body = req.body || {};
  const required = ['pharmacyId', 'name', 'genericName', 'brandName', 'dosage', 'packQuantity', 'price', 'stock', 'expiryDate'];
  for (const field of required) {
    if (body[field] === undefined || body[field] === '') {
      return res.status(400).json({ error: `Missing required field: ${field}` });
    }
  }
  const pharmacyExists = db.pharmacies.some((p) => p.id === body.pharmacyId);
  if (!pharmacyExists) {
    return res.status(400).json({ error: 'Selected pharmacy does not exist' });
  }

  const newMed = {
    id: `med-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    pharmacyId: body.pharmacyId,
    name: String(body.name).trim(),
    genericName: String(body.genericName).trim(),
    brandName: String(body.brandName).trim(),
    category: body.category || 'Tablets',
    dosage: String(body.dosage).trim(),
    packQuantity: String(body.packQuantity).trim(),
    price: Number(body.price),
    mrp: body.mrp !== undefined && body.mrp !== '' ? Number(body.mrp) : Number(body.price),
    stock: Math.max(0, parseInt(body.stock, 10) || 0),
    expiryDate: String(body.expiryDate),
    prescriptionRequired: Boolean(body.prescriptionRequired),
    imageUrl: body.imageUrl || '/images/medicines/paracetamol-strip.jpg',
    updatedAt: new Date().toISOString(),
  };

  db.medicines.unshift(newMed);
  saveDb(db);
  broadcastUpdate('inventory_updated', { medicineId: newMed.id, action: 'created' });
  res.status(201).json(newMed);
});

app.put('/api/medicines/:id', (req, res) => {
  const db = loadDb();
  const idx = db.medicines.findIndex((m) => m.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Medicine listing not found' });

  const body = req.body || {};
  const current = db.medicines[idx];
  const updated = {
    ...current,
    pharmacyId: body.pharmacyId ?? current.pharmacyId,
    name: body.name !== undefined ? String(body.name).trim() : current.name,
    genericName: body.genericName !== undefined ? String(body.genericName).trim() : current.genericName,
    brandName: body.brandName !== undefined ? String(body.brandName).trim() : current.brandName,
    category: body.category ?? current.category,
    dosage: body.dosage !== undefined ? String(body.dosage).trim() : current.dosage,
    packQuantity: body.packQuantity !== undefined ? String(body.packQuantity).trim() : current.packQuantity,
    price: body.price !== undefined ? Math.max(0.5, Number(body.price)) : current.price,
    mrp: body.mrp !== undefined ? Math.max(0.5, Number(body.mrp)) : current.mrp,
    stock: body.stock !== undefined ? Math.max(0, parseInt(body.stock, 10) || 0) : current.stock,
    expiryDate: body.expiryDate !== undefined ? String(body.expiryDate) : current.expiryDate,
    prescriptionRequired:
      body.prescriptionRequired !== undefined ? Boolean(body.prescriptionRequired) : current.prescriptionRequired,
    imageUrl: body.imageUrl ?? current.imageUrl,
    updatedAt: new Date().toISOString(),
  };

  db.medicines[idx] = updated;
  saveDb(db);
  broadcastUpdate('inventory_updated', { medicineId: updated.id, action: 'updated' });
  res.json(updated);
});

app.delete('/api/medicines/:id', (req, res) => {
  const db = loadDb();
  const exists = db.medicines.some((m) => m.id === req.params.id);
  if (!exists) return res.status(404).json({ error: 'Medicine listing not found' });

  db.medicines = db.medicines.filter((m) => m.id !== req.params.id);
  db.basket = db.basket.filter((b) => b.medicineId !== req.params.id);
  saveDb(db);
  broadcastUpdate('inventory_updated', { medicineId: req.params.id, action: 'deleted' });
  res.json({ ok: true });
});

// Smart Saving Basket
app.get('/api/basket', (req, res) => {
  const db = loadDb();
  res.json(analyzeBasket(db));
});

app.post('/api/basket/items', (req, res) => {
  const db = loadDb();
  const { medicineId, quantity = 1 } = req.body || {};
  const med = db.medicines.find((m) => m.id === medicineId);
  if (!med) return res.status(404).json({ error: 'Medicine not found' });

  const expiry = getExpiryInfo(med.expiryDate);
  if (expiry.isExpired) {
    return res.status(400).json({ error: 'Expired medicines cannot be added to basket or ordered.' });
  }
  if (Number(med.stock) <= 0) {
    return res.status(400).json({ error: 'This medicine is currently out of stock at this pharmacy.' });
  }

  const existing = db.basket.find((b) => b.medicineId === medicineId);
  const nextQty = existing ? existing.quantity + Number(quantity) : Number(quantity);
  if (nextQty > Number(med.stock)) {
    return res.status(400).json({ error: `Only ${med.stock} pack(s) available in stock.` });
  }

  if (existing) {
    existing.quantity = nextQty;
  } else {
    db.basket.push({
      id: `bsk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      medicineId,
      quantity: Math.max(1, Number(quantity)),
      addedAt: new Date().toISOString(),
    });
  }

  saveDb(db);
  broadcastUpdate('basket_updated');
  res.json(analyzeBasket(db));
});

app.patch('/api/basket/items/:id', (req, res) => {
  const db = loadDb();
  const item = db.basket.find((b) => b.id === req.params.id);
  if (!item) return res.status(404).json({ error: 'Basket item not found' });

  const { quantity, medicineId } = req.body || {};

  if (medicineId) {
    const newMed = db.medicines.find((m) => m.id === medicineId);
    if (!newMed) return res.status(404).json({ error: 'Target medicine not found' });
    const expiry = getExpiryInfo(newMed.expiryDate);
    if (expiry.isExpired) {
      return res.status(400).json({ error: 'Cannot switch to an expired medicine.' });
    }
    const desiredQty = quantity !== undefined ? Number(quantity) : item.quantity;
    if (Number(newMed.stock) < desiredQty) {
      return res.status(400).json({ error: `Target pharmacy only has ${newMed.stock} pack(s) in stock.` });
    }
    // Merge if already in basket
    const duplicate = db.basket.find((b) => b.medicineId === medicineId && b.id !== item.id);
    if (duplicate) {
      const mergedQty = duplicate.quantity + desiredQty;
      if (mergedQty > Number(newMed.stock)) {
        return res.status(400).json({ error: `Combined quantity exceeds available stock (${newMed.stock}).` });
      }
      duplicate.quantity = mergedQty;
      db.basket = db.basket.filter((b) => b.id !== item.id);
    } else {
      item.medicineId = medicineId;
      item.quantity = desiredQty;
    }
  } else if (quantity !== undefined) {
    const med = db.medicines.find((m) => m.id === item.medicineId);
    const nextQty = Number(quantity);
    if (nextQty <= 0) {
      db.basket = db.basket.filter((b) => b.id !== item.id);
    } else if (med && nextQty > Number(med.stock)) {
      return res.status(400).json({ error: `Only ${med.stock} pack(s) available in stock.` });
    } else {
      item.quantity = nextQty;
    }
  }

  saveDb(db);
  broadcastUpdate('basket_updated');
  res.json(analyzeBasket(db));
});

app.delete('/api/basket/items/:id', (req, res) => {
  const db = loadDb();
  db.basket = db.basket.filter((b) => b.id !== req.params.id);
  saveDb(db);
  broadcastUpdate('basket_updated');
  res.json(analyzeBasket(db));
});

app.post('/api/basket/apply-optimization', (req, res) => {
  const db = loadDb();
  const analysis = analyzeBasket(db);

  for (const sw of analysis.summary.optimizationSwitches) {
    const targetItem = db.basket.find((b) => b.id === sw.basketItemId);
    if (!targetItem) continue;
    targetItem.medicineId = sw.toMedicineId;
  }

  // Merge any duplicate medicineIds created by switching
  const merged = [];
  for (const b of db.basket) {
    const existing = merged.find((m) => m.medicineId === b.medicineId);
    if (existing) {
      existing.quantity += b.quantity;
    } else {
      merged.push({ ...b });
    }
  }
  db.basket = merged;

  saveDb(db);
  broadcastUpdate('basket_updated');
  res.json(analyzeBasket(db));
});

// Patient Settings (Budget & Address)
app.get('/api/settings', (req, res) => {
  const db = loadDb();
  res.json(db.patientSettings || {});
});

app.patch('/api/settings', (req, res) => {
  const db = loadDb();
  db.patientSettings = {
    ...(db.patientSettings || {}),
    ...(req.body || {}),
  };
  if (req.body?.monthlyBudget !== undefined) {
    db.patientSettings.monthlyBudget = Math.max(100, Number(req.body.monthlyBudget));
  }
  saveDb(db);
  broadcastUpdate('basket_updated');
  res.json(db.patientSettings);
});

// Order Management
app.get('/api/orders', (req, res) => {
  const db = loadDb();
  res.json(db.orders);
});

app.post('/api/orders', (req, res) => {
  const db = loadDb();
  const analysis = analyzeBasket(db);

  if (analysis.items.length === 0) {
    return res.status(400).json({ error: 'Your Smart Saving Basket is empty.' });
  }
  if (analysis.summary.hasBlockingIssues) {
    return res.status(400).json({
      error: 'Please resolve expired or out-of-stock items in your basket before checking out.',
      alerts: analysis.alerts,
    });
  }

  const { patientName, patientPhone, deliveryAddress, notes = '' } = req.body || {};
  if (!patientName || !patientPhone || !deliveryAddress) {
    return res.status(400).json({ error: 'Patient name, phone number, and delivery address are required.' });
  }

  // Deduct stock from pharmacist inventory
  for (const item of analysis.items) {
    const medIdx = db.medicines.findIndex((m) => m.id === item.medicineId);
    if (medIdx === -1) {
      return res.status(400).json({ error: `Medicine ${item.medicine.name} is no longer available.` });
    }
    const med = db.medicines[medIdx];
    const exp = getExpiryInfo(med.expiryDate);
    if (exp.isExpired || Number(med.stock) < item.quantity) {
      return res.status(400).json({ error: `${med.name} failed live availability check.` });
    }
    db.medicines[medIdx].stock = Number(med.stock) - Number(item.quantity);
    db.medicines[medIdx].updatedAt = new Date().toISOString();
  }

  // Compute savings relative to highest available non-expired market price for those items
  let marketMaxItemsTotal = 0;
  for (const item of analysis.items) {
    const matching = db.medicines.filter(
      (m) =>
        m.name.toLowerCase() === item.medicine.name.toLowerCase() &&
        !getExpiryInfo(m.expiryDate).isExpired
    );
    const highestUnit = matching.length > 0 ? Math.max(...matching.map((m) => Number(m.price))) : Number(item.medicine.price);
    marketMaxItemsTotal += highestUnit * item.quantity;
  }

  const pharmacyOrders = analysis.summary.currentPharmacyBreakdown.map((group) => ({
    pharmacyId: group.pharmacyId,
    pharmacyName: group.pharmacyName,
    pharmacyLocation: group.pharmacyLocation,
    deliveryFee: group.deliveryFee,
    subtotal: group.subtotal,
    items: group.items.map((it) => {
      const fullItem = analysis.items.find((d) => d.basketItemId === it.basketItemId);
      return {
        ...it,
        dosage: fullItem?.medicine?.dosage || '',
        packQuantity: fullItem?.medicine?.packQuantity || '',
        expiryDate: fullItem?.medicine?.expiryDate || '',
        imageUrl: fullItem?.medicine?.imageUrl || '',
      };
    }),
  }));

  const finalTotal = analysis.summary.finalPayableAmount;
  const baselineTotal = Number((marketMaxItemsTotal + analysis.summary.deliveryCharges).toFixed(2));
  const totalSavings = Number(Math.max(0, baselineTotal - finalTotal).toFixed(2));

  const newOrder = {
    id: `ORD-${new Date().getFullYear()}-${String(1001 + db.orders.length)}`,
    createdAt: new Date().toISOString(),
    patientName: String(patientName).trim(),
    patientPhone: String(patientPhone).trim(),
    deliveryAddress: String(deliveryAddress).trim(),
    notes: String(notes).trim(),
    status: 'Confirmed',
    originalTotal: baselineTotal,
    finalTotal,
    totalDelivery: analysis.summary.deliveryCharges,
    totalSavings,
    pharmacyOrders,
  };

  db.orders.unshift(newOrder);
  db.basket = [];
  db.patientSettings = {
    ...(db.patientSettings || {}),
    patientName: newOrder.patientName,
    patientPhone: newOrder.patientPhone,
    deliveryAddress: newOrder.deliveryAddress,
  };

  saveDb(db);
  broadcastUpdate('inventory_updated', { action: 'order_placed', orderId: newOrder.id });
  broadcastUpdate('orders_updated', { orderId: newOrder.id });
  broadcastUpdate('basket_updated');

  res.status(201).json(newOrder);
});

app.patch('/api/orders/:id', (req, res) => {
  const db = loadDb();
  const idx = db.orders.findIndex((o) => o.id === req.params.id);
  if (idx === -1) return res.status(404).json({ error: 'Order not found' });

  const allowedStatuses = ['Confirmed', 'Packed', 'Out for Delivery', 'Delivered'];
  const { status } = req.body || {};
  if (!allowedStatuses.includes(status)) {
    return res.status(400).json({ error: 'Invalid order status' });
  }

  db.orders[idx].status = status;
  saveDb(db);
  broadcastUpdate('orders_updated', { orderId: db.orders[idx].id, status });
  res.json(db.orders[idx]);
});

// Serve production build if available
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Curex API server listening on http://localhost:${PORT}`);
});
