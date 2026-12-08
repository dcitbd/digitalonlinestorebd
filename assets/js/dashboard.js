/* ==========================================================================
   Digital Online Store BD - Customer Dashboard Logic
   ========================================================================== */

// Security: Disable right-click on Customer Dashboard
enableRightClickProtection();

// Strict Auth Guard: Never allow dashboard entry without Verified customer login
const initialCustomer = DB.getCurrentCustomer();
if (!initialCustomer || initialCustomer.status !== 'Verified') {
  DB.clearSession();
  window.location.href = 'login.html';
}

let balanceRevealed = false;
let currentTrxPage = 1;
const TRX_PER_PAGE = 20;
let activeOrderFilter = 'All';
let activeNotifFilter = 'All';
let selectedServiceForOrder = null;
let pendingRechargeAmount = 0;
let activityChartInst = null;
let statusChartInst = null;

const SECTION_TITLES = {
  overview: 'ড্যাশবোর্ড ওভারভিউ',
  recharge: 'ব্যালেন্স রিচার্জ',
  transactions: 'অল ট্রানজেকশন হিস্ট্রি',
  'auto-order': 'অটো ফাইল অর্ডার',
  'text-order': 'টেক্সট ফাইল অর্ডার',
  'doc-order': 'ডকুমেন্ট ফাইল অর্ডার',
  orders: 'অর্ডার লিস্ট',
  notifications: 'নোটিফিকেশন সেন্টার',
  support: 'সাপোর্ট টিকেট',
  profile: 'প্রোফাইল ও সেটিংস'
};

function toggleMobileSidebar(open) {
  document.getElementById('appSidebar').classList.toggle('open', open);
  document.getElementById('sidebarBackdrop').classList.toggle('show', open);
}

function switchSection(sec) {
  document.querySelectorAll('.view-section').forEach(s => s.classList.remove('active'));
  const target = document.getElementById('sec-' + sec);
  if (target) target.classList.add('active');

  document.querySelectorAll('.sidebar-link').forEach(a => {
    a.classList.toggle('active', a.getAttribute('data-section') === sec);
  });
  document.getElementById('topbarTitle').textContent = SECTION_TITLES[sec] || 'ড্যাশবোর্ড';
  toggleMobileSidebar(false);
  refreshCustomerDashboard();
}

function handleBalancePillClick() {
  const customer = DB.getCurrentCustomer();
  if (!customer) return;
  if (!balanceRevealed) {
    balanceRevealed = true;
    document.getElementById('balancePillText').innerHTML =
      `<span class="balance-amount-click" title="রিচার্জ করতে ক্লিক করুন">${formatBDT(customer.balance)}</span>`;
  } else {
    // Clicking balance goes directly to Balance Recharge form
    switchSection('recharge');
  }
}

function customerLogout() {
  DB.clearSession();
  window.location.href = 'login.html';
}

function refreshCustomerDashboard() {
  const db = DB.load();
  const customer = db.customers.find(c => c.id === initialCustomer.id);
  if (!customer || customer.status !== 'Verified') {
    customerLogout();
    return;
  }

  renderCustomerSupportMessages();

  // Header & Sidebar Info
  document.getElementById('sbCustomerId').textContent = customer.id;
  document.getElementById('topCustomerName').textContent = customer.name;
  document.getElementById('rechargeCurrentBalance').textContent = formatBDT(customer.balance);
  if (balanceRevealed) {
    document.getElementById('balancePillText').innerHTML =
      `<span class="balance-amount-click" title="রিচার্জ করতে ক্লিক করুন">${formatBDT(customer.balance)}</span>`;
  }

  // Notification Badge Counts
  const notifCount = db.notifications.length;
  document.getElementById('sbNotifCount').textContent = notifCount;
  document.getElementById('topNotifBadge').textContent = notifCount;

  // Overview Stats
  const myOrders = db.orders.filter(o => o.customerId === customer.id);
  document.getElementById('ovBalance').textContent = formatBDT(customer.balance);
  document.getElementById('ovTotalOrders').textContent = myOrders.length;
  document.getElementById('ovPendingOrders').textContent = myOrders.filter(o => o.status === 'Pending').length;
  document.getElementById('ovDeliveredOrders').textContent = myOrders.filter(o => o.status === 'Delivered').length;

  renderAudioPlayers(db.settings.audio);
  renderCharts(myOrders, db.transactions.filter(t => t.customerId === customer.id));
  renderRechargeHistory(db, customer);
  renderTransactions(db, customer);
  renderServiceCategory('Auto File', 'autoServicesGrid', db);
  renderServiceCategory('Text File', 'textServicesGrid', db);
  renderServiceCategory('Document File', 'docServicesGrid', db);
  renderCustomerOrders(myOrders);
  renderNotifications(db.notifications);
  populateProfileForm(customer);
}

// Audio Players (Admin Managed)
function renderAudioPlayers(audioCfg) {
  const anthemCol = document.getElementById('anthemPlayerCol');
  const surahCol = document.getElementById('surahPlayerCol');
  const anthemEl = document.getElementById('anthemAudioEl');
  const surahEl = document.getElementById('surahAudioEl');

  anthemCol.style.display = audioCfg.anthemEnabled ? '' : 'none';
  surahCol.style.display = audioCfg.surahEnabled ? '' : 'none';

  document.getElementById('anthemTitleDisplay').textContent = audioCfg.anthemTitle || 'জাতীয় সংগীত';
  document.getElementById('surahTitleDisplay').textContent = audioCfg.surahTitle || 'সূরা অডিও';

  if (anthemEl.getAttribute('data-src') !== audioCfg.anthemUrl) {
    anthemEl.src = audioCfg.anthemUrl;
    anthemEl.setAttribute('data-src', audioCfg.anthemUrl);
  }
  if (surahEl.getAttribute('data-src') !== audioCfg.surahUrl) {
    surahEl.src = audioCfg.surahUrl;
    surahEl.setAttribute('data-src', audioCfg.surahUrl);
  }
}

['anthemAudioEl', 'surahAudioEl'].forEach((id, idx) => {
  const el = document.getElementById(id);
  const waveId = idx === 0 ? 'anthemWave' : 'surahWave';
  if (!el) return;
  el.addEventListener('play', () => document.getElementById(waveId).classList.add('playing'));
  el.addEventListener('pause', () => document.getElementById(waveId).classList.remove('playing'));
  el.addEventListener('ended', () => document.getElementById(waveId).classList.remove('playing'));
});

// Charts
function renderCharts(myOrders, myTrx) {
  const ctx1 = document.getElementById('custActivityChart');
  const ctx2 = document.getElementById('custStatusChart');
  if (!ctx1 || !ctx2 || typeof Chart === 'undefined') return;

  const isLight = document.body.classList.contains('light-mode');
  const tickColor = isLight ? '#475569' : '#94a3b8';
  const gridColor = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.12)';

  const rechargeSum = myTrx.filter(t => t.sign === '+' && t.type === 'Recharge').reduce((a, b) => a + Number(b.amount), 0);
  const spendSum = myTrx.filter(t => t.sign === '-').reduce((a, b) => a + Number(b.amount), 0);
  const refundSum = myTrx.filter(t => t.type === 'Refund').reduce((a, b) => a + Number(b.amount), 0);

  if (activityChartInst) activityChartInst.destroy();
  activityChartInst = new Chart(ctx1, {
    type: 'bar',
    data: {
      labels: ['মোট রিচার্জ (৳)', 'সার্ভিস খরচ (৳)', 'রিফান্ড প্রাপ্ত (৳)'],
      datasets: [{
        label: 'টাকা (BDT)',
        data: [rechargeSum, spendSum, refundSum],
        backgroundColor: ['rgba(16,185,129,0.75)', 'rgba(0,229,255,0.75)', 'rgba(255,107,43,0.75)'],
        borderRadius: 10
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { ticks: { color: tickColor }, grid: { display: false } },
        y: { ticks: { color: tickColor }, grid: { color: gridColor } }
      }
    }
  });

  const statusCounts = [
    myOrders.filter(o => o.status === 'Pending').length,
    myOrders.filter(o => o.status === 'Approved' || o.status === 'Working').length,
    myOrders.filter(o => o.status === 'Delivered').length,
    myOrders.filter(o => o.status === 'Cancelled').length
  ];

  if (statusChartInst) statusChartInst.destroy();
  statusChartInst = new Chart(ctx2, {
    type: 'doughnut',
    data: {
      labels: ['পেন্ডিং', 'চলমান', 'ডেলিভার্ড', 'ক্যানসেল্ড'],
      datasets: [{
        data: statusCounts.some(v => v > 0) ? statusCounts : [1, 0, 0, 0],
        backgroundColor: ['#f59e0b', '#3b82f6', '#10b981', '#f43f5e'],
        borderWidth: 0
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { position: 'bottom', labels: { color: tickColor } }
      }
    }
  });
}

// Balance Recharge Flow
function setQuickRecharge(val) {
  document.getElementById('rchAmount').value = val;
}

document.getElementById('rechargeStep1Form').addEventListener('submit', function (e) {
  e.preventDefault();
  const amt = Number(document.getElementById('rchAmount').value);
  if (!amt || amt < 50) {
    showToast('সর্বনিম্ন ৫০ টাকা রিচার্জ করতে হবে।', 'warning');
    return;
  }
  pendingRechargeAmount = amt;
  const db = DB.load();
  const pm = db.settings.paymentMethods;

  document.getElementById('rchStep2AmountBadge').textContent = formatBDT(amt);
  document.getElementById('paymentNumbersList').innerHTML = `
    <div class="d-flex justify-content-between align-items-center py-1 border-bottom border-secondary border-opacity-25">
      <span><strong>বিকাশ পেমেন্ট:</strong> <span class="font-code text-info">${escHtml(pm.bkashPayment)}</span></span>
      <button type="button" class="btn btn-xs btn-outline-info py-0 px-2" onclick="copyTextValue('${escHtml(pm.bkashPayment)}')">কপি</button>
    </div>
    <div class="d-flex justify-content-between align-items-center py-1 border-bottom border-secondary border-opacity-25">
      <span><strong>বিকাশ পার্সোনাল:</strong> <span class="font-code text-info">${escHtml(pm.bkashPersonal)}</span></span>
      <button type="button" class="btn btn-xs btn-outline-info py-0 px-2" onclick="copyTextValue('${escHtml(pm.bkashPersonal)}')">কপি</button>
    </div>
    <div class="d-flex justify-content-between align-items-center py-1 border-bottom border-secondary border-opacity-25">
      <span><strong>নগদ পেমেন্ট:</strong> <span class="font-code text-warning">${escHtml(pm.nagadPayment)}</span></span>
      <button type="button" class="btn btn-xs btn-outline-warning py-0 px-2" onclick="copyTextValue('${escHtml(pm.nagadPayment)}')">কপি</button>
    </div>
    <div class="d-flex justify-content-between align-items-center py-1 border-bottom border-secondary border-opacity-25">
      <span><strong>নগদ পার্সোনাল:</strong> <span class="font-code text-warning">${escHtml(pm.nagadPersonal)}</span></span>
      <button type="button" class="btn btn-xs btn-outline-warning py-0 px-2" onclick="copyTextValue('${escHtml(pm.nagadPersonal)}')">কপি</button>
    </div>
    <div class="d-flex justify-content-between align-items-center pt-1">
      <span><strong>রকেট পার্সোনাল:</strong> <span class="font-code text-success">${escHtml(pm.rocketPersonal)}</span></span>
      <button type="button" class="btn btn-xs btn-outline-success py-0 px-2" onclick="copyTextValue('${escHtml(pm.rocketPersonal)}')">কপি</button>
    </div>
  `;

  document.getElementById('rechargeStep1Form').classList.add('d-none');
  document.getElementById('rechargeStep2Form').classList.remove('d-none');
});

function backToRechargeStep1() {
  document.getElementById('rechargeStep2Form').classList.add('d-none');
  document.getElementById('rechargeStep1Form').classList.remove('d-none');
}

document.getElementById('rechargeStep2Form').addEventListener('submit', function (e) {
  e.preventDefault();
  const method = document.getElementById('rchMethod').value;
  const senderNumber = document.getElementById('rchSender').value.trim();
  const trxId = document.getElementById('rchTrxId').value.trim().toUpperCase();

  const db = DB.load();
  const customer = db.customers.find(c => c.id === initialCustomer.id);

  const reqObj = {
    id: DB.nextId('RCH', db.recharges),
    customerId: customer.id,
    customerName: customer.name,
    amount: pendingRechargeAmount,
    method,
    senderNumber,
    trxId,
    status: 'Pending',
    createdAt: new Date().toISOString()
  };
  db.recharges.unshift(reqObj);
  DB.save(db);

  this.reset();
  document.getElementById('rechargeStep1Form').reset();
  backToRechargeStep1();
  refreshCustomerDashboard();

  Swal.fire({
    icon: 'success',
    title: 'রিচার্জ রিকোয়েস্ট জমা হয়েছে!',
    text: 'আপনার রিকোয়েস্ট এডমিন প্যানেলে পাঠানো হয়েছে। এডমিন অ্যাপ্রুভ করলেই ব্যালেন্সে টাকা যুক্ত হবে।',
    confirmButtonColor: '#10b981'
  });
});

function renderRechargeHistory(db, customer) {
  const list = db.recharges.filter(r => r.customerId === customer.id);
  const tbody = document.getElementById('custRechargeHistoryBody');
  if (!list.length) {
    tbody.innerHTML = '<tr><td colspan="4" class="text-center text-secondary py-4">কোনো রিচার্জ রিকোয়েস্ট নেই।</td></tr>';
    return;
  }
  tbody.innerHTML = list.map(r => `
    <tr>
      <td><strong>${escHtml(r.method)}</strong><br><small class="font-code text-secondary">${escHtml(r.trxId)}</small></td>
      <td class="font-digital fw-bold text-info">${formatBDT(r.amount)}</td>
      <td>${getStatusBadge(r.status)}</td>
      <td class="small text-secondary">${formatDateBD(r.createdAt)}</td>
    </tr>
  `).join('');
}

// All Transactions with Pagination (> 20 items)
function renderTransactions(db, customer) {
  const list = db.transactions.filter(t => t.customerId === customer.id);
  document.getElementById('trxTotalCountBadge').textContent = 'মোট: ' + list.length;

  const totalPages = Math.max(1, Math.ceil(list.length / TRX_PER_PAGE));
  if (currentTrxPage > totalPages) currentTrxPage = totalPages;

  const start = (currentTrxPage - 1) * TRX_PER_PAGE;
  const pageItems = list.slice(start, start + TRX_PER_PAGE);

  const tbody = document.getElementById('allTransactionsBody');
  if (!pageItems.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-4">কোনো লেনদেন পাওয়া যায়নি।</td></tr>';
  } else {
    tbody.innerHTML = pageItems.map(t => `
      <tr>
        <td class="font-code small text-info">${escHtml(t.id)}</td>
        <td><span class="badge bg-secondary bg-opacity-25 text-reset">${escHtml(t.type)}</span></td>
        <td class="small">${escHtml(t.description)}</td>
        <td class="font-digital fw-bold ${t.sign === '+' ? 'text-success' : 'text-danger'}">${t.sign}${formatBDT(t.amount)}</td>
        <td>${getStatusBadge(t.status)}</td>
        <td class="small text-secondary">${formatDateBD(t.createdAt)}</td>
      </tr>
    `).join('');
  }

  const pagWrap = document.getElementById('trxPaginationWrap');
  if (list.length <= TRX_PER_PAGE) {
    pagWrap.innerHTML = '';
    return;
  }
  let btns = `<button class="btn btn-sm btn-cyber-outline" ${currentTrxPage === 1 ? 'disabled' : ''} onclick="goToTrxPage(${currentTrxPage - 1})">পূর্ববর্তী</button>`;
  for (let p = 1; p <= totalPages; p++) {
    btns += `<button class="btn btn-sm ${p === currentTrxPage ? 'btn-cyber' : 'btn-cyber-outline'}" onclick="goToTrxPage(${p})">${p}</button>`;
  }
  btns += `<button class="btn btn-sm btn-cyber-outline" ${currentTrxPage === totalPages ? 'disabled' : ''} onclick="goToTrxPage(${currentTrxPage + 1})">পরবর্তী</button>`;
  pagWrap.innerHTML = `
    <small class="text-secondary">দেখানো হচ্ছে ${start + 1} - ${Math.min(start + TRX_PER_PAGE, list.length)} (মোট ${list.length})</small>
    <div class="d-flex gap-1 flex-wrap">${btns}</div>
  `;
}

function goToTrxPage(p) {
  currentTrxPage = p;
  refreshCustomerDashboard();
}

// Render Service Cards by Category (Auto File / Text File / Document File)
function renderServiceCategory(category, gridId, db) {
  const services = db.services.filter(s => s.category === category);
  const grid = document.getElementById(gridId);
  if (!services.length) {
    grid.innerHTML = '<div class="col-12 text-center py-5 text-secondary">এই ক্যাটাগরিতে কোনো সার্ভিস যুক্ত করা হয়নি।</div>';
    return;
  }

  grid.innerHTML = services.map(s => {
    const isClosed = s.status !== 'Active';
    const hasDiscount = Number(s.discountPercent) > 0;
    const actionBtn = isClosed
      ? `<button class="btn btn-sm btn-outline-danger w-100" disabled><i class="fas fa-ban me-1"></i> সার্ভিস সাময়িকভাবে বন্ধ</button>`
      : (category === 'Auto File'
        ? `<a href="${escHtml(s.autoPageLink || ('auto-service.html?service=' + s.id))}" class="btn btn-sm btn-cyber w-100"><i class="fas fa-bolt me-1"></i> অটো জেনারেট করুন</a>`
        : `<button class="btn btn-sm btn-cyber w-100" onclick="openServiceOrderModal('${s.id}')"><i class="fas fa-cart-plus me-1"></i> অর্ডার করুন</button>`);

    return `
      <div class="col-md-6 col-xl-4">
        <div class="service-item-card ${isClosed ? 'opacity-75' : ''}">
          <div class="position-relative">
            <img src="${s.image}" alt="${escHtml(s.name)}" class="service-thumb">
            ${hasDiscount ? `<span class="badge bg-danger position-absolute top-0 start-0 m-2 font-digital">-${s.discountPercent}%</span>` : ''}
            <span class="position-absolute top-0 end-0 m-2">${getStatusBadge(s.status)}</span>
          </div>
          <div class="p-3 d-flex flex-column flex-grow-1">
            <small class="font-code text-info mb-1">${escHtml(s.id)}</small>
            <h6 class="fw-bold mb-2">${escHtml(s.name)}</h6>
            <p class="small text-secondary flex-grow-1 mb-3">
              ${category === 'Auto File' ? 'তাৎক্ষণিক অটো ফাইল জেনারেটর সার্ভিস।' : escHtml(s.requiredInfo || 'প্রয়োজনীয় তথ্য দিয়ে অর্ডার করুন।')}
            </p>
            <div class="d-flex justify-content-between align-items-center mb-3">
              <div>
                <span class="font-digital fw-bold text-success fs-5">${formatBDT(s.discountPrice)}</span>
                ${hasDiscount ? `<small class="text-secondary text-decoration-line-through ms-1">${formatBDT(s.price)}</small>` : ''}
              </div>
              <span class="badge bg-info bg-opacity-10 text-info">${escHtml(category)}</span>
            </div>
            ${actionBtn}
          </div>
        </div>
      </div>
    `;
  }).join('');
}

// Service Order Modal (Text File & Document File)
function openServiceOrderModal(serviceId) {
  const db = DB.load();
  const s = db.services.find(x => x.id === serviceId);
  if (!s || s.status !== 'Active') {
    showToast('এই সার্ভিসটি বর্তমানে বন্ধ আছে।', 'warning');
    return;
  }
  selectedServiceForOrder = s;
  document.getElementById('somTitle').textContent = s.name;
  document.getElementById('somRequiredInfo').textContent = s.requiredInfo || 'সার্ভিসের জন্য প্রয়োজনীয় সকল তথ্য নিচে লিখুন।';
  document.getElementById('somDetailsInput').value = '';
  document.getElementById('somStep1').classList.remove('d-none');
  document.getElementById('somStep2').classList.add('d-none');
  new bootstrap.Modal(document.getElementById('serviceOrderModal')).show();
}

function proceedToOrderPayment() {
  const details = document.getElementById('somDetailsInput').value.trim();
  if (!details) {
    showToast('অনুগ্রহ করে আবেদনের প্রয়োজনীয় তথ্য লিখুন।', 'warning');
    return;
  }
  const customer = DB.getCurrentCustomer();
  document.getElementById('somPayServiceName').textContent = selectedServiceForOrder.name;
  document.getElementById('somPayPrice').textContent = formatBDT(selectedServiceForOrder.discountPrice);
  document.getElementById('somPayBalance').textContent = formatBDT(customer.balance);
  document.getElementById('somStep1').classList.add('d-none');
  document.getElementById('somStep2').classList.remove('d-none');
}

function backToOrderStep1() {
  document.getElementById('somStep2').classList.add('d-none');
  document.getElementById('somStep1').classList.remove('d-none');
}

function confirmAndPayOrder() {
  const db = DB.load();
  const customer = db.customers.find(c => c.id === initialCustomer.id);
  const service = db.services.find(s => s.id === selectedServiceForOrder.id);
  const details = document.getElementById('somDetailsInput').value.trim();

  if (!customer || customer.status !== 'Verified') {
    showToast('শুধুমাত্র ভেরিফাইড কাস্টমাররা অর্ডার করতে পারবেন।', 'error');
    return;
  }
  if (!service || service.status !== 'Active') {
    showToast('সার্ভিসটি বর্তমানে বন্ধ আছে।', 'error');
    return;
  }
  if (Number(customer.balance) < Number(service.discountPrice)) {
    bootstrap.Modal.getInstance(document.getElementById('serviceOrderModal')).hide();
    Swal.fire({
      icon: 'warning',
      title: 'অপর্যাপ্ত ব্যালেন্স!',
      text: `এই সার্ভিসটির মূল্য ${formatBDT(service.discountPrice)}, কিন্তু আপনার ব্যালেন্স আছে ${formatBDT(customer.balance)}। অনুগ্রহ করে আগে রিচার্জ করুন।`,
      confirmButtonText: 'রিচার্জ পেজে যান',
      confirmButtonColor: '#0284c7'
    }).then(r => { if (r.isConfirmed) switchSection('recharge'); });
    return;
  }

  // Deduct balance & create Pending order
  customer.balance = Number(customer.balance) - Number(service.discountPrice);
  const typeMap = {
    'Text File': 'Text Type',
    'Document File': 'Documents Type',
    'Auto File': 'Auto Generated'
  };
  const orderId = DB.nextId('ORD-2026', db.orders);
  db.orders.unshift({
    id: orderId,
    customerId: customer.id,
    customerName: customer.name,
    serviceId: service.id,
    serviceName: service.name,
    serviceType: typeMap[service.category] || service.category,
    price: Number(service.discountPrice),
    serviceDetails: details,
    status: 'Pending',
    deliveryType: '',
    deliveryText: '',
    deliveryLink: '',
    deliveryFileName: '',
    deliveryFileData: '',
    refunded: false,
    createdAt: new Date().toISOString()
  });

  DB.pushTransaction(
    db,
    customer.id,
    'Order',
    `অর্ডার পেমেন্ট - ${service.name} (${orderId})`,
    service.discountPrice,
    '-',
    'Completed',
    orderId
  );

  DB.save(db);
  bootstrap.Modal.getInstance(document.getElementById('serviceOrderModal')).hide();
  refreshCustomerDashboard();

  Swal.fire({
    icon: 'success',
    title: 'অর্ডার সফলভাবে জমা হয়েছে!',
    text: `অর্ডার আইডি: ${orderId}। আপনার অর্ডার বর্তমানে পেন্ডিং অবস্থায় আছে।`,
    confirmButtonColor: '#10b981'
  }).then(() => switchSection('orders'));
}

// Customer Order List + Digital Counter Filters
function renderCustomerOrders(myOrders) {
  const statuses = ['All', 'Pending', 'Approved', 'Working', 'Delivered', 'Cancelled'];
  const labels = {
    All: 'সকল অর্ডার',
    Pending: 'পেন্ডিং',
    Approved: 'অ্যাপ্রুভড',
    Working: 'ওয়ার্কিং',
    Delivered: 'ডেলিভার্ড',
    Cancelled: 'ক্যানসেল্ড'
  };

  document.getElementById('custOrderCounterFilters').innerHTML = statuses.map(st => {
    const cnt = st === 'All' ? myOrders.length : myOrders.filter(o => o.status === st).length;
    return `<button class="counter-filter-btn ${activeOrderFilter === st ? 'active' : ''}" onclick="setCustOrderFilter('${st}')">
      <span>${labels[st]}</span>
      <span class="counter-badge-num">${cnt}</span>
    </button>`;
  }).join('');

  const filtered = activeOrderFilter === 'All' ? myOrders : myOrders.filter(o => o.status === activeOrderFilter);
  const tbody = document.getElementById('custOrdersTableBody');

  if (!filtered.length) {
    tbody.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-4">এই ক্যাটাগরিতে কোনো অর্ডার নেই।</td></tr>';
    return;
  }

  tbody.innerHTML = filtered.map(o => {
    let actionHtml = '';
    if (o.status === 'Pending') {
      actionHtml = `<button class="btn btn-sm btn-outline-danger" onclick="cancelPendingOrder('${o.id}')"><i class="fas fa-times me-1"></i>ক্যানসেল</button>`;
    } else if (o.status === 'Delivered') {
      if (o.deliveryText) {
        actionHtml += `<button class="btn btn-sm btn-cyber me-1 mb-1" onclick="viewDeliveredText('${o.id}')"><i class="fas fa-eye me-1"></i>বিস্তারিত দেখুন</button>`;
      }
      if (o.deliveryFileData) {
        actionHtml += `<a href="${o.deliveryFileData}" download="${escHtml(o.deliveryFileName || (o.id + '_file'))}" class="btn btn-sm btn-success mb-1"><i class="fas fa-download me-1"></i>ডাউনলোড</a>`;
      } else if (o.deliveryLink) {
        actionHtml += `<a href="${escHtml(o.deliveryLink)}" target="_blank" rel="noopener" class="btn btn-sm btn-success mb-1"><i class="fas fa-download me-1"></i>ডাউনলোড</a>`;
      }
      if (!actionHtml) actionHtml = '<span class="small text-success">ডেলিভারি সম্পন্ন</span>';
    } else if (o.status === 'Approved' || o.status === 'Working') {
      actionHtml = '<small class="text-secondary"><i class="fas fa-lock me-1"></i>প্রক্রিয়াধীন (ক্যানসেল বন্ধ)</small>';
    } else {
      actionHtml = '<small class="text-danger">বাতিল ও রিফান্ডকৃত</small>';
    }

    return `
      <tr>
        <td class="font-code small text-info">${escHtml(o.id)}<br><small class="text-secondary">${formatDateBD(o.createdAt)}</small></td>
        <td><strong>${escHtml(o.serviceName)}</strong><br><span class="badge bg-info bg-opacity-10 text-info small">${escHtml(o.serviceType)}</span></td>
        <td class="small" style="max-width:240px;">${escHtml(o.serviceDetails)}</td>
        <td class="font-digital fw-bold">${formatBDT(o.price)}</td>
        <td>${getStatusBadge(o.status)}</td>
        <td>${actionHtml}</td>
      </tr>
    `;
  }).join('');
}

function setCustOrderFilter(st) {
  activeOrderFilter = st;
  refreshCustomerDashboard();
}

function cancelPendingOrder(orderId) {
  Swal.fire({
    icon: 'warning',
    title: 'অর্ডার ক্যানসেল করবেন?',
    text: 'ক্যানসেল করলে কাটা টাকা আপনার ব্যালেন্সে ফেরত যুক্ত হবে।',
    showCancelButton: true,
    confirmButtonText: 'হ্যাঁ, ক্যানসেল করুন',
    cancelButtonText: 'না',
    confirmButtonColor: '#f43f5e'
  }).then(res => {
    if (!res.isConfirmed) return;
    const db = DB.load();
    const order = db.orders.find(o => o.id === orderId && o.customerId === initialCustomer.id);
    if (!order || order.status !== 'Pending') {
      showToast('অ্যাপ্রুভ হয়ে যাওয়া অর্ডার আর ক্যানসেল করা যাবে না।', 'error');
      return;
    }
    order.status = 'Cancelled';
    if (!order.refunded) {
      order.refunded = true;
      const customer = db.customers.find(c => c.id === order.customerId);
      if (customer) {
        customer.balance = Number(customer.balance) + Number(order.price);
        DB.pushTransaction(db, customer.id, 'Refund', `অর্ডার ক্যানসেল রিফান্ড (${order.id})`, order.price, '+', 'Refunded', order.id);
      }
    }
    DB.save(db);
    refreshCustomerDashboard();
    showToast('অর্ডার বাতিল করা হয়েছে এবং টাকা ব্যালেন্সে ফেরত এসেছে।', 'success');
  });
}

function viewDeliveredText(orderId) {
  const db = DB.load();
  const order = db.orders.find(o => o.id === orderId);
  if (!order) return;
  document.getElementById('deliveredTextContent').textContent = order.deliveryText || '';
  new bootstrap.Modal(document.getElementById('deliveredTextModal')).show();
}

// Notifications with Date Filter & Digital Counter Filter
function renderNotifications(allNotifs) {
  const dateVal = document.getElementById('notifDateFilter').value;
  const dateFiltered = dateVal ? allNotifs.filter(n => n.date === dateVal) : allNotifs;

  const types = [
    { key: 'All', label: 'সকল নোটিফিকেশন' },
    { key: 'new_service', label: 'নতুন সার্ভিস' },
    { key: 'price_increase', label: 'মূল্য বৃদ্ধি' },
    { key: 'service_closed', label: 'সার্ভিস বন্ধ' }
  ];

  document.getElementById('notifCounterFilters').innerHTML = types.map(t => {
    const cnt = t.key === 'All' ? dateFiltered.length : dateFiltered.filter(n => n.type === t.key).length;
    return `<button class="counter-filter-btn ${activeNotifFilter === t.key ? 'active' : ''}" onclick="setNotifFilter('${t.key}')">
      <span>${t.label}</span>
      <span class="counter-badge-num">${cnt}</span>
    </button>`;
  }).join('');

  const finalNotifs = activeNotifFilter === 'All' ? dateFiltered : dateFiltered.filter(n => n.type === activeNotifFilter);
  const wrap = document.getElementById('notificationsListWrap');

  if (!finalNotifs.length) {
    wrap.innerHTML = '<div class="text-center py-4 text-secondary">কোনো নোটিফিকেশন পাওয়া যায়নি।</div>';
    return;
  }

  const iconMap = {
    new_service: ['fa-sparkles text-success', 'নতুন সার্ভিস'],
    price_increase: ['fa-arrow-trend-up text-warning', 'মূল্য বৃদ্ধি'],
    service_closed: ['fa-power-off text-danger', 'সার্ভিস বন্ধ']
  };

  wrap.innerHTML = finalNotifs.map(n => {
    const meta = iconMap[n.type] || ['fa-bell text-info', 'নোটিশ'];
    return `
      <div class="p-3 rounded-3 d-flex gap-3 align-items-start" style="background:var(--bg-input);border:1px solid var(--border-color);">
        <div class="fs-4 mt-1"><i class="fas ${meta[0]}"></i></div>
        <div class="flex-grow-1">
          <div class="d-flex justify-content-between flex-wrap gap-2">
            <h6 class="fw-bold mb-1">${escHtml(n.title)}</h6>
            <small class="font-code text-secondary">${escHtml(n.date)}</small>
          </div>
          <p class="small text-secondary mb-0">${escHtml(n.message)}</p>
        </div>
      </div>
    `;
  }).join('');
}

function setNotifFilter(type) {
  activeNotifFilter = type;
  refreshCustomerDashboard();
}

function clearNotifDateFilter() {
  document.getElementById('notifDateFilter').value = '';
  refreshCustomerDashboard();
}

document.getElementById('notifDateFilter').addEventListener('change', refreshCustomerDashboard);

// Support Ticket Form. A ticket is reported as sent only after the shared DB save succeeds.
function restoreCustomerMessageDatabaseAfterFailedSave(snapshot, expectedWriteVersion) {
  if (DB._writeVersion !== expectedWriteVersion) return;
  try {
    const restored = JSON.parse(snapshot);
    DB._cache = restored;
    DB._lastHash = snapshot;
    if (typeof DOSB_STORAGE_KEY !== 'undefined') {
      localStorage.setItem(DOSB_STORAGE_KEY, snapshot);
    }
  } catch (error) {
    console.error('[DOSB] Could not restore local customer message snapshot:', error);
  }
}

async function syncLatestCustomerMessageDatabase() {
  await DB.syncFromServer();
  if (DB.storageMode !== 'kv') {
    throw new Error('সার্ভারের সঙ্গে সংযোগ পাওয়া যায়নি। নেটওয়ার্ক/KV সংযোগ পরীক্ষা করে আবার চেষ্টা করুন।');
  }
}

async function persistCustomerMessageDatabase(db, snapshot) {
  const expectedWriteVersion = Number(DB._writeVersion || 0) + 1;
  const saved = await DB.save(db);
  if (!saved) {
    restoreCustomerMessageDatabaseAfterFailedSave(snapshot, expectedWriteVersion);
    throw new Error('মেসেজ সার্ভারে সংরক্ষণ করা যায়নি। আবার চেষ্টা করুন।');
  }
}

const supportTicketForm = document.getElementById('supportTicketForm');
if (supportTicketForm) {
  supportTicketForm.addEventListener('submit', async function (e) {
    e.preventDefault();
    const form = this;
    if (form.dataset.submitting === 'true') return;

    const subject = document.getElementById('stSubject').value.trim();
    const priority = document.getElementById('stPriority').value;
    const message = document.getElementById('stMessage').value.trim();
    if (!subject || !message) {
      showToast('বিষয় ও মেসেজ লিখুন।', 'warning');
      return;
    }

    form.dataset.submitting = 'true';
    form.querySelectorAll('button, input, textarea, select').forEach(control => control.disabled = true);
    showToast('আপনার বার্তা সার্ভারে সংরক্ষণ করা হচ্ছে...', 'info');

    try {
      await syncLatestCustomerMessageDatabase();
      const db = DB.load();
      if (!Array.isArray(db.tickets)) db.tickets = [];
      const customer = (db.customers || []).find(c => String(c.id) === String(initialCustomer.id));
      if (!customer || customer.status !== 'Verified') {
        throw new Error('কাস্টমার তথ্য পাওয়া যায়নি। পুনরায় লগইন করুন।');
      }

      const ticket = {
        id: DB.nextId('TKT', db.tickets),
        customerId: customer.id,
        customerName: customer.name,
        customerEmail: customer.email,
        subject,
        priority,
        message,
        source: 'customer-support',
        status: 'New',
        replies: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };
      const snapshot = JSON.stringify(db);
      db.tickets.unshift(ticket);
      await persistCustomerMessageDatabase(db, snapshot);

      form.reset();
      renderCustomerSupportMessages();
      showToast('সাপোর্ট মেসেজ সফলভাবে পাঠানো হয়েছে।', 'success');

      // Email is only a notification side-effect; it must not reverse a saved ticket.
      try {
        await sendEmailViaRelay(DOSB_ADMIN_EMAIL, `[Support Ticket ${ticket.id}] ${subject}`, {
          Ticket_ID: ticket.id,
          Customer_ID: customer.id,
          Customer_Name: customer.name,
          Customer_Email: customer.email,
          Priority: priority,
          Message: message
        });
      } catch (mailError) {
        console.warn('[DOSB] Support ticket email notification failed:', mailError);
      }
      if (window.Swal && typeof Swal.fire === 'function') {
        Swal.fire({
          icon: 'success',
          title: 'সাপোর্ট মেসেজ পাঠানো হয়েছে!',
          text: `টিকেট আইডি: ${ticket.id}। এডমিন শীঘ্রই আপনার বার্তা পর্যালোচনা করবেন।`,
          confirmButtonColor: '#0284c7'
        });
      }
    } catch (error) {
      console.error('[DOSB] Customer support ticket creation failed:', error);
      await DB.syncFromServer();
      renderCustomerSupportMessages();
      showToast(error.message || 'মেসেজ পাঠানো যায়নি। আবার চেষ্টা করুন।', 'error');
    } finally {
      if (form.isConnected) {
        form.dataset.submitting = 'false';
        form.querySelectorAll('button, input, textarea, select').forEach(control => control.disabled = false);
      }
    }
  });
}

// Customer message inbox: displays admin replies and allows follow-up replies.
function renderCustomerSupportMessages() {
  const wrap = document.getElementById('customerSupportMessages');
  if (!wrap || !initialCustomer) return;
  const db = DB.load();
  const tickets = (db.tickets || []).filter(t => String(t.customerId || '') === String(initialCustomer.id))
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0));
  if (!tickets.length) {
    wrap.innerHTML = '<p class="small text-secondary text-center py-3">এখনও কোনো মেসেজ পাঠাননি।</p>';
    return;
  }
  const statusLabel = { New: 'নতুন', 'In Progress': 'পর্যালোচনাধীন', Replied: 'রিপ্লাই দেওয়া হয়েছে', Closed: 'বন্ধ' };
  wrap.innerHTML = tickets.map(t => `
    <article class="p-3 rounded-3" style="background:var(--bg-input);border:1px solid var(--border-color);">
      <div class="d-flex flex-wrap justify-content-between gap-2 mb-2">
        <strong>${escHtml(t.subject || 'সাপোর্ট মেসেজ')}</strong>
        <span class="badge ${t.status === 'Closed' ? 'bg-secondary' : t.status === 'Replied' ? 'bg-success' : 'bg-info'}">${escHtml(statusLabel[t.status] || 'নতুন')}</span>
      </div>
      <div class="small text-secondary mb-2">${escHtml(t.id || '')} · ${escHtml(t.createdAt ? formatDateBD(t.createdAt) : '')}</div>
      <div class="small" style="white-space:pre-wrap;overflow-wrap:anywhere;">${escHtml(t.message || '')}</div>
      ${(Array.isArray(t.replies) ? t.replies : []).map(r => `<div class="mt-3 p-3 rounded-3" style="background:rgba(14,165,233,.08);border-left:3px solid #0ea5e9;"><div class="small fw-bold text-info">${escHtml(r.role === 'customer' ? (r.by || 'আপনি') : (r.by || 'এডমিন'))} · ${escHtml(r.createdAt ? formatDateBD(r.createdAt) : '')}</div><div class="small mt-1" style="white-space:pre-wrap;overflow-wrap:anywhere;">${escHtml(r.message || '')}</div></div>`).join('')}
      ${t.status === 'Closed' ? '<p class="small text-secondary mt-3 mb-0">এই কথোপকথনটি বন্ধ করা হয়েছে।</p>' : `<form class="customer-ticket-reply-form mt-3" data-ticket-id="${escHtml(t.id)}"><textarea class="form-control form-control-sm mb-2" name="reply" rows="2" placeholder="এডমিনকে রিপ্লাই দিন..." required></textarea><button class="btn btn-sm btn-cyber" type="submit"><i class="fas fa-paper-plane me-1"></i>রিপ্লাই পাঠান</button></form>`}
    </article>`).join('');
}

document.addEventListener('submit', async function (event) {
  const form = event.target.closest('.customer-ticket-reply-form');
  if (!form) return;
  event.preventDefault();
  if (form.dataset.submitting === 'true') return;

  const ticketId = form.dataset.ticketId;
  const field = form.querySelector('[name="reply"]');
  const message = field ? field.value.trim() : '';
  if (!message) {
    showToast('রিপ্লাই লিখুন।', 'warning');
    return;
  }

  form.dataset.submitting = 'true';
  form.querySelectorAll('button, textarea').forEach(control => control.disabled = true);
  try {
    await syncLatestCustomerMessageDatabase();
    const db = DB.load();
    const ticket = (db.tickets || []).find(t =>
      String(t.id) === String(ticketId) && String(t.customerId) === String(initialCustomer.id)
    );
    if (!ticket) throw new Error('মেসেজটি পাওয়া যায়নি। পেজ রিফ্রেশ করে আবার চেষ্টা করুন।');
    if (ticket.status === 'Closed') throw new Error('এই কথোপকথনটি বন্ধ। নতুন মেসেজ পাঠান।');

    const snapshot = JSON.stringify(db);
    if (!Array.isArray(ticket.replies)) ticket.replies = [];
    ticket.replies.push({
      by: initialCustomer.name || 'Customer',
      role: 'customer',
      customerId: initialCustomer.id,
      message,
      createdAt: new Date().toISOString()
    });
    ticket.status = 'In Progress';
    ticket.updatedAt = new Date().toISOString();
    await persistCustomerMessageDatabase(db, snapshot);

    renderCustomerSupportMessages();
    showToast('আপনার রিপ্লাই সফলভাবে পাঠানো হয়েছে।', 'success');
  } catch (error) {
    console.error('[DOSB] Customer message reply failed:', error);
    await DB.syncFromServer();
    renderCustomerSupportMessages();
    showToast(error.message || 'রিপ্লাই পাঠানো যায়নি। আবার চেষ্টা করুন।', 'error');
  } finally {
    if (form.isConnected) {
      form.dataset.submitting = 'false';
      form.querySelectorAll('button, textarea').forEach(control => control.disabled = false);
    }
  }
});

// Profile & Password Update
function populateProfileForm(customer) {
  document.getElementById('profId').value = customer.id;
  document.getElementById('profName').value = customer.name;
  document.getElementById('profEmail').value = customer.email;
  document.getElementById('profMobile').value = customer.mobile;
  document.getElementById('profAddress').value = customer.address;
}

document.getElementById('profileUpdateForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const db = DB.load();
  const customer = db.customers.find(c => c.id === initialCustomer.id);
  const newMobile = document.getElementById('profMobile').value.trim();
  const dup = db.customers.find(c => c.id !== customer.id && c.mobile === newMobile);
  if (dup) {
    showToast('এই মোবাইল নাম্বার অন্য অ্যাকাউন্টে ব্যবহৃত হয়েছে।', 'error');
    return;
  }
  customer.name = document.getElementById('profName').value.trim();
  customer.mobile = newMobile;
  customer.address = document.getElementById('profAddress').value.trim();
  DB.save(db);
  refreshCustomerDashboard();
  showToast('প্রোফাইল সফলভাবে আপডেট হয়েছে।', 'success');
});

document.getElementById('changePasswordForm').addEventListener('submit', function (e) {
  e.preventDefault();
  const oldP = document.getElementById('cpOld').value;
  const newP = document.getElementById('cpNew').value;
  const confP = document.getElementById('cpConfirm').value;

  const db = DB.load();
  const customer = db.customers.find(c => c.id === initialCustomer.id);
  if (customer.password !== oldP) {
    showToast('বর্তমান পাসওয়ার্ড সঠিক নয়।', 'error');
    return;
  }
  if (newP.length < 6 || newP !== confP) {
    showToast('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে এবং উভয় ঘরে মিল থাকতে হবে।', 'warning');
    return;
  }
  customer.password = newP;
  DB.save(db);
  this.reset();
  showToast('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।', 'success');
});

// Init + Live Server Sync (single-flight polling avoids overlapping GETs).
refreshCustomerDashboard();
let customerSyncInFlight = false;
async function syncCustomerDashboardFromServer() {
  if (customerSyncInFlight) return;
  customerSyncInFlight = true;
  try {
    const changed = await DB.syncFromServer();
    if (changed) refreshCustomerDashboard();
  } catch (error) {
    console.error('[DOSB] Customer live sync failed:', error);
  } finally {
    customerSyncInFlight = false;
  }
}
syncCustomerDashboardFromServer();
setInterval(syncCustomerDashboardFromServer, 5000);
