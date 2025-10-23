// Firebase modular SDK imports
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-app.js';
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut, createUserWithEmailAndPassword, updateProfile } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-auth.js';
import { getFirestore, collection, addDoc, doc, setDoc, getDoc, getDocs, updateDoc, query, where, orderBy, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.13.2/firebase-firestore.js';

// 1) Replace with your Firebase config (from Firebase Console > Project Settings > General > Your apps > Web app)
const firebaseConfig = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.appspot.com",
  messagingSenderId: "YOUR_SENDER_ID",
  appId: "YOUR_APP_ID"
};

// Init
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// UI helpers
const $ = s => document.querySelector(s);
const $$ = s => document.querySelectorAll(s);
const fmt = n => Number(n||0).toFixed(2);

// Elements
const authView = $('#authView');
const appView = $('#appView');
const registerCard = $('#registerCard');
const userEmail = $('#userEmail');
const btnSignOut = $('#btnSignOut');

// Auth
onAuthStateChanged(auth, async (user) => {
  if (user) {
    userEmail.textContent = user.email || '';
    authView.hidden = true;
    appView.hidden = false;
    document.getElementById('year').textContent = new Date().getFullYear();
    loadOrders();
  } else {
    authView.hidden = false;
    appView.hidden = true;
  }
});

$('#linkToRegister').addEventListener('click', (e)=>{
  e.preventDefault();
  registerCard.hidden = false;
});
$('#linkToSignIn').addEventListener('click', (e)=>{
  e.preventDefault();
  registerCard.hidden = true;
});

document.getElementById('signInForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const email = $('#siEmail').value.trim();
  const password = $('#siPassword').value;
  try {
    await signInWithEmailAndPassword(auth, email, password);
  } catch (err) {
    alert(err.message);
  }
});

document.getElementById('signUpForm').addEventListener('submit', async (e)=>{
  e.preventDefault();
  const email = $('#suEmail').value.trim();
  const password = $('#suPassword').value;
  const shopName = $('#suShop').value.trim();
  try {
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: shopName });
    // Create a shop doc keyed by uid
    await setDoc(doc(db, 'shops', cred.user.uid), {
      name: shopName,
      ownerUid: cred.user.uid,
      createdAt: serverTimestamp()
    });
  } catch (err) {
    alert(err.message);
  }
});

btnSignOut.addEventListener('click', ()=> signOut(auth));

// Firestore references
function shopOrdersRef(uid){
  return collection(db, 'shops', uid, 'orders');
}

// App state
let currentDocId = null;

// List & search
async function loadOrders(){
  const user = auth.currentUser;
  if(!user) return;
  const qText = ($('#search').value||'').toLowerCase();
  const status = $('#statusFilter').value;

  // Simple fetch-all then filter client-side. For large datasets, add Firestore queries and indexes.
  const snap = await getDocs(shopOrdersRef(user.uid));
  const arr = [];
  snap.forEach(d => arr.push({ id: d.id, ...d.data() }));

  const filtered = arr.filter(o => {
    const hay = [o.roNumber, o.customer?.name, o.vehicle?.year, o.vehicle?.make, o.vehicle?.model].join(' ').toLowerCase();
    const st = !status || o.status === status;
    return hay.includes(qText) && st;
  }).sort((a,b)=> (b.updatedAt?.toMillis?.() || 0) - (a.updatedAt?.toMillis?.() || 0));

  renderList(filtered);
}

function renderList(list){
  const ul = $('#orderList');
  ul.innerHTML = '';
  for(const o of list){
    const li = document.createElement('li');
    const updated = o.updatedAt?.toDate ? o.updatedAt.toDate().toLocaleString() : '';
    li.innerHTML = `<strong>#${o.roNumber || '(no RO)'} — ${o.customer?.name||'Unnamed'}</strong>
      <div class="meta">${o.vehicle?.year||''} ${o.vehicle?.make||''} ${o.vehicle?.model||''}</div>
      <div class="meta">${o.status||''} · $${fmt(o.totals?.grand||0)} · updated ${updated}</div>`;
    li.onclick = ()=> loadOrder(o.id);
    ul.appendChild(li);
  }
}

$('#search').addEventListener('input', loadOrders);
$('#statusFilter').addEventListener('change', loadOrders);

// Parts rows
function addPartRow(name='', qty=1, unit=0){
  const tr = document.createElement('tr');
  tr.innerHTML = `<td><input value="${name}"></td>
    <td><input type="number" step="1" min="0" value="${qty}"></td>
    <td><input type="number" step="0.01" min="0" value="${unit}"></td>
    <td><input type="number" step="0.01" min="0" value="0" readonly></td>
    <td><button type="button" class="remove-row">✕</button></td>`;
  tr.querySelector('.remove-row').onclick = () => { tr.remove(); recalc(); };
  tr.querySelectorAll('input').forEach(inp => inp.addEventListener('input', recalc));
  document.querySelector('#partsTable tbody').appendChild(tr);
  recalc();
}
document.getElementById('addPart').addEventListener('click', ()=> addPartRow());

// Calculations
['laborHours','laborRate','taxRate','discount','fees'].forEach(id => {
  document.getElementById(id).addEventListener('input', recalc);
});
function recalc(){
  const hours = Number($('#laborHours').value||0);
  const rate = Number($('#laborRate').value||0);
  const labor = hours * rate;
  $('#laborSubtotal').value = fmt(labor);

  let partsSubtotal = 0;
  document.querySelectorAll('#partsTable tbody tr').forEach(tr => {
    const inputs = tr.querySelectorAll('input');
    const qty = Number(inputs[1].value||0);
    const unit = Number(inputs[2].value||0);
    const line = qty * unit;
    inputs[3].value = fmt(line);
    partsSubtotal += line;
  });
  $('#partsSubtotal').value = fmt(partsSubtotal);

  const taxRate = Number($('#taxRate').value||0)/100;
  const discount = Number($('#discount').value||0);
  const fees = Number($('#fees').value||0);
  const taxAmount = (partsSubtotal + labor) * taxRate;
  $('#taxAmount').value = fmt(taxAmount);
  const grand = Math.max(0, partsSubtotal + labor + taxAmount + fees - discount);
  $('#grandTotal').value = fmt(grand);
}

// Data binding
function getFormData(){
  const parts = Array.from(document.querySelectorAll('#partsTable tbody tr')).map(tr => {
    const [name, qty, unit, line] = tr.querySelectorAll('input');
    return {
      name: name.value.trim(),
      qty: Number(qty.value||0),
      unit: Number(unit.value||0),
      line: Number(line.value||0),
    };
  });

  const laborHours = Number($('#laborHours').value||0);
  const laborRate = Number($('#laborRate').value||0);
  const laborSubtotal = laborHours * laborRate;

  const partsSubtotal = parts.reduce((s,p)=> s + p.qty * p.unit, 0);
  const taxRate = Number($('#taxRate').value||0);
  const discount = Number($('#discount').value||0);
  const fees = Number($('#fees').value||0);
  const taxAmount = (partsSubtotal + laborSubtotal) * (taxRate/100);
  const grandTotal = Math.max(0, partsSubtotal + laborSubtotal + taxAmount + fees - discount);

  return {
    roNumber: $('#roNumber').value.trim(),
    status: $('#status').value,
    openedOn: $('#openedOn').value,
    dueBy: $('#dueBy').value,
    customer: {
      name: $('#custName').value.trim(),
      phone: $('#custPhone').value.trim(),
      email: $('#custEmail').value.trim(),
      address: $('#custAddress').value.trim()
    },
    vehicle: {
      year: $('#vehYear').value.trim(),
      make: $('#vehMake').value.trim(),
      model: $('#vehModel').value.trim(),
      vin: $('#vehVIN').value.trim(),
      plate: $('#vehPlate').value.trim(),
      mileage: $('#vehMileage').value.trim()
    },
    work: {
      complaint: $('#complaint').value.trim(),
      diagnosis: $('#diagnosis').value.trim()
    },
    labor: { hours: laborHours, rate: laborRate, subtotal: laborSubtotal },
    parts,
    totals: {
      parts: partsSubtotal,
      taxRate, taxAmount, fees, discount,
      grand: grandTotal
    },
    payment: {
      status: $('#paymentStatus').value,
      notes: $('#paymentNotes').value.trim()
    },
    updatedAt: serverTimestamp()
  };
}

function setFormData(o){
  currentDocId = o?.id || null;
  $('#roNumber').value = o?.roNumber || '';
  $('#status').value = o?.status || 'In Progress';
  $('#openedOn').value = o?.openedOn || '';
  $('#dueBy').value = o?.dueBy || '';
  $('#custName').value = o?.customer?.name || '';
  $('#custPhone').value = o?.customer?.phone || '';
  $('#custEmail').value = o?.customer?.email || '';
  $('#custAddress').value = o?.customer?.address || '';
  $('#vehYear').value = o?.vehicle?.year || '';
  $('#vehMake').value = o?.vehicle?.make || '';
  $('#vehModel').value = o?.vehicle?.model || '';
  $('#vehVIN').value = o?.vehicle?.vin || '';
  $('#vehPlate').value = o?.vehicle?.plate || '';
  $('#vehMileage').value = o?.vehicle?.mileage || '';
  $('#complaint').value = o?.work?.complaint || '';
  $('#diagnosis').value = o?.work?.diagnosis || '';
  $('#laborHours').value = o?.labor?.hours ?? 0;
  $('#laborRate').value = o?.labor?.rate ?? 120;
  $('#laborSubtotal').value = fmt(o?.labor?.subtotal ?? 0);
  $('#taxRate').value = o?.totals?.taxRate ?? 6.625;
  $('#discount').value = o?.totals?.discount ?? 0;
  $('#fees').value = o?.totals?.fees ?? 0;
  $('#partsSubtotal').value = fmt(o?.totals?.parts ?? 0);
  $('#taxAmount').value = fmt(o?.totals?.taxAmount ?? 0);
  $('#grandTotal').value = fmt(o?.totals?.grand ?? 0);
  $('#paymentStatus').value = o?.payment?.status || 'Unpaid';
  $('#paymentNotes').value = o?.payment?.notes || '';

  const tbody = document.querySelector('#partsTable tbody');
  tbody.innerHTML = '';
  (o?.parts || []).forEach(p => addPartRow(p.name, p.qty, p.unit));
}

async function saveOrder(){
  const user = auth.currentUser;
  if(!user) return alert('Not signed in.');
  const data = getFormData();
  const colRef = shopOrdersRef(user.uid);
  if (currentDocId){
    await updateDoc(doc(db, 'shops', user.uid, 'orders', currentDocId), data);
  } else {
    const d = await addDoc(colRef, data);
    currentDocId = d.id;
  }
  await loadOrders();
  alert('Saved.');
}

async function loadOrder(id){
  const user = auth.currentUser;
  if(!user) return;
  const d = await getDoc(doc(db, 'shops', user.uid, 'orders', id));
  if (d.exists()){
    setFormData({ id: d.id, ...d.data() });
  }
}

// Buttons
document.getElementById('btnNew').addEventListener('click', ()=>{
  setFormData({});
  document.getElementById('openedOn').valueAsDate = new Date();
  document.querySelector('#partsTable tbody').innerHTML = '';
  addPartRow();
});
document.getElementById('btnSave').addEventListener('click', saveOrder);
document.getElementById('btnExportCSV').addEventListener('click', exportCSV);

// Export CSV
async function exportCSV(){
  const user = auth.currentUser;
  if(!user) return;
  const snap = await getDocs(shopOrdersRef(user.uid));
  const header = ['RO','Status','Opened','Due','Customer','Phone','Email','Vehicle','Mileage','LaborHours','LaborRate','LaborSubtotal','PartsSubtotal','TaxRate','Tax','Fees','Discount','Grand','PaymentStatus'];
  const rows = [header];
  snap.forEach(d => {
    const o = d.data();
    rows.push([
      o.roNumber, o.status, o.openedOn, o.dueBy,
      o.customer?.name, o.customer?.phone, o.customer?.email,
      [o.vehicle?.year, o.vehicle?.make, o.vehicle?.model].filter(Boolean).join(' '),
      o.vehicle?.mileage,
      o.labor?.hours, o.labor?.rate, fmt(o.labor?.subtotal),
      fmt(o.totals?.parts), o.totals?.taxRate, fmt(o.totals?.taxAmount),
      fmt(o.totals?.fees), fmt(o.totals?.discount),
      fmt(o.totals?.grand), o.payment?.status
    ]);
  });
  const csv = rows.map(r => r.map(v => `"${String(v??'').replaceAll('"','""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv'});
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = 'repair_orders.csv'; a.click();
  setTimeout(()=> URL.revokeObjectURL(url), 500);
}
