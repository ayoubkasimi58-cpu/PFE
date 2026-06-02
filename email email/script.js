/* ═══════════════════════════════════════════════════════
   MailFlow — Complete Application JavaScript
   Author: MailFlow v2.0
   Features: Campaigns, Contacts, Analytics, Profile,
             Pricing, Notifications, Charts, LocalStorage
═══════════════════════════════════════════════════════ */

// ─── STATE ───────────────────────────────────────────
let campaigns = JSON.parse(localStorage.getItem('mf_campaigns') || '[]');
let contacts  = JSON.parse(localStorage.getItem('mf_contacts')  || '[]');
let profile   = JSON.parse(localStorage.getItem('mf_profile')   || JSON.stringify({
  firstName:'John', lastName:'Tariq', email:'john@tariq.com',
  phone:'', company:'', website:'', bio:'', plan:'Free'
}));
let notifications = JSON.parse(localStorage.getItem('mf_notifications') || '[]');
let currentFilter = 'all';
let isYearly = false;
let charts = {};
let authUsers = JSON.parse(localStorage.getItem('mf_users') || '{}');

migrateStoredEncoding();
campaigns = repairStoredValue(campaigns);
contacts = repairStoredValue(contacts);
profile = repairStoredValue(profile);
notifications = repairStoredValue(notifications);

function migrateStoredEncoding() {
  ['mf_campaigns','mf_contacts','mf_profile','mf_notifications'].forEach(key => {
    const raw = localStorage.getItem(key);
    if (!raw || !hasBrokenEncoding(raw)) return;
    const fixed = repairStoredText(raw);
    if (fixed !== raw) localStorage.setItem(key, fixed);
  });
}

function repairStoredValue(value) {
  if (typeof value === 'string') return repairStoredText(value);
  if (Array.isArray(value)) return value.map(repairStoredValue);
  if (value && typeof value === 'object') {
    Object.keys(value).forEach(key => { value[key] = repairStoredValue(value[key]); });
  }
  return value;
}

function hasBrokenEncoding(text) {
  return /[ÃÂâð]/.test(text);
}

function repairStoredText(text) {
  if (!hasBrokenEncoding(text)) return text;
  const bytes = toWindows1252Bytes(text);
  if (!bytes) return text;
  try {
    return new TextDecoder('utf-8', { fatal:true }).decode(new Uint8Array(bytes));
  } catch (e) {
    return text;
  }
}

function toWindows1252Bytes(text) {
  const cp1252 = {
    0x20AC:0x80,0x201A:0x82,0x0192:0x83,0x201E:0x84,0x2026:0x85,
    0x2020:0x86,0x2021:0x87,0x02C6:0x88,0x2030:0x89,0x0160:0x8A,
    0x2039:0x8B,0x0152:0x8C,0x017D:0x8E,0x2018:0x91,0x2019:0x92,
    0x201C:0x93,0x201D:0x94,0x2022:0x95,0x2013:0x96,0x2014:0x97,
    0x02DC:0x98,0x2122:0x99,0x0161:0x9A,0x203A:0x9B,0x0153:0x9C,
    0x017E:0x9E,0x0178:0x9F
  };
  const bytes = [];
  for (const ch of text) {
    const code = ch.charCodeAt(0);
    if (code <= 0xFF) bytes.push(code);
    else if (cp1252[code]) bytes.push(cp1252[code]);
    else return null;
  }
  return bytes;
}

// ─── SAVE HELPERS ────────────────────────────────────
function save() {
  localStorage.setItem('mf_campaigns', JSON.stringify(campaigns));
  localStorage.setItem('mf_contacts',  JSON.stringify(contacts));
  localStorage.setItem('mf_profile',   JSON.stringify(profile));
  localStorage.setItem('mf_notifications', JSON.stringify(notifications));
  const email = profile.email?.toLowerCase();
  if (email && authUsers[email]) {
    authUsers[email].profile = {...authUsers[email].profile, ...profile};
    localStorage.setItem('mf_users', JSON.stringify(authUsers));
  }
}

// ─── INIT ─────────────────────────────────────────────
window.addEventListener('DOMContentLoaded', () => {
  applyTheme(localStorage.getItem('mf_theme') || 'dark');
  if (!isLoggedIn()) {
    showAuthPage();
    return;
  }
  initializeApp();
});

function initializeApp() {
  showAppPage();
  applyProfile();
  updateHomeStats();
  renderCampaigns();
  renderContacts();
  renderAnalytics();
  renderNotifications();
  updateBadges();
  checkGreeting();
  // seed demo data if empty
  if (campaigns.length === 0) seedDemoData();
}

// ─── AUTH ─────────────────────────────────────────────
function isLoggedIn() {
  return localStorage.getItem('mf_session') === 'active';
}

function showAuthPage() {
  document.getElementById('authScreen')?.classList.remove('hidden');
  document.querySelector('.app-shell')?.classList.add('locked');
}

function showAppPage() {
  document.getElementById('authScreen')?.classList.add('hidden');
  document.querySelector('.app-shell')?.classList.remove('locked');
}

function showAuthView(view) {
  const isSignup = view === 'signup';
  document.getElementById('loginTab')?.classList.toggle('active', !isSignup);
  document.getElementById('signupTab')?.classList.toggle('active', isSignup);
  document.getElementById('loginForm')?.classList.toggle('active', !isSignup);
  document.getElementById('signupForm')?.classList.toggle('active', isSignup);
  setAuthMessage('');
}

function handleLogin(e) {
  e.preventDefault();
  const email = document.getElementById('loginEmail').value.trim().toLowerCase();
  const password = document.getElementById('loginPassword').value;
  const user = authUsers[email];
  if (!user || user.password !== password) {
    setAuthMessage('Email or password is incorrect.');
    return;
  }
  profile = {...profile, ...user.profile};
  save();
  completeAuth();
}

function handleSignup(e) {
  e.preventDefault();
  const firstName = document.getElementById('signupFirstName').value.trim();
  const lastName = document.getElementById('signupLastName').value.trim();
  const email = document.getElementById('signupEmail').value.trim().toLowerCase();
  const password = document.getElementById('signupPassword').value;
  if (authUsers[email]) {
    setAuthMessage('This email already has an account.');
    return;
  }
  const userProfile = {...profile, firstName, lastName, email};
  authUsers[email] = {password, profile:userProfile};
  localStorage.setItem('mf_users', JSON.stringify(authUsers));
  profile = userProfile;
  save();
  completeAuth();
}

function completeAuth() {
  localStorage.setItem('mf_session', 'active');
  setAuthMessage('Welcome!', 'success');
  initializeApp();
}

function setAuthMessage(text, type='error') {
  const el = document.getElementById('authMessage');
  if (!el) return;
  el.textContent = text;
  el.classList.toggle('success', type === 'success');
}

function seedDemoData() {
  campaigns = [
    {id:Date.now()+1, name:'Welcome Series', subject:'Welcome to MailFlow! 🎉', senderName:'John Doe', senderEmail:'john@example.com', content:'<p>Welcome aboard! We are excited to have you.</p>', status:'sent', recipients:342, opens:245, clicks:87, date: new Date(Date.now()-7*86400000).toISOString()},
    {id:Date.now()+2, name:'Monthly Newsletter', subject:'📰 This month at MailFlow', senderName:'John Doe', senderEmail:'john@example.com', content:'<p>Here are the highlights from this month...</p>', status:'sent', recipients:520, opens:280, clicks:110, date: new Date(Date.now()-3*86400000).toISOString()},
    {id:Date.now()+3, name:'Black Friday Sale', subject:'🛒 50% OFF — Today only!', senderName:'MailFlow', senderEmail:'promo@example.com', content:'<p>Our biggest sale of the year is here!</p>', status:'scheduled', recipients:0, opens:0, clicks:0, date: new Date(Date.now()+2*86400000).toISOString()},
  ];
  contacts = [
    {id:Date.now()+10, firstName:'Alice', lastName:'Martin', email:'alice@example.com', company:'Acme Inc', tags:'vip,customer', status:'subscribed', date:new Date().toISOString()},
    {id:Date.now()+11, firstName:'Bob', lastName:'Chen', email:'bob@example.com', company:'TechCorp', tags:'newsletter', status:'subscribed', date:new Date().toISOString()},
    {id:Date.now()+12, firstName:'Sara', lastName:'Lee', email:'sara@example.com', company:'', tags:'lead', status:'unsubscribed', date:new Date().toISOString()},
  ];
  notifications = [
    {id:1, icon:'✅', color:'#34d399', text:'Campaign <strong>Welcome Series</strong> sent to 342 recipients', time:'2 hours ago', read:false},
    {id:2, icon:'👥', color:'#818cf8', text:'3 new contacts added to your list', time:'Yesterday', read:false},
    {id:3, icon:'📊', color:'#fb923c', text:'Your weekly analytics report is ready', time:'3 days ago', read:true},
  ];
  save();
  renderCampaigns(); renderContacts(); renderAnalytics(); renderNotifications(); updateBadges(); updateHomeStats();
}

// ─── NAVIGATION ──────────────────────────────────────
function navigate(page) {
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-item').forEach(n => n.classList.remove('active'));
  const el = document.getElementById('page-'+page);
  if (el) el.classList.add('active');
  const navEl = document.querySelector(`.nav-item[data-page="${page}"]`);
  if (navEl) navEl.classList.add('active');
  if (page === 'analytics') { setTimeout(renderCharts, 100); renderAnalytics(); }
  if (page === 'profile') updateProfileUI();
  closeMobileSidebar();
  closeAllDropdowns();
}

// ─── MOBILE SIDEBAR ───────────────────────────────────
function toggleMobileSidebar() {
  document.getElementById('sidebar').classList.toggle('mobile-open');
  document.getElementById('sidebarOverlay').classList.toggle('open');
}
function closeMobileSidebar() {
  document.getElementById('sidebar').classList.remove('mobile-open');
  document.getElementById('sidebarOverlay').classList.remove('open');
}

// ─── THEME ────────────────────────────────────────────
function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme');
  applyTheme(current === 'dark' ? 'light' : 'dark');
}
function applyTheme(t) {
  document.documentElement.setAttribute('data-theme', t);
  localStorage.setItem('mf_theme', t);
  document.getElementById('themeBtn').textContent = t === 'dark' ? '☀️' : '🌙';
  // Rebuild charts for theme
  if (Object.keys(charts).length) setTimeout(renderCharts, 50);
}

// ─── TOAST ────────────────────────────────────────────
function showToast(msg, type='success', dur=3200) {
  const icons = {success:'✅', error:'❌', info:'ℹ️', warn:'⚠️'};
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.innerHTML = `<div class="toast-icon">${icons[type]||'ℹ️'}</div><span>${msg}</span>`;
  el.onclick = () => removeToast(el);
  document.getElementById('toastContainer').appendChild(el);
  setTimeout(() => removeToast(el), dur);
}
function removeToast(el) {
  el.classList.add('toast-out');
  setTimeout(() => el.remove(), 350);
}

// ─── DROPDOWNS ────────────────────────────────────────
function toggleProfileMenu(e) {
  e.stopPropagation();
  document.getElementById('profileMenuDrop').classList.toggle('open');
  document.getElementById('profileToggle').classList.toggle('open');
}
function closeAllDropdowns() {
  document.getElementById('profileMenuDrop')?.classList.remove('open');
  document.getElementById('profileToggle')?.classList.remove('open');
}
document.addEventListener('click', closeAllDropdowns);

// ─── NOTIFICATIONS ────────────────────────────────────
function renderNotifications() {
  const list = document.getElementById('notifList');
  const dot  = document.getElementById('notifDot');
  if (!list || !dot) return;
  const unread = notifications.filter(n => !n.read);
  dot.style.display = unread.length ? 'block' : 'none';
  if (!notifications.length) {
    list.innerHTML = '<div class="notif-empty">No notifications</div>';
    return;
  }
  list.innerHTML = notifications.map(n => `
    <div class="notif-item" onclick="markNotifRead(${n.id})">
      <div class="notif-dot-icon" style="background:${n.color||'#818cf8'};${n.read?'opacity:.4':''}"></div>
      <div>
        <div class="notif-text" style="${n.read?'opacity:.6':''}">${n.text}</div>
        <div class="notif-time">${n.time}</div>
      </div>
    </div>`).join('');
}
function markNotifRead(id) {
  notifications = notifications.map(n => n.id===id ? {...n, read:true} : n);
  save(); renderNotifications();
}
function clearNotifications() {
  notifications = []; save(); renderNotifications();
  showToast('Notifications cleared', 'info');
}
function addNotif(text, color='#818cf8', icon='📌') {
  notifications.unshift({ id:Date.now(), icon, color, text, time:'Just now', read:false });
  save(); renderNotifications();
}
function updateBadges() {
  const cc = document.getElementById('campaignBadge');
  const cb = document.getElementById('contactBadge');
  if (cc) cc.textContent = campaigns.length;
  if (cb) cb.textContent = contacts.length;
}

// ─── GREETING ─────────────────────────────────────────
function checkGreeting() {
  const h = new Date().getHours();
  const time = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
  const el = document.getElementById('heroName');
  if (el) el.textContent = `${time}, ${profile.firstName || 'there'}!`;
}

// ─── STATS UPDATE ─────────────────────────────────────
function updateHomeStats() {
  const sent = campaigns.filter(c => c.status==='sent');
  const totalOpen  = sent.reduce((a,c)=>a+(c.opens||0), 0);
  const totalSent  = sent.reduce((a,c)=>a+(c.recipients||0), 0);
  const totalClick = sent.reduce((a,c)=>a+(c.clicks||0), 0);
  const openRate   = totalSent ? Math.round(totalOpen/totalSent*100) : 0;
  const clickRate  = totalSent ? Math.round(totalClick/totalSent*100) : 0;

  setText('homeTotalCampaigns', campaigns.length);
  setText('homeTotalContacts', contacts.length);
  setText('homeOpenRate', openRate + '%');
  setText('homeClickRate', clickRate + '%');
  updateBadges();
}
function setText(id, val) { const el=document.getElementById(id); if(el) el.textContent=val; }

// ─── GLOBAL SEARCH ────────────────────────────────────
function globalSearch(q) {
  q = q.toLowerCase().trim();
  if (!q) return;
  const pageMap = {'home':'home','campaigns':'campaigns','analytics':'analytics','contacts':'contacts','pricing':'pricing','profile':'profile'};
  const campMatch = campaigns.find(c => c.name.toLowerCase().includes(q) || c.subject.toLowerCase().includes(q));
  if (campMatch) { navigate('campaigns'); return; }
  const contactMatch = contacts.find(c => (c.firstName+' '+c.lastName).toLowerCase().includes(q) || c.email.toLowerCase().includes(q));
  if (contactMatch) { navigate('contacts'); return; }
}

// ─── CAMPAIGN MODAL ──────────────────────────────────
function openCampaignModal(id) {
  document.getElementById('editCampaignId').value = '';
  document.getElementById('campName').value = '';
  document.getElementById('campSubject').value = '';
  document.getElementById('campSenderName').value = profile.firstName + ' ' + profile.lastName;
  document.getElementById('campSenderEmail').value = profile.email;
  document.getElementById('campContent').innerHTML = '';
  fillAudienceFields({});
  resetProductFields();
  document.getElementById('campStatus').value = 'draft';
  document.getElementById('schedDateGroup').style.display = 'none';
  document.getElementById('campaignModalTitle').textContent = 'Create Campaign';
  document.getElementById('campSaveBtn').textContent = 'Save Campaign';

  if (id) {
    const c = campaigns.find(x => x.id === id);
    if (!c) return;
    document.getElementById('editCampaignId').value = id;
    document.getElementById('campName').value = c.name;
    document.getElementById('campSubject').value = c.subject;
    document.getElementById('campSenderName').value = c.senderName;
    document.getElementById('campSenderEmail').value = c.senderEmail;
    document.getElementById('campContent').innerHTML = c.content;
    fillAudienceFields(c.audience || {});
    fillProductFields(c.product || {});
    document.getElementById('campStatus').value = c.status;
    document.getElementById('campaignModalTitle').textContent = 'Edit Campaign';
    document.getElementById('campSaveBtn').textContent = 'Update Campaign';
    if (c.status === 'scheduled') document.getElementById('schedDateGroup').style.display = 'block';
  }
  document.getElementById('campaignModal').classList.add('open');
}
function closeCampaignModal() { document.getElementById('campaignModal').classList.remove('open'); }

document.getElementById('campStatus').addEventListener('change', function() {
  document.getElementById('schedDateGroup').style.display = this.value === 'scheduled' ? 'block' : 'none';
});

function fillAudienceFields(audience) {
  setInputValue('campAudienceTags', audience.tags || '');
  setInputValue('campAudienceNotes', audience.notes || '');
  setInputValue('campRecipients', (audience.emails || []).join('\n'));
  updateAudienceCount();
}

function getAudienceData() {
  const emails = parseEmailList(document.getElementById('campRecipients')?.value || '');
  return {
    type: 'paste',
    tags: document.getElementById('campAudienceTags')?.value.trim() || '',
    notes: document.getElementById('campAudienceNotes')?.value.trim() || '',
    emails
  };
}

function parseEmailList(value) {
  return [...new Set(value
    .split(/[\s,;]+/)
    .map(email => email.trim().toLowerCase())
    .filter(email => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))];
}

function parseRecipientEmails(value) { return parseEmailList(value); }

function selectAudienceType(type) {
  // Retained for compatibility but action is no longer needed since Copy-paste is default
  updateAudienceCount();
}
// Keep backward compat alias
function handleAudienceTypeChange() { selectAudienceType('paste'); }

function importAudienceFile(event) {
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const raw = e.target.result;
    const emails = parseEmailList(raw);
    const helpEl = document.getElementById('audienceFileHelp');
    if (helpEl) helpEl.textContent = `✅ ${emails.length} valid email(s) loaded from "${file.name}"`;
    // store on textarea for reuse
    const ta = document.getElementById('campRecipients');
    if (ta) ta.value = emails.join('\n');
    updateAudienceCount();
  };
  reader.readAsText(file);
}

function getAudienceRecipientCount(audience) {
  if (audience?.emails?.length) return audience.emails.length;
  return 0;
}

function updateAudienceCount() {
  const countEl = document.getElementById('audienceCount');
  if (!countEl) return;
  const ta = document.getElementById('campRecipients');
  const emails = ta ? parseEmailList(ta.value) : [];
  countEl.textContent = emails.length;
}

function resetProductFields() {
  fillProductFields({});
}

function fillProductFields(product) {
  setInputValue('productName', product.name || '');
  setInputValue('productPrice', product.price || '');
  setInputValue('productImage', product.image || '');
  setInputValue('productLink', product.link || '');
  setInputValue('productCta', product.cta || '');
  setInputValue('productDesc', product.desc || '');
  updateProductPreview();
}

function setInputValue(id, value) {
  const el = document.getElementById(id);
  if (el) el.value = value;
}

function getProductData() {
  return {
    name: document.getElementById('productName')?.value.trim() || '',
    price: document.getElementById('productPrice')?.value.trim() || '',
    image: document.getElementById('productImage')?.value.trim() || '',
    link: document.getElementById('productLink')?.value.trim() || '',
    cta: document.getElementById('productCta')?.value.trim() || '',
    desc: document.getElementById('productDesc')?.value.trim() || ''
  };
}

function updateProductPreview() {
  const product = getProductData();
  const preview = document.getElementById('productPreview');
  if (!preview) return;
  const image = preview.querySelector('.product-preview-image');
  preview.querySelector('.product-preview-name').textContent = product.name || 'Product name';
  preview.querySelector('.product-preview-desc').textContent = product.desc || 'Add a short product description.';
  preview.querySelector('.product-preview-price').textContent = product.price || '$0.00';
  preview.querySelector('.product-preview-button').textContent = product.cta || 'Shop Now';
  if (product.image) {
    image.style.backgroundImage = `url("${product.image.replace(/"/g, '%22')}")`;
    image.classList.add('has-image');
  } else {
    image.style.backgroundImage = '';
    image.classList.remove('has-image');
  }
}

function insertProductBlock() {
  const product = getProductData();
  if (!product.name && !product.image && !product.link) {
    showToast('Add product name, image URL, or product link first', 'error');
    return;
  }
  const safeName = escHtml(product.name || 'Featured Product');
  const safeDesc = escHtml(product.desc || 'Discover this product before the offer ends.');
  const safePrice = escHtml(product.price || '');
  const safeCta = escHtml(product.cta || 'Shop Now');
  const safeLink = escAttr(product.link || '#');
  const safeImage = escAttr(product.image || '');
  const imageHtml = safeImage
    ? `<a href="${safeLink}" target="_blank" style="display:block;text-decoration:none"><img src="${safeImage}" alt="${safeName}" style="width:100%;max-width:520px;border-radius:16px;display:block;margin:0 auto 18px;object-fit:cover"></a>`
    : '';
  const priceHtml = safePrice ? `<div style="font-size:20px;font-weight:800;color:#16a34a;margin:10px 0">${safePrice}</div>` : '';
  const block = `
    <div style="max-width:560px;margin:24px auto;padding:22px;border:1px solid #e5e7eb;border-radius:18px;background:#ffffff;color:#111827;text-align:center;font-family:Arial,sans-serif">
      ${imageHtml}
      <h2 style="margin:0 0 8px;font-size:26px;line-height:1.2;color:#111827">${safeName}</h2>
      <p style="margin:0 auto 8px;max-width:440px;color:#4b5563;font-size:15px;line-height:1.6">${safeDesc}</p>
      ${priceHtml}
      <a href="${safeLink}" target="_blank" style="display:inline-block;margin-top:10px;padding:12px 20px;border-radius:10px;background:#4f7cff;color:#ffffff;text-decoration:none;font-weight:700">${safeCta}</a>
    </div>`;
  const editor = document.getElementById('campContent');
  editor.innerHTML = `${editor.innerHTML.trim()}${block}`;
  showToast('Product block added to email', 'success');
}

function saveCampaign() {
  const name  = document.getElementById('campName').value.trim();
  const subj  = document.getElementById('campSubject').value.trim();
  const sName = document.getElementById('campSenderName').value.trim();
  const sEmail= document.getElementById('campSenderEmail').value.trim();
  const cont  = document.getElementById('campContent').innerHTML.trim();
  const audience = getAudienceData();
  const product = getProductData();
  const status= document.getElementById('campStatus').value;
  const editId= document.getElementById('editCampaignId').value;
  const recipientCount = getAudienceRecipientCount(audience);

  if (!name) { showToast('Campaign name is required', 'error'); return; }
  if (!subj) { showToast('Subject line is required', 'error'); return; }
  if (status === 'sent' && recipientCount === 0) { showToast('Add recipients before sending', 'error'); return; }

  const isEdit = !!editId;
  if (isEdit) {
    campaigns = campaigns.map(c => c.id == editId
      ? {...c, name, subject:subj, senderName:sName, senderEmail:sEmail, content:cont, audience, product, status, recipients: status==='sent' ? recipientCount : c.recipients}
      : c);
    showToast('Campaign updated!', 'success');
    addNotif(`Campaign <strong>${name}</strong> was updated`, '#818cf8');
  } else {
    const newCamp = {
      id:Date.now(), name, subject:subj, senderName:sName, senderEmail:sEmail,
      content:cont, audience, product, status, recipients: status==='sent'?recipientCount:0,
      opens:0, clicks:0, date: new Date().toISOString()
    };
    if (status === 'sent') { newCamp.opens=Math.floor(newCamp.recipients*0.42); newCamp.clicks=Math.floor(newCamp.recipients*0.12); }
    campaigns.unshift(newCamp);
    showToast(status==='sent'?'Campaign sent! 🚀':'Campaign saved!', 'success');
    addNotif(`Campaign <strong>${name}</strong> ${status==='sent'?'launched':'saved as '+status}`, '#4f7cff');
  }

  save(); renderCampaigns(); updateHomeStats(); renderAnalytics();
  closeCampaignModal();
  logActivity(isEdit ? `Edited campaign <strong>${name}</strong>` : `Created campaign <strong>${name}</strong>`);
}

function deleteCampaign(id) {
  const c = campaigns.find(x=>x.id===id);
  if (!confirm(`Delete campaign "${c?.name}"? This cannot be undone.`)) return;
  campaigns = campaigns.filter(x=>x.id!==id);
  save(); renderCampaigns(); updateHomeStats(); renderAnalytics();
  showToast('Campaign deleted', 'info');
  logActivity(`Deleted campaign <strong>${c?.name}</strong>`);
}

// ─── CAMPAIGNS RENDER ────────────────────────────────
const statusConfig = {
  sent:      { color:'#34d399', bg:'rgba(52,211,153,.12)', label:'Sent' },
  draft:     { color:'#94a3b8', bg:'rgba(148,163,184,.12)', label:'Draft' },
  scheduled: { color:'#fb923c', bg:'rgba(251,146,60,.12)', label:'Scheduled' },
};
const typeIcons = ['📧','📰','🎉','🛒','💼','📊','🎯','💌'];

function renderCampaigns() {
  const q = (document.getElementById('campaignSearch')?.value || '').toLowerCase();
  const grid = document.getElementById('campaignsGrid');
  let filtered = campaigns
    .filter(c => currentFilter === 'all' || c.status === currentFilter)
    .filter(c => !q || c.name.toLowerCase().includes(q) || c.subject.toLowerCase().includes(q));

  if (!filtered.length) {
    grid.innerHTML = `<div style="grid-column:1/-1">
      <div class="empty-state">
        <div class="empty-icon">✉️</div>
        <div class="empty-title">${campaigns.length ? 'No matching campaigns' : 'No campaigns yet'}</div>
        <div class="empty-desc">${campaigns.length ? 'Try a different filter or search term.' : 'Create your first email campaign to get started.'}</div>
        <button class="btn btn-primary" onclick="openCampaignModal()">+ Create Campaign</button>
      </div></div>`;
    return;
  }

  grid.innerHTML = filtered.map((c, i) => {
    const s = statusConfig[c.status] || statusConfig.draft;
    const icon = typeIcons[i % typeIcons.length];
    const openR = c.recipients ? Math.round(c.opens/c.recipients*100) : 0;
    const clickR= c.recipients ? Math.round(c.clicks/c.recipients*100) : 0;
    const productThumb = c.product?.image
      ? `<div class="campaign-product-thumb" style="background-image:url('${escAttr(c.product.image)}')"></div>`
      : '';
    return `
    <div class="campaign-card" style="animation-delay:${i*0.06}s">
      ${productThumb}
      <div class="campaign-card-top">
        <div class="campaign-type-icon" style="background:rgba(79,124,255,.12)">${icon}</div>
        <div class="campaign-menu">
          <button class="btn btn-secondary btn-sm btn-icon" onclick="openCampaignModal(${c.id})" title="Edit">✏️</button>
          <button class="btn btn-danger btn-sm btn-icon" onclick="deleteCampaign(${c.id})" title="Delete">🗑️</button>
        </div>
      </div>
      <div class="campaign-name">${escHtml(c.name)}</div>
      <div class="campaign-subject">${escHtml(c.subject)}</div>
      <div style="display:flex;align-items:center;gap:8px;margin-top:10px;flex-wrap:wrap">
        <span style="display:inline-flex;align-items:center;gap:5px;padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;background:${s.bg};color:${s.color}">
          <span style="width:5px;height:5px;border-radius:50%;background:${s.color};display:inline-block"></span>${s.label}
        </span>
        <span style="font-size:11px;color:var(--text-muted)">${formatDate(c.date)}</span>
      </div>
      <div class="campaign-stats">
        <div class="cs-item"><div class="cs-val">${c.recipients || '—'}</div><div class="cs-key">Recipients</div></div>
        <div class="cs-item"><div class="cs-val" style="color:#fb923c">${openR}%</div><div class="cs-key">Open Rate</div></div>
        <div class="cs-item"><div class="cs-val" style="color:#f472b6">${clickR}%</div><div class="cs-key">Click Rate</div></div>
      </div>
    </div>`;
  }).join('');
}

function filterCampaigns() { renderCampaigns(); }
function setFilter(btn, f) {
  currentFilter = f;
  document.querySelectorAll('.filter-chip').forEach(c=>c.classList.remove('active'));
  btn.classList.add('active');
  renderCampaigns();
}

// ─── ANALYTICS ────────────────────────────────────────
function renderAnalytics() {
  const sent   = campaigns.filter(c=>c.status==='sent');
  const totS   = sent.reduce((a,c)=>a+(c.recipients||0),0);
  const totO   = sent.reduce((a,c)=>a+(c.opens||0),0);
  const totC   = sent.reduce((a,c)=>a+(c.clicks||0),0);
  const totDel = Math.round(totS*0.97);
  const openR  = totS ? Math.round(totO/totS*100) : 0;
  const clickR = totS ? Math.round(totC/totS*100) : 0;

  setText('aTotalCampaigns', campaigns.length);
  setText('aTotalSent', totS.toLocaleString());
  setText('aOpenRate', openR+'%');
  setText('aClickRate', clickR+'%');
  setText('mSent', totS.toLocaleString());
  setText('mDelivered', totDel.toLocaleString());
  setText('mOpened', totO.toLocaleString());
  setText('mClicked', totC.toLocaleString());
  const of = document.getElementById('openFill');
  const cf = document.getElementById('clickFill');
  if(of) of.style.width = openR+'%';
  if(cf) cf.style.width = clickR+'%';

  // Table
  const tbody = document.getElementById('analyticsTable');
  const empty = document.getElementById('analyticsTableEmpty');
  if (!campaigns.length) {
    if(tbody) tbody.innerHTML='';
    if(empty) empty.style.display='block';
  } else {
    if(empty) empty.style.display='none';
    if(tbody) tbody.innerHTML = campaigns.map(c=>{
      const s=statusConfig[c.status]||statusConfig.draft;
      const or=c.recipients?Math.round(c.opens/c.recipients*100):0;
      const kr=c.recipients?Math.round(c.clicks/c.recipients*100):0;
      return `<tr>
        <td class="td-name">${escHtml(c.name)}</td>
        <td><span style="display:inline-flex;align-items:center;gap:5px;padding:2px 9px;border-radius:20px;font-size:11px;font-weight:700;background:${s.bg};color:${s.color}">${s.label}</span></td>
        <td>${c.recipients||'—'}</td>
        <td style="color:#fb923c">${or}%</td>
        <td style="color:#f472b6">${kr}%</td>
        <td style="color:var(--text-muted)">${formatDate(c.date)}</td>
      </tr>`;
    }).join('');
  }

  // Timeline
  const tl = document.getElementById('activityTimeline');
  if (tl) {
    const items = [...campaigns].slice(0,5).map(c=>{
      const s=statusConfig[c.status]||statusConfig.draft;
      return `<div style="display:flex;align-items:center;gap:12px;padding:12px 0;border-bottom:1px solid var(--border)">
        <div style="width:8px;height:8px;border-radius:50%;flex-shrink:0;background:${s.color}"></div>
        <div style="flex:1;font-size:13px;color:var(--text-secondary)">Campaign <strong style="color:var(--text-primary)">${escHtml(c.name)}</strong> — ${s.label}</div>
        <div style="font-size:11px;color:var(--text-muted)">${formatDate(c.date)}</div>
      </div>`;
    }).join('');
    tl.innerHTML = items || '<div class="no-results">No activity yet.</div>';
  }
}

// ─── CHARTS ───────────────────────────────────────────
function renderCharts() {
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  const textColor = isDark ? '#8892aa' : '#475569';
  const gridColor = isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.06)';

  const defaults = {
    responsive:true, maintainAspectRatio:false,
    plugins:{ legend:{labels:{color:textColor,font:{family:'DM Sans',size:12}}} },
    scales:{ x:{ticks:{color:textColor}, grid:{color:gridColor}}, y:{ticks:{color:textColor}, grid:{color:gridColor}} }
  };

  // Destroy old charts
  ['performanceChart','statusChart','growthChart'].forEach(id=>{
    if(charts[id]) { charts[id].destroy(); delete charts[id]; }
  });

  const sent = campaigns.filter(c=>c.status==='sent');

  // Performance line chart
  const pCtx = document.getElementById('performanceChart')?.getContext('2d');
  if (pCtx) {
    const labels = sent.length ? sent.map(c=>c.name.length>12?c.name.slice(0,12)+'…':c.name) : ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
    const opens  = sent.length ? sent.map(c=>c.opens||0) : [45,62,38,80,55,70,48];
    const clicks = sent.length ? sent.map(c=>c.clicks||0) : [12,28,15,42,20,35,22];
    charts.performanceChart = new Chart(pCtx, {
      type:'line',
      data:{ labels, datasets:[
        {label:'Opens', data:opens, borderColor:'#4f7cff', backgroundColor:'rgba(79,124,255,.1)', fill:true, tension:.4, pointRadius:4},
        {label:'Clicks', data:clicks, borderColor:'#a78bfa', backgroundColor:'rgba(167,139,250,.08)', fill:true, tension:.4, pointRadius:4}
      ]},
      options:{...defaults, plugins:{...defaults.plugins, legend:{...defaults.plugins.legend}}}
    });
  }

  // Status donut chart
  const sCtx = document.getElementById('statusChart')?.getContext('2d');
  if (sCtx) {
    const cntSent  = campaigns.filter(c=>c.status==='sent').length;
    const cntDraft = campaigns.filter(c=>c.status==='draft').length;
    const cntSched = campaigns.filter(c=>c.status==='scheduled').length;
    charts.statusChart = new Chart(sCtx, {
      type:'doughnut',
      data:{
        labels:['Sent','Draft','Scheduled'],
        datasets:[{data:[cntSent||1,cntDraft||0,cntSched||0], backgroundColor:['#34d399','#94a3b8','#fb923c'], borderWidth:0}]
      },
      options:{responsive:true, maintainAspectRatio:false,
        plugins:{legend:{position:'bottom',labels:{color:textColor,font:{family:'DM Sans',size:12}}}}}
    });
  }

  // Growth chart
  const gCtx = document.getElementById('growthChart')?.getContext('2d');
  if (gCtx) {
    const base = contacts.length || 0;
    const growth = [0,1,2,3,4,5,6].map(i=>Math.max(0,base - (6-i)*Math.ceil(base/8)));
    charts.growthChart = new Chart(gCtx, {
      type:'bar',
      data:{ labels:['6w','5w','4w','3w','2w','1w','Now'],
        datasets:[{label:'Contacts', data:growth, backgroundColor:'rgba(79,124,255,.55)', borderRadius:6}] },
      options:{...defaults, plugins:{...defaults.plugins, legend:{display:false}}}
    });
  }
}

// ─── CONTACTS ─────────────────────────────────────────
function openContactModal(id) {
  document.getElementById('editContactId').value = '';
  
  // Reset bulk copy-paste field
  document.getElementById('contPasteArea').value = '';
  
  if (id) {
    // If we're editing an existing contact, prompt the user for the email address directly
    const c = contacts.find(x=>x.id===id);
    if (!c) return;
    const newEmail = prompt(`Edit email for ${c.firstName || 'Contact'}:`, c.email);
    if (newEmail === null) return; // User cancelled
    const trimmed = newEmail.trim();
    if (!trimmed || !trimmed.includes('@')) {
      showToast('A valid email is required', 'error');
      return;
    }
    const dupe = contacts.find(x => x.email === trimmed && x.id !== id);
    if (dupe) {
      showToast('A contact with this email already exists', 'error');
      return;
    }
    contacts = contacts.map(x => x.id === id ? { ...x, email: trimmed, firstName: trimmed.split('@')[0] } : x);
    showToast('Contact updated!', 'success');
    save(); renderContacts(); updateHomeStats(); updateBadges();
    return;
  }
  
  document.getElementById('contactModalTitle').textContent = 'Add Contacts';
  document.getElementById('contactModal').classList.add('open');
}
function closeContactModal() { document.getElementById('contactModal').classList.remove('open'); }

function switchContactMode(mode) {}

function saveContact() {
  const pasteContent = document.getElementById('contPasteArea').value.trim();
  if (!pasteContent) { showToast('Please enter some emails first', 'error'); return; }
  
  const parsedEmails = parseEmailList(pasteContent);
  if (!parsedEmails.length) { showToast('No valid email addresses found', 'error'); return; }

  let addedCount = 0;
  parsedEmails.forEach(email => {
    if (!contacts.find(c => c.email === email)) {
      contacts.unshift({
        id: Date.now() + Math.random(),
        firstName: email.split('@')[0],
        lastName: '',
        email,
        company: '',
        tags: '',
        status: 'subscribed',
        date: new Date().toISOString()
      });
      addedCount++;
    }
  });

  if (addedCount > 0) {
    showToast(`Added ${addedCount} contact(s) successfully!`, 'success');
    addNotif(`Added <strong>${addedCount}</strong> contacts via paste`, '#34d399');
    logActivity(`Bulk pasted <strong>${addedCount}</strong> contacts`);
  } else {
    showToast('All contacts already exist', 'info');
  }

  save(); renderContacts(); updateHomeStats(); updateBadges();
  closeContactModal();
}

function deleteContact(id) {
  const c = contacts.find(x=>x.id===id);
  if (!confirm(`Delete ${c?.firstName} ${c?.lastName}?`)) return;
  contacts = contacts.filter(x=>x.id!==id);
  save(); renderContacts(); updateHomeStats(); updateBadges();
  showToast('Contact deleted', 'info');
}

function renderContacts() {
  const q = (document.getElementById('contactSearch')?.value||'').toLowerCase();
  const tbody = document.getElementById('contactsTable');
  const msg   = document.getElementById('noContactsMsg');
  const countEl=document.getElementById('contactCountLabel');

  let filtered = contacts.filter(c=>
    !q || (c.firstName+' '+c.lastName).toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || (c.company||'').toLowerCase().includes(q)
  );
  if(countEl) countEl.textContent = filtered.length;

  if (!filtered.length) {
    if(tbody) tbody.innerHTML='';
    if(msg) msg.style.display='block';
    return;
  }
  if(msg) msg.style.display='none';

  const statusColors = {subscribed:{color:'#34d399',bg:'rgba(52,211,153,.12)'}, unsubscribed:{color:'#94a3b8',bg:'rgba(148,163,184,.12)'}, bounced:{color:'#f87171',bg:'rgba(239,68,68,.12)'}};
  if(tbody) tbody.innerHTML = filtered.map((c,i)=>{
    const s = statusColors[c.status]||statusColors.subscribed;
    const tagsHtml = c.tags ? c.tags.split(',').map(t=>`<span class="tag">${t.trim()}</span>`).join('') : '';
    return `<tr>
      <td><input type="checkbox" class="contact-checkbox" data-id="${c.id}" onchange="updateDeleteBtn()"></td>
      <td class="td-name">${escHtml(c.firstName)} ${escHtml(c.lastName)}</td>
      <td>${escHtml(c.email)}</td>
      <td style="color:var(--text-secondary)">${escHtml(c.company||'—')}</td>
      <td>${tagsHtml||'<span style="color:var(--text-muted);font-size:11px">—</span>'}</td>
      <td><span style="padding:3px 9px;border-radius:20px;font-size:11px;font-weight:700;background:${s.bg};color:${s.color}">${c.status}</span></td>
      <td style="color:var(--text-muted);font-size:12px">${formatDate(c.date)}</td>
      <td><div style="display:flex;gap:5px">
        <button class="btn btn-secondary btn-sm btn-icon" onclick="openContactModal(${c.id})" title="Edit">✏️</button>
        <button class="btn btn-danger btn-sm btn-icon" onclick="deleteContact(${c.id})" title="Delete">🗑️</button>
      </div></td>
    </tr>`;
  }).join('');
}

function filterContacts() { renderContacts(); }
function toggleSelectAll(cb) {
  document.querySelectorAll('.contact-checkbox').forEach(c=>c.checked=cb.checked);
  updateDeleteBtn();
}
function updateDeleteBtn() {
  const any = document.querySelectorAll('.contact-checkbox:checked').length > 0;
  const btn = document.getElementById('deleteSelectedBtn');
  if(btn) btn.style.display = any ? 'inline-flex' : 'none';
}
function deleteSelectedContacts() {
  const ids = [...document.querySelectorAll('.contact-checkbox:checked')].map(c=>+c.dataset.id);
  if (!ids.length) return;
  if (!confirm(`Delete ${ids.length} contact(s)?`)) return;
  contacts = contacts.filter(c=>!ids.includes(c.id));
  save(); renderContacts(); updateHomeStats(); updateBadges();
  showToast(`${ids.length} contact(s) deleted`, 'info');
}

function importCSV(event) {
  const file = event.target.files[0]; if (!file) return;
  const reader = new FileReader();
  reader.onload = e => {
    const lines = e.target.result.split('\n').filter(l=>l.trim());
    let added = 0;
    lines.slice(1).forEach(line=>{
      const [first,last,email,company] = line.split(',').map(s=>s.trim().replace(/^"|"$/g,''));
      if (email && email.includes('@') && !contacts.find(c=>c.email===email)) {
        contacts.push({id:Date.now()+Math.random(),firstName:first||'',lastName:last||'',email,company:company||'',tags:'',status:'subscribed',date:new Date().toISOString()});
        added++;
      }
    });
    save(); renderContacts(); updateHomeStats(); updateBadges();
    showToast(`Imported ${added} contacts`, 'success');
  };
  reader.readAsText(file);
  event.target.value = '';
}

// ─── PRICING ──────────────────────────────────────────
function toggleBilling() {
  isYearly = !isYearly;
  const tg = document.getElementById('billingToggle');
  tg.classList.toggle('on', isYearly);
  document.getElementById('monthlyLabel').classList.toggle('active', !isYearly);
  document.getElementById('yearlyLabel').classList.toggle('active', isYearly);
  const setText2 = (id,v,p) => {
    const el=document.getElementById(id); if(el){ el.innerHTML=v; }
    const pe=document.getElementById(p); if(pe){ pe.textContent=isYearly?'Billed annually':'Billed monthly'; }
  };
  document.getElementById('proPrice').innerHTML = isYearly?'$23<span>/mo</span>':'$29<span>/mo</span>';
  document.getElementById('bizPrice').innerHTML = isYearly?'$63<span>/mo</span>':'$79<span>/mo</span>';
  document.getElementById('proPeriod').textContent = isYearly?'$276/yr — Save 20%':'$348/yr if billed annually';
  document.getElementById('bizPeriod').textContent = isYearly?'$756/yr — Save 20%':'$948/yr if billed annually';
}

function selectPlan(plan) {
  if (plan === 'Enterprise') { showToast('Redirecting to sales team...', 'info'); return; }
  if (plan === 'Free' && profile.plan === 'Free') { showToast('You are already on the Free plan', 'info'); return; }
  profile.plan = plan;
  save(); applyProfile();
  showToast(`Upgraded to ${plan} plan! 🎉`, 'success');
  navigate('profile'); switchProfileTab('tab-billing');
}

// ─── PROFILE ──────────────────────────────────────────
function applyProfile() {
  const full = `${profile.firstName||''} ${profile.lastName||''}`.trim() || 'User';
  const initials = ((profile.firstName?.[0]||'?')+(profile.lastName?.[0]||'')).toUpperCase();
  ['topbarAvatar','profileAvatar'].forEach(id=>{ const el=document.getElementById(id); if(el&&!el.querySelector('.avatar-edit'))el.textContent=initials; });
  const pa=document.getElementById('profileAvatar'); if(pa){ pa.textContent=initials; const ae=document.createElement('div'); ae.className='avatar-edit'; ae.textContent='✏'; ae.onclick=changeAvatar; pa.appendChild(ae); }
  setText('topbarName', full);
  setText('pmName', full);
  setText('pmEmail', profile.email||'');
  updateProfileUI();
}

function updateProfileUI() {
  const full=`${profile.firstName||''} ${profile.lastName||''}`.trim()||'User';
  setText('profileName', full);
  setText('profileEmail', profile.email||'');
  setText('cpName', (profile.plan||'Free')+' Plan');
  setText('usageCampaigns', campaigns.length);
  setText('usageContacts', contacts.length);
  const cBar=document.getElementById('usageCampaignsBar'); if(cBar)cBar.style.width=Math.min(campaigns.length/3*100,100)+'%';
  const ctBar=document.getElementById('usageContactsBar'); if(ctBar)ctBar.style.width=Math.min(contacts.length/500*100,100)+'%';
  const planBadge=document.getElementById('profilePlanBadge'); if(planBadge)planBadge.textContent=(profile.plan||'Free')+' Plan';
  const fn=document.getElementById('pFirstName'); if(fn)fn.value=profile.firstName||'';
  const ln=document.getElementById('pLastName'); if(ln)ln.value=profile.lastName||'';
  const em=document.getElementById('pEmail'); if(em)em.value=profile.email||'';
  const ph=document.getElementById('pPhone'); if(ph)ph.value=profile.phone||'';
  const co=document.getElementById('pCompany'); if(co)co.value=profile.company||'';
  const we=document.getElementById('pWebsite'); if(we)we.value=profile.website||'';
  const bi=document.getElementById('pBio'); if(bi)bi.value=profile.bio||'';
}

function saveProfile() {
  profile.firstName = document.getElementById('pFirstName').value.trim();
  profile.lastName  = document.getElementById('pLastName').value.trim();
  profile.email     = document.getElementById('pEmail').value.trim();
  profile.phone     = document.getElementById('pPhone').value.trim();
  profile.company   = document.getElementById('pCompany').value.trim();
  profile.website   = document.getElementById('pWebsite').value.trim();
  profile.bio       = document.getElementById('pBio').value.trim();
  save(); applyProfile(); checkGreeting();
  showToast('Profile saved!', 'success');
}

function saveNotifications() {
  showToast('Notification preferences saved!', 'success');
}

function changeAvatar() {
  const emojis=['😀','🚀','💡','🎯','🔥','⚡','🌟','🎨','💻','📧'];
  const e=emojis[Math.floor(Math.random()*emojis.length)];
  const av=document.getElementById('profileAvatar');
  if(av){ av.textContent=e; const ae=document.createElement('div'); ae.className='avatar-edit'; ae.textContent='✏'; ae.onclick=changeAvatar; av.appendChild(ae); }
  showToast('Avatar updated!','success');
}

function checkPasswordStrength(pw) {
  const bar=document.getElementById('passStrength');
  const lbl=document.getElementById('passStrengthLabel');
  if(!pw){if(bar)bar.style.width='0%';if(lbl)lbl.textContent='Enter a password';return;}
  let s=0;
  if(pw.length>=8)s++;if(/[A-Z]/.test(pw))s++;if(/[0-9]/.test(pw))s++;if(/[^A-Za-z0-9]/.test(pw))s++;
  const info=[{w:'0%',c:'#f87171',l:'Too short'},{w:'33%',c:'#f87171',l:'Weak'},{w:'60%',c:'#fb923c',l:'Fair'},{w:'80%',c:'#fbbf24',l:'Good'},{w:'100%',c:'#34d399',l:'Strong'}];
  const i=Math.min(s,4);
  if(bar){bar.style.width=info[i].w;bar.style.background=info[i].c;}
  if(lbl)lbl.textContent=info[i].l;
}

function changePassword() {
  const cur=document.getElementById('currentPass').value;
  const np=document.getElementById('newPass').value;
  const cp=document.getElementById('confirmPass').value;
  if(!cur){showToast('Enter current password','error');return;}
  if(np.length<8){showToast('New password must be at least 8 characters','error');return;}
  if(np!==cp){showToast('Passwords do not match','error');return;}
  showToast('Password updated!','success');
  ['currentPass','newPass','confirmPass'].forEach(id=>{const e=document.getElementById(id);if(e)e.value='';});
}

function deleteAccount() {
  if(!confirm('⚠️ This will permanently delete your account and ALL data. This cannot be undone.\n\nType OK to confirm.'))return;
  localStorage.clear();
  showToast('Account deleted. Redirecting...','info');
  setTimeout(()=>{ campaigns=[]; contacts=[]; notifications=[]; renderCampaigns(); renderContacts(); updateHomeStats(); navigate('home'); },1500);
}

function handleLogout() {
  localStorage.removeItem('mf_session');
  showToast('Signed out successfully. See you soon! 👋','info');
  closeAllDropdowns();
  setTimeout(()=>{ showAuthPage(); navigate('home'); },600);
}

// ─── PROFILE TAB SWITCHING ────────────────────────────
function switchProfileTab(tabId, clicked) {
  document.querySelectorAll('.tab-panel').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.profile-tab').forEach(t=>t.classList.remove('active'));
  const panel=document.getElementById(tabId); if(panel)panel.classList.add('active');
  if(clicked){clicked.classList.add('active');}
  else{const tabs=document.querySelectorAll('.profile-tab');
    const map={'tab-info':0,'tab-notifications':1,'tab-billing':2,'tab-security':3};
    const idx=map[tabId]; if(idx!==undefined&&tabs[idx])tabs[idx].classList.add('active');}
}

// ─── TOGGLE SWITCH ────────────────────────────────────
function toggleSwitch(el) { el.classList.toggle('on'); }

// ─── EXPORT REPORT ────────────────────────────────────
function exportReport() {
  const sent=campaigns.filter(c=>c.status==='sent');
  const totS=sent.reduce((a,c)=>a+(c.recipients||0),0);
  const totO=sent.reduce((a,c)=>a+(c.opens||0),0);
  const lines=[
    'MailFlow Analytics Report',
    '========================',
    `Generated: ${new Date().toLocaleString()}`,
    '',
    `Total Campaigns: ${campaigns.length}`,
    `Emails Sent: ${totS}`,
    `Open Rate: ${totS?Math.round(totO/totS*100):0}%`,
    '',
    'Campaign Details:',
    ...campaigns.map(c=>`- ${c.name} | ${c.status} | ${c.recipients||0} recipients`)
  ];
  const blob=new Blob([lines.join('\n')],{type:'text/plain'});
  const url=URL.createObjectURL(blob);
  const a=document.createElement('a');
  a.href=url; a.download='mailflow-report.txt'; a.click();
  URL.revokeObjectURL(url);
  showToast('Report exported!','success');
}

// ─── ACTIVITY LOG ─────────────────────────────────────
let activityLog=[];
function logActivity(text) {
  activityLog.unshift({text,time:new Date().toLocaleTimeString()});
  if(activityLog.length>10)activityLog.pop();
  const el=document.getElementById('recentActivity');
  if(!el)return;
  const colors=['#818cf8','#34d399','#fb923c','#f472b6','#4f7cff'];
  const items=activityLog.slice(0,5).map((a,i)=>`
    <div class="activity-item">
      <div class="activity-dot" style="background:${colors[i%colors.length]}"></div>
      <div class="activity-text">${a.text}</div>
      <div class="activity-time">${a.time}</div>
    </div>`).join('');
  el.innerHTML = items || `<div class="activity-item"><div class="activity-dot" style="background:#818cf8"></div><div class="activity-text"><strong>Welcome!</strong> Start creating your first campaign</div><div class="activity-time">Now</div></div>`;
}

// ─── EDITOR HELPERS ───────────────────────────────────
function execFormat(cmd) {
  document.getElementById('campContent')?.focus();
  document.execCommand(cmd, false, null);
}
function execLink() {
  const url=prompt('Enter URL:','https://');
  if(url){ document.getElementById('campContent')?.focus(); document.execCommand('createLink',false,url); }
}

// ─── UTILS ────────────────────────────────────────────
function escHtml(s) { return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function escAttr(s) { return escHtml(s).replace(/'/g,'&#39;'); }
function formatDate(iso) {
  try{ const d=new Date(iso); return d.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}); }
  catch(e){ return '—'; }
}

