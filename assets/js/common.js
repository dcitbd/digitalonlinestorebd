/* ==========================================================================
   Digital Online Store BD - Shared Utilities, Loader, Theme, Security & Canvas
   ========================================================================== */

// Preloader Hide
window.addEventListener('load', () => {
  const loader = document.getElementById('site-preloader');
  if (loader) {
    setTimeout(() => loader.classList.add('hidden'), 450);
  }
});

document.addEventListener('DOMContentLoaded', () => {
  applySavedTheme();
  setTimeout(() => {
    const loader = document.getElementById('site-preloader');
    if (loader && !loader.classList.contains('hidden')) {
      loader.classList.add('hidden');
    }
  }, 1400);
});

// Theme Toggle (Dark / Light)
function applySavedTheme() {
  const mode = localStorage.getItem(DOSB_THEME_KEY) || 'dark';
  if (mode === 'light') {
    document.body.classList.add('light-mode');
  } else {
    document.body.classList.remove('light-mode');
  }
  updateThemeIcons();
}

function toggleThemeMode() {
  const isLight = document.body.classList.toggle('light-mode');
  localStorage.setItem(DOSB_THEME_KEY, isLight ? 'light' : 'dark');
  updateThemeIcons();
}

function updateThemeIcons() {
  const isLight = document.body.classList.contains('light-mode');
  document.querySelectorAll('.theme-toggle-icon').forEach(el => {
    el.className = isLight
      ? 'fas fa-moon theme-toggle-icon'
      : 'fas fa-sun theme-toggle-icon';
  });
}

// ==========================================================================
// Extra Security Shield (ONLY on Customer View Pages & Admin Login; NEVER on admin.html)
// Blocks: Right-Click, Ctrl+P / Print, F12 / DevTools, PrintScreen,
//         Snipping Tool (Win+Shift+S), Lightshot, & 3rd-party screen capture overlays
// ==========================================================================
function enableRightClickProtection() {
  document.body.classList.add('dosb-protected');

  // Create full-screen blackout shield for anti-screenshot / Snipping Tool / Lightshot
  let shield = document.getElementById('dosbSecurityShield');
  if (!shield) {
    shield = document.createElement('div');
    shield.id = 'dosbSecurityShield';
    shield.innerHTML = `
      <div style="max-width:420px;">
        <i class="fas fa-shield-alt fa-3x text-info mb-3"></i>
        <h5 class="fw-bold mb-2">স্ক্রিন সুরক্ষা সক্রিয়</h5>
        <p class="small text-secondary mb-3">নিরাপত্তার কারণে স্ক্রিনশট, প্রিন্ট ও স্ক্রিন ক্যাপচার বন্ধ রাখা হয়েছে।</p>
        <button type="button" class="btn btn-sm btn-cyber" id="dosbResumeBtn">পেজে ফিরে যান</button>
      </div>
    `;
    document.body.appendChild(shield);
    shield.querySelector('#dosbResumeBtn').addEventListener('click', () => {
      shield.classList.remove('active');
    });
  }

  let shieldTimer = null;
  function triggerShield(durationMs = 2200, message = '') {
    shield.classList.add('active');
    if (message) showToast(message, 'warning');
    clearTimeout(shieldTimer);
    if (durationMs > 0) {
      shieldTimer = setTimeout(() => {
        if (document.hasFocus() && document.visibilityState === 'visible') {
          shield.classList.remove('active');
        }
      }, durationMs);
    }
  }

  // 1. Block Right-Click
  document.addEventListener('contextmenu', function (e) {
    e.preventDefault();
    showToast('নিরাপত্তার কারণে এই পেজে রাইট-ক্লিক বন্ধ রাখা হয়েছে।', 'warning');
    return false;
  });

  // 2. Block Image Dragging & Copy outside inputs
  document.addEventListener('dragstart', function (e) {
    e.preventDefault();
    return false;
  });

  // 3. Block Keyboard Shortcuts: F12, Ctrl+P, Ctrl+S, Ctrl+U, DevTools, PrintScreen, Win+Shift+S (Snipping Tool), Lightshot, Mac Screenshot
  document.addEventListener('keydown', function (e) {
    const key = (e.key || '').toLowerCase();
    const code = (e.code || '').toLowerCase();
    const ctrlOrMeta = e.ctrlKey || e.metaKey;

    // F12
    if (e.key === 'F12' || e.keyCode === 123) {
      e.preventDefault();
      e.stopPropagation();
      showToast('ডেভেলপার টুলস অ্যাক্সেস বন্ধ রাখা হয়েছে।', 'warning');
      return false;
    }

    // Ctrl+P / Cmd+P (Print)
    if (ctrlOrMeta && key === 'p') {
      e.preventDefault();
      e.stopPropagation();
      triggerShield(1800, 'এই পেজ প্রিন্ট করা বন্ধ রাখা হয়েছে।');
      return false;
    }

    // Ctrl+Shift+I / J / C (DevTools) & Ctrl+U (View Source) & Ctrl+S (Save)
    if ((ctrlOrMeta && e.shiftKey && ['i', 'j', 'c'].includes(key)) || (ctrlOrMeta && ['u', 's'].includes(key))) {
      e.preventDefault();
      e.stopPropagation();
      showToast('নিরাপত্তার কারণে এই শর্টকাট বন্ধ রাখা হয়েছে।', 'warning');
      return false;
    }

    // PrintScreen / Lightshot (PrtScn / Shift+PrtScn / Alt+PrtScn / Ctrl+PrtScn)
    if (key === 'printscreen' || code === 'printscreen' || e.keyCode === 44) {
      e.preventDefault();
      e.stopPropagation();
      triggerShield(2800, 'স্ক্রিনশট নেওয়া অনুমোদিত নয়।');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
      return false;
    }

    // Windows Snipping Tool (Win+Shift+S) & macOS Screenshot (Cmd+Shift+3 / 4 / 5)
    if (e.metaKey && e.shiftKey && ['s', '3', '4', '5'].includes(key)) {
      e.preventDefault();
      e.stopPropagation();
      triggerShield(2800, 'স্ন্যাপিং টুল ও স্ক্রিনশট বন্ধ রাখা হয়েছে।');
      return false;
    }
  }, true);

  document.addEventListener('keyup', function (e) {
    const key = (e.key || '').toLowerCase();
    if (key === 'printscreen' || e.keyCode === 44) {
      triggerShield(2800, 'স্ক্রিনশট নেওয়া অনুমোদিত নয়।');
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText('').catch(() => {});
      }
    }
  }, true);

  // 4. Block window.print() & beforeprint
  window.addEventListener('beforeprint', function () {
    shield.classList.add('active');
  });
  window.addEventListener('afterprint', function () {
    shield.classList.remove('active');
  });
  try {
    window.print = function () {
      triggerShield(1800, 'এই পেজ প্রিন্ট করা বন্ধ রাখা হয়েছে।');
    };
  } catch (err) {}

  // 5. Auto-Blackout Shield when window loses focus (triggers immediately when Snipping Tool, Lightshot, or 3rd-party capture overlays open!)
  window.addEventListener('blur', function () {
    shield.classList.add('active');
  });
  window.addEventListener('focus', function () {
    shield.classList.remove('active');
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      shield.classList.add('active');
    } else if (document.hasFocus()) {
      shield.classList.remove('active');
    }
  });
}

// Toast Notification Helper
function showToast(message, icon = 'info') {
  if (typeof Swal !== 'undefined') {
    Swal.fire({
      toast: true,
      position: 'top-end',
      icon,
      title: message,
      showConfirmButton: false,
      timer: 2600,
      timerProgressBar: true,
      background: document.body.classList.contains('light-mode') ? '#ffffff' : '#131c31',
      color: document.body.classList.contains('light-mode') ? '#0f172a' : '#f1f5f9'
    });
  } else {
    let box = document.getElementById('dosbFallbackToast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'dosbFallbackToast';
      box.style.cssText = 'position:fixed;top:18px;right:18px;z-index:999999;padding:12px 18px;border-radius:10px;background:#131c31;color:#f1f5f9;border:1px solid #00e5ff;box-shadow:0 8px 24px rgba(0,0,0,0.45);font-size:14px;';
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.style.display = 'block';
    clearTimeout(window._dosbToastTimer);
    window._dosbToastTimer = setTimeout(() => { box.style.display = 'none'; }, 2500);
  }
}

// Format Currency (BDT)
function formatBDT(amount) {
  const num = Number(amount) || 0;
  return '৳' + num.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 2 });
}

// Format Date
function formatDateBD(iso) {
  if (!iso) return '-';
  try {
    const d = new Date(iso);
    return d.toLocaleString('bn-BD', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (e) {
    return iso;
  }
}

// Escape HTML
function escHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

// Digital Counter Count-up Animation
function animateDigitalCounters(root = document) {
  root.querySelectorAll('[data-count]').forEach(el => {
    const target = parseFloat(el.getAttribute('data-count')) || 0;
    const prefix = el.getAttribute('data-prefix') || '';
    const suffix = el.getAttribute('data-suffix') || '';
    const isFloat = !Number.isInteger(target);
    const duration = 550;
    const startTime = performance.now();

    function step(now) {
      const progress = Math.min((now - startTime) / duration, 1);
      const val = target * progress;
      el.textContent = prefix + (isFloat ? val.toFixed(2) : Math.round(val).toLocaleString('en-US')) + suffix;
      if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  });
}

// Status Badge HTML
function getStatusBadge(status) {
  const map = {
    Verified: ['status-verified', 'ভেরিফাইড', 'fa-check-circle'],
    Pending: ['status-pending', 'পেন্ডিং', 'fa-clock'],
    Rejected: ['status-rejected', 'রিজেক্টেড', 'fa-times-circle'],
    Blocked: ['status-blocked', 'ব্লকড', 'fa-ban'],
    Approved: ['status-approved', 'অ্যাপ্রুভড', 'fa-thumbs-up'],
    Working: ['status-working', 'ওয়ার্কিং', 'fa-spinner fa-spin'],
    Delivered: ['status-delivered', 'ডেলিভার্ড', 'fa-box-open'],
    Cancelled: ['status-cancelled', 'ক্যানসেল্ড', 'fa-ban'],
    Active: ['status-active', 'চালু আছে', 'fa-check'],
    Inactive: ['status-inactive', 'বন্ধ আছে', 'fa-power-off'],
    Completed: ['status-delivered', 'সম্পন্ন', 'fa-check-double'],
    Refunded: ['status-working', 'রিফান্ড', 'fa-undo']
  };
  const info = map[status] || ['status-pending', status, 'fa-info-circle'];
  return `<span class="status-badge ${info[0]}"><i class="fas ${info[2]}"></i> ${info[1]}</span>`;
}

// Digital Coding Matrix Background Canvas (for Login & Register Pages)
function initCodingCanvas(canvasId = 'coding-bg-canvas') {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const chars = '01<>/{}[]();:=+-*$#@!ABCDEFGHIJKLMNOPQRSTUVWXYZconstletfunctionasyncawait';
  const fontSize = 14;
  let columns, drops;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    columns = Math.floor(canvas.width / fontSize);
    drops = Array(columns).fill(1);
  }
  resize();
  window.addEventListener('resize', resize);

  function draw() {
    ctx.fillStyle = 'rgba(4, 7, 15, 0.08)';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.font = fontSize + 'px "Fira Code", monospace';

    for (let i = 0; i < drops.length; i++) {
      const text = chars[Math.floor(Math.random() * chars.length)];
      ctx.fillStyle = i % 7 === 0 ? '#ff6b2b' : '#00e5ff';
      ctx.fillText(text, i * fontSize, drops[i] * fontSize);
      if (drops[i] * fontSize > canvas.height && Math.random() > 0.975) {
        drops[i] = 0;
      }
      drops[i]++;
    }
  }
  setInterval(draw, 45);
}

// Password Strength Evaluator
function evaluatePasswordStrength(password) {
  let score = 0;
  const checks = {
    length: password.length >= 8,
    upper: /[A-Z]/.test(password),
    lower: /[a-z]/.test(password),
    number: /[0-9]/.test(password),
    special: /[^A-Za-z0-9]/.test(password)
  };
  if (password.length >= 6) score += 1;
  if (checks.length) score += 1;
  if (checks.upper && checks.lower) score += 1;
  if (checks.number) score += 1;
  if (checks.special) score += 1;

  let label = 'খুবই দুর্বল';
  let color = '#f43f5e';
  let pct = 20;
  if (password.length === 0) {
    label = 'পাসওয়ার্ড লিখুন';
    pct = 0;
  } else if (score <= 2) {
    label = 'দুর্বল';
    color = '#f43f5e';
    pct = 32;
  } else if (score === 3) {
    label = 'মাঝারি';
    color = '#f59e0b';
    pct = 62;
  } else if (score === 4) {
    label = 'শক্তিশালী';
    color = '#3b82f6';
    pct = 84;
  } else {
    label = 'অত্যন্ত শক্তিশালী';
    color = '#10b981';
    pct = 100;
  }
  return { score, label, color, pct, checks };
}

// Send Email via FormSubmit.co AJAX (Works directly on Cloudflare Pages)
async function sendEmailViaRelay(targetEmail, subject, payloadObj) {
  try {
    const res = await fetch(`https://formsubmit.co/ajax/${encodeURIComponent(targetEmail)}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        _subject: subject,
        _template: 'table',
        _captcha: 'false',
        ...payloadObj
      })
    });
    return res.ok;
  } catch (err) {
    return false;
  }
}

// Copy to Clipboard
function copyTextValue(text, label = 'কপি হয়েছে') {
  if (navigator.clipboard) {
    navigator.clipboard.writeText(text).then(() => showToast(label + ': ' + text, 'success'));
  } else {
    const ta = document.createElement('textarea');
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    document.execCommand('copy');
    document.body.removeChild(ta);
    showToast(label + ': ' + text, 'success');
  }
}
