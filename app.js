// =========================================================================
// VENEFLOW - LÓGICA DEL SISTEMA (Modular + Persistencia en localStorage)
// =========================================================================

const STORAGE_KEY = 'veneflow_store_v2';

// Datos iniciales por defecto (solo se cargan la primera vez)
const DEFAULT_STATE = {
  settings: {
    storeName: 'TechZone Caracas',
    whatsapp: '584125559011',
    bcvRate: 64.50,
    pmBank: '0134 - Banesco',
    pmPhone: '0412-5559011',
    pmId: 'J-501928310',
    binanceId: 'pagos@techzoneccs.com',
    adminPin: '1234'
  },
  products: [
    {
      id: 1,
      name: 'Audífonos Inalámbricos Pro',
      category: 'Audio',
      priceUSD: 35.00,
      stock: 12,
      image: 'https://images.unsplash.com/photo-1590658268037-6bf12165a8df?auto=format&fit=crop&w=600&q=80'
    },
    {
      id: 2,
      name: 'Cargador Rápido 20W USB-C',
      category: 'Accesorios',
      priceUSD: 18.00,
      stock: 25,
      image: 'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=600&q=80'
    },
    {
      id: 3,
      name: 'Teclado Mecánico Compacto',
      category: 'Gaming',
      priceUSD: 45.00,
      stock: 8,
      image: 'https://images.unsplash.com/photo-1595225476474-87563907a212?auto=format&fit=crop&w=600&q=80'
    },
    {
      id: 4,
      name: 'Corneta Bluetooth Portátil',
      category: 'Audio',
      priceUSD: 65.00,
      stock: 5,
      image: 'https://images.unsplash.com/photo-1608043152269-423dbba4e7e1?auto=format&fit=crop&w=600&q=80'
    },
    {
      id: 5,
      name: 'Mouse Gamer Inalámbrico',
      category: 'Gaming',
      priceUSD: 38.00,
      stock: 10,
      image: 'https://images.unsplash.com/photo-1527814050087-3793815479db?auto=format&fit=crop&w=600&q=80'
    },
    {
      id: 6,
      name: 'Smartwatch Deportivo AMOLED',
      category: 'Accesorios',
      priceUSD: 52.00,
      stock: 9,
      image: 'https://images.unsplash.com/photo-1579586337278-3befd40fd17a?auto=format&fit=crop&w=600&q=80'
    }
  ],
  orders: [
    {
      id: 'PED-102',
      customer: 'María Rodríguez',
      phone: '0414-2891102',
      items: [{ name: 'Teclado Mecánico Compacto', qty: 1, priceUSD: 45.00 }],
      totalUSD: 45.00,
      totalBs: 2902.50,
      method: 'Pago Móvil',
      ref: '992814',
      receiptImage: null,
      status: 'Pendiente',
      date: 'Hoy, 10:15 AM'
    },
    {
      id: 'PED-101',
      customer: 'Jesús Mendoza',
      phone: '0412-9014421',
      items: [{ name: 'Audífonos Inalámbricos Pro', qty: 1, priceUSD: 35.00 }],
      totalUSD: 35.00,
      totalBs: 2257.50,
      method: 'Pago Móvil',
      ref: '441092',
      receiptImage: null,
      status: 'Verificado',
      date: 'Hoy, 09:30 AM'
    }
  ]
};

const ACTIVE_DEMO = typeof window.getActiveDemoConfig === 'function' ? window.getActiveDemoConfig() : null;
const ACTIVE_STORAGE_KEY = ACTIVE_DEMO ? `${STORAGE_KEY}_demo_${ACTIVE_DEMO.slug}` : STORAGE_KEY;

let state = loadState();
let cart = [];
let selectedCategory = 'Todos';
let selectedPaymentMethod = 'pagomovil';
let uploadedReceiptBase64 = null;
let isAdminView = false;

// -------------------------------------------------------------------------
// PERSISTENCIA (localStorage + Supabase REST opcional)
// -------------------------------------------------------------------------
function isSupabaseEnabled() {
  if (ACTIVE_DEMO) return false; // Las demos personalizadas no sobreescriben la BD principal
  const cfg = window.VENEFLOW_CONFIG || {};
  return Boolean(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);
}

async function sbFetch(path, options = {}) {
  const cfg = window.VENEFLOW_CONFIG;
  const headers = {
    apikey: cfg.SUPABASE_ANON_KEY,
    Authorization: `Bearer ${cfg.SUPABASE_ANON_KEY}`,
    'Content-Type': 'application/json',
    Prefer: 'return=representation',
    ...(options.headers || {})
  };
  const res = await fetch(`${cfg.SUPABASE_URL}/rest/v1/${path}`, { ...options, headers });
  if (!res.ok) throw new Error(`Supabase error ${res.status}`);
  const text = await res.text();
  return text ? JSON.parse(text) : null;
}

async function syncFromSupabase() {
  if (!isSupabaseEnabled()) return;
  try {
    const [settingsRows, productRows, orderRows] = await Promise.all([
      sbFetch('store_settings?id=eq.1&select=*'),
      sbFetch('products?select=*&order=id.desc'),
      sbFetch('orders?select=*&order=created_at.desc')
    ]);

    if (settingsRows && settingsRows[0]) {
      const s = settingsRows[0];
      state.settings = {
        storeName: s.store_name,
        whatsapp: s.whatsapp,
        bcvRate: parseFloat(s.bcv_rate),
        pmBank: s.pm_bank,
        pmPhone: s.pm_phone,
        pmId: s.pm_id,
        binanceId: s.binance_id,
        adminPin: s.admin_pin || '1234'
      };
    }

    if (productRows && productRows.length > 0) {
      state.products = productRows.map(p => ({
        id: p.id,
        name: p.name,
        category: p.category,
        priceUSD: parseFloat(p.price_usd),
        stock: p.stock,
        image: p.image
      }));
    }

    if (orderRows) {
      state.orders = orderRows.map(o => ({
        id: o.id,
        customer: o.customer,
        phone: o.phone,
        items: o.items,
        totalUSD: parseFloat(o.total_usd),
        totalBs: parseFloat(o.total_bs),
        method: o.method,
        ref: o.ref,
        receiptImage: o.receipt_image,
        status: o.status,
        date: o.date_label
      }));
    }
    saveState();
  } catch (e) {
    console.warn('No se pudo sincronizar con Supabase, usando copia local:', e);
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(ACTIVE_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.warn('Error leyendo localStorage:', e);
  }
  const base = JSON.parse(JSON.stringify(DEFAULT_STATE));
  if (ACTIVE_DEMO) {
    base.settings.storeName = ACTIVE_DEMO.storeName;
    base.settings.whatsapp = ACTIVE_DEMO.whatsapp || base.settings.whatsapp;
    base.settings.brandColor = ACTIVE_DEMO.color || '#111827';
    base.settings.subtitle = ACTIVE_DEMO.subtitle || 'Catálogo en línea • Envíos y delivery';
    if (window.VENEFLOW_NICHES && window.VENEFLOW_NICHES[ACTIVE_DEMO.niche]) {
      base.products = JSON.parse(JSON.stringify(window.VENEFLOW_NICHES[ACTIVE_DEMO.niche]));
    }
    const p1 = base.products[0];
    const p2 = base.products[1] || base.products[0];
    base.orders = [
      {
        id: 'PED-102',
        customer: 'María Rodríguez',
        phone: '0414-2891102',
        items: [{ name: p1.name, qty: 1, priceUSD: p1.priceUSD }],
        totalUSD: p1.priceUSD,
        totalBs: p1.priceUSD * base.settings.bcvRate,
        method: 'Pago Móvil',
        ref: '992814',
        receiptImage: null,
        status: 'Pendiente',
        date: 'Hoy, 10:15 AM'
      },
      {
        id: 'PED-101',
        customer: 'Carlos Mendoza',
        phone: '0412-9014421',
        items: [{ name: p2.name, qty: 2, priceUSD: p2.priceUSD }],
        totalUSD: p2.priceUSD * 2,
        totalBs: p2.priceUSD * 2 * base.settings.bcvRate,
        method: 'Pago Móvil',
        ref: '441092',
        receiptImage: null,
        status: 'Verificado',
        date: 'Hoy, 09:30 AM'
      }
    ];
  }
  return base;
}

function saveState() {
  try {
    localStorage.setItem(ACTIVE_STORAGE_KEY, JSON.stringify(state));
  } catch (e) {
    console.warn('No se pudo guardar en localStorage (posiblemente imagen muy pesada).', e);
  }
}

function resetDemoData() {
  if (confirm('¿Seguro que quieres restaurar los productos y pedidos iniciales?')) {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    saveState();
    initApp();
  }
}

// -------------------------------------------------------------------------
// TASA BCV EN TIEMPO REAL
// -------------------------------------------------------------------------
async function fetchRealBCV(showFeedback = false) {
  try {
    const res = await fetch('https://ve.dolarapi.com/v1/dolares/oficial');
    if (res.ok) {
      const data = await res.json();
      if (data && data.promedio) {
        state.settings.bcvRate = parseFloat(data.promedio);
        saveState();
        updateStoreHeader();
        renderProducts();
        updateCartUI();
        if (isAdminView) renderAdminPanel();
        if (showFeedback) alert(`Tasa BCV actualizada a ${state.settings.bcvRate.toFixed(2)} Bs/$`);
      }
    }
  } catch (e) {
    if (showFeedback) alert('No se pudo conectar con la API del BCV. Puedes ajustarla manualmente en Configuración.');
  }
}

function formatBs(usd) {
  const bs = usd * state.settings.bcvRate;
  return bs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' Bs.';
}

// -------------------------------------------------------------------------
// RENDERIZADO DE TIENDA (VISTA CLIENTE)
// -------------------------------------------------------------------------
function updateStoreHeader() {
  const name = state.settings.storeName || 'Mi Tienda';
  document.getElementById('store-name-header').innerText = name;
  document.getElementById('footer-store-name').innerText = name;
  document.getElementById('page-title').innerText = `${name} | Catálogo Online`;
  document.getElementById('bcv-rate-display').innerText = state.settings.bcvRate.toFixed(2);

  if (state.settings.brandColor) {
    document.documentElement.style.setProperty('--brand', state.settings.brandColor);
  }
  const subEl = document.getElementById('store-subtitle');
  if (subEl && state.settings.subtitle) {
    subEl.innerText = state.settings.subtitle;
  }

  const demoBanner = document.getElementById('demo-banner');
  const demoBannerName = document.getElementById('demo-banner-name');
  if (ACTIVE_DEMO && demoBanner && demoBannerName) {
    demoBannerName.innerText = name;
    demoBanner.classList.remove('hidden');
  }

  // Iniciales para el logo
  const words = name.trim().split(/\s+/);
  const initials = words.length >= 2 ? (words[0][0] + words[1][0]).toUpperCase() : name.slice(0, 2).toUpperCase();
  document.getElementById('store-logo-box').innerText = initials;
}

function renderCategories() {
  const cats = ['Todos', ...new Set(state.products.map(p => p.category))];
  const container = document.getElementById('category-filters');
  container.innerHTML = cats.map(cat => {
    const active = cat === selectedCategory;
    const cls = active
      ? 'bg-brand text-white font-bold'
      : 'bg-white text-gray-600 hover:bg-gray-100 border border-gray-200 font-medium';
    return `<button onclick="filterCategory('${cat}')" class="${cls} text-xs px-3.5 py-2 rounded-xl whitespace-nowrap transition">${cat}</button>`;
  }).join('');
}

function filterCategory(cat) {
  selectedCategory = cat;
  renderCategories();
  renderProducts();
}

function renderProducts() {
  const query = document.getElementById('search-input').value.toLowerCase();
  const grid = document.getElementById('products-grid');
  const emptyBox = document.getElementById('empty-products');

  const filtered = state.products.filter(p => {
    const matchCat = selectedCategory === 'Todos' || p.category === selectedCategory;
    const matchQuery = p.name.toLowerCase().includes(query) || p.category.toLowerCase().includes(query);
    return matchCat && matchQuery;
  });

  if (filtered.length === 0) {
    grid.innerHTML = '';
    emptyBox.classList.remove('hidden');
    return;
  }

  emptyBox.classList.add('hidden');
  grid.innerHTML = filtered.map(p => {
    const imgSrc = p.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80';
    const outOfStock = p.stock <= 0;
    return `
      <div class="bg-white border border-gray-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:shadow-md transition">
        <div>
          <div class="relative aspect-square bg-gray-100 overflow-hidden">
            <img src="${imgSrc}" alt="${p.name}" class="w-full h-full object-cover" loading="lazy" />
            <span class="absolute top-2.5 left-2.5 bg-white/90 backdrop-blur-xs text-gray-700 text-[10px] font-bold px-2 py-0.5 rounded-lg border border-gray-200">
              ${p.category}
            </span>
          </div>
          <div class="p-3.5 pb-2">
            <h3 class="font-bold text-gray-900 text-xs sm:text-sm leading-snug line-clamp-2 mb-1">${p.name}</h3>
            <p class="text-[11px] ${outOfStock ? 'text-red-500 font-semibold' : 'text-gray-400'}">
              ${outOfStock ? 'Agotado' : `${p.stock} disponibles`}
            </p>
          </div>
        </div>

        <div class="px-3.5 pb-3.5 pt-2 flex items-end justify-between gap-2">
          <div>
            <div class="text-base sm:text-lg font-extrabold text-gray-900 leading-none">$${p.priceUSD.toFixed(2)}</div>
            <div class="text-[11px] font-semibold text-emerald-600 mt-1">${formatBs(p.priceUSD)}</div>
          </div>
          <button onclick="addToCart(${p.id})" ${outOfStock ? 'disabled' : ''} class="${outOfStock ? 'bg-gray-200 text-gray-400 cursor-not-allowed' : 'bg-brand text-white'} text-xs font-bold px-3 py-2 rounded-xl transition">
            + Agregar
          </button>
        </div>
      </div>
    `;
  }).join('');
}

// -------------------------------------------------------------------------
// CARRITO Y CHECKOUT
// -------------------------------------------------------------------------
function addToCart(productId) {
  const prod = state.products.find(p => p.id === productId);
  if (!prod || prod.stock <= 0) return;

  const existing = cart.find(item => item.id === productId);
  if (existing) {
    if (existing.qty < prod.stock) existing.qty += 1;
  } else {
    cart.push({ ...prod, qty: 1 });
  }
  updateCartUI();
}

function changeCartQty(productId, delta) {
  const item = cart.find(i => i.id === productId);
  const prod = state.products.find(p => p.id === productId);
  if (!item) return;

  item.qty += delta;
  if (item.qty <= 0) {
    cart = cart.filter(i => i.id !== productId);
  } else if (prod && item.qty > prod.stock) {
    item.qty = prod.stock;
  }

  updateCartUI();
  if (cart.length === 0) {
    closeCheckoutModal();
  } else {
    renderCheckoutItems();
  }
}

function updateCartUI() {
  const bar = document.getElementById('cart-bar');
  const totalItems = cart.reduce((acc, i) => acc + i.qty, 0);
  const totalUSD = cart.reduce((acc, i) => acc + i.priceUSD * i.qty, 0);

  if (totalItems > 0 && !isAdminView) {
    bar.classList.remove('hidden');
    document.getElementById('cart-count-badge').innerText = totalItems;
    document.getElementById('cart-total-usd').innerText = '$' + totalUSD.toFixed(2);
    document.getElementById('cart-total-bs').innerText = formatBs(totalUSD);
  } else {
    bar.classList.add('hidden');
  }
}

function openCheckoutModal() {
  renderCheckoutItems();
  selectPaymentMethod(selectedPaymentMethod);
  const modal = document.getElementById('checkout-modal');
  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeCheckoutModal() {
  const modal = document.getElementById('checkout-modal');
  modal.classList.add('hidden');
  modal.classList.remove('flex');
}

function renderCheckoutItems() {
  const container = document.getElementById('checkout-items');
  const totalUSD = cart.reduce((acc, i) => acc + i.priceUSD * i.qty, 0);

  container.innerHTML = cart.map(item => `
    <div class="flex items-center justify-between bg-gray-50 px-3 py-2 rounded-xl border border-gray-200 text-xs">
      <div class="pr-2">
        <span class="font-bold text-gray-900 block">${item.name}</span>
        <span class="text-gray-500">$${item.priceUSD.toFixed(2)} c/u</span>
      </div>
      <div class="flex items-center gap-2">
        <button type="button" onclick="changeCartQty(${item.id}, -1)" class="w-6 h-6 rounded-lg bg-white border border-gray-300 font-bold text-gray-700 hover:bg-gray-100">-</button>
        <span class="font-bold w-4 text-center">${item.qty}</span>
        <button type="button" onclick="changeCartQty(${item.id}, 1)" class="w-6 h-6 rounded-lg bg-white border border-gray-300 font-bold text-gray-700 hover:bg-gray-100">+</button>
      </div>
    </div>
  `).join('');

  document.getElementById('modal-total-usd').innerText = '$' + totalUSD.toFixed(2);
  document.getElementById('modal-total-bs').innerText = formatBs(totalUSD);
}

function selectPaymentMethod(method) {
  selectedPaymentMethod = method;
  const tabs = ['pagomovil', 'binance', 'efectivo'];
  tabs.forEach(t => {
    const el = document.getElementById(`pm-tab-${t}`);
    if (t === method) {
      el.className = 'pm-tab border-2 border-gray-900 bg-gray-900 text-white rounded-xl py-2 px-2 text-xs font-bold transition';
    } else {
      el.className = 'pm-tab border border-gray-300 bg-white text-gray-700 rounded-xl py-2 px-2 text-xs font-semibold transition';
    }
  });

  const box = document.getElementById('payment-details-box');
  const proofFields = document.getElementById('payment-proof-fields');
  const totalUSD = cart.reduce((acc, i) => acc + i.priceUSD * i.qty, 0);
  const s = state.settings;

  if (method === 'pagomovil') {
    proofFields.classList.remove('hidden');
    box.innerHTML = `
      <div class="flex items-center justify-between mb-2">
        <span class="font-bold text-gray-800">Datos de Pago Móvil</span>
        <button type="button" onclick="copyPagoMovil()" id="btn-copy-pm" class="text-xs bg-gray-900 text-white px-2.5 py-1 rounded-lg font-semibold">
          <i class="fa-regular fa-copy mr-1"></i>Copiar datos
        </button>
      </div>
      <div class="grid grid-cols-3 gap-2 text-[11px]">
        <div class="bg-white p-2 rounded-lg border border-gray-200"><span class="text-gray-400 block">Banco</span><strong class="text-gray-900">${s.pmBank}</strong></div>
        <div class="bg-white p-2 rounded-lg border border-gray-200"><span class="text-gray-400 block">Teléfono</span><strong class="text-gray-900">${s.pmPhone}</strong></div>
        <div class="bg-white p-2 rounded-lg border border-gray-200"><span class="text-gray-400 block">RIF / CI</span><strong class="text-gray-900">${s.pmId}</strong></div>
      </div>
    `;
  } else if (method === 'binance') {
    proofFields.classList.remove('hidden');
    box.innerHTML = `
      <div class="flex items-center justify-between">
        <div>
          <span class="font-bold text-gray-800 block">Binance Pay (USDT)</span>
          <span class="text-gray-600">Correo / ID: <strong class="text-gray-900">${s.binanceId}</strong></span>
          <span class="block text-emerald-600 font-bold mt-0.5">Monto exacto: ${totalUSD.toFixed(2)} USDT</span>
        </div>
        <button type="button" onclick="navigator.clipboard.writeText('${s.binanceId}'); alert('Correo Binance copiado');" class="text-xs bg-gray-900 text-white px-2.5 py-1.5 rounded-lg font-semibold">Copiar</button>
      </div>
    `;
  } else {
    proofFields.classList.add('hidden');
    box.innerHTML = `
      <p class="font-semibold text-gray-800">Pago en Efectivo ($ USD) al recibir o retirar.</p>
      <p class="text-gray-500 mt-0.5">Total a entregar: <strong>$${totalUSD.toFixed(2)}</strong>. Por favor indica si necesitas vuelto al escribirnos.</p>
    `;
  }
}

function copyPagoMovil() {
  const totalUSD = cart.reduce((acc, i) => acc + i.priceUSD * i.qty, 0);
  const s = state.settings;
  const text = `Banco: ${s.pmBank}\nTeléfono: ${s.pmPhone}\nRIF/CI: ${s.pmId}\nMonto: ${(totalUSD * s.bcvRate).toFixed(2)} Bs`;
  navigator.clipboard.writeText(text);
  const btn = document.getElementById('btn-copy-pm');
  btn.innerHTML = '<i class="fa-solid fa-check mr-1"></i>¡Copiado!';
  setTimeout(() => {
    btn.innerHTML = '<i class="fa-regular fa-copy mr-1"></i>Copiar datos';
  }, 2000);
}

function handleReceiptUpload(event) {
  const file = event.target.files[0];
  if (!file) return;

  const reader = new FileReader();
  reader.onload = function (e) {
    uploadedReceiptBase64 = e.target.result;
    document.getElementById('receipt-preview-img').src = uploadedReceiptBase64;
    document.getElementById('receipt-preview-box').classList.remove('hidden');
    document.getElementById('upload-label-text').innerText = file.name;
    runReceiptOCR(uploadedReceiptBase64);
  };
  reader.readAsDataURL(file);
}

async function runReceiptOCR(imageDataUrl) {
  const statusEl = document.getElementById('ocr-status');
  if (!statusEl) return;

  statusEl.classList.remove('hidden');
  statusEl.innerText = 'Leyendo número de referencia del comprobante...';

  try {
    if (!window.Tesseract) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/tesseract.js@5/dist/tesseract.min.js';
        script.onload = resolve;
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }

    const { data } = await window.Tesseract.recognize(imageDataUrl, 'spa');
    const text = data.text || '';
    // Buscar secuencias de 6 a 12 dígitos que no parezcan teléfonos venezolanos (0412/0414/0424/0416/0426)
    const matches = text.match(/\b\d{6,12}\b/g) || [];
    const candidate = matches.find(num => !/^0(412|414|424|416|426|212)/.test(num));

    if (candidate) {
      const refInput = document.getElementById('cust-ref');
      if (!refInput.value.trim()) {
        refInput.value = candidate.slice(-6);
      }
      statusEl.innerText = `Referencia detectada: ${candidate} (verifica antes de enviar)`;
    } else {
      statusEl.innerText = 'Imagen cargada. Escribe manualmente los últimos 6 dígitos de referencia.';
    }
  } catch (err) {
    statusEl.innerText = 'Imagen cargada. Escribe la referencia manualmente.';
  }
}

function clearReceipt() {
  uploadedReceiptBase64 = null;
  document.getElementById('cust-receipt').value = '';
  document.getElementById('receipt-preview-box').classList.add('hidden');
  const statusEl = document.getElementById('ocr-status');
  if (statusEl) statusEl.classList.add('hidden');
  document.getElementById('upload-label-text').innerText = 'Seleccionar imagen desde tu teléfono o PC';
}

function submitOrder() {
  const name = document.getElementById('cust-name').value.trim();
  const phone = document.getElementById('cust-phone').value.trim();
  const ref = document.getElementById('cust-ref').value.trim();

  if (!name || !phone) {
    alert('Por favor ingresa tu nombre y tu número de WhatsApp.');
    return;
  }
  if (selectedPaymentMethod !== 'efectivo' && !ref) {
    alert('Por favor ingresa el número de referencia del pago.');
    return;
  }

  const totalUSD = cart.reduce((acc, i) => acc + i.priceUSD * i.qty, 0);
  const totalBs = totalUSD * state.settings.bcvRate;
  const methodLabel = selectedPaymentMethod === 'pagomovil' ? 'Pago Móvil' : selectedPaymentMethod === 'binance' ? 'Binance Pay' : 'Efectivo ($)';

  // Descontar stock
  cart.forEach(item => {
    const prod = state.products.find(p => p.id === item.id);
    if (prod) prod.stock = Math.max(0, prod.stock - item.qty);
  });

  const orderId = 'PED-' + (101 + state.orders.length);
  const now = new Date();
  const timeStr = now.toLocaleTimeString('es-VE', { hour: '2-digit', minute: '2-digit' });

  const newOrder = {
    id: orderId,
    customer: name,
    phone: phone,
    items: cart.map(i => ({ name: i.name, qty: i.qty, priceUSD: i.priceUSD })),
    totalUSD: totalUSD,
    totalBs: totalBs,
    method: methodLabel,
    ref: selectedPaymentMethod === 'efectivo' ? 'Al entregar' : ref,
    receiptImage: uploadedReceiptBase64,
    status: 'Pendiente',
    date: `Hoy, ${timeStr}`
  };

  state.orders.unshift(newOrder);
  saveState();

  if (isSupabaseEnabled()) {
    sbFetch('orders', {
      method: 'POST',
      body: JSON.stringify({
        id: newOrder.id,
        customer: newOrder.customer,
        phone: newOrder.phone,
        items: newOrder.items,
        total_usd: newOrder.totalUSD,
        total_bs: newOrder.totalBs,
        method: newOrder.method,
        ref: newOrder.ref,
        receipt_image: newOrder.receiptImage,
        status: newOrder.status,
        date_label: newOrder.date
      })
    }).catch(err => console.warn('Error guardando pedido en Supabase:', err));
  }

  // Preparar mensaje de WhatsApp para el comercio
  const itemsText = cart.map(i => `• ${i.qty}x ${i.name} ($${(i.priceUSD * i.qty).toFixed(2)})`).join('\n');
  const waMsg = `Hola *${state.settings.storeName}*! Acabo de realizar el pedido *${orderId}*:\n\n${itemsText}\n\n*Total:* $${totalUSD.toFixed(2)} (${formatBs(totalUSD)})\n*Método:* ${methodLabel}\n*Ref:* ${newOrder.ref}\n*Cliente:* ${name} (${phone})`;
  const waUrl = `https://wa.me/${state.settings.whatsapp}?text=${encodeURIComponent(waMsg)}`;

  // Limpiar carrito y formulario
  cart = [];
  clearReceipt();
  document.getElementById('cust-name').value = '';
  document.getElementById('cust-phone').value = '';
  document.getElementById('cust-ref').value = '';
  closeCheckoutModal();
  renderProducts();
  updateCartUI();

  window.open(waUrl, '_blank');
  alert(`¡Pedido ${orderId} registrado con éxito!`);
}

// -------------------------------------------------------------------------
// PANEL DE ADMINISTRACIÓN
// -------------------------------------------------------------------------
function toggleAdminView() {
  if (!isAdminView && !ACTIVE_DEMO) {
    const requiredPin = state.settings.adminPin || '1234';
    const entered = prompt(`Ingresa el PIN de administrador (por defecto: ${requiredPin}):`);
    if (entered === null) return;
    if (entered.trim() !== requiredPin) {
      alert('PIN incorrecto.');
      return;
    }
  }

  if (ACTIVE_DEMO) {
    const demosBtn = document.getElementById('tab-btn-demos');
    if (demosBtn) demosBtn.classList.add('hidden');
  }

  isAdminView = !isAdminView;
  const storeView = document.getElementById('view-store');
  const adminView = document.getElementById('view-admin');
  const label = document.getElementById('btn-toggle-label');

  if (isAdminView) {
    storeView.classList.add('hidden');
    adminView.classList.remove('hidden');
    label.innerText = 'Ver Tienda';
    renderAdminPanel();
  } else {
    storeView.classList.remove('hidden');
    adminView.classList.add('hidden');
    label.innerText = 'Panel Admin';
    renderCategories();
    renderProducts();
  }
  updateCartUI();
}

function switchAdminTab(tab) {
  ['orders', 'products', 'settings', 'demos'].forEach(t => {
    const panel = document.getElementById(`admin-tab-${t}`);
    const btn = document.getElementById(`tab-btn-${t}`);
    if (!panel || !btn) return;
    panel.classList.toggle('hidden', t !== tab);
    if (t === tab) {
      btn.className = 'px-4 py-2.5 text-xs font-bold border-b-2 border-gray-900 text-gray-900 whitespace-nowrap';
    } else {
      btn.className = 'px-4 py-2.5 text-xs font-semibold border-b-2 border-transparent text-gray-500 hover:text-gray-900 whitespace-nowrap';
    }
  });
  if (tab === 'demos') renderPresetDemosList();
}

function renderPresetDemosList() {
  const list = document.getElementById('preset-demos-list');
  if (!list || !window.VENEFLOW_DEMO_PRESETS) return;
  const base = window.location.origin + window.location.pathname;
  list.innerHTML = Object.entries(window.VENEFLOW_DEMO_PRESETS).map(([key, cfg]) => {
    const url = `${base}?demo=${key}`;
    return `
      <div class="flex items-center justify-between gap-2 bg-gray-50 border border-gray-200 rounded-xl p-3">
        <div class="flex items-center gap-2.5">
          <span class="w-4 h-4 rounded-full shrink-0" style="background:${cfg.color}"></span>
          <div>
            <p class="text-xs font-bold text-gray-900">${cfg.storeName}</p>
            <p class="text-[11px] text-gray-500">Nicho: ${cfg.niche}</p>
          </div>
        </div>
        <div class="flex items-center gap-1.5">
          <button onclick="navigator.clipboard.writeText('${url}'); alert('Link copiado para ${cfg.storeName}');" class="bg-gray-900 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg">Copiar</button>
          <a href="${url}" target="_blank" class="bg-white border border-gray-300 text-gray-700 text-[11px] font-bold px-2.5 py-1.5 rounded-lg">Ver</a>
        </div>
      </div>
    `;
  }).join('');
}

function buildCustomDemoLink() {
  const name = document.getElementById('demo-gen-name').value.trim();
  const color = document.getElementById('demo-gen-color').value;
  const niche = document.getElementById('demo-gen-niche').value;
  const wa = document.getElementById('demo-gen-wa').value.trim().replace(/\D/g, '');
  if (!name) {
    alert('Escribe el nombre de la tienda prospecto.');
    return;
  }
  const base = window.location.origin + window.location.pathname;
  const params = new URLSearchParams({ nombre: name, color, nicho: niche });
  if (wa) params.set('wa', wa);
  const fullUrl = `${base}?${params.toString()}`;
  document.getElementById('demo-gen-url').value = fullUrl;
  document.getElementById('demo-gen-open').href = fullUrl;
  document.getElementById('demo-gen-output').classList.remove('hidden');
}

function copyGeneratedDemoUrl() {
  const url = document.getElementById('demo-gen-url').value;
  navigator.clipboard.writeText(url);
  alert('¡Link de demo personalizado copiado!');
}

function renderAdminPanel() {
  const totalSalesUSD = state.orders.reduce((acc, o) => acc + o.totalUSD, 0);
  const pendingCount = state.orders.filter(o => o.status === 'Pendiente').length;
  const badge = document.getElementById('db-mode-badge');
  if (badge) {
    if (isSupabaseEnabled()) {
      badge.innerText = 'Nube (Supabase)';
      badge.className = 'text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 px-2 py-0.5 rounded-md';
    } else {
      badge.innerText = 'Modo Local';
      badge.className = 'text-[11px] font-semibold bg-gray-100 text-gray-600 border border-gray-200 px-2 py-0.5 rounded-md';
    }
  }

  document.getElementById('metric-sales-usd').innerText = '$' + totalSalesUSD.toFixed(2);
  document.getElementById('metric-sales-bs').innerText = formatBs(totalSalesUSD);
  document.getElementById('metric-orders-count').innerText = state.orders.length;
  document.getElementById('metric-orders-pending').innerText = `${pendingCount} por verificar`;
  document.getElementById('metric-products-count').innerText = state.products.length;
  document.getElementById('tab-orders-badge').innerText = state.orders.length;

  renderAdminOrders();
  renderAdminProducts();
  loadSettingsForm();
}

function renderAdminOrders() {
  const container = document.getElementById('admin-orders-list');
  if (state.orders.length === 0) {
    container.innerHTML = '<p class="text-sm text-gray-500 py-8 text-center">Aún no hay pedidos registrados.</p>';
    return;
  }

  container.innerHTML = state.orders.map((o, idx) => {
    const statusBadge = o.status === 'Verificado'
      ? 'bg-emerald-100 text-emerald-700'
      : o.status === 'Despachado'
        ? 'bg-blue-100 text-blue-700'
        : 'bg-amber-100 text-amber-700';

    const itemsSummary = o.items.map(i => `${i.qty}x ${i.name}`).join(', ');
    const receiptHtml = o.receiptImage
      ? `<button onclick="viewOrderReceipt(${idx})" class="text-xs text-blue-600 font-semibold hover:underline"><i class="fa-regular fa-image mr-1"></i>Ver capture</button>`
      : '';

    return `
      <div class="bg-white border border-gray-200 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div class="flex items-center gap-2 mb-1">
            <span class="font-bold text-sm text-gray-900">${o.id}</span>
            <span class="text-[11px] font-bold px-2 py-0.5 rounded-md ${statusBadge}">${o.status}</span>
            <span class="text-[11px] text-gray-400">${o.date}</span>
          </div>
          <p class="text-xs font-bold text-gray-800">${o.customer} <span class="font-normal text-gray-500">(${o.phone})</span></p>
          <p class="text-xs text-gray-600 mt-0.5">${itemsSummary}</p>
          <div class="flex items-center gap-3 mt-1.5 text-xs text-gray-500">
            <span><strong>${o.method}</strong> • Ref: <span class="font-mono text-gray-900 font-bold">${o.ref}</span></span>
            ${receiptHtml}
          </div>
        </div>

        <div class="flex sm:flex-col items-center sm:items-end justify-between gap-2 border-t sm:border-t-0 border-gray-100 pt-3 sm:pt-0">
          <div class="text-left sm:text-right">
            <div class="text-base font-extrabold text-gray-900">$${o.totalUSD.toFixed(2)}</div>
            <div class="text-xs font-semibold text-emerald-600">${o.totalBs.toLocaleString('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Bs.</div>
          </div>
          <div class="flex items-center gap-1.5">
            ${o.status === 'Pendiente' ? `<button onclick="setOrderStatus(${idx}, 'Verificado')" class="bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition">Aprobar Pago</button>` : ''}
            ${o.status === 'Verificado' ? `<button onclick="setOrderStatus(${idx}, 'Despachado')" class="bg-gray-900 hover:bg-gray-800 text-white text-[11px] font-bold px-2.5 py-1.5 rounded-lg transition">Marcar Despachado</button>` : ''}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

function viewOrderReceipt(orderIdx) {
  const img = state.orders[orderIdx]?.receiptImage;
  if (!img) return;
  const win = window.open('');
  win.document.write(`<img src="${img}" style="max-width:100%; margin:auto; display:block;" />`);
}

function setOrderStatus(orderIdx, status) {
  const order = state.orders[orderIdx];
  order.status = status;
  saveState();
  if (isSupabaseEnabled()) {
    sbFetch(`orders?id=eq.${encodeURIComponent(order.id)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status })
    }).catch(err => console.warn('Error actualizando pedido en Supabase:', err));
  }
  renderAdminPanel();
}

function renderAdminProducts() {
  const list = document.getElementById('admin-products-list');
  list.innerHTML = state.products.map((p, idx) => `
    <div class="py-3 flex items-center justify-between gap-3">
      <div class="flex items-center gap-3">
        <img src="${p.image || 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=200&q=60'}" class="w-11 h-11 rounded-xl object-cover bg-gray-100" />
        <div>
          <p class="text-xs font-bold text-gray-900">${p.name}</p>
          <p class="text-[11px] text-gray-500">${p.category} • Stock: <strong>${p.stock}</strong></p>
        </div>
      </div>
      <div class="flex items-center gap-3">
        <div class="text-right">
          <div class="text-xs font-bold text-gray-900">$${p.priceUSD.toFixed(2)}</div>
          <div class="text-[11px] text-emerald-600">${formatBs(p.priceUSD)}</div>
        </div>
        <button onclick="deleteProduct(${idx})" class="text-gray-400 hover:text-red-600 p-1.5" title="Eliminar producto">
          <i class="fa-solid fa-trash text-xs"></i>
        </button>
      </div>
    </div>
  `).join('');
}

function addNewProduct() {
  const name = document.getElementById('new-prod-name').value.trim();
  const price = parseFloat(document.getElementById('new-prod-price').value);
  const stock = parseInt(document.getElementById('new-prod-stock').value) || 10;
  const cat = document.getElementById('new-prod-cat').value.trim() || 'General';
  const img = document.getElementById('new-prod-img').value.trim();

  if (!name || isNaN(price) || price <= 0) {
    alert('Ingresa un nombre y un precio válido en USD.');
    return;
  }

  const newProd = {
    id: Date.now(),
    name: name,
    category: cat,
    priceUSD: price,
    stock: stock,
    image: img
  };

  state.products.unshift(newProd);
  saveState();

  if (isSupabaseEnabled()) {
    sbFetch('products', {
      method: 'POST',
      body: JSON.stringify({
        name: newProd.name,
        category: newProd.category,
        price_usd: newProd.priceUSD,
        stock: newProd.stock,
        image: newProd.image
      })
    }).catch(err => console.warn('Error creando producto en Supabase:', err));
  }
  document.getElementById('new-prod-name').value = '';
  document.getElementById('new-prod-price').value = '';
  document.getElementById('new-prod-img').value = '';
  renderAdminPanel();
}

function deleteProduct(idx) {
  if (confirm('¿Eliminar este producto del catálogo?')) {
    const [removed] = state.products.splice(idx, 1);
    saveState();
    if (isSupabaseEnabled() && removed) {
      sbFetch(`products?id=eq.${removed.id}`, { method: 'DELETE' }).catch(err => console.warn(err));
    }
    renderAdminPanel();
  }
}

function loadSettingsForm() {
  const s = state.settings;
  document.getElementById('cfg-store-name').value = s.storeName;
  document.getElementById('cfg-whatsapp').value = s.whatsapp;
  document.getElementById('cfg-bcv').value = s.bcvRate;
  document.getElementById('cfg-pm-bank').value = s.pmBank;
  document.getElementById('cfg-pm-phone').value = s.pmPhone;
  document.getElementById('cfg-pm-id').value = s.pmId;
  document.getElementById('cfg-binance').value = s.binanceId;
  document.getElementById('cfg-pin').value = s.adminPin || '1234';
}

function saveSettings() {
  state.settings.storeName = document.getElementById('cfg-store-name').value.trim() || 'Mi Tienda';
  state.settings.whatsapp = document.getElementById('cfg-whatsapp').value.trim();
  state.settings.bcvRate = parseFloat(document.getElementById('cfg-bcv').value) || 64.50;
  state.settings.pmBank = document.getElementById('cfg-pm-bank').value.trim();
  state.settings.pmPhone = document.getElementById('cfg-pm-phone').value.trim();
  state.settings.pmId = document.getElementById('cfg-pm-id').value.trim();
  state.settings.binanceId = document.getElementById('cfg-binance').value.trim();
  state.settings.adminPin = document.getElementById('cfg-pin').value.trim() || '1234';

  saveState();
  if (isSupabaseEnabled()) {
    sbFetch('store_settings?id=eq.1', {
      method: 'PATCH',
      body: JSON.stringify({
        store_name: state.settings.storeName,
        whatsapp: state.settings.whatsapp,
        bcv_rate: state.settings.bcvRate,
        pm_bank: state.settings.pmBank,
        pm_phone: state.settings.pmPhone,
        pm_id: state.settings.pmId,
        binance_id: state.settings.binanceId,
        admin_pin: state.settings.adminPin
      })
    }).catch(err => console.warn('Error guardando settings en Supabase:', err));
  }
  updateStoreHeader();
  renderAdminPanel();
  alert('Configuración guardada correctamente.');
}

// -------------------------------------------------------------------------
// INICIALIZACIÓN
// -------------------------------------------------------------------------
async function initApp() {
  await syncFromSupabase();
  updateStoreHeader();
  renderCategories();
  renderProducts();
  updateCartUI();
  fetchRealBCV(false);
}

initApp();
