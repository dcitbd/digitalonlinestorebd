/* ==========================================================================
   Digital Online Store BD - Central Data & State Engine (Cloudflare Ready)
   ========================================================================== */

const DOSB_STORAGE_KEY = 'dosb_platform_db_v2';
const DOSB_SESSION_KEY = 'dosb_active_session_v1';
const DOSB_THEME_KEY = 'dosb_theme_mode_v1';
const DOSB_ADMIN_EMAIL = 'pablicworkdocs@gmail.com';

const DEFAULT_SVG_IMG = (title, accent = '#00e5ff', bg = '#0f172a') => {
  const safe = encodeURIComponent(title.slice(0, 28));
  return `data:image/svg+xml;utf8,<svg xmlns="http://www.w3.org/2000/svg" width="600" height="360" viewBox="0 0 600 360"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%25" stop-color="${encodeURIComponent(bg)}"/><stop offset="100%25" stop-color="%231e293b"/></linearGradient></defs><rect width="600" height="360" fill="url(%23g)"/><circle cx="510" cy="70" r="95" fill="${encodeURIComponent(accent)}" fill-opacity="0.14"/><circle cx="90" cy="300" r="110" fill="%23ff6b2b" fill-opacity="0.12"/><rect x="34" y="34" width="532" height="292" rx="18" fill="none" stroke="${encodeURIComponent(accent)}" stroke-opacity="0.35" stroke-width="2"/><text x="300" y="175" font-family="sans-serif" font-size="26" font-weight="700" fill="%23f8fafc" text-anchor="middle">${safe}</text><text x="300" y="212" font-family="monospace" font-size="14" fill="${encodeURIComponent(accent)}" text-anchor="middle">DIGITAL ONLINE STORE BD</text></svg>`;
};

function generateSeedTransactions(customerId) {
  const baseDate = new Date('2026-11-28T18:00:00+06:00');
  const items = [];
  const entries = [
    { type: 'Recharge', desc: 'বিকাশ ব্যালেন্স রিচার্জ অনুমোদিত', amount: 1500, sign: '+', status: 'Approved', ref: 'BKS982341A' },
    { type: 'Order', desc: 'অর্ডার পেমেন্ট - স্মার্ট আইডি টেক্সট ফাইল (ORD-2026101)', amount: 120, sign: '-', status: 'Completed', ref: 'ORD-2026101' },
    { type: 'Order', desc: 'অর্ডার পেমেন্ট - সার্ভার কপি ডকুমেন্ট (ORD-2026102)', amount: 250, sign: '-', status: 'Completed', ref: 'ORD-2026102' },
    { type: 'Recharge', desc: 'নগদ ব্যালেন্স রিচার্জ অনুমোদিত', amount: 1000, sign: '+', status: 'Approved', ref: 'NGD441209K' },
    { type: 'Refund', desc: 'অর্ডার রিজেক্ট - টাকা ফেরত (ORD-2026103)', amount: 180, sign: '+', status: 'Refunded', ref: 'ORD-2026103' },
    { type: 'Auto Service', desc: 'অটো ফাইল জেনারেট - অটো সিভি ও প্রোফাইল পিডিএফ', amount: 80, sign: '-', status: 'Completed', ref: 'AUTO-5011' }
  ];
  for (let i = 0; i < 24; i++) {
    const tpl = entries[i % entries.length];
    const dt = new Date(baseDate.getTime() - i * 18 * 3600 * 1000);
    items.push({
      id: 'TRX-' + (260100 + i),
      customerId,
      type: tpl.type,
      description: tpl.desc,
      amount: tpl.amount,
      sign: tpl.sign,
      status: tpl.status,
      reference: tpl.ref + (i >= 6 ? '-' + i : ''),
      createdAt: dt.toISOString()
    });
  }
  return items;
}

function getInitialDatabase() {
  return {
    settings: {
      siteName: 'Digital Online Store BD',
      contactEmail: DOSB_ADMIN_EMAIL,
      paymentMethods: {
        bkashPayment: '01700-112233',
        bkashPersonal: '01711-223344',
        nagadPayment: '01800-445566',
        nagadPersonal: '01811-556677',
        rocketPersonal: '01911-667788'
      },
      audio: {
        anthemEnabled: true,
        anthemTitle: 'জাতীয় সংগীত - আমার সোনার বাংলা',
        anthemUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b7/Amar_Shonar_Bangla_-_instrumental.ogg',
        surahEnabled: true,
        surahTitle: 'সূরা আল-ফাতিহা (তেলাওয়াত)',
        surahUrl: 'https://server8.mp3quran.net/afs/001.mp3'
      }
    },
    admins: [
      {
        id: 'ADM-001',
        name: 'সুপার এডমিন',
        email: 'admin@gmail.com',
        password: 'Admin@123'
      }
    ],
    customers: [
      {
        id: 'CUS-1001',
        name: 'সার্ভিস কাস্টমার',
        mobile: '01712345678',
        email: 'service@gmail.com',
        address: 'কুমিল্লা, চট্টগ্রাম বিভাগ, বাংলাদেশ',
        password: '123456',
        status: 'Verified',
        balance: 2500,
        createdAt: '2026-10-15T10:30:00+06:00'
      },
      {
        id: 'CUS-1002',
        name: 'রাকিবুল হাসান',
        mobile: '01822334455',
        email: 'rakib@gmail.com',
        address: 'ধানমন্ডি, ঢাকা',
        password: 'Password@123',
        status: 'Pending',
        balance: 0,
        createdAt: '2026-11-27T14:20:00+06:00'
      },
      {
        id: 'CUS-1003',
        name: 'তানভীর আহমেদ',
        mobile: '01933445566',
        email: 'tanvir@gmail.com',
        address: 'সিলেট সদর, সিলেট',
        password: 'Password@123',
        status: 'Blocked',
        balance: 350,
        createdAt: '2026-11-10T09:15:00+06:00'
      },
      {
        id: 'CUS-1004',
        name: 'নুসরাত জাহান',
        mobile: '01644556677',
        email: 'nusrat@gmail.com',
        address: 'চট্টগ্রাম শহর',
        password: 'Password@123',
        status: 'Rejected',
        balance: 0,
        createdAt: '2026-11-20T16:40:00+06:00'
      }
    ],
    homeProducts: [
      {
        id: 'HP-01',
        name: 'ডেভেলপার পোর্টফোলিও প্রো টেমপ্লেট',
        category: 'ওয়েব টেমপ্লেট',
        price: 1200,
        badge: 'জনপ্রিয়',
        desc: 'আধুনিক ডার্ক ও লাইট মোড সাপোর্টেড রেসপন্সিভ ডেভেলপার পোর্টফোলিও টেমপ্লেট।',
        image: 'assets/img/products/prod1.jpg'
      },
      {
        id: 'HP-02',
        name: 'ই-কমার্স এডমিন ড্যাশবোর্ড UI কিট',
        category: 'UI/UX ডিজাইন',
        price: 1850,
        badge: 'নতুন',
        desc: '৫০+ রেডি কম্পোনেন্ট, চার্ট ও ডাইনামিক টেবিলসহ প্রিমিয়াম বুটস্ট্র্যাপ ৫ ড্যাশবোর্ড।',
        image: 'assets/img/products/prod2.jpg'
      },
      {
        id: 'HP-03',
        name: 'অটোমেশন ইনভয়েস জেনারেটর স্ক্রিপ্ট',
        category: 'সফটওয়্যার টুলস',
        price: 950,
        badge: 'বেস্টসেলার',
        desc: 'এক ক্লিকে পিডিএফ ইনভয়েস ও রসিদ তৈরির হালকা জাভাস্ক্রিপ্ট সফটওয়্যার প্যাক।',
        image: 'assets/img/products/prod3.jpg'
      },
      {
        id: 'HP-04',
        name: 'বাংলা ফন্ট ও ব্যানার ডিজাইন বান্ডেল',
        category: 'ডিজিটাল অ্যাসেট',
        price: 650,
        badge: 'অফার',
        desc: 'সোশ্যাল মিডিয়া ও বিজনেস মার্কেটিংয়ের জন্য ১০০+ এডিটেবল ব্যানার ও গ্রাফিক্স প্যাক।',
        image: 'assets/img/products/prod4.jpg'
      },
      {
        id: 'HP-05',
        name: 'ক্লাউডফ্লেয়ার স্ট্যাটিক সাইট স্টার্টার',
        category: 'ওয়েব টেমপ্লেট',
        price: 1400,
        badge: 'ডেভেলপার চয়েস',
        desc: 'সুপার ফাস্ট লোডিং ও SEO অপটিমাইজড মাল্টি-পেজ ল্যান্ডিং টেমপ্লেট।',
        image: 'assets/img/products/prod5.jpg'
      },
      {
        id: 'HP-06',
        name: 'ফুল-স্ট্যাক কোডিং গাইড ই-বুক (বাংলা)',
        category: 'ই-বুক ও গাইড',
        price: 450,
        badge: 'টপ রেটেড',
        desc: 'HTML, CSS, JavaScript এবং Bootstrap দিয়ে প্রফেশনাল ওয়েবসাইট তৈরির সম্পূর্ণ গাইড।',
        image: 'assets/img/products/prod6.jpg'
      }
    ],
    services: [
      {
        id: 'SRV-1001',
        name: 'অটো ডিজিটাল সিভি ও প্রোফাইল কার্ড',
        category: 'Auto File',
        price: 100,
        discountPercent: 20,
        discountPrice: 80,
        image: DEFAULT_SVG_IMG('Auto Digital CV', '#00e5ff', '#0b192c'),
        requiredInfo: '',
        autoPageLink: 'auto-service.html?service=SRV-1001',
        status: 'Active',
        createdAt: '2026-11-01T10:00:00+06:00'
      },
      {
        id: 'SRV-1002',
        name: 'অটো বিজনেস ইনভয়েস ও রসিদ ফাইল',
        category: 'Auto File',
        price: 150,
        discountPercent: 10,
        discountPrice: 135,
        image: DEFAULT_SVG_IMG('Auto Invoice File', '#10b981', '#082026'),
        requiredInfo: '',
        autoPageLink: 'auto-service.html?service=SRV-1002',
        status: 'Active',
        createdAt: '2026-11-05T11:30:00+06:00'
      },
      {
        id: 'SRV-1003',
        name: 'সার্ভার ভেরিফিকেশন টেক্সট রিপোর্ট',
        category: 'Text File',
        price: 150,
        discountPercent: 20,
        discountPrice: 120,
        image: DEFAULT_SVG_IMG('Text Report Service', '#3b82f6', '#0f172a'),
        requiredInfo: 'পূর্ণ নাম, আইডি/রেফারেন্স নম্বর, জন্ম তারিখ এবং মোবাইল নম্বর সঠিকভাবে লিখুন।',
        autoPageLink: '',
        status: 'Active',
        createdAt: '2026-11-08T12:00:00+06:00'
      },
      {
        id: 'SRV-1004',
        name: 'কাস্টম বিজনেস প্রোপোজাল টেক্সট ফাইল',
        category: 'Text File',
        price: 200,
        discountPercent: 15,
        discountPrice: 170,
        image: DEFAULT_SVG_IMG('Proposal Text File', '#a855f7', '#1a1033'),
        requiredInfo: 'প্রতিষ্ঠানের নাম, সার্ভিসের ধরন, বাজেট সীমা ও বিশেষ নির্দেশনা উল্লেখ করুন।',
        autoPageLink: '',
        status: 'Active',
        createdAt: '2026-11-12T15:20:00+06:00'
      },
      {
        id: 'SRV-1005',
        name: 'অফিশিয়াল ফরম্যাটেড PDF ডকুমেন্ট',
        category: 'Document File',
        price: 300,
        discountPercent: 10,
        discountPrice: 270,
        image: DEFAULT_SVG_IMG('Official PDF Doc', '#ff6b2b', '#26120c'),
        requiredInfo: 'ডকুমেন্টের শিরোনাম, আবেদনকারীর নাম, ঠিকানা এবং প্রয়োজনীয় সংযুক্ত তথ্য লিখুন।',
        autoPageLink: '',
        status: 'Active',
        createdAt: '2026-11-16T09:45:00+06:00'
      },
      {
        id: 'SRV-1006',
        name: 'প্রিমিয়াম প্রেজেন্টেশন ও ডকুমেন্ট প্যাক',
        category: 'Document File',
        price: 500,
        discountPercent: 20,
        discountPrice: 400,
        image: DEFAULT_SVG_IMG('Document Pack Pro', '#f59e0b', '#211809'),
        requiredInfo: 'বিষয়বস্তু, স্লাইড/পৃষ্ঠা সংখ্যা এবং কাঙ্ক্ষিত ভাষা (বাংলা/ইংরেজি) উল্লেখ করুন।',
        autoPageLink: '',
        status: 'Active',
        createdAt: '2026-11-22T17:10:00+06:00'
      }
    ],
    orders: [
      {
        id: 'ORD-2026101',
        customerId: 'CUS-1001',
        customerName: 'সার্ভিস কাস্টমার',
        serviceId: 'SRV-1003',
        serviceName: 'সার্ভার ভেরিফিকেশন টেক্সট রিপোর্ট',
        serviceType: 'Text Type',
        price: 120,
        serviceDetails: 'নাম: মোঃ করিম উদ্দিন | আইডি: 883920145 | জন্ম তারিখ: 12-05-1996',
        status: 'Delivered',
        deliveryType: 'text',
        deliveryText: 'ভেরিফিকেশন সফল হয়েছে।\nনাম: মোঃ করিম উদ্দিন\nআইডি স্ট্যাটাস: অ্যাক্টিভ ও ভেরিফাইড\nরিপোর্ট কোড: DOSB-VER-9921',
        deliveryLink: '',
        deliveryFileName: '',
        deliveryFileData: '',
        refunded: false,
        createdAt: '2026-11-24T11:20:00+06:00'
      },
      {
        id: 'ORD-2026102',
        customerId: 'CUS-1001',
        customerName: 'সার্ভিস কাস্টমার',
        serviceId: 'SRV-1005',
        serviceName: 'অফিশিয়াল ফরম্যাটেড PDF ডকুমেন্ট',
        serviceType: 'Documents Type',
        price: 270,
        serviceDetails: 'শিরোনাম: ট্রেড ইনফরমেশন সামারি | ঠিকানা: কুমিল্লা সদর',
        status: 'Delivered',
        deliveryType: 'link',
        deliveryText: '',
        deliveryLink: 'https://drive.google.com/',
        deliveryFileName: 'Official_Document_DOSB.pdf',
        deliveryFileData: '',
        refunded: false,
        createdAt: '2026-11-26T14:05:00+06:00'
      },
      {
        id: 'ORD-2026103',
        customerId: 'CUS-1001',
        customerName: 'সার্ভিস কাস্টমার',
        serviceId: 'SRV-1004',
        serviceName: 'কাস্টম বিজনেস প্রোপোজাল টেক্সট ফাইল',
        serviceType: 'Text Type',
        price: 170,
        serviceDetails: 'প্রতিষ্ঠান: ডিজিটাল টেক বিডি | বাজেট: ৫০,০০০ টাকা',
        status: 'Pending',
        deliveryType: '',
        deliveryText: '',
        deliveryLink: '',
        deliveryFileName: '',
        deliveryFileData: '',
        refunded: false,
        createdAt: '2026-11-28T20:10:00+06:00'
      },
      {
        id: 'ORD-2026104',
        customerId: 'CUS-1001',
        customerName: 'সার্ভিস কাস্টমার',
        serviceId: 'SRV-1006',
        serviceName: 'প্রিমিয়াম প্রেজেন্টেশন ও ডকুমেন্ট প্যাক',
        serviceType: 'Documents Type',
        price: 400,
        serviceDetails: 'বিষয়: ডিজিটাল মার্কেটিং রোডম্যাপ | ১০ স্লাইড | বাংলা',
        status: 'Working',
        deliveryType: '',
        deliveryText: '',
        deliveryLink: '',
        deliveryFileName: '',
        deliveryFileData: '',
        refunded: false,
        createdAt: '2026-11-28T16:40:00+06:00'
      }
    ],
    recharges: [
      {
        id: 'RCH-5001',
        customerId: 'CUS-1001',
        customerName: 'সার্ভিস কাস্টমার',
        amount: 1500,
        method: 'bKash',
        senderNumber: '01712345678',
        trxId: 'BKS982341A',
        status: 'Approved',
        createdAt: '2026-11-25T10:15:00+06:00'
      },
      {
        id: 'RCH-5002',
        customerId: 'CUS-1001',
        customerName: 'সার্ভিস কাস্টমার',
        amount: 500,
        method: 'Nagad',
        senderNumber: '01712345678',
        trxId: 'NGD776512P',
        status: 'Pending',
        createdAt: '2026-11-28T22:30:00+06:00'
      }
    ],
    transactions: generateSeedTransactions('CUS-1001'),
    notifications: [
      {
        id: 'NTF-101',
        type: 'new_service',
        title: 'নতুন সার্ভিস যুক্ত হয়েছে',
        message: '"অটো ডিজিটাল সিভি ও প্রোফাইল কার্ড" সার্ভিসটি ২০% ডিসকাউন্টে চালু করা হয়েছে।',
        date: '2026-11-28',
        createdAt: '2026-11-28T09:00:00+06:00'
      },
      {
        id: 'NTF-102',
        type: 'price_increase',
        title: 'সার্ভিস মূল্য আপডেট',
        message: '"অফিশিয়াল ফরম্যাটেড PDF ডকুমেন্ট" এর মূল্য আপডেট করে ৳২৭০ নির্ধারণ করা হয়েছে।',
        date: '2026-11-26',
        createdAt: '2026-11-26T14:30:00+06:00'
      },
      {
        id: 'NTF-103',
        type: 'service_closed',
        title: 'সাময়িক সার্ভিস বন্ধ',
        message: 'রক্ষণাবেক্ষণের জন্য পুরানো ম্যানুয়াল ফরম্যাট সার্ভিস সাময়িকভাবে বন্ধ রাখা হয়েছে।',
        date: '2026-11-22',
        createdAt: '2026-11-22T18:10:00+06:00'
      }
    ],
    tickets: [],
    resetCodes: {}
  };
}

const DB = {
  _cache: null,
  _lastHash: '',
  _writeVersion: 0,
  _saveQueue: Promise.resolve(),
  storageMode: 'connecting',

  // Older saved databases may contain only part of the current client-side
  // schema. Fill missing collections/settings without replacing any existing
  // customer, order, service, payment, or message records with demo data.
  normalize(data) {
    const source = data && typeof data === 'object' ? data : {};
    const defaults = getInitialDatabase();
    const normalized = Object.assign({}, defaults, source);

    // Read both current and legacy collection names. Some deployed/local
    // snapshots were created before the canonical names were standardized;
    // choosing an empty canonical array over a populated legacy array made
    // Admin lists appear blank even though the records were still present.
    const collectionAliases = {
      admins: [],
      customers: [],
      services: [],
      homeProducts: ['home_products', 'homepageProducts', 'homepage_products', 'products'],
      orders: [],
      recharges: ['paymentRequests', 'payment_requests', 'rechargeRequests', 'payments'],
      transactions: [],
      notifications: [],
      tickets: ['messages', 'contactMessages', 'contact_messages', 'supportTickets', 'support_tickets']
    };

    Object.entries(collectionAliases).forEach(([key, aliases]) => {
      const candidates = [source[key], ...aliases.map(alias => source[alias])]
        .filter(Array.isArray);
      const primary = Array.isArray(source[key]) ? source[key] : [];
      const legacy = candidates.filter(arr => arr !== primary && arr.length);
      let combined = primary.length ? primary.slice() : (legacy[0] ? legacy[0].slice() : []);
      // Merge non-empty legacy arrays without duplicating records already in
      // the canonical collection. Preserve records that have no stable ID.
      const seen = new Set(combined.map((item, index) => {
        if (item && item.id != null) return key + ':' + String(item.id);
        return key + ':raw:' + JSON.stringify(item) + ':' + index;
      }));
      legacy.forEach(arr => arr.forEach(item => {
        const identity = item && item.id != null
          ? key + ':' + String(item.id)
          : key + ':raw:' + JSON.stringify(item);
        if (!seen.has(identity)) {
          combined.push(item);
          seen.add(identity);
        }
      }));
      normalized[key] = combined.filter(item => item && typeof item === 'object' && !Array.isArray(item));
    });

    // Normalize common legacy field names while retaining every original
    // property. These are client-side aliases only; the API/KV schema is not
    // changed and all original fields remain available.
    normalized.homeProducts = normalized.homeProducts.map(item => ({
      ...item,
      id: item.id ?? item.productId ?? item.product_id ?? '',
      name: item.name ?? item.title ?? item.productName ?? item.product_name ?? 'নামবিহীন প্রোডাক্ট',
      category: item.category ?? item.productCategory ?? item.product_category ?? 'অন্যান্য',
      price: item.price ?? item.amount ?? item.salePrice ?? item.sale_price ?? 0,
      image: item.image ?? item.imageUrl ?? item.image_url ?? ''
    }));

    normalized.recharges = normalized.recharges.map(item => {
      const rawStatus = item.status ?? item.paymentStatus ?? item.payment_status ?? 'Pending';
      const statusMap = { pending: 'Pending', approved: 'Approved', rejected: 'Rejected', cancelled: 'Rejected' };
      return {
        ...item,
        id: item.id ?? item.requestId ?? item.request_id ?? item.paymentId ?? item.payment_id ?? '',
        customerId: item.customerId ?? item.customer_id ?? '',
        customerName: item.customerName ?? item.customer_name ?? item.name ?? 'কাস্টমার',
        method: item.method ?? item.paymentMethod ?? item.payment_method ?? item.gateway ?? 'অন্যান্য',
        senderNumber: item.senderNumber ?? item.sender_number ?? item.phone ?? item.mobile ?? '',
        trxId: item.trxId ?? item.trxID ?? item.transactionId ?? item.transaction_id ?? item.reference ?? '',
        amount: item.amount ?? item.total ?? item.value ?? 0,
        status: statusMap[String(rawStatus).toLowerCase()] || rawStatus,
        createdAt: item.createdAt ?? item.created_at ?? item.date ?? item.requestedAt ?? ''
      };
    });

    normalized.tickets = normalized.tickets.map(item => ({
      ...item,
      id: item.id ?? item.ticketId ?? item.ticket_id ?? item.messageId ?? item.message_id ?? '',
      customerId: item.customerId ?? item.customer_id ?? '',
      customerName: item.customerName ?? item.customer_name ?? item.name ?? item.contactName ?? '',
      customerEmail: item.customerEmail ?? item.customer_email ?? item.email ?? '',
      subject: item.subject ?? item.title ?? 'মেসেজ',
      message: item.message ?? item.body ?? item.content ?? item.text ?? '',
      source: item.source ?? (item.form === 'contact' || item.type === 'contact' ? 'home-contact' : 'customer-support'),
      createdAt: item.createdAt ?? item.created_at ?? item.date ?? ''
    }));

    const sourceSettings = source.settings && typeof source.settings === 'object'
      ? source.settings : {};
    normalized.settings = Object.assign({}, defaults.settings, sourceSettings);
    normalized.settings.paymentMethods = Object.assign(
      {}, defaults.settings.paymentMethods,
      sourceSettings.paymentMethods && typeof sourceSettings.paymentMethods === 'object'
        ? sourceSettings.paymentMethods : {}
    );
    normalized.settings.audio = Object.assign(
      {}, defaults.settings.audio,
      sourceSettings.audio && typeof sourceSettings.audio === 'object'
        ? sourceSettings.audio : {}
    );
    if (!normalized.resetCodes || typeof normalized.resetCodes !== 'object' || Array.isArray(normalized.resetCodes)) {
      normalized.resetCodes = {};
    }
    return normalized;
  },

  _readLocalFallback() {
    try {
      const raw = localStorage.getItem(DOSB_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.customers && parsed.services) return parsed;
      }
    } catch (e) {}
    return getInitialDatabase();
  },

  load() {
    if (this._cache) return this._cache;
    this._cache = this.normalize(this._readLocalFallback());
    return this._cache;
  },

  async syncFromServer() {
    const writeVersionAtStart = this._writeVersion;

    try {
      const res = await fetch('/api/db?t=' + Date.now(), {
        method: 'GET',
        cache: 'no-store',
        headers: { 'Accept': 'application/json' }
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json || !json.ok) {
        this.storageMode = (json && json.storage) || 'unavailable';
        throw new Error((json && json.error) || ('API status ' + res.status));
      }

      this.storageMode = json.storage || 'kv';

      // Do not let an older GET response overwrite a save made while it was in flight.
      if (writeVersionAtStart !== this._writeVersion) return false;

      if (json.empty) {
        // Only the admin browser may initialize a new shared database. This
        // prevents a customer browser with an older local snapshot from
        // accidentally replacing the admin's most recent data during setup.
        const session = this.getSession();
        if (!session || session.role !== 'admin') {
          this.storageMode = 'uninitialized';
          return false;
        }

        // Preserve the admin browser's existing local database instead of
        // replacing it with demo seed data. This migrates its latest snapshot.
        const localCandidate = this._cache || this._readLocalFallback();
        const init = localCandidate &&
          Array.isArray(localCandidate.customers) &&
          Array.isArray(localCandidate.services)
            ? localCandidate
            : getInitialDatabase();

        this._cache = init;
        try { localStorage.setItem(DOSB_STORAGE_KEY, JSON.stringify(init)); } catch (e) {}
        const saved = await this.saveAsync(init);
        return !!saved;
      }

      if (json.data && Array.isArray(json.data.customers) && Array.isArray(json.data.services)) {
        // Normalize before any dashboard renderer sees the server payload.
        // This prevents one missing legacy collection (e.g. orders/recharges)
        // from throwing during refresh and leaving every admin list blank.
        const normalizedData = this.normalize(json.data);
        const serialized = JSON.stringify(normalizedData);
        const changed = serialized !== this._lastHash;
        this._lastHash = serialized;
        this._cache = normalizedData;
        try { localStorage.setItem(DOSB_STORAGE_KEY, serialized); } catch (e) {}
        return changed;
      }

      throw new Error('Server database response is incomplete.');
    } catch (err) {
      if (this.storageMode !== 'unconfigured') this.storageMode = 'unavailable';
      this.load();
      console.error('[DOSB] Server sync failed:', err);
      return false;
    }
  },

  save(data) {
    data = this.normalize(data);
    if (this.storageMode === 'uninitialized') {
      const session = this.getSession();
      if (!session || session.role !== 'admin') {
        if (typeof showToast === 'function') {
          showToast('সার্ভারের ডেটাবেস এখনও এডমিন দ্বারা চালু করা হয়নি। আগে এডমিন প্যানেলে লগইন করুন।', 'warning');
        }
        return Promise.resolve(false);
      }
    }

    this._cache = data;
    const serialized = JSON.stringify(data);
    this._lastHash = serialized;
    this._writeVersion += 1;
    try { localStorage.setItem(DOSB_STORAGE_KEY, serialized); } catch (e) {}

    // Queue full-database writes so two quick saves from this browser are not sent out of order.
    this._saveQueue = this._saveQueue.catch(() => false).then(async () => {
      try {
        const res = await fetch('/api/db', {
          method: 'POST',
          cache: 'no-store',
          headers: {
            'Content-Type': 'application/json',
            'Accept': 'application/json'
          },
          body: JSON.stringify({ data })
        });

        const json = await res.json().catch(() => null);
        if (!res.ok || !json || !json.ok) {
          this.storageMode = (json && json.storage) || 'unavailable';
          throw new Error((json && json.error) || ('API status ' + res.status));
        }

        this.storageMode = json.storage || 'kv';
        return true;
      } catch (err) {
        if (this.storageMode !== 'unconfigured') this.storageMode = 'unavailable';
        console.error('[DOSB] Server save failed:', err);
        if (typeof showToast === 'function') {
          showToast('সার্ভারে ডেটা সংরক্ষণ করা যায়নি। Cloudflare STORE_DB KV binding ও নেটওয়ার্ক পরীক্ষা করুন।', 'error');
        }
        return false;
      }
    });

    return this._saveQueue;
  },

  async saveAsync(data) {
    return await this.save(data);
  },
  getSession() {
    try {
      const raw = localStorage.getItem(DOSB_SESSION_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  },

  setSession(session) {
    localStorage.setItem(DOSB_SESSION_KEY, JSON.stringify(session));
  },

  clearSession() {
    localStorage.removeItem(DOSB_SESSION_KEY);
  },

  getCurrentCustomer() {
    const sess = this.getSession();
    if (!sess || sess.role !== 'customer') return null;
    const data = this.load();
    return data.customers.find(c => c.id === sess.id) || null;
  },

  getCurrentAdmin() {
    const sess = this.getSession();
    if (!sess || sess.role !== 'admin') return null;
    const data = this.load();
    return data.admins.find(a => a.id === sess.id) || null;
  },

  nextId(prefix, list) {
    let maxNum = 1000;
    list.forEach(item => {
      const m = String(item.id || '').match(/(\d+)$/);
      if (m) {
        const n = parseInt(m[1], 10);
        if (n > maxNum) maxNum = n;
      }
    });
    return `${prefix}-${maxNum + 1}`;
  },

  pushNotification(data, type, title, message) {
    const today = new Date().toISOString().slice(0, 10);
    data.notifications.unshift({
      id: this.nextId('NTF', data.notifications),
      type,
      title,
      message,
      date: today,
      createdAt: new Date().toISOString()
    });
  },

  pushTransaction(data, customerId, type, description, amount, sign, status, reference) {
    data.transactions.unshift({
      id: this.nextId('TRX', data.transactions),
      customerId,
      type,
      description,
      amount: Number(amount),
      sign,
      status,
      reference,
      createdAt: new Date().toISOString()
    });
  }
};
