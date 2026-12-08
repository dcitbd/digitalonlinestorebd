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
let admMsgFilter = 'All';
let admMsgPage = 1;
let admMsgSearch = '';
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
  messages: 'মেসেজ ইনবক্স',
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
  const allTickets = Array.isArray(db.tickets) ? db.tickets : [];
  const messageBadge = document.getElementById('sbMessagesBadge');
  if (messageBadge) messageBadge.textContent = allTickets.length;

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
  renderAdminMessages(db);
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
    <tr data-status="${escHtml(c.status)}">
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
      <tr data-status="${escHtml(o.status)}">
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
        <td class="small" style="max-width:230px;">
          ${escHtml(o.serviceDetails)}
          ${o.status === 'Cancelled' && (o.cancelReason || o.cancellationReason) ? `<div class="admin-reason-note mt-2"><i class="fas fa-info-circle me-1"></i><strong>বাতিলের কারণ:</strong> ${escHtml(o.cancelReason || o.cancellationReason)}</div>` : ''}
        </td>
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

async function changeOrderStatus(orderId, newStatus) {
  const db = DB.load();
  const o = db.orders.find(x => x.id === orderId);
  if (!o) return;

  let cancelReason = '';
  if (newStatus === 'Cancelled') {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'অর্ডার বাতিলের কারণ লিখুন',
      text: `অর্ডার ${o.id} বাতিলের কারণ কাস্টমার ড্যাশবোর্ডে দেখানো হবে।`,
      input: 'textarea',
      inputLabel: 'বাতিলের কারণ',
      inputValue: o.cancelReason || o.cancellationReason || '',
      inputPlaceholder: 'কেন অর্ডারটি বাতিল করা হচ্ছে তা লিখুন...',
      inputAttributes: { rows: 4, maxlength: 1000, 'aria-label': 'অর্ডার বাতিলের কারণ' },
      inputValidator: value => String(value || '').trim() ? undefined : 'বাতিলের কারণ লিখতে হবে।',
      showCancelButton: true,
      confirmButtonText: 'কারণসহ বাতিল করুন',
      cancelButtonText: 'ফিরে যান',
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      reverseButtons: true,
      allowOutsideClick: false
    });
    if (!result.isConfirmed) {
      refreshAdminPanel();
      return;
    }
    cancelReason = String(result.value || '').trim();
  }

  const wasCancelled = o.status === 'Cancelled';
  o.status = newStatus;
  if (newStatus === 'Cancelled') {
    o.cancelReason = cancelReason;
    o.cancellationReason = cancelReason;
    o.statusReason = cancelReason;
    o.cancelledAt = new Date().toISOString();
  } else {
    delete o.cancelReason;
    delete o.cancellationReason;
    delete o.statusReason;
    delete o.cancelledAt;
  }

  // Keep existing refund workflow; prevent duplicate refunds.
  if (newStatus === 'Cancelled' && !o.refunded) {
    o.refunded = true;
    const cust = db.customers.find(c => c.id === o.customerId);
    if (cust) {
      cust.balance = Number(cust.balance) + Number(o.price);
      DB.pushTransaction(db, cust.id, 'Refund', `এডমিন অর্ডার রিজেক্ট - টাকা ফেরত (${o.id})`, o.price, '+', 'Refunded', o.id);
    }
  }

  const saved = await DB.save(db);
  if (saved === false) {
    showToast('অর্ডারের স্ট্যাটাস ও কারণ সার্ভারে সংরক্ষণ করা যায়নি।', 'error');
    return;
  }
  refreshAdminPanel();
  if (newStatus === 'Cancelled' && !wasCancelled) {
    showToast(`অর্ডার ${o.id} বাতিল হয়েছে। কারণ কাস্টমার ড্যাশবোর্ডে দেখানো হবে।`, 'info');
  } else {
    showToast(`অর্ডার স্ট্যাটাস "${newStatus}" আপডেট হয়েছে।`, 'success');
  }
}

function ensureOrderCancellationReasonField() {
  const statusSelect = document.getElementById('odStatus');
  const form = document.getElementById('orderDeliveryForm');
  if (!statusSelect || !form) return null;

  let wrap = document.getElementById('odCancelReasonWrap');
  if (!wrap) {
    wrap = document.createElement('div');
    wrap.id = 'odCancelReasonWrap';
    wrap.className = 'mb-3 d-none';
    wrap.innerHTML = `
      <label for="odCancelReason" class="form-label fw-semibold text-danger">অর্ডার বাতিলের কারণ <span class="text-danger">*</span></label>
      <textarea id="odCancelReason" class="form-control" rows="3" maxlength="1000" placeholder="কাস্টমারকে যে কারণটি জানাতে চান তা লিখুন..."></textarea>
      <small class="text-secondary">এই কারণটি কাস্টমার ড্যাশবোর্ডে অর্ডারের স্ট্যাটাসের নিচে দেখা যাবে।</small>
    `;
    const statusField = statusSelect.closest('.mb-3') || statusSelect.parentElement;
    statusField.insertAdjacentElement('afterend', wrap);
  }
  if (!statusSelect.dataset.cancelReasonBound) {
    statusSelect.addEventListener('change', syncOrderCancellationReasonField);
    statusSelect.dataset.cancelReasonBound = '1';
  }
  syncOrderCancellationReasonField();
  return wrap;
}

function syncOrderCancellationReasonField() {
  const statusSelect = document.getElementById('odStatus');
  const wrap = document.getElementById('odCancelReasonWrap');
  const input = document.getElementById('odCancelReason');
  if (!statusSelect || !wrap || !input) return;
  const required = statusSelect.value === 'Cancelled';
  wrap.classList.toggle('d-none', !required);
  input.required = required;
  input.disabled = !required;
  input.classList.remove('is-invalid');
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
  ensureOrderCancellationReasonField();
  const cancelReasonInput = document.getElementById('odCancelReason');
  if (cancelReasonInput) cancelReasonInput.value = o.cancelReason || o.cancellationReason || '';
  syncOrderCancellationReasonField();
  new bootstrap.Modal(document.getElementById('orderDeliveryModal')).show();
}

document.getElementById('orderDeliveryForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const orderId = document.getElementById('odOrderId').value;
  const newStatus = document.getElementById('odStatus').value;
  const cancelReasonInput = document.getElementById('odCancelReason');
  const cancelReason = cancelReasonInput ? cancelReasonInput.value.trim() : '';
  if (newStatus === 'Cancelled' && !cancelReason) {
    ensureOrderCancellationReasonField();
    if (cancelReasonInput) { cancelReasonInput.disabled = false; cancelReasonInput.classList.add('is-invalid'); cancelReasonInput.focus(); }
    showToast('অর্ডার বাতিলের কারণ লিখতে হবে।', 'error');
    return;
  }
  const text = document.getElementById('odText').value.trim();
  const link = document.getElementById('odLink').value.trim();
  const fileInput = document.getElementById('odFile');

  const finalize = async (fileData, fileName) => {
    const db = DB.load();
    const o = db.orders.find(x => x.id === orderId);
    if (!o) return;
    o.status = newStatus;
    if (newStatus === 'Cancelled') {
      o.cancelReason = cancelReason;
      o.cancellationReason = cancelReason;
      o.statusReason = cancelReason;
      o.cancelledAt = new Date().toISOString();
    } else {
      delete o.cancelReason;
      delete o.cancellationReason;
      delete o.statusReason;
      delete o.cancelledAt;
    }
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
    const saved = await DB.save(db);
    if (saved === false) {
      showToast('অর্ডার ও বাতিলের কারণ সার্ভারে সংরক্ষণ করা যায়নি।', 'error');
      return;
    }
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
    <tr data-status="${escHtml(s.status)}">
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
    <tr data-status="${escHtml(r.status)}">
      <td class="font-code small text-info">${escHtml(r.id)}<br><small class="text-secondary">${formatDateBD(r.createdAt)}</small></td>
      <td><span class="font-code small">${escHtml(r.customerId)}</span><br><strong>${escHtml(r.customerName)}</strong></td>
      <td class="small"><strong>${escHtml(r.method)}</strong><br>${escHtml(r.senderNumber)}</td>
      <td class="font-code small text-warning">${escHtml(r.trxId)}</td>
      <td class="font-digital fw-bold text-success">${formatBDT(r.amount)}</td>
      <td>
        ${getStatusBadge(r.status)}
        ${r.status === 'Rejected' && (r.cancelReason || r.rejectionReason || r.statusReason) ? `<div class="admin-reason-note mt-2"><i class="fas fa-info-circle me-1"></i><strong>বাতিলের কারণ:</strong> ${escHtml(r.cancelReason || r.rejectionReason || r.statusReason)}</div>` : ''}
      </td>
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

async function handlePaymentRequest(reqId, decision) {
  const db = DB.load();
  const req = db.recharges.find(r => r.id === reqId);
  if (!req || req.status !== 'Pending') return;

  let rejectionReason = '';
  if (decision === 'Rejected') {
    const result = await Swal.fire({
      icon: 'warning',
      title: 'পেমেন্ট রিকোয়েস্ট বাতিলের কারণ',
      text: `রিকোয়েস্ট ${req.id} বাতিলের কারণ কাস্টমার ড্যাশবোর্ডে দেখানো হবে।`,
      input: 'textarea',
      inputLabel: 'পেমেন্ট বাতিলের কারণ',
      inputValue: req.cancelReason || req.rejectionReason || req.statusReason || '',
      inputPlaceholder: 'যেমন: TrxID ভুল, পেমেন্ট পাওয়া যায়নি, পরিমাণে গরমিল...',
      inputAttributes: { rows: 4, maxlength: 1000, 'aria-label': 'পেমেন্ট বাতিলের কারণ' },
      inputValidator: value => String(value || '').trim() ? undefined : 'পেমেন্ট বাতিলের কারণ লিখতে হবে।',
      showCancelButton: true,
      confirmButtonText: 'কারণসহ বাতিল করুন',
      cancelButtonText: 'ফিরে যান',
      confirmButtonColor: '#e11d48',
      cancelButtonColor: '#64748b',
      reverseButtons: true,
      allowOutsideClick: false
    });
    if (!result.isConfirmed) return;
    rejectionReason = String(result.value || '').trim();
  }

  req.status = decision;
  if (decision === 'Rejected') {
    req.cancelReason = rejectionReason;
    req.rejectionReason = rejectionReason;
    req.statusReason = rejectionReason;
    req.rejectedAt = new Date().toISOString();
  } else {
    delete req.cancelReason;
    delete req.rejectionReason;
    delete req.statusReason;
    delete req.rejectedAt;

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

  const saved = await DB.save(db);
  if (saved === false) {
    showToast('পেমেন্ট স্ট্যাটাস ও কারণ সার্ভারে সংরক্ষণ করা যায়নি।', 'error');
    return;
  }
  refreshAdminPanel();
  showToast(decision === 'Approved'
    ? 'রিচার্জ অনুমোদিত হয়েছে ও কাস্টমারের ব্যালেন্সে টাকা যোগ হয়েছে।'
    : 'পেমেন্ট বাতিল হয়েছে। কারণ কাস্টমার ড্যাশবোর্ডে দেখানো হবে।', 'success');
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
    <tr data-status="${escHtml(c.status)}">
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

// ============================================================================
// 6B. MESSAGE INBOX (Homepage Contact + Customer Dashboard Support Tickets)
// ============================================================================
const ADM_MESSAGE_PAGE_SIZE = 20;

function getAdminMessageSource(ticket) {
  return ticket && ticket.source === 'home-contact' ? 'home-contact' : 'customer-support';
}

function setAdmMsgFilter(filter) {
  admMsgFilter = filter;
  admMsgPage = 1;
  renderAdminMessages(DB.load());
}

function searchAdminMessages(value) {
  admMsgSearch = String(value || '').trim().toLowerCase();
  admMsgPage = 1;
  renderAdminMessages(DB.load());
}

function setAdmMsgPage(page) {
  admMsgPage = Math.max(1, Number(page) || 1);
  renderAdminMessages(DB.load());
}

function renderAdminMessages(db) {
  const filtersEl = document.getElementById('admMessagesFilters');
  const tbody = document.getElementById('admMessagesBody');
  const pager = document.getElementById('admMessagesPagination');
  if (!filtersEl || !tbody || !pager) return;

  const tickets = Array.isArray(db.tickets) ? db.tickets : [];
  const filterDefs = [
    { key: 'All', label: 'সকল মেসেজ' },
    { key: 'home-contact', label: 'হোমপেজ Contact' },
    { key: 'customer-support', label: 'কাস্টমার সাপোর্ট' }
  ];

  filtersEl.innerHTML = filterDefs.map(def => {
    const count = def.key === 'All'
      ? tickets.length
      : tickets.filter(ticket => getAdminMessageSource(ticket) === def.key).length;
    return `<button type="button" class="counter-filter-btn ${admMsgFilter === def.key ? 'active' : ''}" onclick="setAdmMsgFilter('${def.key}')">
      <span>${def.label}</span><span class="counter-badge-num">${count}</span>
    </button>`;
  }).join('');

  const searchInput = document.getElementById('admMessagesSearch');
  if (searchInput && searchInput.value !== admMsgSearch) searchInput.value = admMsgSearch;

  const customerForTicket = ticket => (db.customers || []).find(customer =>
    (ticket.customerId && customer.id === ticket.customerId) ||
    (ticket.customerEmail && String(customer.email || '').toLowerCase() === String(ticket.customerEmail).toLowerCase())
  );

  const query = admMsgSearch;
  const filtered = tickets.filter(ticket => {
    if (admMsgFilter !== 'All' && getAdminMessageSource(ticket) !== admMsgFilter) return false;
    if (!query) return true;
    const customer = customerForTicket(ticket);
    const haystack = [
      ticket.id, ticket.customerId, ticket.customerName, ticket.customerEmail,
      ticket.subject, ticket.message, ticket.sourceLabel,
      customer && customer.name, customer && customer.id, customer && customer.email
    ].filter(Boolean).join(' ').toLowerCase();
    return haystack.includes(query);
  }).sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));

  const totalEl = document.getElementById('admMessagesTotal');
  if (totalEl) totalEl.textContent = `মোট ${filtered.length.toLocaleString('bn-BD')}টি`;

  const totalPages = Math.max(1, Math.ceil(filtered.length / ADM_MESSAGE_PAGE_SIZE));
  admMsgPage = Math.min(admMsgPage, totalPages);
  const start = (admMsgPage - 1) * ADM_MESSAGE_PAGE_SIZE;
  const visible = filtered.slice(start, start + ADM_MESSAGE_PAGE_SIZE);

  if (!visible.length) {
    tbody.innerHTML = '<tr><td colspan="5" class="text-center text-secondary py-4">কোনো মেসেজ পাওয়া যায়নি।</td></tr>';
    pager.innerHTML = '';
    return;
  }

  tbody.innerHTML = visible.map(ticket => {
    const customer = customerForTicket(ticket);
    const customerId = ticket.customerId || (customer && customer.id) || 'Guest';
    const customerName = ticket.customerName || (customer && customer.name) || 'নাম দেওয়া হয়নি';
    const customerEmail = ticket.customerEmail || (customer && customer.email) || '-';
    const isHomeContact = getAdminMessageSource(ticket) === 'home-contact';
    const sourceLabel = isHomeContact ? 'হোমপেজ Contact' : 'কাস্টমার সাপোর্ট';
    const messageText = ticket.message || ticket.body || '';
    const subject = ticket.subject || (isHomeContact ? 'হোমপেজ Contact মেসেজ' : 'সাপোর্ট মেসেজ');
    return `<tr>
      <td>
        <span class="font-code small text-info">${escHtml(ticket.id || '-')}</span><br>
        <small class="text-secondary">${escHtml(ticket.createdAt ? formatDateBD(ticket.createdAt) : '-')}</small>
      </td>
      <td>
        <span class="font-code small text-info">${escHtml(customerId)}</span><br>
        <strong>${escHtml(customerName)}</strong>
      </td>
      <td class="small">${escHtml(customerEmail)}</td>
      <td style="min-width:260px;max-width:460px;white-space:normal;">
        <strong>${escHtml(subject)}</strong>
        <div class="small text-secondary mt-1" style="white-space:pre-wrap;overflow-wrap:anywhere;">${escHtml(messageText)}</div>
      </td>
      <td><span class="badge ${isHomeContact ? 'bg-info bg-opacity-10 text-info' : 'bg-secondary bg-opacity-25 text-secondary'}">${sourceLabel}</span></td>
    </tr>`;
  }).join('');

  if (totalPages <= 1) {
    pager.innerHTML = `<div class="small text-secondary">${filtered.length.toLocaleString('bn-BD')}টি মেসেজ দেখানো হচ্ছে</div>`;
    return;
  }

  const pageNumbers = [];
  const addPage = number => pageNumbers.push(`<button type="button" class="btn btn-sm ${number === admMsgPage ? 'btn-cyber' : 'btn-cyber-outline'}" onclick="setAdmMsgPage(${number})" ${number === admMsgPage ? 'aria-current="page"' : ''}>${number}</button>`);
  if (totalPages <= 7) {
    for (let page = 1; page <= totalPages; page++) addPage(page);
  } else if (admMsgPage <= 3) {
    [1, 2, 3].forEach(addPage);
    pageNumbers.push('<span class="px-1 text-secondary">…</span>');
    [totalPages - 1, totalPages].forEach(addPage);
  } else if (admMsgPage >= totalPages - 2) {
    [1, 2].forEach(addPage);
    pageNumbers.push('<span class="px-1 text-secondary">…</span>');
    [totalPages - 2, totalPages - 1, totalPages].forEach(addPage);
  } else {
    addPage(1);
    pageNumbers.push('<span class="px-1 text-secondary">…</span>');
    [admMsgPage - 1, admMsgPage, admMsgPage + 1].forEach(addPage);
    pageNumbers.push('<span class="px-1 text-secondary">…</span>');
    addPage(totalPages);
  }

  const end = Math.min(start + ADM_MESSAGE_PAGE_SIZE, filtered.length);
  pager.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
      <small class="text-secondary">${(start + 1).toLocaleString('bn-BD')}–${end.toLocaleString('bn-BD')} / ${filtered.length.toLocaleString('bn-BD')} · প্রতি পেজে ২০টি</small>
      <div class="d-flex flex-wrap align-items-center gap-1">
        <button type="button" class="btn btn-sm btn-cyber-outline" onclick="setAdmMsgPage(${admMsgPage - 1})" ${admMsgPage === 1 ? 'disabled' : ''} aria-label="আগের পৃষ্ঠা">&lt;</button>
        ${pageNumbers.join('')}
        <button type="button" class="btn btn-sm btn-cyber-outline" onclick="setAdmMsgPage(${admMsgPage + 1})" ${admMsgPage === totalPages ? 'disabled' : ''} aria-label="পরের পৃষ্ঠা">&gt;</button>
      </div>
    </div>`;
}

const admMessagesSearchInput = document.getElementById('admMessagesSearch');
if (admMessagesSearchInput) {
  admMessagesSearchInput.addEventListener('input', function () {
    searchAdminMessages(this.value);
  });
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
  if (tWrap) {
    const tickets = Array.isArray(db.tickets) ? db.tickets : [];
    if (!tickets.length) {
      tWrap.innerHTML = '<div class="small text-secondary text-center py-3">এখনও কোনো সাপোর্ট টিকেট আসেনি।</div>';
    } else {
      tWrap.innerHTML = tickets.map(t => {
        const customer = (db.customers || []).find(c =>
          (t.customerId && c.id === t.customerId) ||
          (t.customerEmail && String(c.email || '').toLowerCase() === String(t.customerEmail).toLowerCase())
        );
        const customerId = t.customerId || (customer && customer.id) || 'আইডি পাওয়া যায়নি';
        const customerName = t.customerName || (customer && customer.name) || 'নাম পাওয়া যায়নি';
        return `
          <article class="admin-list-record p-3 rounded-3" data-status="${escHtml(t.status || t.priority || 'New')}" style="background:var(--bg-input);border:1px solid var(--border-color);">
            <div class="d-flex justify-content-between align-items-start gap-2 flex-wrap small">
              <strong class="text-info">${escHtml(t.subject || 'বিষয় উল্লেখ নেই')}</strong>
              <span class="badge bg-secondary">${escHtml(t.priority || 'Normal')}</span>
            </div>
            <div class="small mt-1"><span class="font-code text-info">${escHtml(customerId)}</span> · <strong>${escHtml(customerName)}</strong></div>
            <div class="small text-secondary">${escHtml(t.customerEmail || (customer && customer.email) || '')}${t.createdAt ? ' · ' + escHtml(formatDateBD(t.createdAt)) : ''}</div>
            <div class="small mt-2" style="white-space:pre-wrap;overflow-wrap:anywhere;">${escHtml(t.message || t.body || '')}</div>
          </article>`;
      }).join('');
    }
  }

  renderDetectedCustomerMessages(db);
}

// Display homepage/contact messages and customer token-related records already
// present in the existing database object. This does not create/change API routes
// or the server-side database schema.
function renderDetectedCustomerMessages(db) {
  const settingsForm = document.getElementById('audioSettingsForm');
  if (!settingsForm) return;
  let panel = document.getElementById('admDetectedMessagesPanel');
  if (!panel) {
    panel = document.createElement('section');
    panel.id = 'admDetectedMessagesPanel';
    panel.className = 'dev-card p-3 mt-3';
    const anchor = document.getElementById('admTicketsWrap');
    (anchor && anchor.parentElement ? anchor.parentElement : settingsForm.parentElement).appendChild(panel);
  }

  const keys = Object.keys(db || {}).filter(key =>
    Array.isArray(db[key]) && /message|contact|inquir|token|ticket|query|lead/i.test(key) && key !== 'tickets'
  );
  if (!keys.length) {
    panel.innerHTML = `
      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
        <h6 class="fw-bold mb-0"><i class="fas fa-inbox text-info me-2"></i>হোমপেজ মেসেজ ও কাস্টমার টোকেন</h6>
        <span class="badge bg-secondary">0 রেকর্ড</span>
      </div>
      <p class="small text-secondary mb-0">বর্তমান ডেটাবেসে আলাদা Home Page Message / Token collection পাওয়া যায়নি। এমন ডেটা অন্য কোনো collection-এ সংরক্ষিত হলে তার নাম/স্কিমা না জানা পর্যন্ত সেটি এখানে দেখানো সম্ভব নয়।</p>`;
    return;
  }

  const rows = [];
  keys.forEach(key => (db[key] || []).forEach((record, index) => {
    const item = record && typeof record === 'object' ? record : { message: String(record) };
    const customer = (db.customers || []).find(c =>
      (item.customerId && c.id === item.customerId) ||
      (item.customer_id && c.id === item.customer_id) ||
      (item.userId && c.id === item.userId) ||
      (item.user_id && c.id === item.user_id) ||
      (item.clientId && c.id === item.clientId) ||
      (item.client_id && c.id === item.client_id) ||
      (item.email && String(c.email || '').toLowerCase() === String(item.email).toLowerCase()) ||
      (item.customerEmail && String(c.email || '').toLowerCase() === String(item.customerEmail).toLowerCase()) ||
      (item.customer_email && String(c.email || '').toLowerCase() === String(item.customer_email).toLowerCase()) ||
      (item.mobile && String(c.mobile || '') === String(item.mobile))
    );
    const customerId = item.customerId || item.customer_id || item.userId || item.user_id || item.clientId || item.client_id || (customer && customer.id) || 'আইডি পাওয়া যায়নি';
    const customerName = item.customerName || item.customer_name || item.userName || item.clientName || item.client_name || item.name || item.fullName || item.full_name || (customer && customer.name) || 'নাম পাওয়া যায়নি';
    const message = item.message || item.body || item.text || item.content || item.description || item.subject || item.request || '';
    const token = item.token || item.otp || item.tokenNumber || item.token_number || item.code || '';
    const date = item.createdAt || item.created_at || item.createdOn || item.submittedAt || item.submitted_at || item.requestedAt || item.tokenTime || item.token_time || item.generatedAt || item.generated_at || item.date || item.time || item.timestamp || ''; 
    const status = item.status || item.priority || 'New';
    rows.push({
      key, index, id: item.id || item.ticketId || item.tokenId || `${key}-${index + 1}`,
      customerId, customerName, message, token, date, status,
      type: /token/i.test(key) ? 'কাস্টমার টোকেন' : (/contact|home/i.test(key) ? 'হোমপেজ মেসেজ' : 'কাস্টমার মেসেজ')
    });
  }));

  panel.innerHTML = `
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
      <div><h6 class="fw-bold mb-0"><i class="fas fa-inbox text-info me-2"></i>হোমপেজ মেসেজ ও কাস্টমার টোকেন</h6><small class="text-secondary">বিদ্যমান ডেটাবেস কালেকশন থেকে শনাক্ত করা রেকর্ড</small></div>
      <span class="badge bg-info bg-opacity-10 text-info">${rows.length} রেকর্ড</span>
    </div>
    <div id="admDetectedMessagesList" class="d-flex flex-column gap-2">
      ${rows.length ? rows.map(r => `
        <article class="admin-list-record p-3 rounded-3" data-status="${escHtml(r.status)}" style="background:var(--bg-input);border:1px solid var(--border-color);">
          <div class="d-flex flex-wrap justify-content-between align-items-center gap-2">
            <span class="badge bg-info bg-opacity-10 text-info">${escHtml(r.type)} · ${escHtml(r.key)}</span>
            <span class="badge bg-secondary">${escHtml(r.status)}</span>
          </div>
          <div class="small mt-2"><span class="font-code text-info">${escHtml(r.customerId)}</span> · <strong>${escHtml(r.customerName)}</strong></div>
          <div class="small text-secondary">রেকর্ড: ${escHtml(r.id)} ${r.date ? ' · ' + escHtml(String(r.date)) : ''}</div>
          ${r.token ? `<div class="small mt-1"><strong>টোকেন:</strong> <span class="font-code">${escHtml(r.token)}</span></div>` : ''}
          ${r.message ? `<div class="small mt-1" style="white-space:pre-wrap;overflow-wrap:anywhere;">${escHtml(r.message)}</div>` : '<div class="small text-secondary mt-1">মেসেজের তথ্য নেই।</div>'}
        </article>`).join('') : '<div class="text-secondary small py-2">কোনো মেসেজ বা টোকেন রেকর্ড নেই।</div>'}
    </div>`;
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
    <tr data-status="${escHtml(p.category)}">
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

// ============================================================================
// UNIVERSAL ADMIN LIST SEARCH, DIGITAL COUNTERS & 20-ROW PAGINATION
// Presentation layer only: operates on already-rendered rows/cards.
// ============================================================================
(function installAdminListEnhancements() {
  const PAGE_SIZE = 20;
  const definitions = [
    { id: 'admCustomersBody', label: 'কাস্টমার', type: 'table' },
    { id: 'admOrdersBody', label: 'অর্ডার', type: 'table' },
    { id: 'admServicesBody', label: 'সার্ভিস', type: 'table' },
    { id: 'admHomeProductsBody', label: 'হোম প্রোডাক্ট', type: 'table' },
    { id: 'admPaymentsBody', label: 'পেমেন্ট', type: 'table' },
    { id: 'admBlocklistBody', label: 'ব্লক লিস্ট', type: 'table' },
    { id: 'admTicketsWrap', label: 'সাপোর্ট মেসেজ', type: 'cards' },
    { id: 'admDetectedMessagesList', label: 'হোমপেজ মেসেজ / টোকেন', type: 'cards' }
  ];
  const state = {};
  const number = n => new Intl.NumberFormat('en-US').format(n);
  const escape = value => String(value == null ? '' : value).replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));

  const style = document.createElement('style');
  style.textContent = `
    .admin-list-tools{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:12px 0;padding:12px;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-surface)}
    .admin-list-tools .admin-list-search{max-width:320px;min-width:180px}
    .admin-list-counts{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0 12px}
    .admin-list-count-btn{display:inline-flex;align-items:center;gap:7px;padding:6px 10px;border:1px solid var(--border-color);border-radius:999px;background:var(--bg-surface);color:var(--text-secondary);font-size:.75rem;font-weight:700;cursor:pointer}
    .admin-list-count-btn strong{font:800 .72rem var(--font-code,monospace);color:var(--accent-cyan)}
    .admin-list-count-btn.active{background:linear-gradient(135deg,#087fb7,#08a6c7);border-color:transparent;color:#fff}
    .admin-list-count-btn.active strong{color:#fff}
    .admin-list-pager{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;margin:12px 0;padding:11px 13px;border:1px solid var(--border-color);border-radius:12px;background:var(--bg-surface)}
    .admin-list-pager .admin-pager-buttons{display:flex;flex-wrap:wrap;gap:5px;align-items:center}
    .admin-list-page{min-width:34px;height:34px;padding:0 9px;border:1px solid var(--border-color);border-radius:8px;background:var(--bg-input);color:var(--text-secondary);font:800 .75rem var(--font-code,monospace)}
    .admin-list-page.active{background:linear-gradient(135deg,#087fb7,#08a6c7);color:#fff;border-color:transparent}
    .admin-list-page:disabled{opacity:.35;cursor:not-allowed}
    .admin-list-meta{font-size:.78rem;color:var(--text-secondary)}
    .admin-reason-note{padding:6px 8px;border-left:3px solid #f59e0b;border-radius:4px;background:rgba(245,158,11,.08);color:#eab308;font-size:.74rem;line-height:1.45;white-space:normal;overflow-wrap:anywhere}
    @media(max-width:575px){.admin-list-tools .admin-list-search{max-width:none;width:100%}.admin-list-pager{justify-content:center}.admin-list-pager .admin-list-meta{width:100%;text-align:center}}
  `;
  document.head.appendChild(style);

  function sourceItems(def) {
    const source = document.getElementById(def.id);
    if (!source) return [];
    if (def.type === 'table') return Array.from(source.rows).filter(row => !row.querySelector('td[colspan]'));
    return Array.from(source.children).filter(el => el.matches('.admin-list-record'));
  }

  function getFilterValue(item, def) {
    return (item.getAttribute('data-status') || '').trim() || (def.type === 'table' ? '' : 'New');
  }

  function setup(def) {
    const source = document.getElementById(def.id);
    if (!source || source.dataset.adminListEnhanced === '1') return;
    source.dataset.adminListEnhanced = '1';
    const stateKey = def.id;
    state[stateKey] = { page: 1, query: '', filter: 'All' };

    let host;
    if (def.type === 'table') {
      const tableWrap = source.closest('.table-responsive') || source.closest('table')?.parentElement;
      host = tableWrap ? tableWrap.parentElement : source.parentElement;
    } else {
      host = source.parentElement;
    }
    if (!host) return;

    const toolbar = document.createElement('div');
    toolbar.className = 'admin-list-tools';
    toolbar.innerHTML = `
      <div class="small text-secondary"><i class="fas fa-list-ol text-info me-1"></i><strong>${escape(def.label)}</strong> <span data-admin-total>0</span>টি রেকর্ড</div>
      <input class="form-control form-control-sm admin-list-search" type="search" placeholder="${escape(def.label)} খুঁজুন..." aria-label="${escape(def.label)} সার্চ">
    `;
    const filters = document.createElement('div');
    filters.className = 'admin-list-counts';
    const pager = document.createElement('div');
    pager.className = 'admin-list-pager';
    pager.hidden = true;
    if (def.type === 'table') {
      const tableWrap = source.closest('.table-responsive') || source.closest('table')?.parentElement;
      if (tableWrap) { host.insertBefore(toolbar, tableWrap); host.insertBefore(filters, tableWrap); tableWrap.insertAdjacentElement('afterend', pager); }
      else { host.insertBefore(toolbar, source); host.insertBefore(filters, source); source.insertAdjacentElement('afterend', pager); }
    } else {
      host.insertBefore(toolbar, source);
      host.insertBefore(filters, source);
      source.insertAdjacentElement('afterend', pager);
    }

    toolbar.querySelector('input').addEventListener('input', event => {
      state[stateKey].query = event.target.value.trim().toLocaleLowerCase();
      state[stateKey].page = 1;
      render(def);
    });

    filters.addEventListener('click', event => {
      const button = event.target.closest('[data-admin-filter]');
      if (!button) return;
      state[stateKey].filter = button.dataset.adminFilter;
      state[stateKey].page = 1;
      render(def);
    });
    pager.addEventListener('click', event => {
      const button = event.target.closest('button[data-page]');
      if (!button || button.disabled) return;
      state[stateKey].page = Number(button.dataset.page) || 1;
      render(def);
    });

    source._adminListRefs = { toolbar, filters, pager };
    render(def);
    if (window.MutationObserver) {
      const observer = new MutationObserver(() => {
        state[stateKey].page = Math.min(state[stateKey].page, 1);
        render(def);
      });
      observer.observe(source, { childList: true, subtree: def.type === 'cards' });
    }
  }

  function render(def) {
    const source = document.getElementById(def.id);
    const refs = source && source._adminListRefs;
    if (!source || !refs) return;
    const key = def.id;
    const st = state[key];
    const items = sourceItems(def);
    const query = st.query;
    const filtered = items.filter(item => {
      const status = getFilterValue(item, def);
      const statusMatch = st.filter === 'All' || status === st.filter;
      const searchMatch = !query || item.textContent.toLocaleLowerCase().includes(query);
      return statusMatch && searchMatch;
    });

    const counts = new Map();
    items.forEach(item => {
      const value = getFilterValue(item, def) || 'Unspecified';
      counts.set(value, (counts.get(value) || 0) + 1);
    });
    const countButtons = [`<button type="button" class="admin-list-count-btn ${st.filter === 'All' ? 'active' : ''}" data-admin-filter="All">সকল <strong>${number(items.length)}</strong></button>`];
    Array.from(counts.entries()).sort((a,b) => a[0].localeCompare(b[0])).forEach(([label,count]) => {
      countButtons.push(`<button type="button" class="admin-list-count-btn ${st.filter === label ? 'active' : ''}" data-admin-filter="${escape(label)}">${escape(label)} <strong>${number(count)}</strong></button>`);
    });
    refs.filters.innerHTML = countButtons.join('');
    refs.toolbar.querySelector('[data-admin-total]').textContent = number(filtered.length);

    const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
    st.page = Math.max(1, Math.min(st.page, Math.max(1,totalPages)));
    const start = (st.page - 1) * PAGE_SIZE;
    const end = Math.min(start + PAGE_SIZE, filtered.length);
    const visible = new Set(filtered.slice(start,end));
    items.forEach(item => { item.hidden = !visible.has(item); });

    if (totalPages <= 1) {
      refs.pager.hidden = true;
      refs.pager.innerHTML = '';
      return;
    }
    const nums = [];
    const addNum = (n) => nums.push(`<button type="button" class="admin-list-page ${n === st.page ? 'active' : ''}" data-page="${n}" ${n === st.page ? 'aria-current="page"' : ''}>${n}</button>`);
    if (totalPages <= 7) for (let n=1;n<=totalPages;n++) addNum(n);
    else if (st.page <= 3) { [1,2,3].forEach(addNum); nums.push('<span>…</span>'); [totalPages-1,totalPages].forEach(addNum); }
    else if (st.page >= totalPages-2) { [1,2].forEach(addNum); nums.push('<span>…</span>'); [totalPages-2,totalPages-1,totalPages].forEach(addNum); }
    else { addNum(1); nums.push('<span>…</span>'); [st.page-1,st.page,st.page+1].forEach(addNum); nums.push('<span>…</span>'); addNum(totalPages); }
    refs.pager.hidden = false;
    refs.pager.innerHTML = `
      <div class="admin-list-meta">${number(start+1)}–${number(end)} / ${number(filtered.length)} · পৃষ্ঠা ${st.page} / ${totalPages} · প্রতি পেজে ${PAGE_SIZE}টি</div>
      <div class="admin-pager-buttons">
        <button type="button" class="admin-list-page" data-page="${st.page-1}" ${st.page===1?'disabled':''} aria-label="আগের পৃষ্ঠা">&lt;</button>
        ${nums.join('')}
        <button type="button" class="admin-list-page" data-page="${st.page+1}" ${st.page===totalPages?'disabled':''} aria-label="পরের পৃষ্ঠা">&gt;</button>
      </div>`;
  }

  function init() {
    definitions.forEach(setup);
    document.addEventListener('click', event => {
      if (!event.target.closest('.counter-filter-btn')) return;
      definitions.forEach(def => {
        const st = state[def.id];
        if (st) { st.filter = 'All'; st.page = 1; }
      });
      setTimeout(() => definitions.forEach(render), 0);
    }, true);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
  // Some dynamic panels are created only when settings are first rendered.
  const retry = () => definitions.forEach(setup);
  const originalRefresh = window.refreshAdminPanel;
  if (typeof originalRefresh === 'function' && !originalRefresh._listEnhanceWrapped) {
    const wrapped = function () {
      const result = originalRefresh.apply(this, arguments);
      setTimeout(retry, 0);
      return result;
    };
    wrapped._listEnhanceWrapped = true;
    window.refreshAdminPanel = wrapped;
  }
})();

// Init + Live Server Sync (updates automatically across browsers)
initAutoServiceId();
ensureOrderCancellationReasonField();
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
