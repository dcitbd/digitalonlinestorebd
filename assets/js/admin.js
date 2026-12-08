/* ==========================================================================
   Digital Online Store BD - Admin Panel Logic
   NOTE: No right-click restriction inside Admin Panel per security spec!
   ========================================================================== */

// Strict Admin Auth Guard
const currentAdmin = DB.getCurrentAdmin();
if (!currentAdmin) {
  window.location.href = 'admin-login.html';
}

let admCustFilter = 'All';
let admOrdFilter = 'All';
let admSrvFilter = 'All';
let admPayFilter = 'All';
let uploadedServiceImgData = '';
let admMainChartInst = null;
let admCustChartInst = null;

const ADM_TITLES = {
  dashboard: 'এডমিন ড্যাশবোর্ড',
  customers: 'কাস্টমার লিস্ট',
  orders: 'অর্ডার লিস্ট',
  services: 'সার্ভিস লিস্ট',
  'add-service': 'এড সার্ভিস',
  'home-products': 'হোম পেজ প্রোডাক্ট',
  payments: 'পেমেন্ট রিকোয়েস্ট',
  blocklist: 'ব্লক লিস্ট',
  settings: 'অডিও ও সেটিংস'
};

function toggleAdmSidebar(open) {
  document.getElementById('admSidebar').classList.toggle('open', open);
  document.getElementById('admSidebarBackdrop').classList.toggle('show', open);
}

function switchAdmSection(sec) {
  document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('adm-' + sec);
  if (target) target.classList.add('active');
  document.querySelectorAll('.sidebar-link').forEach(a => {
    a.classList.toggle('active', a.getAttribute('data-section') === sec);
  });
  document.getElementById('admTopTitle').textContent = ADM_TITLES[sec] || 'এডমিন প্যানেল';
  toggleAdmSidebar(false);
  if (sec === 'add-service' && !document.getElementById('srvEditModeId').value) {
    initAutoServiceId();
  }
  refreshAdminPanel();
}

function adminLogout() {
  DB.clearSession();
  window.location.href = 'admin-login.html';
}

function refreshAdminPanel() {
  const db = DB.load();

  // Sidebar Badges
  const pendingCust = db.customers.filter(c => c.status === 'Pending').length;
  const pendingOrd = db.orders.filter(o => o.status === 'Pending').length;
  const pendingPay = db.recharges.filter(r => r.status === 'Pending').length;
  document.getElementById('sbPendingCustBadge').textContent = pendingCust;
  document.getElementById('sbPendingOrdBadge').textContent = pendingOrd;
  document.getElementById('sbPendingPayBadge').textContent = pendingPay;

  // Dashboard Stats
  const totalRevenue = db.orders
    .filter(o => o.status !== 'Cancelled')
    .reduce((sum, o) => sum + Number(o.price || 0), 0);

  document.getElementById('admStatCustTotal').textContent = db.customers.length;
  document.getElementById('admStatOrdPending').textContent = pendingOrd;
  document.getElementById('admStatOrdDelivered').textContent = db.orders.filter(o => o.status === 'Delivered').length;
  document.getElementById('admStatRevenue').textContent = formatBDT(totalRevenue);
  document.getElementById('admStatCustVerified').textContent = db.customers.filter(c => c.status === 'Verified').length;
  document.getElementById('admStatCustPending').textContent = pendingCust;
  document.getElementById('admStatSrvActive').textContent = db.services.filter(s => s.status === 'Active').length;
  document.getElementById('admStatPayPending').textContent = pendingPay;

  renderAdminCharts(db);
  renderAdminCustomers(db);
  renderAdminOrders(db);
  renderAdminServices(db);
  renderAdminHomeProducts(db);
  renderAdminPayments(db);
  renderAdminBlocklist(db);
  populateSettingsForms(db);
}

// Admin Charts
function renderAdminCharts(db) {
  const ctx1 = document.getElementById('admMainChart');
  const ctx2 = document.getElementById('admCustChart');
  if (!ctx1 || !ctx2 || typeof Chart === 'undefined') return;

  const isLight = document.body.classList.contains('light-mode');
  const tickColor = isLight ? '#475569' : '#94a3b8';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.12)';

  const textOrders = db.orders.filter(o => o.serviceType === 'Text Type').length;
  const docOrders = db.orders.filter(o => o.serviceType === 'Documents Type').length;
  const autoOrders = db.orders.filter(o => o.serviceType === 'Auto Generated').length;

  if (admMainChartInst) admMainChartInst.destroy();
  admMainChartInst = new Chart(ctx1, {
    type: 'bar',
    data: {
      labels: ['টেক্সট ফাইল অর্ডার', 'ডকুমেন্টস ফাইল অর্ডার', 'অটো ফাইল অর্ডার'],
      datasets: [{
        label: 'মোট অর্ডার সংখ্যা',
        data: [textOrders, docOrders, autoOrders],
        backgroundColor: ['#3b82f6', '#ff6b2b', '#00e5ff'],
        borderRadius: 10
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: tickColor }, grid: { display: false } },
        y: { ticks: { color: tickColor, stepSize: 1 }, grid: { color: gridColor } }
      }
    }
  });

  if (admCustChartInst) admCustChartInst.destroy();
  admCustChartInst = new Chart(ctx2, {
    type: 'doughnut',
    data: {
      labels: ['ভেরিফাইড', 'পেন্ডিং', 'ব্লকড', 'রিজেক্টেড'],
      datasets: [{
        data: [
          db.customers.filter(c => c.status === 'Verified').length,
          db.customers.filter(c => c.status === 'Pending').length,
          db.customers.filter(c => c.status === 'Blocked').length,
          db.customers.filter(c => c.status === 'Rejected').length
        ],
        backgroundColor: ['#10b981', '#f59e0b', '#f43f5e', '#64748b'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { position: 'bottom', labels: { color: tickColor } } }
    }
  });
}

// ==========================================================================
// 2. CUSTOMER LIST MANAGEMENT
// ==========================================================================
function renderAdminCustomers(db) {
  const filters = ['All', 'Verified', 'Pending', 'Rejected', 'Blocked'];
  const labels = { All: 'সকল', Verified: 'ভেরিফাইড', Pending: 'পেন্ডিং', Rejected: 'রিজেক্টেড', Blocked: 'ব্লকড' };

  document.getElementById('admCustFilters').innerHTML = filters.map(f => {
    const cnt = f === 'All' ? db.customers.length : db.customers.filter(c => c.status === f).length;
    return `<button class="counter-filter-btn ${admCustFilter === f ? 'active' : ''}" onclick="setAdmCustFilter('${f}')">
      <span>${labels[f]}</span><span class="counter-badge-num">${cnt}</span>
    </button>`;
  }).join('');

  const list = admCustFilter === 'All' ? db.customers : db.customers.filter(c => c.status === admCustFilter);
  const tbody = document.getElementById('admCustomersBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-4">কোনো কাস্টমার পাওয়া যায়নি।</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(c => `
    <tr>
      <td><span class="font-code small text-info">${escHtml(c.id)}</span><br><strong>${escHtml(c.name)}</strong></td>
      <td class="small">${escHtml(c.email)}<br><span class="font-code text-secondary">${escHtml(c.mobile)}</span></td>
      <td class="small">${escHtml(c.address || '-')}</td>
      <td class="font-digital fw-bold text-success">${formatBDT(c.balance)}</td>
      <td>${getStatusBadge(c.status)}</td>
      <td>
        <div class="d-flex flex-wrap gap-1">
          ${c.status !== 'Verified' ? `<button class="btn btn-sm btn-success" onclick="quickUpdateCustStatus('${c.id}','Verified')" title="অ্যাপ্রুভ / ভেরিফাইড"><i class="fas fa-check"></i></button>` : ''}
          <button class="btn btn-sm btn-outline-info" onclick="openCustomerModal('${c.id}')" title="এডিট / পাসওয়ার্ড আপডেট"><i class="fas fa-edit"></i></button>
          <button class="btn btn-sm btn-outline-danger" onclick="deleteCustomer('${c.id}')" title="ডিলিট"><i class="fas fa-trash"></i></button>
        </div>
      </td>
    </tr>
  `).join('');
}

function setAdmCustFilter(f) { admCustFilter = f; refreshAdminPanel(); }

// Customer restriction reason helpers (frontend only; uses existing customer records).
const CUSTOMER_RESTRICTED_STATUSES = ['Rejected', 'Blocked'];

function getCustomerRejectionReason(customer) {
  if (!customer) return '';
  return String(
    customer.statusReason ||
    customer.rejectionReason ||
    customer.blockReason ||
    customer.blockedReason ||
    customer.rejectReason ||
    customer.rejectedReason ||
    customer.rejection_reason ||
    customer.reject_reason ||
    ''
  ).trim();
}

function isCustomerRestrictedStatus(status) {
  return CUSTOMER_RESTRICTED_STATUSES.includes(status);
}

function clearCustomerRestrictionReason(customer) {
  if (!customer) return;
  [
    'statusReason', 'rejectionReason', 'blockReason', 'blockedReason',
    'rejectReason', 'rejectedReason', 'rejection_reason', 'reject_reason'
  ].forEach(key => delete customer[key]);
}

function saveCustomerRestrictionReason(customer, reason, status) {
  if (!customer) return;
  const cleanReason = String(reason || '').trim();
  // Keep rejectionReason for compatibility with the existing login page and
  // statusReason as a neutral field shared by Blocked and Rejected accounts.
  customer.rejectionReason = cleanReason;
  customer.statusReason = cleanReason;
  if (status === 'Blocked') customer.blockReason = cleanReason;
  else delete customer.blockReason;
  delete customer.blockedReason;
  delete customer.rejectReason;
  delete customer.rejectedReason;
  delete customer.rejection_reason;
  delete customer.reject_reason;
}

// The customer edit form lives inside a Bootstrap modal. Putting a SweetAlert
// input on top of that modal can trigger Bootstrap's focus trap and make the
// textarea appear disabled. Use a normal, enabled textarea inside the form.
function ensureCustomerStatusReasonField() {
  const statusSelect = document.getElementById('cmStatus');
  const modalBody = document.querySelector('#customerModalForm .modal-body');
  if (!statusSelect || !modalBody) return null;

  let wrap = document.getElementById('cmStatusReasonWrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'cmStatusReasonWrap';
    wrap.className = 'col-12 d-none';
    wrap.innerHTML = `
      <label for="cmStatusReason" class="form-label fw-semibold" id="cmStatusReasonLabel">
        <i class="fas fa-comment-alt text-warning me-1"></i>ব্লক / রিজেক্ট করার কারণ <span class="text-danger">*</span>
      </label>
      <textarea id="cmStatusReason" class="form-control" rows="4" maxlength="1000"
        placeholder="কেন কাস্টমারকে ব্লক বা রিজেক্ট করছেন তা লিখুন..."
        autocomplete="off" spellcheck="true"></textarea>
      <small class="text-secondary d-block mt-1">এই কারণটি কাস্টমার লগইন করার সময় দেখতে পাবেন।</small>
      <div class="invalid-feedback">ব্লক বা রিজেক্ট করার কারণ লিখতে হবে।</div>
    `;
    modalBody.appendChild(wrap);
  }

  if (!statusSelect.dataset.reasonFieldBound) {
    statusSelect.addEventListener('change', syncCustomerStatusReasonField);
    statusSelect.dataset.reasonFieldBound = '1';
  }
  syncCustomerStatusReasonField();
  return wrap;
}

function syncCustomerStatusReasonField() {
  const statusSelect = document.getElementById('cmStatus');
  const wrap = document.getElementById('cmStatusReasonWrap');
  const reasonInput = document.getElementById('cmStatusReason');
  const label = document.getElementById('cmStatusReasonLabel');
  if (!statusSelect || !wrap || !reasonInput) return;

  const needsReason = isCustomerRestrictedStatus(statusSelect.value);
  wrap.classList.toggle('d-none', !needsReason);
  reasonInput.disabled = !needsReason;
  reasonInput.required = needsReason;
  reasonInput.readOnly = false;
  reasonInput.classList.remove('is-invalid');

  if (label) {
    label.innerHTML = statusSelect.value === 'Blocked'
      ? '<i class="fas fa-ban text-danger me-1"></i>ব্লক করার কারণ <span class="text-danger">*</span>'
      : '<i class="fas fa-comment-alt text-warning me-1"></i>রিজেকশনের কারণ <span class="text-danger">*</span>';
  }
  reasonInput.placeholder = statusSelect.value === 'Blocked'
    ? 'কেন কাস্টমারকে ব্লক করছেন তা লিখুন...'
    : 'কেন কাস্টমারের আবেদন রিজেক্ট করছেন তা লিখুন...';
}

async function askCustomerStatusReason(customerName, existingReason = '', status = 'Rejected') {
  const isBlocked = status === 'Blocked';
  const title = isBlocked ? 'ব্লক করার কারণ লিখুন' : 'রিজেকশনের কারণ লিখুন';
  const inputLabel = isBlocked ? 'ব্লক করার কারণ' : 'রিজেকশনের কারণ';
  const result = await Swal.fire({
    icon: 'warning',
    title,
    text: `${customerName || 'এই কাস্টমার'}-এর ${isBlocked ? 'অ্যাকাউন্ট ব্লক' : 'আবেদন রিজেক্ট'} করার কারণ কাস্টমার লগইন করার সময় দেখবেন।`,
    input: 'textarea',
    inputLabel,
    inputValue: existingReason,
    inputPlaceholder: `${inputLabel} বিস্তারিত লিখুন...`,
    inputAttributes: {
      'aria-label': inputLabel,
      rows: 4,
      maxlength: 1000,
      autocomplete: 'off'
    },
    inputValidator: value => {
      if (!String(value || '').trim()) return `${inputLabel} লিখতে হবে।`;
      return undefined;
    },
    didOpen: () => {
      const input = Swal.getInput();
      if (input) {
        input.disabled = false;
        input.readOnly = false;
        input.removeAttribute('disabled');
        input.focus();
      }
    },
    showCancelButton: true,
    confirmButtonText: isBlocked
      ? '<i class="fas fa-ban me-1"></i> ব্লক করুন'
      : '<i class="fas fa-times-circle me-1"></i> রিজেক্ট করুন',
    cancelButtonText: 'ফিরে যান',
    confirmButtonColor: '#e11d48',
    cancelButtonColor: '#64748b',
    reverseButtons: true,
    allowOutsideClick: false
  });

  return result.isConfirmed ? String(result.value || '').trim() : null;
}

async function quickUpdateCustStatus(id, status) {
  const db = DB.load();
  const c = db.customers.find(x => x.id === id);
  if (!c) return;

  if (isCustomerRestrictedStatus(status)) {
    const reason = await askCustomerStatusReason(c.name, getCustomerRejectionReason(c), status);
    if (reason === null) {
      refreshAdminPanel();
      return;
    }
    saveCustomerRestrictionReason(c, reason, status);
  } else {
    clearCustomerRestrictionReason(c);
  }

  c.status = status;
  const saved = await DB.save(db);
  if (saved === false) {
    showToast('স্ট্যাটাস/কারণ সার্ভারে সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'error');
    return;
  }
  refreshAdminPanel();
  showToast(`${c.name} এর স্ট্যাটাস আপডেট হয়েছে।`, 'success');
}

function openCustomerModal(id = '') {
  const db = DB.load();
  const c = id ? db.customers.find(x => x.id === id) : null;
  document.getElementById('custModalTitle').textContent = c ? 'কাস্টমার এডিট ও পাসওয়ার্ড আপডেট' : 'নতুন কাস্টমার যুক্ত করুন';
  document.getElementById('cmId').value = c ? c.id : '';
  document.getElementById('cmName').value = c ? c.name : '';
  document.getElementById('cmMobile').value = c ? c.mobile : '';
  document.getElementById('cmEmail').value = c ? c.email : '';
  document.getElementById('cmAddress').value = c ? c.address : '';
  document.getElementById('cmBalance').value = c ? c.balance : 0;
  document.getElementById('cmPassword').value = c ? c.password : '';
  document.getElementById('cmStatus').value = c ? c.status : 'Verified';
  ensureCustomerStatusReasonField();
  const reasonInput = document.getElementById('cmStatusReason');
  if (reasonInput) reasonInput.value = c ? getCustomerRejectionReason(c) : '';
  syncCustomerStatusReasonField();
  new bootstrap.Modal(document.getElementById('customerEditModal')).show();
}

document.getElementById('customerModalForm').addEventListener('submit', async function (e) {
  e.preventDefault();
  const db = DB.load();
  const id = document.getElementById('cmId').value;
  const name = document.getElementById('cmName').value.trim();
  const mobile = document.getElementById('cmMobile').value.trim();
  const email = document.getElementById('cmEmail').value.trim().toLowerCase();
  const address = document.getElementById('cmAddress').value.trim();
  const balance = Number(document.getElementById('cmBalance').value) || 0;
  const password = document.getElementById('cmPassword').value.trim();
  const status = document.getElementById('cmStatus').value;
  const reasonInput = document.getElementById('cmStatusReason');
  const statusReason = reasonInput ? reasonInput.value.trim() : '';

  if (isCustomerRestrictedStatus(status) && !statusReason) {
    ensureCustomerStatusReasonField();
    syncCustomerStatusReasonField();
    if (reasonInput) {
      reasonInput.disabled = false;
      reasonInput.classList.add('is-invalid');
      reasonInput.focus();
    }
    showToast(status === 'Blocked' ? 'ব্লক করার কারণ লিখুন।' : 'রিজেকশনের কারণ লিখুন।', 'error');
    return;
  }

  if (id) {
    const c = db.customers.find(x => x.id === id);
    if (!c) return;

    if (isCustomerRestrictedStatus(status)) saveCustomerRestrictionReason(c, statusReason, status);
    else clearCustomerRestrictionReason(c);

    c.name = name;
    c.mobile = mobile;
    c.email = email;
    c.address = address;
    c.balance = balance;
    if (password) c.password = password;
    c.status = status;
  } else {
    if (db.customers.some(x => x.email.toLowerCase() === email || x.mobile === mobile)) {
      showToast('এই ইমেইল বা মোবাইল নাম্বার ইতিমধ্যে নিবন্ধিত আছে।', 'error');
      return;
    }

    const newCustomer = {
      id: DB.nextId('CUS', db.customers),
      name, mobile, email, address,
      password: password || '123456',
      status, balance,
      createdAt: new Date().toISOString()
    };

    if (isCustomerRestrictedStatus(status)) saveCustomerRestrictionReason(newCustomer, statusReason, status);
    db.customers.unshift(newCustomer);
  }

  const saved = await DB.save(db);
  if (saved === false) {
    showToast('কাস্টমার তথ্য সার্ভারে সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।', 'error');
    return;
  }
  bootstrap.Modal.getInstance(document.getElementById('customerEditModal')).hide();
  refreshAdminPanel();
  showToast('কাস্টমার তথ্য সংরক্ষিত হয়েছে।', 'success');
});

// Ensure the reason field exists even before the first customer modal is opened.
ensureCustomerStatusReasonField();

function deleteCustomer(id) {
  Swal.fire({
    icon: 'warning',
    title: 'কাস্টমার ডিলিট করবেন?',
    showCancelButton: true,
    confirmButtonText: 'ডিলিট করুন',
    cancelButtonText: 'বাতিল',
    confirmButtonColor: '#f43f5e'
  }).then(r => {
    if (!r.isConfirmed) return;
    const db = DB.load();
    db.customers = db.customers.filter(c => c.id !== id);
    DB.save(db);
    refreshAdminPanel();
    showToast('কাস্টমার ডিলিট করা হয়েছে।', 'success');
  });
}

// ==========================================================================
// 3. ORDER LIST MANAGEMENT
// ==========================================================================
function renderAdminOrders(db) {
  const filters = ['All', 'Pending', 'Approved', 'Working', 'Delivered', 'Cancelled'];
  const labels = { All: 'সকল', Pending: 'পেন্ডিং', Approved: 'অ্যাপ্রুভড', Working: 'ওয়ার্কিং', Delivered: 'ডেলিভার্ড', Cancelled: 'ক্যানসেল্ড' };

  document.getElementById('admOrderFilters').innerHTML = filters.map(f => {
    const cnt = f === 'All' ? db.orders.length : db.orders.filter(o => o.status === f).length;
    return `<button class="counter-filter-btn ${admOrdFilter === f ? 'active' : ''}" onclick="setAdmOrdFilter('${f}')">
      <span>${labels[f]}</span><span class="counter-badge-num">${cnt}</span>
    </button>`;
  }).join('');

  const list = admOrdFilter === 'All' ? db.orders : db.orders.filter(o => o.status === admOrdFilter);
  const tbody = document.getElementById('admOrdersBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-secondary py-4">কোনো অর্ডার নেই।</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(o => {
    let deliveryCol = '<span class="small text-secondary">এখনও ডেলিভারি হয়নি</span>';
    if (o.deliveryText || o.deliveryLink || o.deliveryFileData) {
      deliveryCol = '';
      if (o.deliveryText) deliveryCol += `<div class="small text-info"><i class="fas fa-align-left me-1"></i>টেক্সট যুক্ত</div>`;
      if (o.deliveryFileData) deliveryCol += `<div class="small text-success"><i class="fas fa-file me-1"></i>${escHtml(o.deliveryFileName || 'Uploaded File')}</div>`;
      if (o.deliveryLink) deliveryCol += `<div class="small"><a href="${escHtml(o.deliveryLink)}" target="_blank" class="text-warning"><i class="fas fa-link me-1"></i>ডেলিভারি লিংক</a></div>`;
    }

    return `
      <tr>
        <td>
          <span class="font-code small text-info">${escHtml(o.customerId)}</span><br>
          <strong>${escHtml(o.customerName)}</strong>
        </td>
        <td>
          <span class="font-code small text-warning">${escHtml(o.id)}</span><br>
          <strong>${escHtml(o.serviceName)}</strong><br>
          <span class="badge bg-info bg-opacity-10 text-info small">${escHtml(o.serviceType)}</span>
          <span class="font-digital small text-success ms-1">${formatBDT(o.price)}</span>
        </td>
        <td class="small" style="max-width:230px;">${escHtml(o.serviceDetails)}</td>
        <td>
          ${deliveryCol}
          <button class="btn btn-xs btn-cyber-outline mt-1 py-0 px-2 small" onclick="openOrderDeliveryModal('${o.id}')">
            <i class="fas fa-upload me-1"></i>ডেলিভারি দিন
          </button>
        </td>
        <td>
          <div class="d-flex gap-1 mb-1">
            <button class="btn btn-sm btn-outline-info" onclick="openOrderDeliveryModal('${o.id}')" title="এডিট / ডেলিভারি"><i class="fas fa-edit"></i></button>
            <button class="btn btn-sm btn-outline-danger" onclick="deleteOrder('${o.id}')" title="ডিলিট"><i class="fas fa-trash"></i></button>
          </div>
          <select class="form-select form-select-sm" style="min-width:130px;" onchange="changeOrderStatus('${o.id}', this.value)">
            ${['Pending', 'Approved', 'Working', 'Delivered', 'Cancelled'].map(st =>
              `<option value="${st}" ${o.status === st ? 'selected' : ''}>${st}</option>`
            ).join('')}
          </select>
        </td>
      </tr>
    `;
  }).join('');
}

function setAdmOrdFilter(f) { admOrdFilter = f; refreshAdminPanel(); }

function changeOrderStatus(orderId, newStatus) {
  const db = DB.load();
  const o = db.orders.find(x => x.id === orderId);
  if (!o) return;
  o.status = newStatus;

  // Auto-refund if Admin cancels/rejects order
  if (newStatus === 'Cancelled' && !o.refunded) {
    o.refunded = true;
    const cust = db.customers.find(c => c.id === o.customerId);
    if (cust) {
      cust.balance = Number(cust.balance) + Number(o.price);
      DB.pushTransaction(db, cust.id, 'Refund', `এডমিন অর্ডার রিজেক্ট - টাকা ফেরত (${o.id})`, o.price, '+', 'Refunded', o.id);
    }
    showToast(`অর্ডার ${o.id} বাতিল করা হয়েছে এবং ${formatBDT(o.price)} কাস্টমারের ব্যালেন্সে ফেরত গেছে।`, 'info');
  } else {
    showToast(`অর্ডার স্ট্যাটাস "${newStatus}" আপডেট হয়েছে।`, 'success');
  }
  DB.save(db);
  refreshAdminPanel();
}

function openOrderDeliveryModal(orderId) {
  const db = DB.load();
  const o = db.orders.find(x => x.id === orderId);
  if (!o) return;
  document.getElementById('odOrderId').value = o.id;
  document.getElementById('odStatus').value = o.status;
  document.getElementById('odText').value = o.deliveryText || '';
  document.getElementById('odLink').value = o.deliveryLink || '';
  document.getElementById('odFile').value = '';
  new bootstrap.Modal(document.getElementById('orderDeliveryModal')).show();
}

document.getElementById('orderDeliveryForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const orderId = document.getElementById('odOrderId').value;
  const newStatus = document.getElementById('odStatus').value;
  const text = document.getElementById('odText').value.trim();
  const link = document.getElementById('odLink').value.trim();
  const fileInput = document.getElementById('odFile');

  const finalize = (fileData, fileName) => {
    const db = DB.load();
    const o = db.orders.find(x => x.id === orderId);
    if (!o) return;
    o.status = newStatus;
    o.deliveryText = text;
    o.deliveryLink = link;
    if (fileData) {
      o.deliveryFileData = fileData;
      o.deliveryFileName = fileName;
    }
    if (newStatus === 'Cancelled' && !o.refunded) {
      o.refunded = true;
      const cust = db.customers.find(c => c.id === o.customerId);
      if (cust) {
        cust.balance = Number(cust.balance) + Number(o.price);
        DB.pushTransaction(db, cust.id, 'Refund', `এডমিন অর্ডার রিজেক্ট - টাকা ফেরত (${o.id})`, o.price, '+', 'Refunded', o.id);
      }
    }
    DB.save(db);
    bootstrap.Modal.getInstance(document.getElementById('orderDeliveryModal')).hide();
    refreshAdminPanel();
    showToast('অর্ডার ডেলিভারি ও স্ট্যাটাস আপডেট হয়েছে।', 'success');
  };

  if (fileInput.files && fileInput.files[0]) {
    const file = fileInput.files[0];
    const reader = new FileReader();
    reader.onload = () => finalize(reader.result, file.name);
    reader.readAsDataURL(file);
  } else {
    finalize(null, null);
  }
});

function deleteOrder(orderId) {
  Swal.fire({
    icon: 'warning',
    title: 'অর্ডার ডিলিট করবেন?',
    showCancelButton: true,
    confirmButtonText: 'ডিলিট',
    cancelButtonText: 'বাতিল',
    confirmButtonColor: '#f43f5e'
  }).then(r => {
    if (!r.isConfirmed) return;
    const db = DB.load();
    db.orders = db.orders.filter(o => o.id !== orderId);
    DB.save(db);
    refreshAdminPanel();
    showToast('অর্ডার ডিলিট করা হয়েছে।', 'success');
  });
}

// ==========================================================================
// 4. SERVICE LIST & ADD/EDIT SERVICE
// ==========================================================================
function renderAdminServices(db) {
  const filters = [
    { key: 'All', label: 'সকল সার্ভিস' },
    { key: 'Text File', label: 'টেক্সট ফাইল' },
    { key: 'Document File', label: 'ডকুমেন্টস ফাইল' },
    { key: 'Auto File', label: 'অটো ফাইল' },
    { key: 'Active', label: 'চালু আছে' },
    { key: 'Inactive', label: 'বন্ধ আছে' }
  ];

  document.getElementById('admServiceFilters').innerHTML = filters.map(f => {
    let cnt = db.services.length;
    if (f.key === 'Active' || f.key === 'Inactive') cnt = db.services.filter(s => s.status === f.key).length;
    else if (f.key !== 'All') cnt = db.services.filter(s => s.category === f.key).length;
    return `<button class="counter-filter-btn ${admSrvFilter === f.key ? 'active' : ''}" onclick="setAdmSrvFilter('${f.key}')">
      <span>${f.label}</span><span class="counter-badge-num">${cnt}</span>
    </button>`;
  }).join('');

  let list = db.services;
  if (admSrvFilter === 'Active' || admSrvFilter === 'Inactive') list = list.filter(s => s.status === admSrvFilter);
  else if (admSrvFilter !== 'All') list = list.filter(s => s.category === admSrvFilter);

  const tbody = document.getElementById('admServicesBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-secondary py-4">কোনো সার্ভিস নেই।</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(s => `
    <tr>
      <td><img src="${s.image}" alt="" class="rounded-2" style="width:54px;height:38px;object-fit:cover;"></td>
      <td class="font-code small text-info">${escHtml(s.id)}</td>
      <td><strong>${escHtml(s.name)}</strong></td>
      <td><span class="badge bg-info bg-opacity-10 text-info">${escHtml(s.category)}</span></td>
      <td>
        <span class="font-digital fw-bold text-success">${formatBDT(s.discountPrice)}</span>
        ${s.discountPercent > 0 ? `<br><small class="text-secondary text-decoration-line-through">${formatBDT(s.price)} (-${s.discountPercent}%)</small>` : ''}
      </td>
      <td>
        <div class="form-check form-switch">
          <input class="form-check-input" type="checkbox" ${s.status === 'Active' ? 'checked' : ''} onchange="toggleServiceStatus('${s.id}', this.checked)">
          <label class="form-check-label small">${s.status === 'Active' ? 'চালু আছে' : 'বন্ধ আছে'}</label>
        </div>
      </td>
      <td>
        <button class="btn btn-sm btn-outline-info me-1" onclick="editService('${s.id}')"><i class="fas fa-edit"></i></button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteService('${s.id}')"><i class="fas fa-trash"></i></button>
      </td>
    </tr>
  `).join('');
}

function setAdmSrvFilter(f) { admSrvFilter = f; refreshAdminPanel(); }

function toggleServiceStatus(id, isActive) {
  const db = DB.load();
  const s = db.services.find(x => x.id === id);
  if (!s) return;
  s.status = isActive ? 'Active' : 'Inactive';
  if (!isActive) {
    DB.pushNotification(db, 'service_closed', 'সার্ভিস সাময়িকভাবে বন্ধ', `"${s.name}" সার্ভিসটি সাময়িকভাবে বন্ধ রাখা হয়েছে।`);
  }
  DB.save(db);
  refreshAdminPanel();
  showToast(`"${s.name}" এখন ${isActive ? 'চালু আছে' : 'বন্ধ আছে'}।`, 'info');
}

function initAutoServiceId() {
  const db = DB.load();
  document.getElementById('srvIdInput').value = DB.nextId('SRV', db.services);
  document.getElementById('srvEditModeId').value = '';
  document.getElementById('srvFormHeading').innerHTML = '<i class="fas fa-plus-circle text-success me-2"></i>নতুন সার্ভিস যুক্ত করুন';
  document.getElementById('cancelSrvEditBtn').classList.add('d-none');
  updateDiscountPriceCalc();
  toggleAutoCategoryField();
}

function updateDiscountPriceCalc() {
  const price = Number(document.getElementById('srvPriceInput').value) || 0;
  const pct = Number(document.getElementById('srvDiscountPctInput').value) || 0;
  const finalPrice = Math.max(0, Math.round(price - (price * pct / 100)));
  document.getElementById('srvDiscountPriceInput').value = finalPrice;
}

function toggleAutoCategoryField() {
  const cat = document.getElementById('srvCategoryInput').value;
  const isAuto = cat === 'Auto File';
  document.getElementById('srvRequiredInfoWrap').classList.toggle('d-none', isAuto);
  document.getElementById('srvAutoLinkWrap').classList.toggle('d-none', !isAuto);
}

document.getElementById('srvPriceInput').addEventListener('input', updateDiscountPriceCalc);
document.getElementById('srvDiscountPctInput').addEventListener('input', updateDiscountPriceCalc);
document.getElementById('srvCategoryInput').addEventListener('change', toggleAutoCategoryField);

document.getElementById('srvImageFileInput').addEventListener('change', function () {
  if (this.files && this.files[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      uploadedServiceImgData = reader.result;
      document.getElementById('srvImgPreview').src = reader.result;
    };
    reader.readAsDataURL(this.files[0]);
  }
});

document.getElementById('srvImageUrlInput').addEventListener('input', function () {
  const url = this.value.trim();
  if (url) {
    uploadedServiceImgData = '';
    document.getElementById('srvImgPreview').src = url;
  }
});

document.getElementById('addServiceForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = DB.load();
  const editId = document.getElementById('srvEditModeId').value;
  const id = document.getElementById('srvIdInput').value;
  const name = document.getElementById('srvNameInput').value.trim();
  const category = document.getElementById('srvCategoryInput').value;
  const price = Number(document.getElementById('srvPriceInput').value) || 0;
  const discountPercent = Number(document.getElementById('srvDiscountPctInput').value) || 0;
  const discountPrice = Number(document.getElementById('srvDiscountPriceInput').value) || price;
  const imgUrl = document.getElementById('srvImageUrlInput').value.trim();
  const requiredInfo = document.getElementById('srvRequiredInfoInput').value.trim();
  const autoPageLink = document.getElementById('srvAutoLinkInput').value.trim() || `auto-service.html?service=${id}`;

  const finalImage = uploadedServiceImgData || imgUrl || DEFAULT_SVG_IMG(name, '#00e5ff', '#0f172a');

  if (editId) {
    const s = db.services.find(x => x.id === editId);
    if (s) {
      const oldPrice = Number(s.discountPrice);
      s.name = name;
      s.category = category;
      s.price = price;
      s.discountPercent = discountPercent;
      s.discountPrice = discountPrice;
      if (uploadedServiceImgData || imgUrl) s.image = finalImage;
      s.requiredInfo = category === 'Auto File' ? '' : requiredInfo;
      s.autoPageLink = category === 'Auto File' ? autoPageLink : '';

      if (discountPrice > oldPrice) {
        DB.pushNotification(db, 'price_increase', 'সার্ভিস মূল্য বৃদ্ধি', `"${name}" এর মূল্য ${formatBDT(oldPrice)} থেকে বাড়িয়ে ${formatBDT(discountPrice)} করা হয়েছে।`);
      }
    }
  } else {
    db.services.unshift({
      id,
      name,
      category,
      price,
      discountPercent,
      discountPrice,
      image: finalImage,
      requiredInfo: category === 'Auto File' ? '' : requiredInfo,
      autoPageLink: category === 'Auto File' ? autoPageLink : '',
      status: 'Active',
      createdAt: new Date().toISOString()
    });
    DB.pushNotification(db, 'new_service', 'নতুন সার্ভিস যুক্ত হয়েছে', `"${name}" (${category}) সার্ভিসটি মাত্র ${formatBDT(discountPrice)} মূল্যে যুক্ত করা হয়েছে।`);
  }

  DB.save(db);
  resetServiceForm();
  switchAdmSection('services');
  showToast('সার্ভিস সফলভাবে সংরক্ষণ করা হয়েছে এবং কাস্টমার ড্যাশবোর্ডে যুক্ত হয়েছে!', 'success');
});

function editService(id) {
  const db = DB.load();
  const s = db.services.find(x => x.id === id);
  if (!s) return;
  document.getElementById('srvEditModeId').value = s.id;
  document.getElementById('srvIdInput').value = s.id;
  document.getElementById('srvNameInput').value = s.name;
  document.getElementById('srvCategoryInput').value = s.category;
  document.getElementById('srvPriceInput').value = s.price;
  document.getElementById('srvDiscountPctInput').value = s.discountPercent;
  document.getElementById('srvDiscountPriceInput').value = s.discountPrice;
  document.getElementById('srvImgPreview').src = s.image;
  document.getElementById('srvImageUrlInput').value = s.image.startsWith('http') ? s.image : '';
  document.getElementById('srvRequiredInfoInput').value = s.requiredInfo || '';
  document.getElementById('srvAutoLinkInput').value = s.autoPageLink || '';
  uploadedServiceImgData = '';
  document.getElementById('srvFormHeading').innerHTML = '<i class="fas fa-edit text-info me-2"></i>সার্ভিস এডিট করুন';
  document.getElementById('cancelSrvEditBtn').classList.remove('d-none');
  toggleAutoCategoryField();
  switchAdmSection('add-service');
}

function resetServiceForm() {
  document.getElementById('addServiceForm').reset();
  uploadedServiceImgData = '';
  document.getElementById('srvImgPreview').src = 'assets/img/logo.jpg';
  initAutoServiceId();
}

function deleteService(id) {
  Swal.fire({
    icon: 'warning',
    title: 'সার্ভিস ডিলিট করবেন?',
    showCancelButton: true,
    confirmButtonText: 'ডিলিট',
    cancelButtonText: 'বাতিল',
    confirmButtonColor: '#f43f5e'
  }).then(r => {
    if (!r.isConfirmed) return;
    const db = DB.load();
    db.services = db.services.filter(s => s.id !== id);
    DB.save(db);
    refreshAdminPanel();
    showToast('সার্ভিস ডিলিট করা হয়েছে।', 'success');
  });
}

// ==========================================================================
// 5. PAYMENT REQUESTS
// ==========================================================================
function renderAdminPayments(db) {
  const filters = ['All', 'Pending', 'Approved', 'Rejected'];
  const labels = { All: 'সকল', Pending: 'পেন্ডিং', Approved: 'অ্যাপ্রুভড', Rejected: 'রিজেক্টেড' };

  document.getElementById('admPayFilters').innerHTML = filters.map(f => {
    const cnt = f === 'All' ? db.recharges.length : db.recharges.filter(r => r.status === f).length;
    return `<button class="counter-filter-btn ${admPayFilter === f ? 'active' : ''}" onclick="setAdmPayFilter('${f}')">
      <span>${labels[f]}</span><span class="counter-badge-num">${cnt}</span>
    </button>`;
  }).join('');

  const list = admPayFilter === 'All' ? db.recharges : db.recharges.filter(r => r.status === admPayFilter);
  const tbody = document.getElementById('admPaymentsBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-secondary py-4">কোনো পেমেন্ট রিকোয়েস্ট নেই।</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(r => `
    <tr>
      <td class="font-code small text-info">${escHtml(r.id)}<br><small class="text-secondary">${formatDateBD(r.createdAt)}</small></td>
      <td><span class="font-code small">${escHtml(r.customerId)}</span><br><strong>${escHtml(r.customerName)}</strong></td>
      <td class="small"><strong>${escHtml(r.method)}</strong><br>${escHtml(r.senderNumber)}</td>
      <td class="font-code small text-warning">${escHtml(r.trxId)}</td>
      <td class="font-digital fw-bold text-success">${formatBDT(r.amount)}</td>
      <td>${getStatusBadge(r.status)}</td>
      <td>
        ${r.status === 'Pending' ? `
          <button class="btn btn-sm btn-success me-1" onclick="handlePaymentRequest('${r.id}','Approved')"><i class="fas fa-check me-1"></i>অ্যাপ্রুভ</button>
          <button class="btn btn-sm btn-outline-danger" onclick="handlePaymentRequest('${r.id}','Rejected')"><i class="fas fa-times"></i></button>
        ` : '<span class="small text-secondary">সম্পন্ন</span>'}
      </td>
    </tr>
  `).join('');
}

function setAdmPayFilter(f) { admPayFilter = f; refreshAdminPanel(); }

function handlePaymentRequest(reqId, decision) {
  const db = DB.load();
  const req = db.recharges.find(r => r.id === reqId);
  if (!req || req.status !== 'Pending') return;
  req.status = decision;

  if (decision === 'Approved') {
    const cust = db.customers.find(c => c.id === req.customerId);
    if (cust) {
      cust.balance = Number(cust.balance) + Number(req.amount);
      DB.pushTransaction(
        db,
        cust.id,
        'Recharge',
        `${req.method} ব্যালেন্স রিচার্জ অনুমোদিত (${req.trxId})`,
        req.amount,
        '+',
        'Approved',
        req.trxId
      );
    }
  }
  DB.save(db);
  refreshAdminPanel();
  showToast(decision === 'Approved' ? 'রিচার্জ অনুমোদিত হয়েছে ও কাস্টমারের ব্যালেন্সে টাকা যোগ হয়েছে।' : 'রিচার্জ রিকোয়েস্ট রিজেক্ট করা হয়েছে।', 'success');
}

// ==========================================================================
// 6. BLOCK LIST & UNBLOCK / STATUS UPDATE
// ==========================================================================
function renderAdminBlocklist(db) {
  const list = db.customers.filter(c => c.status !== 'Verified');
  const tbody = document.getElementById('admBlocklistBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-secondary py-4">কোনো ব্লকড, পেন্ডিং বা রিজেক্টেড কাস্টমার নেই।</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(c => `
    <tr>
      <td><span class="font-code small text-info">${escHtml(c.id)}</span><br><strong>${escHtml(c.name)}</strong></td>
      <td class="small">${escHtml(c.email)}<br><span class="font-code text-secondary">${escHtml(c.mobile)}</span></td>
      <td>${getStatusBadge(c.status)}</td>
      <td>
        <div class="d-flex flex-wrap gap-2 align-items-center">
          <button class="btn btn-sm btn-success" onclick="quickUpdateCustStatus('${c.id}','Verified')">
            <i class="fas fa-unlock me-1"></i> আনব্লক / ভেরিফাইড
          </button>
          <select class="form-select form-select-sm" style="width:140px;" onchange="quickUpdateCustStatus('${c.id}', this.value)">
            ${['Verified', 'Pending', 'Rejected', 'Blocked'].map(st =>
              `<option value="${st}" ${c.status === st ? 'selected' : ''}>${st}</option>`
            ).join('')}
          </select>
        </div>
      </td>
    </tr>
  `).join('');
}

// ==========================================================================
// 7. AUDIO, PAYMENT NUMBERS & SUPPORT TICKETS
// ==========================================================================
function populateSettingsForms(db) {
  const a = db.settings.audio;
  document.getElementById('setAnthemEnabled').checked = !!a.anthemEnabled;
  document.getElementById('setAnthemTitle').value = a.anthemTitle || '';
  document.getElementById('setAnthemUrl').value = a.anthemUrl || '';
  document.getElementById('setSurahEnabled').checked = !!a.surahEnabled;
  document.getElementById('setSurahTitle').value = a.surahTitle || '';
  document.getElementById('setSurahUrl').value = a.surahUrl || '';

  const pm = db.settings.paymentMethods;
  document.getElementById('pmBkashPay').value = pm.bkashPayment || '';
  document.getElementById('pmBkashPer').value = pm.bkashPersonal || '';
  document.getElementById('pmNagadPay').value = pm.nagadPayment || '';
  document.getElementById('pmNagadPer').value = pm.nagadPersonal || '';
  document.getElementById('pmRocketPer').value = pm.rocketPersonal || '';

  const tWrap = document.getElementById('admTicketsWrap');
  if (!db.tickets.length) {
    tWrap.innerHTML = '<div class="small text-secondary text-center py-3">এখনও কোনো সাপোর্ট টিকেট আসেনি।</div>';
  } else {
    tWrap.innerHTML = db.tickets.map(t => `
      <div class="p-2 rounded-3" style="background:var(--bg-input);border:1px solid var(--border-color);">
        <div class="d-flex justify-content-between small">
          <strong class="text-info">${escHtml(t.subject)}</strong>
          <span class="badge bg-secondary">${escHtml(t.priority)}</span>
        </div>
        <div class="small text-secondary">${escHtml(t.customerName)} (${escHtml(t.customerEmail)})</div>
        <div class="small mt-1">${escHtml(t.message)}</div>
      </div>
    `).join('');
  }
}

document.getElementById('audioSettingsForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = DB.load();
  db.settings.audio = {
    anthemEnabled: document.getElementById('setAnthemEnabled').checked,
    anthemTitle: document.getElementById('setAnthemTitle').value.trim(),
    anthemUrl: document.getElementById('setAnthemUrl').value.trim(),
    surahEnabled: document.getElementById('setSurahEnabled').checked,
    surahTitle: document.getElementById('setSurahTitle').value.trim(),
    surahUrl: document.getElementById('setSurahUrl').value.trim()
  };
  DB.save(db);
  showToast('জাতীয় সংগীত ও সূরা অডিও সেটিংস সংরক্ষিত হয়েছে।', 'success');
});

document.getElementById('paymentNumbersForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = DB.load();
  db.settings.paymentMethods = {
    bkashPayment: document.getElementById('pmBkashPay').value.trim(),
    bkashPersonal: document.getElementById('pmBkashPer').value.trim(),
    nagadPayment: document.getElementById('pmNagadPay').value.trim(),
    nagadPersonal: document.getElementById('pmNagadPer').value.trim(),
    rocketPersonal: document.getElementById('pmRocketPer').value.trim()
  };
  DB.save(db);
  showToast('পেমেন্ট ও পার্সোনাল নাম্বার আপডেট হয়েছে।', 'success');
});


// ==========================================================================
// 4B. HOME PAGE PRODUCTS MANAGEMENT (Add / Edit / Delete with Live Preview)
// ==========================================================================
let admHomeProdFilter = 'All';
let uploadedHomeProdImgData = '';

function renderAdminHomeProducts(db) {
  const cats = ['All', ...new Set(db.homeProducts.map(p => p.category))];
  const filterEl = document.getElementById('admHomeProdFilters');
  if (!filterEl) return;

  filterEl.innerHTML = cats.map(c => {
    const cnt = c === 'All' ? db.homeProducts.length : db.homeProducts.filter(p => p.category === c).length;
    const lbl = c === 'All' ? 'সকল ক্যাটাগরি' : c;
    return `<button class="counter-filter-btn ${admHomeProdFilter === c ? 'active' : ''}" onclick="setAdmHomeProdFilter('${escHtml(c)}')">
      <span>${escHtml(lbl)}</span><span class="counter-badge-num">${cnt}</span>
    </button>`;
  }).join('');

  const list = admHomeProdFilter === 'All' ? db.homeProducts : db.homeProducts.filter(p => p.category === admHomeProdFilter);
  const tbody = document.getElementById('admHomeProductsBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="7" class="text-center text-secondary py-4">কোনো হোম প্রোডাক্ট নেই।</td></tr>';
    return;
  }

  tbody.innerHTML = list.map(p => `
    <tr>
      <td><img src="${escHtml(p.image)}" alt="${escHtml(p.name)}" class="rounded-2" style="width:68px;height:42px;object-fit:cover;"></td>
      <td class="font-code small text-info">${escHtml(p.id)}</td>
      <td><strong>${escHtml(p.name)}</strong><br><small class="text-secondary">${escHtml((p.desc || '').slice(0, 60))}</small></td>
      <td><span class="badge bg-info bg-opacity-10 text-info">${escHtml(p.category)}</span></td>
      <td class="font-digital fw-bold text-success">${formatBDT(p.price)}</td>
      <td><span class="badge bg-warning text-dark">${escHtml(p.badge || 'নতুন')}</span></td>
      <td>
        <button class="btn btn-sm btn-outline-info me-1" onclick="openHomeProductModal('${p.id}')" title="এডিট"><i class="fas fa-edit"></i></button>
        <button class="btn btn-sm btn-outline-danger" onclick="deleteHomeProduct('${p.id}')" title="ডিলিট"><i class="fas fa-trash"></i></button>
      </td>
    </tr>
  `).join('');
}

function setAdmHomeProdFilter(cat) {
  admHomeProdFilter = cat;
  refreshAdminPanel();
}

function openHomeProductModal(id = '') {
  const db = DB.load();
  const p = id ? db.homeProducts.find(x => x.id === id) : null;
  uploadedHomeProdImgData = '';
  document.getElementById('hpModalTitle').textContent = p ? 'হোম প্রোডাক্ট এডিট করুন' : 'নতুন হোম প্রোডাক্ট যুক্ত করুন';
  document.getElementById('hpmEditId').value = p ? p.id : '';
  document.getElementById('hpmId').value = p ? p.id : DB.nextId('HP', db.homeProducts);
  document.getElementById('hpmName').value = p ? p.name : '';
  document.getElementById('hpmCategory').value = p ? p.category : '';
  document.getElementById('hpmPrice').value = p ? p.price : '';
  document.getElementById('hpmBadge').value = p ? (p.badge || '') : 'নতুন';
  document.getElementById('hpmDesc').value = p ? (p.desc || '') : '';
  document.getElementById('hpmImageFile').value = '';
  document.getElementById('hpmImageUrl').value = p ? (p.image.startsWith('data:') ? '' : p.image) : '';
  document.getElementById('hpmImgPreview').src = p ? p.image : 'assets/img/products/prod1.jpg';
  new bootstrap.Modal(document.getElementById('homeProductModal')).show();
}

document.getElementById('hpmImageFile').addEventListener('change', function () {
  if (this.files && this.files[0]) {
    const reader = new FileReader();
    reader.onload = () => {
      uploadedHomeProdImgData = reader.result;
      document.getElementById('hpmImgPreview').src = reader.result;
    };
    reader.readAsDataURL(this.files[0]);
  }
});

document.getElementById('hpmImageUrl').addEventListener('input', function () {
  const url = this.value.trim();
  if (url) {
    uploadedHomeProdImgData = '';
    document.getElementById('hpmImgPreview').src = url;
  }
});

document.getElementById('homeProductModalForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = DB.load();
  const editId = document.getElementById('hpmEditId').value;
  const id = document.getElementById('hpmId').value;
  const name = document.getElementById('hpmName').value.trim();
  const category = document.getElementById('hpmCategory').value.trim();
  const price = Number(document.getElementById('hpmPrice').value) || 0;
  const badge = document.getElementById('hpmBadge').value.trim() || 'নতুন';
  const desc = document.getElementById('hpmDesc').value.trim();
  const urlVal = document.getElementById('hpmImageUrl').value.trim();
  const finalImg = uploadedHomeProdImgData || urlVal || 'assets/img/products/prod1.jpg';

  if (editId) {
    const p = db.homeProducts.find(x => x.id === editId);
    if (p) {
      p.name = name;
      p.category = category;
      p.price = price;
      p.badge = badge;
      p.desc = desc;
      if (uploadedHomeProdImgData || urlVal) p.image = finalImg;
    }
  } else {
    db.homeProducts.unshift({ id, name, category, price, badge, desc, image: finalImg });
  }

  DB.save(db);
  bootstrap.Modal.getInstance(document.getElementById('homeProductModal')).hide();
  refreshAdminPanel();
  showToast('হোম পেজ প্রোডাক্ট সংরক্ষিত হয়েছে!', 'success');
});

function deleteHomeProduct(id) {
  Swal.fire({
    icon: 'warning',
    title: 'এই প্রোডাক্টটি ডিলিট করবেন?',
    showCancelButton: true,
    confirmButtonText: 'ডিলিট',
    cancelButtonText: 'বাতিল',
    confirmButtonColor: '#f43f5e'
  }).then(r => {
    if (!r.isConfirmed) return;
    const db = DB.load();
    db.homeProducts = db.homeProducts.filter(p => p.id !== id);
    DB.save(db);
    refreshAdminPanel();
    showToast('হোম প্রোডাক্ট ডিলিট করা হয়েছে।', 'success');
  });
}

function updateAdminLiveBadge() {
  const b = document.getElementById('admLiveStatusBadge');
  if (!b) return;
  if (DB.storageMode === 'kv') {
    b.className = 'badge bg-success bg-opacity-25 text-success font-code d-none d-md-inline-flex align-items-center gap-1 px-2 py-2';
    b.innerHTML = '<i class="fas fa-circle fa-2xs"></i> CLOUDFLARE KV LIVE';
  } else if (DB.storageMode === 'memory' || DB.storageMode === 'unconfigured' || DB.storageMode === 'uninitialized') {
    b.className = 'badge bg-warning bg-opacity-25 text-warning font-code d-none d-md-inline-flex align-items-center gap-1 px-2 py-2';
    b.innerHTML = '<i class="fas fa-circle fa-2xs"></i> KV BINDING NEEDED';
  } else if (DB.storageMode === 'unavailable' || DB.storageMode === 'local') {
    b.className = 'badge bg-danger bg-opacity-25 text-danger font-code d-none d-md-inline-flex align-items-center gap-1 px-2 py-2';
    b.innerHTML = '<i class="fas fa-circle fa-2xs"></i> SERVER SYNC OFFLINE';
  }
}

// Init + Live Server Sync (updates automatically across browsers)
initAutoServiceId();
refreshAdminPanel();
DB.syncFromServer().then(() => {
  initAutoServiceId();
  refreshAdminPanel();
  updateAdminLiveBadge();
});
setInterval(() => {
  DB.syncFromServer().then(changed => {
    updateAdminLiveBadge();
    if (changed) refreshAdminPanel();
  });
}, 12000);
