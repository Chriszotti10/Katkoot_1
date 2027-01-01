let scomparti = [];
let products = [];
let currentScomparto = null;
let currentMovementId = null;

document.addEventListener('DOMContentLoaded', () => {
  if (!window.firebaseConfig || !window.firebaseConfig.apiKey) {
    document.getElementById('app').innerHTML = '<div style="padding:40px;text-align:center;"><h1>Configurazione mancante</h1></div>';
    return;
  }

  firebase.initializeApp(window.firebaseConfig);
  const db = firebase.firestore();
  db.enablePersistence({ synchronizeTabs: true }).catch(err => {
    console.warn('Persistence:', err.code);
  });

  // Stato connessione
  function updateOnlineStatus() {
    const status = document.getElementById('connection-status');
    const banner = document.getElementById('offline-banner');
    if (navigator.onLine) {
      status?.classList.remove('offline');
      if (banner) banner.style.display = 'none';
    } else {
      status?.classList.add('offline');
      if (banner) banner.style.display = 'block';
    }
  }
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);
  updateOnlineStatus();

  // Scomparti
  db.collection('scomparti').orderBy('nome').onSnapshot(snap => {
    scomparti = [];
    snap.forEach(d => scomparti.push({ id: d.id, ...d.data() }));
    renderScomparti();
  });

  // Prodotti
  db.collection('prodotti').onSnapshot(snap => {
    products = [];
    snap.forEach(d => products.push({ id: d.id, ...d.data() }));
    if (currentScomparto) renderProducts();
  });

  document.getElementById('search-input')?.addEventListener('input', e => {
    if (currentScomparto) renderProducts(e.target.value.trim().toLowerCase());
  });

  document.getElementById('global-search')?.addEventListener('input', e => {
    const q = e.target.value.trim().toLowerCase();
    renderGlobalSearch(q);
  });

  document.getElementById('product-image')?.addEventListener('change', e => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = ev => {
        document.getElementById('image-preview').src = ev.target.result;
        document.getElementById('image-preview').style.display = 'block';
      };
      reader.readAsDataURL(file);
    }
  });

  document.querySelectorAll('.modal-overlay').forEach(o => {
    o.addEventListener('click', e => { if (e.target === o) o.classList.remove('active'); });
  });
});

function renderGlobalSearch(query) {
  const results = document.getElementById('global-results');
  const grid = document.getElementById('scomparti-list');
  if (!query) {
    results.style.display = 'none';
    grid.style.display = 'grid';
    return;
  }
  const filtered = products.filter(p => p.nome.toLowerCase().includes(query));
  grid.style.display = 'none';
  results.style.display = 'block';

  if (filtered.length === 0) {
    results.innerHTML = '<p style="text-align:center;color:#64748b;padding:30px;">Nessun prodotto trovato</p>';
    return;
  }

  results.innerHTML = filtered.map(p => {
    const s = scomparti.find(x => x.id === p.scompartoId);
    const low = p.quantita <= (p.quantitaMinima || 0);
    const img = p.imageUrl || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="48" height="48"%3E%3Crect fill="%23f1f5f9" width="48" height="48"/%3E%3Ctext x="24" y="30" text-anchor="middle" font-size="18"%3E📦%3C/text%3E%3C/svg%3E';
    return `
      <div class="product-card ${low ? 'low-stock' : ''}" onclick="openScomparto('${p.scompartoId}', '${escapeHtml(s?.nome || '')}')" style="cursor:pointer;">
        <img class="product-img" src="${img}" alt="" style="width:48px;height:48px;" />
        <div class="product-info">
          <div class="product-name">${escapeHtml(p.nome)}</div>
          <div class="product-qty ${low ? 'low' : ''}">${p.quantita}</div>
          <div class="product-meta">${escapeHtml(s?.nome || 'Scomparto')} ${low ? '• Sotto scorta' : ''}</div>
        </div>
      </div>`;
  }).join('');
}

function renderScomparti() {
  const list = document.getElementById('scomparti-list');
  if (!list) return;
  list.innerHTML = scomparti.map(s => `
    <div class="scomparto-card" onclick="openScomparto('${s.id}', '${escapeHtml(s.nome)}')">
      <div class="scomparto-icon">📦</div>
      <div class="scomparto-name">${escapeHtml(s.nome)}</div>
    </div>
  `).join('') || '<p style="text-align:center;color:#64748b;grid-column:1/-1;padding:40px;">Nessuno scomparto ancora</p>';
}

function openScomparto(id, nome) {
  currentScomparto = { id, nome };
  document.getElementById('home-view').style.display = 'none';
  document.getElementById('scomparto-view').style.display = 'block';
  document.getElementById('page-title').textContent = nome;
  document.getElementById('back-btn').style.display = 'block';
  renderProducts();
}

function goBack() {
  currentScomparto = null;
  document.getElementById('home-view').style.display = 'block';
  document.getElementById('scomparto-view').style.display = 'none';
  document.getElementById('page-title').textContent = 'KATKOOT';
  document.getElementById('back-btn').style.display = 'none';
  document.getElementById('search-input').value = '';
  document.getElementById('global-search').value = '';
  document.getElementById('global-results').style.display = 'none';
  document.getElementById('scomparti-list').style.display = 'grid';
}

function renderProducts(search = '') {
  const list = document.getElementById('product-list');
  const empty = document.getElementById('empty-state');
  let filtered = products.filter(p => p.scompartoId === currentScomparto.id);
  if (search) filtered = filtered.filter(p => p.nome.toLowerCase().includes(search));

  if (filtered.length === 0) {
    list.innerHTML = '';
    empty.style.display = 'block';
    return;
  }
  empty.style.display = 'none';

  list.innerHTML = filtered.map(p => {
    const low = p.quantita <= (p.quantitaMinima || 0);
    const img = p.imageUrl || 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="64"%3E%3Crect fill="%23f1f5f9" width="64" height="64"/%3E%3Ctext x="32" y="38" text-anchor="middle" font-size="24"%3E📦%3C/text%3E%3C/svg%3E';
    return `
      <div class="product-card ${low ? 'low-stock' : ''}">
        <img class="product-img" src="${img}" alt="" />
        <div class="product-info">
          <div class="product-name">${escapeHtml(p.nome)}</div>
          <div class="product-qty ${low ? 'low' : ''}">${p.quantita}</div>
          <div class="product-meta">Min: ${p.quantitaMinima || 0}${low ? ' • Sotto scorta' : ''}</div>
          <div class="product-actions">
            <button class="btn-action btn-carico" onclick="openMovement('${p.id}')">Carico</button>
            <button class="btn-action btn-scarico" onclick="openMovement('${p.id}')">Scarico</button>
            <button class="btn-action btn-edit" onclick="openEditProduct('${p.id}')">✏️</button>
            <button class="btn-action btn-delete" onclick="deleteProduct('${p.id}')">🗑️</button>
          </div>
        </div>
      </div>`;
  }).join('');
}

// Scomparti
function openScompartoModal() {
  document.getElementById('scomparto-name').value = '';
  document.getElementById('scomparto-modal').classList.add('active');
}
function closeScompartoModal() { document.getElementById('scomparto-modal').classList.remove('active'); }

async function createScomparto() {
  const nome = document.getElementById('scomparto-name').value.trim();
  if (!nome) return showToast('Inserisci un nome');
  try {
    await firebase.firestore().collection('scomparti').add({
      nome,
      createdAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    closeScompartoModal();
    showToast(navigator.onLine ? 'Scomparto creato' : 'Salvato offline');
  } catch (e) {
    if (!navigator.onLine) {
      showToast('Salvato offline');
      closeScompartoModal();
    } else {
      showToast('Errore creazione');
    }
  }
}

// Prodotti
function openProductModal() {
  document.getElementById('product-modal-title').textContent = 'Nuovo prodotto';
  document.getElementById('product-id').value = '';
  document.getElementById('product-name').value = '';
  document.getElementById('product-qty').value = '0';
  document.getElementById('product-min').value = '5';
  document.getElementById('product-notes').value = '';
  document.getElementById('product-image').value = '';
  document.getElementById('image-preview').style.display = 'none';
  document.getElementById('product-modal').classList.add('active');
}

function openEditProduct(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  document.getElementById('product-modal-title').textContent = 'Modifica prodotto';
  document.getElementById('product-id').value = id;
  document.getElementById('product-name').value = p.nome;
  document.getElementById('product-qty').value = p.quantita;
  document.getElementById('product-min').value = p.quantitaMinima || 0;
  document.getElementById('product-notes').value = p.note || '';
  if (p.imageUrl) {
    document.getElementById('image-preview').src = p.imageUrl;
    document.getElementById('image-preview').style.display = 'block';
  } else {
    document.getElementById('image-preview').style.display = 'none';
  }
  document.getElementById('product-modal').classList.add('active');
}

function closeProductModal() { document.getElementById('product-modal').classList.remove('active'); }

async function saveProduct() {
  const id = document.getElementById('product-id').value;
  const nome = document.getElementById('product-name').value.trim();
  if (!nome) return showToast('Nome obbligatorio');

  const data = {
    nome,
    quantita: parseInt(document.getElementById('product-qty').value) || 0,
    quantitaMinima: parseInt(document.getElementById('product-min').value) || 0,
    note: document.getElementById('product-notes').value.trim(),
    scompartoId: currentScomparto.id,
    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
  };

  const file = document.getElementById('product-image').files[0];
  try {
    if (file) {
      // Comprimi l'immagine prima dell'upload (utile sul telefono)
      const compressed = await compressImage(file, 0.7, 1200);
      const formData = new FormData();
      formData.append('file', compressed);
      formData.append('upload_preset', 'katkoot_upload');

      const res = await fetch('https://api.cloudinary.com/v1_1/Sacsnhke/image/upload', {
        method: 'POST',
        body: formData
      });
      const json = await res.json();
      if (json.secure_url) {
        data.imageUrl = json.secure_url;
      } else {
        console.error('Cloudinary response:', json);
        throw new Error(json.error?.message || 'Upload fallito');
      }
    } else if (id) {
      const existing = products.find(p => p.id === id);
      if (existing?.imageUrl) data.imageUrl = existing.imageUrl;
    }

    if (id) {
      await firebase.firestore().collection('prodotti').doc(id).update(data);
      showToast(navigator.onLine ? 'Prodotto aggiornato' : 'Salvato offline');
    } else {
      await firebase.firestore().collection('prodotti').add(data);
      showToast(navigator.onLine ? 'Prodotto aggiunto' : 'Salvato offline');
    }
    closeProductModal();
  } catch (e) {
    console.error(e);
    if (!navigator.onLine) {
      showToast('Salvato offline (si sincronizzerà dopo)');
      closeProductModal();
    } else {
      showToast('Errore: ' + (e.message || 'salvataggio'));
    }
  }
}

async function deleteProduct(id) {
  if (!confirm('Eliminare questo prodotto?')) return;
  try {
    await firebase.firestore().collection('prodotti').doc(id).delete();
    showToast('Eliminato');
  } catch (e) { showToast('Errore'); }
}

// Movimenti
function openMovement(id) {
  const p = products.find(x => x.id === id);
  if (!p) return;
  currentMovementId = id;
  document.getElementById('movement-product-name').textContent = p.nome;
  document.getElementById('movement-current-qty').textContent = p.quantita;
  document.getElementById('movement-qty').value = '1';
  document.getElementById('movement-modal').classList.add('active');
}
function closeMovementModal() { document.getElementById('movement-modal').classList.remove('active'); currentMovementId = null; }

async function doMovement(type) {
  if (!currentMovementId) return;
  const qty = parseInt(document.getElementById('movement-qty').value) || 0;
  if (qty <= 0) return showToast('Quantità non valida');
  const p = products.find(x => x.id === currentMovementId);
  let newQty = type === 'in' ? p.quantita + qty : p.quantita - qty;
  if (newQty < 0) return showToast('Quantità insufficiente');
  try {
    await firebase.firestore().collection('prodotti').doc(currentMovementId).update({
      quantita: newQty,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    });
    showToast(navigator.onLine ? (type === 'in' ? `+${qty}` : `-${qty}`) : 'Salvato offline');
    closeMovementModal();
  } catch (e) {
    if (!navigator.onLine) {
      showToast('Salvato offline');
      closeMovementModal();
    } else {
      showToast('Errore');
    }
  }
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2500);
}
function escapeHtml(t) { const d = document.createElement('div'); d.textContent = t; return d.innerHTML; }

// Comprime l'immagine prima dell'upload
function compressImage(file, quality = 0.7, maxWidth = 1200) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const reader = new FileReader();
    reader.onload = e => {
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let w = img.width, h = img.height;
        if (w > maxWidth) {
          h = Math.round(h * maxWidth / w);
          w = maxWidth;
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        canvas.toBlob(blob => {
          if (blob) resolve(new File([blob], file.name, { type: 'image/jpeg' }));
          else reject(new Error('Compressione fallita'));
        }, 'image/jpeg', quality);
      };
      img.onerror = () => reject(new Error('Immagine non valida'));
      img.src = e.target.result;
    };
    reader.onerror = () => reject(new Error('Lettura file fallita'));
    reader.readAsDataURL(file);
  });
}

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}));
}
