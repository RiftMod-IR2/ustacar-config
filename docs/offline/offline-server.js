/* =====================================================================
 *  UstaCar OFFLINE SERVER  —  a tiny in-browser replacement for the
 *  divarcargame.ir backend.  Everything is stored in localStorage.
 *  Edit the CONFIG block below to tweak the cheats.
 * ===================================================================== */
(function () {
'use strict';

/* ------------------------------ CONFIG ------------------------------ */
var UCFG = window.USTACAR_CONFIG || {};
var CONFIG = {
  ONLINE: UCFG.online === true,            // true = real server (accounts + cloud saves)
  CHEAT: !(UCFG.online === true) || UCFG.cheat === true, // pinned money (offline build only)
  START_CASH: Number(UCFG.startCash) || 300000000,
  START_COINS: Number(UCFG.startCoins) || 25,
  // "پول همیشه ۹۹۹۹۹۹": coins are exactly 999999; cash is 999999 "میلیارد"
  // (the game shows cash in میلیون/میلیارد, car prices are hundreds of millions)
  COINS: 999999,
  CASH: 999999 * 1e9,
  // how many seconds until a buyer shows up after you list a car
  FIRST_BUYER_SEC: [12, 40],
  NEXT_BUYER_SEC: [15, 45],
  MAX_OFFERS_PER_CAR: 4,
  STORAGE_KEY: 'ustacar_offline_save_v1',
  TOKEN_KEY: 'divarcar_jwt_v1'
};
window.USTACAR_OFFLINE = { config: CONFIG };

/* ------------------------------ utils ------------------------------- */
function now() { return Date.now(); }
var _seed = (Date.now() ^ 0x5bd1e995) >>> 0;
function rnd() { // mulberry32 (not saved - just fun randomness)
  _seed = (_seed + 0x6D2B79F5) | 0;
  var t = Math.imul(_seed ^ (_seed >>> 15), 1 | _seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function rint(a, b) { return Math.floor(a + rnd() * (b - a + 1)); }
function rrange(a, b) { return a + rnd() * (b - a); }
function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
function chance(p) { return rnd() < p; }
function roundTo(x, step) { return Math.round(x / step) * step; }
function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }
function uid(prefix) { return (prefix || 'id') + '_' + Date.now().toString(36) + Math.floor(rnd() * 1e8).toString(36); }
function clone(o) { return JSON.parse(JSON.stringify(o)); }
function weighted(items, weightFn) {
  var tot = 0, ws = items.map(function (it) { var w = Math.max(0, weightFn(it)); tot += w; return w; });
  if (tot <= 0) return pick(items);
  var r = rnd() * tot;
  for (var i = 0; i < items.length; i++) { r -= ws[i]; if (r <= 0) return items[i]; }
  return items[items.length - 1];
}
function HttpError(status, message, code) { this.status = status; this.message = message; this.code = code || 'HTTP_ERROR'; }
function fail(msg, status, code) { throw new HttpError(status || 400, msg, code); }
function UC() {
  if (!window.__UC) fail('بازی هنوز کامل بارگذاری نشده است.', 503);
  return window.__UC;
}

/* --------------------------- persian data --------------------------- */
var FIRST_NAMES = ['محمد','علی','حسین','رضا','مهدی','امیر','سعید','کیان','مجید','بهزاد','پویا','فرزاد','کاوه','ناصر','حمید','یاسر','وحید','سجاد','امین','بابک','سینا','آرمان','پیمان','مسعود','شهرام','فرهاد','کامران','داریوش','نیما','آرش'];
var LAST_NAMES = ['احمدی','رضایی','کریمی','محمدی','حسینی','موسوی','جعفری','صادقی','اکبری','قاسمی','نوری','طاهری','یوسفی','عباسی','زارعی','کاظمی','رحیمی','مرادی','سلطانی','بهرامی','فتحی','امیری','نجفی','شریفی','حیدری'];
function npcName() { return pick(FIRST_NAMES) + ' ' + pick(LAST_NAMES); }
var COLORS = [['سفید','#f2f2f0'],['مشکی','#161616'],['نقره‌ای','#b8bcc2'],['خاکستری','#6b6f76'],['قرمز','#b3201f'],['آبی','#1f3f8f'],['سرمه‌ای','#17224a'],['سبز','#2d5a3d'],['زرد','#d8b41c'],['نوک‌مدادی','#3b3f46'],['بژ','#cdb794'],['قهوه‌ای','#5a3a28']];
var PANEL_NAMES = ['کاپوت','سقف','درب جلو چپ','درب جلو راست','درب عقب چپ','درب عقب راست','گلگیر جلو چپ','گلگیر جلو راست','صندوق عقب'];
var CHASSIS_NAMES = ['شاسی جلو چپ','شاسی جلو راست','شاسی عقب چپ','شاسی عقب راست','ستون‌ها'];

/* ------------------------------ storage ------------------------------ */
var S = null;
function localKey() {
  if (!CONFIG.ONLINE) return CONFIG.STORAGE_KEY;
  var u = ''; try { u = localStorage.getItem('ustacar_uid_v1') || ''; } catch (e) {}
  return CONFIG.STORAGE_KEY + ':' + u;
}
/* استاد رضا (tutorial guide) is permanently disabled for everyone */
function disableOstadReza(st) {
  var changed = false;
  try {
    if (!st || !st.profile) return false;
    var steps = (window.__UC && window.__UC.Wn) || [];
    var allSteps = steps.map(function (x) { return x.step; });
    var claimed = Array.isArray(st.profile.tutorialClaimedSteps) ? st.profile.tutorialClaimedSteps : [];
    allSteps.forEach(function (sd) { if (claimed.indexOf(sd) < 0) { claimed.push(sd); changed = true; } });
    if (!st.profile.tutorialDone) { st.profile.tutorialDone = true; changed = true; }
    var lastStep = steps.length ? steps[steps.length - 1].step : 0;
    if ((st.profile.tutorialStep || 0) !== lastStep) { st.profile.tutorialStep = lastStep; changed = true; }
    st.profile.tutorialClaimedSteps = claimed;
    st.profile.guideDisabled = true;
    if (Array.isArray(st.notifications) && st.notifications.length) {
      var before = st.notifications.length;
      st.notifications = st.notifications.filter(function (n) {
        var txt = n ? (String(n.title || '') + ' ' + String(n.body || '')) : '';
        return txt.indexOf('استاد رضا') < 0 && String(n && n.id || '').indexOf('mentor') < 0;
      });
      if (st.notifications.length !== before) changed = true;
    }
  } catch (e) {}
  return changed;
}
function loadState() {
  try { var raw = localStorage.getItem(localKey()); if (raw) { var o = JSON.parse(raw); if (o && o.profile) { disableOstadReza(o); return o; } } } catch (e) {}
  return null;
}
var _saveTimer = null;
function save() {
  if (!S) return;
  try { localStorage.setItem(localKey(), JSON.stringify(S)); } catch (e) { console.warn('save failed', e); }
}
function saveSoon() { if (_saveTimer) return; _saveTimer = setTimeout(function () { _saveTimer = null; save(); }, 150); }
window.addEventListener('beforeunload', save);

/* --------------------------- state creation -------------------------- */
function newState(username, displayName, cityId, userId) {
  var t = now();
  var u = UC();
  var city = (u.yn && u.yn[cityId]) ? cityId : 'tehran';
  var st = {
    v: 1, createdAt: t, seq: 1,
    user: { id: userId || 'usr_offline_1', username: username || 'player', displayName: displayName || username || 'اوستاکار', cityId: city },
    profile: {
      level: 1, xp: 0, skillPoints: 0,
      upgrades: { haggle: 0, sell: 0, sharp: 0, mech: 0, inspect: 0, lie: 0, expert: 0, garage: 0, network: 0 },
      stats: { bought: 0, sold: 0, profit: 0, scrapped: 0, jobsDone: 0, adventuresDone: 0, liesCaught: 0 },
      heroEnergy: 100, heroEnergyMax: 100, heroEnergyUpdatedAt: t,
      myCarId: null,
      tutorialStep: u.Wn.length - 1, tutorialDone: true, tutorialClaimedSteps: u.Wn.map(function (s) { return s.step; }),
      extraGarageSlots: 0,
      titles: [], activeTitle: null, milestones: [], defeatedBossIds: [],
      dragSummary: { wins: 0, losses: 0, rating: 1000, best: null },
      weeklyStats: { dragWins: 0, tradeProfit: 0, weekLabel: 'هفته جاری' },
      daily: null,
      bargainLuckPct: 100, bargainCooldownUntil: 0,
      battlePass: null, missions: [], welcomeGiftClaimed: false,
      licensePlate: null, phoneVerified: false, phoneGateEnabled: false, phoneGateFeatures: {}
    },
    garage: [], listings: [], offers: [], inventory: [], jobs: [], adventures: [],
    notifications: [], announcements: [], ledger: [], chats: {}, auctions: [],
    trends: { dayNumber: 1, hotModelKey: null, coldModelKey: null, trends: { iranian: 1, classic: 1, luxury: 1 }, updatedAt: t },
    partBuysToday: { dayKey: '', count: 0 },
    redeemed: [], tickets: [], clubs: [], invites: []
  };
  if (!(CONFIG.ONLINE && !CONFIG.CHEAT)) return st;
  st.profile.cash = CONFIG.START_CASH; st.profile.coins = CONFIG.START_COINS;
  return st;
}
function nextId(prefix) { S.seq = (S.seq || 1) + 1; return prefix + '_' + S.seq.toString(36) + Math.floor(rnd() * 1e6).toString(36); }

/* ---------------------------- money pinning --------------------------- */
function pinMoney() { if (CONFIG.ONLINE && !CONFIG.CHEAT) return; S.profile.cash = CONFIG.CASH; S.profile.coins = CONFIG.COINS; }

/* ------------------------------ ledger ------------------------------- */
function ledgerAdd(label, delta, currency) {
  if (CONFIG.ONLINE && !CONFIG.CHEAT && delta) {
    var mk = currency === 'coins' ? 'coins' : 'cash', bal = S.profile[mk] || 0;
    if (delta < 0 && bal + delta < 0) fail(mk === 'coins' ? 'سکه‌ی کافی نداری.' : 'پول کافی نداری.', 400, 'INSUFFICIENT_FUNDS');
    S.profile[mk] = bal + delta;
  }
  S.ledger.unshift({ id: nextId('led'), label: label, delta: delta, currency: currency || 'cash', at: now() });
  if (S.ledger.length > 60) S.ledger.length = 60;
}
function notify(title, body, tone, extra) {
  var n = Object.assign({ id: nextId('ntf'), title: title, body: body || '', tone: tone || 'info', createdAt: now(), read: false }, extra || {});
  S.notifications.unshift(n);
  if (S.notifications.length > 50) S.notifications.length = 50;
  pushEvent('notification:new', { notification: n });
  return n;
}

/* ============================ buyers (20 characters) ============================ */
// Each buyer has their own taste, budget, haggling style and patience.
// offer = askPrice * factor, where factor ∈ [lo, hi].  counterOk = chance they accept "+3.5%".
var BUYERS = [
  { id: 'b01', name: 'محسن دلال', emoji: '🕶️', trait: 'دلال کارکشته', bio: 'همیشه ۲۰٪ پایین‌تر شروع می‌کنه ولی نقد می‌خره.', f: [0.76, 0.9], counterOk: 0.35, patience: [18, 30], urgent: 0.15 },
  { id: 'b02', name: 'دکتر نرگس سلطانی', emoji: '👩‍⚕️', trait: 'پزشک', bio: 'وقت چانه‌زنی نداره؛ ماشین تمیز و سالم می‌خواد.', f: [0.95, 1.04], counterOk: 0.85, patience: [35, 55], urgent: 0.1, prefers: ['luxury'], minCond: 'used' },
  { id: 'b03', name: 'علیرضا دانشجو', emoji: '🎓', trait: 'دانشجو', bio: 'اولین ماشینشه، بودجه‌ش کمه ولی خیلی اصرار می‌کنه.', f: [0.68, 0.82], counterOk: 0.2, patience: [30, 50], urgent: 0.05, prefers: ['iranian'] },
  { id: 'b04', name: 'سیامک تاکسی‌دار', emoji: '🚕', trait: 'راننده تاکسی', bio: 'ماشین اقتصادی و بی‌دردسر دنبالشه.', f: [0.88, 0.97], counterOk: 0.55, patience: [25, 40], urgent: 0.1, prefers: ['iranian'], minCond: 'used' },
  { id: 'b05', name: 'حاج‌آقا کریمی', emoji: '🧔', trait: 'حاجی خوش‌حساب', bio: 'سرِ حرفش می‌ایسته و چانه نمی‌زنه.', f: [0.96, 1.02], counterOk: 0.9, patience: [40, 70], urgent: 0.05 },
  { id: 'b06', name: 'پرهام پولدار', emoji: '😎', trait: 'پسر پولدار', bio: 'بی‌حوصله‌س؛ ماشین لوکس رو فوری می‌خواد.', f: [1.0, 1.12], counterOk: 0.8, patience: [10, 16], urgent: 0.7, prefers: ['luxury'] },
  { id: 'b07', name: 'مهندس رضایی', emoji: '👷', trait: 'مهندس دقیق', bio: 'فقط ماشین سالم و بی‌رنگ می‌خره.', f: [0.92, 1.0], counterOk: 0.5, patience: [30, 45], urgent: 0.05, minCond: 'healthy' },
  { id: 'b08', name: 'استاد غلام مکانیک', emoji: '🔧', trait: 'مکانیک', bio: 'ماشین کارکرده و اوراقی رو برای تعمیر می‌خره.', f: [0.7, 0.85], counterOk: 0.4, patience: [25, 40], urgent: 0.1, prefersCond: ['used', 'scrap'] },
  { id: 'b09', name: 'آقای امیری کلکسیونر', emoji: '🎩', trait: 'کلکسیونر', bio: 'عاشق ماشین‌های کلاسیکه و برای نایاب‌ها پول خوبی میده.', f: [1.05, 1.2], counterOk: 0.8, patience: [20, 35], urgent: 0.25, prefers: ['classic'] },
  { id: 'b10', name: 'زهرا طراح', emoji: '👩‍🎨', trait: 'طراح گرافیک', bio: 'ماشین کوچیک و بامزه می‌خواد.', f: [0.9, 1.0], counterOk: 0.6, patience: [30, 50], urgent: 0.1, prefers: ['iranian'] },
  { id: 'b11', name: 'بابک سوداگر', emoji: '🦊', trait: 'سوداگر عجول', bio: 'پیشنهاد پایین میده ولی خیلی سریع تصمیم می‌گیره.', f: [0.72, 0.85], counterOk: 0.3, patience: [8, 14], urgent: 0.8 },
  { id: 'b12', name: 'خانم محبوبه', emoji: '👵', trait: 'بازنشسته', bio: 'نقد پرداخت می‌کنه و دنبال ماشین راحت و قدیمیه.', f: [0.93, 1.0], counterOk: 0.8, patience: [45, 80], urgent: 0.05, prefers: ['classic', 'iranian'] },
  { id: 'b13', name: 'داوود بنکدار', emoji: '🚚', trait: 'بنکدار', bio: 'برای بار و کسب‌وکار ماشین می‌خره، سخت‌گیره.', f: [0.82, 0.92], counterOk: 0.45, patience: [25, 40], urgent: 0.1, prefers: ['iranian'] },
  { id: 'b14', name: 'سارا بانکدار', emoji: '🧑‍💼', trait: 'کارمند بانک', bio: 'منطقی و محتاطه، قیمت کارشناسی رو می‌دونه.', f: [0.9, 0.98], counterOk: 0.6, patience: [30, 50], urgent: 0.1, minCond: 'used' },
  { id: 'b15', name: 'آرش درگ‌باز', emoji: '🏎️', trait: 'عاشق سرعت', bio: 'هر ماشین قوی و اسپرتی رو قبول داره.', f: [0.95, 1.08], counterOk: 0.7, patience: [15, 25], urgent: 0.35, prefers: ['luxury', 'classic'] },
  { id: 'b16', name: 'ماه‌منیر خانم معلم', emoji: '🧕', trait: 'معلم', bio: 'بودجه‌ی مشخصی داره و قیمت عادلانه می‌خواد.', f: [0.88, 0.96], counterOk: 0.55, patience: [35, 60], urgent: 0.05, prefers: ['iranian'], minCond: 'used' },
  { id: 'b17', name: 'حاجی بازاری', emoji: '🧮', trait: 'بازاری چانه‌زن', bio: 'هر قیمتی بگی میگه گرونه!', f: [0.75, 0.88], counterOk: 0.5, patience: [20, 35], urgent: 0.15 },
  { id: 'b18', name: 'کامران موزیسین', emoji: '🎸', trait: 'نوازنده', bio: 'ماشین باحال و جاداره، ظاهرش براش مهمه.', f: [0.85, 0.97], counterOk: 0.55, patience: [25, 45], urgent: 0.1, prefersCond: ['healthy', 'used'] },
  { id: 'b19', name: 'نیما برنامه‌نویس', emoji: '💻', trait: 'برنامه‌نویس', bio: 'همه‌چیز رو قبلاً توی گوگل چک کرده.', f: [0.9, 1.0], counterOk: 0.5, patience: [30, 50], urgent: 0.1, prefers: ['iranian', 'classic'] },
  { id: 'b20', name: 'شیخ‌زاده سرمایه‌دار', emoji: '🛢️', trait: 'سرمایه‌دار', bio: 'کم پیداش می‌شه ولی وقتی میاد قیمت بالا میده.', f: [1.06, 1.22], counterOk: 0.9, patience: [10, 18], urgent: 0.6, prefers: ['luxury'], rare: true }
];
var COND_RANK = { scrap: 0, used: 1, healthy: 2 };

/* ================================ cars ================================== */
function modelClass(key) { var m = UC().Nn[key]; return m ? m.c : 'iranian'; }
function genCar(modelKey, o) {
  o = o || {};
  var u = UC(), m = u.Nn[modelKey];
  var cond = o.cond || weighted(['healthy', 'used', 'scrap'], function (c) { return c === 'healthy' ? 4 : c === 'used' ? 4 : 1.2; });
  var year = rint(m.y[0], m.y[1]);
  var age = m.c === 'classic' ? 20 : clamp(u.Cn - year, 0, 14);
  var kmBase = cond === 'healthy' ? rint(10, 120) : cond === 'used' ? rint(90, 260) : rint(180, 420);
  var km = Math.round(kmBase * 1000 * (0.7 + age * 0.04));
  var parts = {};
  var broken = cond === 'healthy' ? 0 : cond === 'used' ? rint(0, 2) : rint(3, 6);
  var ids = u.Pn.map(function (p) { return p.id; });
  ids.forEach(function (id) { parts[id] = true; });
  for (var i = 0; i < broken; i++) parts[pick(ids)] = false;
  var panels = PANEL_NAMES.map(function (n) {
    var s = 'o';
    if (cond === 'used') s = chance(0.22) ? 'p' : (chance(0.08) ? 'd' : 'o');
    if (cond === 'scrap') s = chance(0.4) ? 'd' : (chance(0.25) ? 'r' : 'p');
    return { n: n, s: s };
  });
  var chassis = CHASSIS_NAMES.map(function (n) {
    var s = 'ok';
    if (cond === 'used' && chance(0.07)) s = 'fx';
    if (cond === 'scrap') s = chance(0.35) ? 'd' : (chance(0.3) ? 'fx' : 'ok');
    return { n: n, s: s };
  });
  var col = pick(COLORS);
  var car = {
    modelKey: modelKey, year: year, km: km, cond: cond, color: col.slice(),
    parts: parts, panels: panels, chassis: chassis,
    paint: cond === 'healthy' ? rint(82, 100) : cond === 'used' ? rint(55, 88) : rint(25, 60),
    body: cond === 'healthy' ? rint(85, 100) : cond === 'used' ? rint(60, 90) : rint(25, 65),
    polished: false, cos: {}, custom: {}
  };
  if (!o.noRoll && chance(cond === 'healthy' ? 0.1 : 0.22)) { car.rolled = true; car.kmReal = Math.round(km * rrange(1.4, 2.4)); }
  return car;
}
function carValue(car) { return UC().ui(car, S.trends); }
function carView(c) { // garage car as the client expects it
  return c;
}

/* ============================== market ================================== */
var MARKET_SIZE = 26;
function cityName(id) { var y = UC().yn[id]; return y ? y.name : 'تهران'; }
function allCityNames() { return UC().vn.map(function (c) { return c.name; }); }

function genListing(sellerOverride, modelOverride) {
  var u = UC();
  var ch = sellerOverride || pickSeller();
  var cls, m;
  if (modelOverride && u.Nn[modelOverride]) {
    m = u.Nn[modelOverride]; cls = m.c;
  } else {
    cls = weighted(['iranian', 'classic', 'luxury', 'customs'], function (c) { return c === 'customs' ? 0.9 : (ch.x.sells[c] || 0.15); });
    var pool = u.jn.filter(function (m) { return m.c === cls; });
    if (cls === 'customs') {
      var customsPool = pool.filter(function (m) { return m.customsOnly; });
      if (customsPool.length) pool = customsPool;
    }
    m = pick(pool);
  }
  var cond = weighted(['healthy', 'used', 'scrap'], function (c) { return ch.x.cond[c] || 0.1; });
  var car = genCar(m.k, { cond: cond });
  var val = carValue(car);
  var f = rrange(0.86, 1.16);
  if (ch.x.floor[0] >= 0.93) f = rrange(0.92, 1.1);             // fair, non-haggling sellers
  if (S.profile.upgrades.sharp > 0 && chance(0.1 + 0.02 * S.profile.upgrades.sharp)) f = rrange(0.66, 0.82); // bargain!
  var ask = Math.max(3e6, roundTo(val * f, 1e6));
  var city = chance(0.55) ? cityName(S.user.cityId) : pick(allCityNames());
  return {
    id: 'lst_' + nextId('m'), assetType: 'car', status: 'active', category: m.c, modelKey: m.k, title: u.ai(car), askPrice: ask, city: city,
    urgent: f < 0.9, marketLayer: ch.rare || chance(0.1) ? 'personal' : 'public',
    sellerName: ch.name, sellerUserId: 'npc_' + ch.id, characterId: ch.id,
    sellerMeta: { city: city, emoji: ch.emoji, trait: ch.trait, characterId: ch.id },
    createdAt: now() - rint(1, 300) * 1000, car: car
  };
}
function ensureMarket() {
  var n = 0;
  var others = S.listings.filter(function (l) { return !l.mine; });
  while (others.length + n < MARKET_SIZE) { S.listings.push(genListing()); n++; }
  // normal versions of the Huracan and Supra are always available in every player's market
  try {
    ['lamborghini_huracan', 'toyota_supra_fnf'].forEach(function (mk) {
      var has = S.listings.some(function (l) { return !l.mine && l.modelKey === mk; });
      if (!has) { var l = genListing(null, mk); l.createdAt = now(); S.listings.push(l); n++; }
    });
  } catch (e) {}
  return n;
}
function refreshTrends() {
  var u = UC(), t = S.trends;
  t.dayNumber = Math.floor((now() - S.createdAt) / 864e5) + 1;
  var keys = u.jn.map(function (m) { return m.k; });
  t.hotModelKey = t.hotModelKey || pick(keys);
  t.coldModelKey = t.coldModelKey || pick(keys);
  if (!t.updatedAt || now() - t.updatedAt > 3 * 3600e3) {
    t.trends.iranian = +rrange(0.93, 1.08).toFixed(3); t.trends.classic = +rrange(0.92, 1.1).toFixed(3); t.trends.luxury = +rrange(0.92, 1.1).toFixed(3);
    t.hotModelKey = pick(keys); t.coldModelKey = pick(keys); t.updatedAt = now();
  }
}
function listingView(l) {
  var v = Object.assign({}, l);
  delete v.mine; delete v.garageCarId;
  var ch = S.chats[l.id];
  if (ch && ch.agreedPrice) v.myAgreedPrice = ch.agreedPrice;
  if (ch && ch.finalPrice && ch.finalPrice < l.askPrice) v.myFinalPrice = ch.finalPrice;
  return v;
}
function findListing(id) { return S.listings.filter(function (l) { return l.id === id; })[0]; }
function removeListing(id) { S.listings = S.listings.filter(function (l) { return l.id !== id; }); delete S.chats[id]; }

function nextCarId() { return nextId('car'); }
function garageCapacity() { return UC().Ci(S.profile.upgrades.garage || 0, S.profile.extraGarageSlots || 0); }
function addCarToGarage(car, price) {
  if (S.garage.length >= garageCapacity()) fail('گاراژ پر است! یک خودرو را بفروش یا ظرفیت گاراژ را افزایش بده.', 400, 'GARAGE_FULL');
  var c = Object.assign({}, clone(car), { id: nextCarId(), boughtPrice: price, invested: 0, boughtAt: now() });
  delete c.report; delete c.hasReport;
  S.garage.push(c);
  return c;
}

/* ------------------------------ inspection ------------------------------- */
function attachReport(l) {
  var c = l.car;
  c.hasReport = true;
  c.report = {
    expert: pick(['مهندس آریایی', 'استاد منصور', 'کارشناس فنی ساعی', 'مهندس بیات']),
    serial: String(rint(100000, 999999)),
    panels: c.panels.map(function (p) { return { n: p.n, s: p.s }; }),
    chassis: c.chassis.map(function (p) { return { n: p.n, s: p.s }; }),
    km: c.kmReal || c.km,
    broken: UC().oi(c.parts)
  };
  l.myHasReport = true;
}

/* =============================== endpoints =============================== */
var R = []; // routes
function route(method, re, fn) { R.push({ method: method, re: re, fn: fn }); }

route('GET', /^\/api\/game\/market\/listings$/, function () {
  ensureMarket();
  return { serverTime: now(), listings: S.listings.map(listingView) };
});
route('POST', /^\/api\/game\/market\/refresh-coins$/, function () {
  ledgerAdd('آگهی‌های تازه بازار', -4, 'coins');
  S.listings = S.listings.filter(function (l) { return l.mine; });
  ensureMarket();
  return { ok: true };
});
route('POST', /^\/api\/game\/market\/listings\/([^/]+)\/buy$/, function (m) {
  var l = findListing(m[1]);
  if (!l) fail('این آگهی دیگر موجود نیست.', 404, 'NOT_FOUND');
  if (l.mine) fail('آگهی متعلق به خودتان است.');
  var price = l.myAgreedPrice || l.myFinalPrice || l.askPrice;
  var c = addCarToGarage(l.car, price);
  removeListing(l.id);
  S.profile.stats.bought++;
  addXp(18);
  ledgerAdd('خرید ' + l.title, -price);
  missionEvent('buy', 1);
  return { ok: true, assetType: 'car', newCarId: c.id, price: price };
});
route('POST', /^\/api\/game\/market\/listings\/([^/]+)\/inspect$/, function (m) {
  var l = findListing(m[1]); if (!l) fail('آگهی پیدا نشد.', 404);
  var ms = 25000;
  queueJob({ jobType: 'inspect', label: 'کارشناسی ' + l.title, durationMs: ms, listingId: l.id });
  return { ok: true };
});
route('POST', /^\/api\/game\/market\/listings\/([^/]+)\/inspect-vip$/, function (m) {
  var l = findListing(m[1]); if (!l) fail('آگهی پیدا نشد.', 404);
  ledgerAdd('کارشناسی فوری VIP', -4, 'coins');
  attachReport(l);
  return { ok: true };
});

/* ===========================================================================
 *  THE CAST — the same 20 characters live in the whole economy:
 *    • they LIST cars in the market (they're the sellers you chat with)
 *    • they BUY cars from the market (bargains disappear if you're slow!)
 *    • they make OFFERS on the cars you list
 *    • they CREATE auctions and BID in auctions (yours and others')
 *  sells  = what they like to sell   cond = condition of cars they sell
 *  floor  = lowest price (× ask) they'll accept in chat   ab = auction budget (× value)
 *  style  = auction bidding style   act = how active they are
 * =========================================================================== */
var CAST_X = {
  b01: { sells: { iranian: 3, classic: 1, luxury: 1 }, cond: { healthy: 2, used: 3, scrap: 1 }, floor: [0.84, 0.9], ab: [0.75, 0.92], style: 'sniper', act: 1.4 },
  b02: { sells: { luxury: 3, iranian: 1 }, cond: { healthy: 5, used: 1 }, floor: [0.93, 0.97], ab: [0.9, 1.05], style: 'steady', act: 0.6 },
  b03: { sells: { iranian: 4 }, cond: { used: 3, scrap: 1, healthy: 1 }, floor: [0.78, 0.86], ab: [0.55, 0.75], style: 'early', act: 0.7 },
  b04: { sells: { iranian: 4 }, cond: { used: 3, healthy: 2 }, floor: [0.9, 0.95], ab: [0.8, 0.95], style: 'steady', act: 0.8 },
  b05: { sells: { iranian: 2, classic: 2, luxury: 1 }, cond: { healthy: 4, used: 1 }, floor: [0.95, 0.98], ab: [0.9, 1.0], style: 'steady', act: 0.5 },
  b06: { sells: { luxury: 5, iranian: 0.3 }, cond: { healthy: 5, used: 1 }, floor: [0.92, 0.97], ab: [1.0, 1.18], style: 'early', act: 0.7 },
  b07: { sells: { iranian: 2, luxury: 1 }, cond: { healthy: 6 }, floor: [0.9, 0.95], ab: [0.85, 0.98], style: 'steady', act: 0.6 },
  b08: { sells: { iranian: 4, classic: 1 }, cond: { scrap: 4, used: 3 }, floor: [0.8, 0.88], ab: [0.6, 0.8], style: 'sniper', act: 1.1 },
  b09: { sells: { classic: 6, luxury: 1 }, cond: { healthy: 3, used: 2 }, floor: [0.95, 1.0], ab: [1.05, 1.25], style: 'steady', act: 0.6 },
  b10: { sells: { iranian: 3 }, cond: { healthy: 3, used: 2 }, floor: [0.88, 0.94], ab: [0.82, 0.95], style: 'early', act: 0.6 },
  b11: { sells: { iranian: 3, classic: 1, luxury: 1 }, cond: { used: 3, scrap: 3, healthy: 1 }, floor: [0.82, 0.88], ab: [0.6, 0.85], style: 'sniper', act: 1.6 },
  b12: { sells: { classic: 2, iranian: 2 }, cond: { healthy: 4, used: 1 }, floor: [0.93, 0.97], ab: [0.85, 0.95], style: 'steady', act: 0.4 },
  b13: { sells: { iranian: 4 }, cond: { used: 4, healthy: 1 }, floor: [0.85, 0.9], ab: [0.75, 0.9], style: 'steady', act: 0.8 },
  b14: { sells: { iranian: 2, luxury: 1 }, cond: { healthy: 3, used: 2 }, floor: [0.9, 0.95], ab: [0.85, 0.97], style: 'steady', act: 0.6 },
  b15: { sells: { luxury: 3, classic: 3, iranian: 1 }, cond: { healthy: 3, used: 2 }, floor: [0.9, 0.96], ab: [0.95, 1.12], style: 'early', act: 0.9 },
  b16: { sells: { iranian: 3 }, cond: { healthy: 3, used: 2 }, floor: [0.9, 0.95], ab: [0.8, 0.92], style: 'steady', act: 0.5 },
  b17: { sells: { iranian: 3, classic: 1, luxury: 1 }, cond: { healthy: 2, used: 2, scrap: 1 }, floor: [0.8, 0.87], ab: [0.7, 0.88], style: 'sniper', act: 1.2 },
  b18: { sells: { iranian: 2, classic: 2, luxury: 1 }, cond: { healthy: 3, used: 2 }, floor: [0.88, 0.94], ab: [0.82, 0.96], style: 'early', act: 0.7 },
  b19: { sells: { iranian: 3, classic: 1 }, cond: { healthy: 3, used: 2 }, floor: [0.9, 0.96], ab: [0.85, 0.98], style: 'steady', act: 0.7 },
  b20: { sells: { luxury: 6 }, cond: { healthy: 6 }, floor: [0.96, 1.0], ab: [1.05, 1.3], style: 'sniper', act: 0.3 }
};
BUYERS.forEach(function (b) { b.x = CAST_X[b.id]; });
function castById(id) { return BUYERS.filter(function (b) { return b.id === id; })[0] || null; }
function pickSeller() { return weighted(BUYERS, function (b) { return b.x.act * (b.rare ? 0.4 : 1); }); }

/* ===================== NPCs trading in the open market ===================== */
var _nextNpcList = 0, _nextNpcBuy = 0;
function npcMarket() {
  var t = now(), changed = false;
  // 1) characters put new cars on the market
  if (t >= _nextNpcList) {
    _nextNpcList = t + rint(14, 40) * 1000;
    var others = S.listings.filter(function (l) { return !l.mine; });
    if (others.length < MARKET_SIZE + 4) {
      var l = genListing(); l.createdAt = t; S.listings.push(l); changed = true;
      pushEvent('market:listing_added', { listing: listingView(l) });
    }
  }
  // 2) characters buy cars from the market (bargains go first!)
  if (t >= _nextNpcBuy) {
    _nextNpcBuy = t + rint(25, 70) * 1000;
    var cands = S.listings.filter(function (l) { return !l.mine && l.createdAt < t - 20000; });
    if (cands.length > MARKET_SIZE - 6) {
      var buyer = weighted(BUYERS, function (b) { return b.x.act * (b.rare ? 0.3 : 1); });
      var l2 = weighted(cands, function (l) {
        if (l.characterId === buyer.id) return 0;
        var ratio = carValue(l.car) / Math.max(1, l.askPrice);
        var w = buyerFit(buyer, l.car) * Math.pow(Math.max(0.2, ratio), 4);
        return S.chats[l.id] ? w * 1.6 : w;
      });
      if (l2) {
        if (S.chats[l2.id]) notify('آگهی از دست رفت', buyer.name + ' (' + buyer.trait + ') «' + l2.title + '» را قبل از تو خرید!', 'warn');
        removeListing(l2.id);
        pushEvent('market:listing_sold', { listingId: l2.id });
        changed = true;
      }
    }
  }
  return changed;
}

/* ============================== seller chat ============================== */
function getChat(l) {
  var ch = S.chats[l.id];
  if (!ch) {
    var ask = l.askPrice;
    var cx = castById(l.characterId); var floorF = (cx ? rrange(cx.x.floor[0], cx.x.floor[1]) : rrange(0.8, 0.9)) - 0.012 * (S.profile.upgrades.haggle || 0);
    ch = S.chats[l.id] = { messages: [], asked: {}, agreedPrice: 0, finalPrice: 0, patience: 3, caughtCount: 0, minPrice: roundTo(Math.max(1e6, ask * clamp(floorF, 0.6, 0.95)), 1e6), turn: 0 };
    sysMsg(ch, 'گفتگو با ' + l.sellerName + ' شروع شد. سوال بپرس یا پیشنهاد بده!');
    pushMsg(ch, 'seller', cx ? 'سلام، ' + cx.name + ' هستم (' + cx.trait + '). آگهی ' + l.title + ' رو دیدید؟ در خدمتم.' : 'سلام، آگهی ' + l.title + ' رو دیدید؟ در خدمتم.');
  }
  return ch;
}
function pushMsg(ch, from, text, extra) { var m = Object.assign({ id: 'm' + (ch.messages.length + 1) + '_' + Math.floor(rnd() * 1e5), from: from, text: text }, extra || {}); ch.messages.push(m); return m; }
function sysMsg(ch, text, kind) { return pushMsg(ch, 'sys', text, kind ? { kind: kind } : null); }
function chatView(l, ch) {
  var v = clone(ch); delete v.minPrice; delete v.turn;
  v.hasInspectReport = !!(l.myHasReport || (l.car && l.car.hasReport));
  return v;
}
function maybeDetect(m) {
  var lvl = S.profile.upgrades.lie || 0;
  if (m.lie && chance(UC().ji(lvl))) { m.detected = true; m.conf = rint(55, 92); }
}
var WHY = ['ماشین جدید خریدم.', 'می‌خوام برم خارج از کشور.', 'دو تا ماشین داریم و یکی‌شون اضافه‌ست.', 'نیاز فوری به پول دارم.', 'بچه‌دار شدیم، ماشین بزرگ‌تر می‌خوایم.'];
var DOCS = ['بیمه‌ش تا ۶ ماه دیگه اعتباره، سند تک‌برگ و بدون قید.', 'سند ماشین کامله، بیمه بدنه هم دارم.', 'برگ سبز و کارت ماشین سالمه، منتقل می‌کنم.'];
route('GET', /^\/api\/game\/market\/listings\/([^/]+)\/chat$/, function (m) {
  var l = findListing(m[1]); if (!l) fail('آگهی پیدا نشد.', 404);
  return { chat: chatView(l, getChat(l)) };
});
route('POST', /^\/api\/game\/market\/listings\/([^/]+)\/chat\/ask$/, function (m, body) {
  var l = findListing(m[1]); if (!l) fail('آگهی پیدا نشد.', 404);
  var ch = getChat(l), c = l.car, t = body.topic, u = UC();
  if (ch.asked[t]) fail('این سوال را قبلاً پرسیده‌ای.');
  var q = u.Rn.filter(function (x) { return x[0] === t; })[0];
  if (!q) fail('سوال نامعتبر است.');
  ch.asked[t] = true;
  pushMsg(ch, 'me', q[1]);
  var broken = u.oi(c.parts), badPanels = c.panels.filter(function (p) { return p.s !== 'o'; }), badChassis = c.chassis.filter(function (p) { return p.s !== 'ok'; });
  var reply = null;
  if (t === 'paint') {
    if (badPanels.length || badChassis.length) {
      if (chance(0.62)) reply = { text: 'کاملاً بی‌رنگه، رنگ فابریک و پلمپ کامل. شاسی هم سالمه.', lie: true };
      else reply = { text: 'یه کم رنگ‌شدگی داره روی ' + badPanels.slice(0, 2).map(function (p) { return p.n; }).join(' و ') + '، بقیه‌ش سالمه.' };
    } else reply = { text: 'تمام‌رنگ فابریکه، شاسی و ستون‌ها سالمه.' };
  } else if (t === 'tech') {
    if (broken.length) {
      if (chance(0.6)) reply = { text: 'فنی عالیه، موتور و گیربکس بی‌نقص. هیچ ایرادی نداره.', lie: true };
      else reply = { text: 'یه مشکل کوچیک تو ' + broken.slice(0, 2).join(' و ') + ' داره، بقیه‌ش خوبه.' };
    } else reply = { text: 'از نظر فنی کاملاً سالمه، هر مکانیکی بخوای چک کنه.' };
  } else if (t === 'km') {
    if (c.rolled) reply = { text: 'کارکرد واقعیه، همین کیلومتر که روی آگهیه. گواهی هم دارم!', lie: true };
    else reply = { text: 'کارکردش همونه که توی آگهی نوشتم، واقعیه.' };
  } else if (t === 'service') {
    if (broken.length && chance(0.5)) reply = { text: 'تمام سرویس‌ها سر وقت انجام شده، دفترچه هم دارم.', lie: true };
    else reply = { text: broken.length ? 'سرویس دوره‌ای انجام شده ولی ' + broken[0] + ' رو باید ببینی.' : 'سرویس‌ها منظم انجام شده.' };
  } else if (t === 'docs') reply = { text: pick(DOCS) };
  else if (t === 'report') reply = { text: 'برگه کارشناسی ندارم، ولی اگه کارشناس بیاری همین‌جا چک کنه مشکلی نیست.' };
  else if (t === 'why') reply = { text: pick(WHY) };
  else if (t === 'visit') reply = { text: 'هر موقع بخوای بیای هستم، فقط قبلش خبر بده.' };
  else if (t === 'final') {
    var cp = roundTo(Math.max(ch.minPrice, l.askPrice * rrange(0.93, 0.975)), 1e6);
    ch.finalPrice = cp;
    reply = { text: 'قیمت آخرم ' + u.Y(cp) + ' تومانه، دیگه کمتر نمیشه.', kind: 'counter', price: cp };
  }
  var extra = {}; if (reply.lie) extra.lie = true; if (reply.kind) extra.kind = reply.kind; if (reply.price) extra.price = reply.price;
  var mm = pushMsg(ch, 'seller', reply.text, extra); maybeDetect(mm);
  return { chat: chatView(l, ch) };
});
route('POST', /^\/api\/game\/market\/listings\/([^/]+)\/chat\/offer$/, function (m, body) {
  var l = findListing(m[1]); if (!l) fail('آگهی پیدا نشد.', 404);
  var ch = getChat(l), o = Number(body.offerPrice) || 0, u = UC();
  if (ch.agreedPrice) fail('قیمت قبلاً توافق شده است.');
  if (ch.patience <= 0) fail('حوصله فروشنده سر رفته است.');
  pushMsg(ch, 'me', 'پیشنهاد من: ' + u.Y(o) + ' تومان');
  var cur = Math.min(l.askPrice, ch.finalPrice || l.askPrice);
  if (o >= ch.minPrice) {
    ch.agreedPrice = o;
    pushMsg(ch, 'seller', 'باشه، قبول کردم! ' + u.Y(o) + ' تومان. بیا ببرش.');
    sysMsg(ch, 'توافق شد: ' + u.Y(o) + ' تومان', 'buycta');
  } else {
    ch.patience--;
    if (ch.patience <= 0) { pushMsg(ch, 'seller', 'نه دیگه، حوصله‌م سر رفت. یا با قیمت آگهی بخر یا برو.'); }
    else {
      var cp = roundTo(Math.max(ch.minPrice, o + (cur - o) * rrange(0.35, 0.6)), 1e6);
      cp = Math.min(cp, cur);
      ch.finalPrice = Math.min(ch.finalPrice || l.askPrice, cp);
      pushMsg(ch, 'seller', 'این قیمت خیلی پایینه! آخرین حرفم ' + u.Y(cp) + ' تومان.', { kind: 'counter', price: cp });
    }
  }
  return { chat: chatView(l, ch) };
});
route('POST', /^\/api\/game\/market\/listings\/([^/]+)\/chat\/accept-counter$/, function (m, body) {
  var l = findListing(m[1]); if (!l) fail('آگهی پیدا نشد.', 404);
  var ch = getChat(l), p = Number(body.price) || 0;
  var ok = ch.messages.some(function (x) { return x.kind === 'counter' && x.price === p; });
  if (!ok) fail('این پیشنهاد معتبر نیست.');
  ch.agreedPrice = p; pushMsg(ch, 'me', 'قبوله، روی ' + UC().Y(p) + ' توافق کنیم.');
  pushMsg(ch, 'seller', 'عالی! پس منتظرتم.'); sysMsg(ch, 'توافق شد: ' + UC().Y(p) + ' تومان', 'buycta');
  return { chat: chatView(l, ch) };
});
route('POST', /^\/api\/game\/market\/listings\/([^/]+)\/chat\/catch-lie$/, function (m, body) {
  var l = findListing(m[1]); if (!l) fail('آگهی پیدا نشد.', 404);
  var ch = getChat(l), msg = ch.messages.filter(function (x) { return x.id === body.messageId; })[0];
  if (!msg || !msg.lie || msg.caught) fail('چنین دروغی پیدا نشد.');
  msg.caught = true; ch.caughtCount++; S.profile.stats.liesCaught++;
  ch.minPrice = roundTo(ch.minPrice * 0.96, 1e6);
  pushMsg(ch, 'seller', 'خب خب... اشتباه شد! می‌تونیم روی قیمت یه کم کوتاه بیام.');
  ch.patience = Math.min(5, ch.patience + 1);
  return { chat: chatView(l, ch) };
});

/* ============================== xp / levels ============================== */
function addXp(n) {
  var p = S.profile; p.xp += n;
  var guard = 0;
  while (p.xp >= UC().Si(p.level) && guard++ < 100) { p.xp -= UC().Si(p.level); p.level++; p.skillPoints++; notify('ارتقا به سطح ' + p.level + '!', 'یک امتیاز مهارت گرفتی. از بخش پروفایل خرجش کن.', 'gold'); }
}

/* ================================ jobs =================================== */
var MAX_JOBS = 5;
function jobCarTitle(carId) { var c = S.garage.filter(function (x) { return x.id === carId; })[0]; return c ? UC().ai(c) : ''; }
function queueJob(j) {
  if (S.jobs.length >= MAX_JOBS) fail('صف تعمیرگاه پر است (۵/۵).', 400, 'QUEUE_FULL');
  var mech = S.profile.upgrades.mech || 0;
  var dur = Math.max(8000, Math.round(j.durationMs * Math.max(0.55, 1 - 0.08 * mech)));
  var job = Object.assign({ id: nextId('job'), status: 'queued', startedAt: null, endsAt: null }, j, { durationMs: dur });
  S.jobs.push(job);
  startNextJob();
  return job;
}
function startNextJob() {
  if (S.jobs.some(function (j) { return j.status === 'active'; })) return;
  var nx = S.jobs.filter(function (j) { return j.status === 'queued'; })[0];
  if (!nx) return;
  nx.status = 'active'; nx.startedAt = now(); nx.endsAt = nx.startedAt + nx.durationMs;
}
function recalcCond(car) {
  var missing = UC().Pn.filter(function (p) { return !car.parts[p.id]; }).length;
  if (missing === 0 && car.body >= 80 && car.paint >= 65) car.cond = 'healthy';
  else if (missing >= 4) car.cond = 'scrap';
  else car.cond = 'used';
}
function completeJob(job) {
  var car = S.garage.filter(function (x) { return x.id === job.carId; })[0];
  switch (job.jobType) {
    case 'part': if (car && job.partId) { car.parts[job.partId] = true; recalcCond(car); } break;
    case 'body': if (car) { car.body = 100; car.panels.forEach(function (p) { if (p.s === 'd') p.s = 'o'; }); car.chassis.forEach(function (p) { if (p.s === 'd' || p.s === 'fx') p.s = 'ok'; }); recalcCond(car); } break;
    case 'paint': if (car) { car.paint = 100; car.panels.forEach(function (p) { if (p.s === 'p' || p.s === 'r' || p.s === 'd') p.s = 'o'; }); recalcCond(car); } break;
    case 'polish': if (car) { car.polished = true; } break;
    case 'cos': if (car && job.cosId) { car.cos = car.cos || {}; car.cos[job.cosId] = true; } break;
    case 'inspect': var l = findListing(job.listingId); if (l) attachReport(l); break;
    case 'shift': S.profile.stats.jobsDone++; addXp(10); notify('شیفت کاری تمام شد', 'دستمزد شیفت به کیف پولت اضافه شد.', 'ok'); ledgerAdd('دستمزد شیفت کاری', job.reward || 0); break;
  }
  if (job.jobType !== 'shift' && job.jobType !== 'inspect') { S.profile.stats.jobsDone++; addXp(6); missionEvent('repair', 1); }
}
function tickJobs() {
  var t = now(), guard = 0, any = false;
  for (;;) {
    var a = S.jobs.filter(function (j) { return j.status === 'active'; })[0];
    if (!a) { startNextJob(); a = S.jobs.filter(function (j) { return j.status === 'active'; })[0]; if (!a) break; }
    if (a.endsAt > t || guard++ > 20) break;
    completeJob(a); any = true;
    S.jobs = S.jobs.filter(function (j) { return j.id !== a.id; });
    startNextJob();
  }
  return any;
}
function findCar(id) { var c = S.garage.filter(function (x) { return x.id === id; })[0]; if (!c) fail('خودرو در گاراژ پیدا نشد.', 404, 'NOT_FOUND'); return c; }
function carBusy(car) { if (car.forSaleListingId) fail('ابتدا آگهی فروش این خودرو را لغو کن.'); }

route('POST', /^\/api\/game\/garage\/([^/]+)\/install-part$/, function (m, body) {
  var u = UC(), car = findCar(m[1]); carBusy(car);
  var pid = body.partId, def = u.Fn[pid];
  if (!def) fail('قطعه نامعتبر است.');
  if (car.parts[pid]) fail('این قطعه سالم است و نیازی به تعویض ندارد.');
  var jobCost = 0;
  if (body.invItemId) {
    var it = S.inventory.filter(function (x) { return x.id === body.invItemId; })[0];
    if (!it) fail('قطعه در انبار پیدا نشد.', 404);
    if (it.itemKind !== 'part' || it.partId !== pid || it.modelKey !== car.modelKey) fail('این قطعه برای این خودرو مناسب نیست.');
    if (it.listedId) fail('این قطعه آگهی یا مزایده شده است؛ ابتدا آگهی را لغو کن.');
    S.inventory = S.inventory.filter(function (x) { return x.id !== it.id; });
  } else {
    var price = body.cond === 'used' ? u.bi(S.user.id, car.modelKey, pid, S.profile.upgrades.inspect || 0).price : u.hi(car.modelKey, pid);
    price = u.vi(price, S.profile.upgrades.mech || 0);
    ledgerAdd('قطعه ' + def.n + ' برای ' + u.ai(car), -price);
    car.invested = (car.invested || 0) + price;
    jobCost = price;
  }
  queueJob({ jobType: 'part', carId: car.id, partId: pid, cost: jobCost, label: 'نصب ' + def.n + ' · ' + u.ai(car), durationMs: def.h * 30000 });
  return { ok: true };
});
route('POST', /^\/api\/game\/garage\/([^/]+)\/service$/, function (m, body) {
  var u = UC(), car = findCar(m[1]); carBusy(car);
  var mk = u.Nn[car.modelKey], mech = S.profile.upgrades.mech || 0, t = body.serviceType, cost, dur, label;
  if (t === 'body') { cost = u.vi(Math.max(4e6, roundTo(mk.b * 1e6 * 0.03, 5e5)), mech); dur = 120000; label = 'صافکاری و بدنه'; }
  else if (t === 'paint') { cost = u.vi(Math.max(5e6, roundTo(mk.b * 1e6 * 0.045, 5e5)), mech); dur = 90000; label = 'نقاشی کامل'; }
  else if (t === 'polish') { cost = u.vi(Math.max(2e6, roundTo(mk.b * 1e6 * 0.008, 5e5)), mech); dur = 45000; label = 'پولیش و واکس'; }
  else if (t === 'cos') { var cd = u.Ln[body.cosId]; if (!cd) fail('خدمت نامعتبر است.'); cost = u.vi(u._i(car.modelKey, body.cosId), mech); dur = cd.h * 30000; label = cd.n; }
  else fail('نوع سرویس نامعتبر است.');
  ledgerAdd(label + ' · ' + u.ai(car), -cost);
  car.invested = (car.invested || 0) + cost;
  queueJob({ jobType: t, carId: car.id, cosId: body.cosId || null, cost: cost, label: label + ' · ' + u.ai(car), durationMs: dur });
  return { ok: true };
});
route('POST', /^\/api\/game\/jobs\/([^/]+)\/cancel$/, function (m) {
  var j = S.jobs.filter(function (x) { return x.id === m[1]; })[0]; if (!j) fail('کار پیدا نشد.', 404);
  S.jobs = S.jobs.filter(function (x) { return x.id !== j.id; });
  if (j.cost > 0) ledgerAdd('برگشت ۷۰٪ هزینه کار', Math.round(j.cost * 0.7), 'cash');
  startNextJob(); return { ok: true };
});
route('POST', /^\/api\/game\/jobs\/([^/]+)\/skip-coins$/, function (m) {
  var j = S.jobs.filter(function (x) { return x.id === m[1]; })[0]; if (!j) fail('کار پیدا نشد.', 404);
  var cost = 1;
  if (j.status === 'active' && j.endsAt) cost = Math.max(1, Math.ceil(Math.max(0, j.endsAt - now()) / 120000));
  ledgerAdd('اتمام فوری تعمیر', -cost, 'coins');
  j.status = 'active'; j.startedAt = j.startedAt || now(); j.endsAt = now() - 1; tickJobs(); return { ok: true, spentCoins: cost };
});
route('POST', /^\/api\/game\/jobs\/shift$/, function () {
  var reward = 8e6 + S.profile.level * 1.5e6;
  queueJob({ jobType: 'shift', label: 'شیفت کار در تعمیرگاه', durationMs: 90000, reward: reward });
  return { ok: true };
});

/* ============================ listing my cars ============================ */
route('POST', /^\/api\/game\/garage\/([^/]+)\/list$/, function (m, body) {
  var car = findCar(m[1]);
  if (car.forSaleListingId) fail('این خودرو قبلاً آگهی شده است.');
  if (S.profile.myCarId === car.id) fail('«ماشین من» را نمی‌شود آگهی کرد؛ ابتدا انتخابش را لغو کن.');
  var ask = Math.max(1e6, roundTo(Number(body.askPrice) || carValue(car), 1e6));
  var lid = 'lst_' + nextId('own');
  car.askPrice = ask; car.forSaleListingId = lid;
  car.offerReadyAt = now() + rint(CONFIG.FIRST_BUYER_SEC[0], CONFIG.FIRST_BUYER_SEC[1]) * 1000;
  var snap = clone(car); ['id', 'forSaleListingId', 'offerReadyAt', 'askPrice', 'boughtPrice', 'invested', 'boughtAt'].forEach(function (k) { delete snap[k]; });
  S.listings.unshift({
    id: lid, assetType: 'car', status: 'active', category: modelClass(car.modelKey), modelKey: car.modelKey, title: UC().ai(car), askPrice: ask, city: cityName(S.user.cityId), urgent: false, marketLayer: 'public',
    sellerName: S.user.displayName, sellerUserId: S.user.id, sellerMeta: { city: cityName(S.user.cityId) }, createdAt: now(), car: snap, mine: true, garageCarId: car.id
  });
  pushEvent('market:listing_added', { listing: listingView(S.listings[0]) });
  return { ok: true, listingId: lid };
});
function unlistCar(car) {
  if (!car.forSaleListingId) return;
  var lid = car.forSaleListingId;
  S.offers = S.offers.filter(function (o) { return o.listingId !== lid; });
  removeListing(lid);
  delete car.forSaleListingId; delete car.offerReadyAt; delete car.askPrice;
}
route('POST', /^\/api\/game\/garage\/([^/]+)\/unlist$/, function (m) { var car = findCar(m[1]); unlistCar(car); return { ok: true }; });
function finishCarSale(car, price, buyer) {
  var profit = price - (car.boughtPrice || 0) - (car.invested || 0);
  unlistCar(car);
  S.garage = S.garage.filter(function (x) { return x.id !== car.id; });
  if (S.profile.myCarId === car.id) S.profile.myCarId = null;
  var st = S.profile.stats; st.sold++; st.profit += profit;
  S.profile.weeklyStats.tradeProfit += Math.max(0, profit);
  addXp(Math.max(10, Math.round(25 + Math.max(0, profit) / 4e6)));
  ledgerAdd('فروش ' + UC().ai(car) + (buyer ? ' به ' + buyer : ''), price);
  missionEvent('sell', 1);
}
route('POST', /^\/api\/game\/garage\/([^/]+)\/sell-instant$/, function (m) {
  var car = findCar(m[1]);
  if (S.profile.myCarId === car.id) fail('«ماشین من» را نمی‌شود فروخت؛ ابتدا انتخابش را لغو کن.');
  var amount = UC().mi(car, S.trends, S.profile.upgrades.sell || 0);
  finishCarSale(car, amount, 'خریدار فوری');
  return { ok: true, amount: amount };
});
route('POST', /^\/api\/game\/garage\/([^/]+)\/scrap$/, function (m) {
  var u = UC(), car = findCar(m[1]);
  if (S.profile.myCarId === car.id) fail('«ماشین من» را نمی‌شود اوراق کرد؛ ابتدا انتخابش را لغو کن.');
  var val = carValue(car), ratio = car.cond === 'scrap' ? 0.55 : 0.4;
  var parts = u.Pn.filter(function (p) { return car.parts[p.id]; }).map(function (p) { return { partId: p.id, partName: p.n, price: Math.max(5e5, roundTo(u.hi(car.modelKey, p.id) * 0.3, 5e5)) }; });
  var chassis = Math.max(5e6, roundTo(val * 0.18, 5e5));
  var total = parts.reduce(function (a, p) { return a + p.price; }, 0) + chassis;
  var inv = { carTitle: u.ai(car), modelKey: car.modelKey, payoutRatio: clamp(total / Math.max(1, val), 0.1, 1), netProfit: total - (car.boughtPrice || 0) - (car.invested || 0), parts: parts, chassisScrapValue: chassis, carValue: val, totalPayout: total };
  unlistCar(car);
  S.garage = S.garage.filter(function (x) { return x.id !== car.id; });
  S.profile.stats.scrapped++;
  ledgerAdd('اوراق ' + u.ai(car), total);
  addXp(12);
  // scrapped parts go to inventory
  parts.forEach(function (p) { S.inventory.push({ id: nextId('inv'), itemKind: 'part', partId: p.partId, modelKey: car.modelKey, cond: 'used', name: p.partName, estimatedValue: p.price * 2, paidPrice: 0, source: 'scrap', defective: false, tested: false, createdAt: now() }); });
  return { ok: true, invoice: inv };
});

/* ================================= offers ================================= */
function buyerFit(b, car) {
  var cls = modelClass(car.modelKey), w = 1;
  if (b.prefers) w *= b.prefers.indexOf(cls) >= 0 ? 3 : 0.35;
  if (b.prefersCond) w *= b.prefersCond.indexOf(car.cond) >= 0 ? 3 : 0.3;
  if (b.minCond && COND_RANK[car.cond] < COND_RANK[b.minCond]) w *= 0.05;
  if (b.rare) w *= 0.35;
  return w;
}
function makeOffer(car) {
  var lid = car.forSaleListingId, ask = car.askPrice;
  var active = S.offers.filter(function (o) { return o.listingId === lid; });
  var usedIds = active.map(function (o) { return o.buyerId; });
  var cands = BUYERS.filter(function (b) { return usedIds.indexOf(b.id) < 0; });
  var b = weighted(cands, function (x) { return buyerFit(x, car); });
  var fit = buyerFit(b, car);
  var f = rrange(b.f[0], b.f[1]);
  if (fit < 0.5) f *= 0.9;            // not their type of car -> lower offer
  if (fit > 2) f *= 1.02;             // really likes it
  f += 0.004 * (S.profile.upgrades.sell || 0);   // "فروشندگی حرفه‌ای" skill
  // sanity vs. real value: nobody pays 3x the market value
  var val = carValue(car);
  var amount = roundTo(Math.min(ask * f, Math.max(ask, val * 1.25)), 5e5);
  amount = Math.max(1e6, amount);
  var urgent = chance(b.urgent);
  var life = (urgent ? rint(Math.max(4, b.patience[0] / 2), 14) : rint(b.patience[0], b.patience[1])) * 60000;
  if (urgent) amount = roundTo(amount * 1.03, 5e5);
  var offer = {
    id: nextId('off'), listingId: lid, carId: car.id, carTitle: UC().ai(car), askPrice: ask, amount: amount,
    buyerName: b.name, buyerId: b.id, buyerEmoji: b.emoji, buyerTrait: b.trait, buyerBio: b.bio,
    createdAt: now(), expiresAt: now() + (urgent ? Math.min(life, 94e4) : Math.max(life, 97e4)), countered: false
  };
  S.offers.push(offer);
  notify('پیشنهاد تازه از ' + b.name, b.trait + ' برای ' + UC().ai(car) + ' ' + UC().Y(amount) + ' تومان پیشنهاد داد.', 'gold');
  return offer;
}
function tickOffers() {
  var t = now(), changed = false;
  // expire
  var before = S.offers.length;
  S.offers = S.offers.filter(function (o) { return o.expiresAt > t; });
  if (S.offers.length !== before) changed = true;
  S.garage.forEach(function (car) {
    if (!car.forSaleListingId) return;
    var n = S.offers.filter(function (o) { return o.listingId === car.forSaleListingId; }).length;
    if (n >= CONFIG.MAX_OFFERS_PER_CAR) { car.offerReadyAt = null; return; }
    if (!car.offerReadyAt) car.offerReadyAt = t + rint(CONFIG.NEXT_BUYER_SEC[0], CONFIG.NEXT_BUYER_SEC[1]) * 1000;
    var guard = 0;
    while (car.offerReadyAt && car.offerReadyAt <= t && n < CONFIG.MAX_OFFERS_PER_CAR && guard++ < 4) {
      makeOffer(car); n++; changed = true;
      car.offerReadyAt = n >= CONFIG.MAX_OFFERS_PER_CAR ? null : t + rint(CONFIG.NEXT_BUYER_SEC[0], CONFIG.NEXT_BUYER_SEC[1]) * 1000;
    }
  });
  return changed;
}
route('POST', /^\/api\/game\/offers\/([^/]+)\/respond$/, function (m, body) {
  var o = S.offers.filter(function (x) { return x.id === m[1]; })[0];
  if (!o) fail('این پیشنهاد دیگر معتبر نیست.', 404, 'NOT_FOUND');
  var car = S.garage.filter(function (x) { return x.id === o.carId; })[0];
  var b = BUYERS.filter(function (x) { return x.id === o.buyerId; })[0] || BUYERS[0];
  if (!car) { S.offers = S.offers.filter(function (x) { return x.id !== o.id; }); fail('خودرو دیگر در گاراژ نیست.', 404); }
  if (body.action === 'accept') {
    finishCarSale(car, o.amount, o.buyerName);
    notify('فروخته شد!', UC().ai(car) + ' به ' + o.buyerName + ' فروخته شد.', 'ok');
    return { ok: true, status: 'sold', amount: o.amount };
  }
  if (body.action === 'counter') {
    if (o.countered) fail('قبلاً چانه زده‌ای.');
    var np = roundTo(o.amount * 1.035, 5e5);
    var limit = car.askPrice * 1.0;
    var p = b.counterOk * (np <= limit ? 1 : 0.6) + 0.03 * (S.profile.upgrades.haggle || 0);
    if (chance(clamp(p, 0.05, 0.95))) {
      finishCarSale(car, np, o.buyerName);
      return { ok: true, status: 'sold', amount: np };
    }
    if (chance(0.5)) {
      S.offers = S.offers.filter(function (x) { return x.id !== o.id; });
      return { ok: true, status: 'counter_declined', message: o.buyerName + ' قیمت جدید رو قبول نکرد و رفت.' };
    }
    o.countered = true;
    return { ok: true, status: 'counter_declined', message: o.buyerName + ' گفت: «همون قیمت قبلی رو حاضرم بدم، بیشتر نه!»' };
  }
  S.offers = S.offers.filter(function (x) { return x.id !== o.id; });
  return { ok: true, status: 'rejected' };
});

/* ============================== missions ================================= */
var MISSION_POOL = [
  { ev: 'buy', title: 'خرید هوشمند', description: 'یک خودرو از بازار بخر.', target: 1, rewardCash: 20e6, rewardCoins: 2 },
  { ev: 'sell', title: 'فروشنده حرفه‌ای', description: 'یک خودرو را به خریدار بفروش.', target: 1, rewardCash: 30e6, rewardCoins: 3 },
  { ev: 'repair', title: 'کارگاه فعال', description: 'دو کار تعمیر یا نصب قطعه را کامل کن.', target: 2, rewardCash: 15e6, rewardCoins: 2 },
  { ev: 'adventure', title: 'ماجراجو', description: 'یک سفر ماجراجویی را کامل کن.', target: 1, rewardCash: 25e6, rewardCoins: 2 },
  { ev: 'sell', title: 'سه فروش پشت سر هم', description: 'سه خودرو بفروش.', target: 3, rewardCash: 90e6, rewardCoins: 5 },
  { ev: 'buy', title: 'شکارچی آگهی', description: 'سه خودرو از بازار بخر.', target: 3, rewardCash: 60e6, rewardCoins: 4 }
];
function newMission() {
  var used = S.profile.missions.map(function (m) { return m.title; });
  var pool = MISSION_POOL.filter(function (m) { return used.indexOf(m.title) < 0; });
  var d = pick(pool.length ? pool : MISSION_POOL);
  return { id: nextId('ms'), ev: d.ev, title: d.title, description: d.description, progress: 0, target: d.target, rewardCash: d.rewardCash, rewardCoins: d.rewardCoins, rewardPart: false };
}
function ensureMissions() { while (S.profile.missions.length < 3) S.profile.missions.push(newMission()); }
function missionEvent(ev, n) {
  S.profile.missions.forEach(function (m) { if (m.ev === ev && m.progress < m.target) m.progress = Math.min(m.target, m.progress + n); });
  var bp = S.profile.battlePass; if (bp && bp.missions) bp.missions.forEach(function (m) { if (m.ev === ev && m.progress < m.target) m.progress = Math.min(m.target, m.progress + n); });
  bpAddXp(n * 20);
}
route('POST', /^\/api\/game\/missions\/([^/]+)\/claim$/, function (m) {
  var ms = S.profile.missions.filter(function (x) { return x.id === m[1]; })[0];
  if (!ms) fail('ماموریت پیدا نشد.', 404);
  if (ms.progress < ms.target) fail('هنوز تکمیل نشده است.');
  S.profile.missions = S.profile.missions.filter(function (x) { return x.id !== ms.id; });
  S.profile.missions.push(newMission());
  ledgerAdd('جایزه ماموریت: ' + ms.title, ms.rewardCash);
  if (ms.rewardCoins) ledgerAdd('سکه جایزه ماموریت: ' + ms.title, ms.rewardCoins, 'coins');
  addXp(15);
  return { ok: true, reward: { cash: ms.rewardCash, coins: ms.rewardCoins } };
});

/* ============================== battle pass ============================== */
function ensureBattlePass() {
  var u = UC(), p = S.profile;
  if (!p.battlePass) {
    p.battlePass = { seasonId: u.Gt.seasonId, seasonName: 'فصل ۱', name: u.Gt.title, endsAt: now() + 30 * 864e5, level: 1, maxLevel: u.Pr.length, xp: 0, xpPerLevel: 100, isPremium: true, claimedFreeLevels: [], claimedPremiumLevels: [], missions: [] };
  }
  var bp = p.battlePass;
  if (!Array.isArray(bp.claimedFreeLevels)) bp.claimedFreeLevels = [];
  if (!Array.isArray(bp.claimedPremiumLevels)) bp.claimedPremiumLevels = [];
  if (!Array.isArray(p.titles)) p.titles = [];
  if (!p.unlockedCosmetics) p.unlockedCosmetics = [];
  (S.unlocks || []).forEach(function (id) { if (p.unlockedCosmetics.indexOf(id) < 0) p.unlockedCosmetics.push(id); });
  (p.unlockedCosmetics || []).forEach(function (id) { S.unlocks = S.unlocks || []; if (S.unlocks.indexOf(id) < 0) S.unlocks.push(id); });
  bp.endsAt = Math.max(Number(bp.endsAt) || 0, now() + 5 * 864e5);
  if (!bp.missions || bp.missions.length < 3) {
    bp.missions = [
      { id: 'bpm_buy', ev: 'buy', title: 'خرید در فصل', description: 'دو خودرو بخر.', progress: 0, target: 2, claimed: false, rewardXp: 120 },
      { id: 'bpm_sell', ev: 'sell', title: 'فروش در فصل', description: 'دو خودرو بفروش.', progress: 0, target: 2, claimed: false, rewardXp: 150 },
      { id: 'bpm_repair', ev: 'repair', title: 'تعمیرکار فصل', description: 'سه کار تعمیر کامل کن.', progress: 0, target: 3, claimed: false, rewardXp: 100 }
    ];
  }
}
function bpAddXp(n) {
  var bp = S.profile.battlePass; if (!bp) return;
  bp.xp += n; bp.level = Math.min(bp.maxLevel, 1 + Math.floor(bp.xp / bp.xpPerLevel));
}
function addUnlockId(id) {
  S.unlocks = S.unlocks || []; if (S.unlocks.indexOf(id) < 0) S.unlocks.push(id);
  if (!S.profile.unlockedCosmetics) S.profile.unlockedCosmetics = [];
  if (S.profile.unlockedCosmetics.indexOf(id) < 0) S.profile.unlockedCosmetics.push(id);
}
function grantReward(r) {
  if (!r) return;
  var u = UC();
  if (!Array.isArray(S.profile.titles)) S.profile.titles = [];
  if (r.kind === 'cash') ledgerAdd('جایزه بتل پس', r.cashAmount || 0);
  else if (r.kind === 'coins') ledgerAdd('جایزه بتل پس', r.coinAmount || 0, 'coins');
  else if (r.kind === 'xp') addXp(r.xpAmount || 0);
  else if (r.kind === 'crate') {
    var tier = r.crateTier || 'street';
    var rolled = rollTuning(tier);
    if (rolled) { var it = tuneItemFor(rolled.id, 'battlepass'); if (it) { it.name = r.label ? (r.label + ' — ' + it.name) : it.name; } }
  }
  if (r.unlockId) {
    var ids = [r.unlockId];
    if (r.unlockId === 'bundle:season1_grand') ids = ['bundle:season1_grand', 'bodykit:kit_legend_s1', 'livery:livery_legend_s1', 'exhaust:dragon_double'];
    ids.forEach(addUnlockId);
  }
  if (r.coinAmount && r.kind !== 'coins') ledgerAdd('جایزه بتل پس', r.coinAmount, 'coins');
  if (r.badgeTitle) {
    var exists = S.profile.titles.some(function (t) { return (t && (t.title || t)) === r.badgeTitle; });
    if (!exists) S.profile.titles.push({ id: 'bp_' + String(r.badgeTitle).length + '_' + now().toString(36), title: r.badgeTitle, source: 'battlepass', awardedAt: now() });
    if (!S.profile.activeTitle) S.profile.activeTitle = r.badgeTitle;
  }
}
function bpSummary(r) {
  if (!r) return '';
  if (r.label) return r.label;
  if (r.kind === 'cash') return (r.cashAmount || 0).toLocaleString('fa-IR') + ' تومان';
  if (r.kind === 'coins') return (r.coinAmount || 0).toLocaleString('fa-IR') + ' سکه';
  if (r.kind === 'xp') return (r.xpAmount || 0).toLocaleString('fa-IR') + ' تجربه';
  return r.label || 'جایزه بتل پس';
}
function claimBpLevel(level, track) {
  ensureBattlePass();
  var u = UC(), bp = S.profile.battlePass, row = u.Pr.filter(function (x) { return x.level === level; })[0];

  if (!row || level > bp.level) fail('این جایزه هنوز باز نشده است.');
  if (track === 'premium') { if (!bp.isPremium) fail('بتل پس طلایی فعال نیست.'); if (bp.claimedPremiumLevels.indexOf(level) >= 0) fail('قبلاً دریافت شده.'); bp.claimedPremiumLevels.push(level); grantReward(row.premiumReward); return row.premiumReward; }
  if (!row.freeReward) fail('جایزه رایگانی برای این سطح نیست.');
  if (bp.claimedFreeLevels.indexOf(level) >= 0) fail('قبلاً دریافت شده.');
  bp.claimedFreeLevels.push(level); grantReward(row.freeReward); return row.freeReward;
}
route('POST', /^\/api\/game\/battle-pass\/claim$/, function (m, body) { var r = claimBpLevel(Number(body.level), body.track); return { ok: true, reward: r, grantedSummary: bpSummary(r) }; });
route('POST', /^\/api\/game\/battle-pass\/claim-all$/, function () {
  ensureBattlePass();
  var u = UC(), bp = S.profile.battlePass, n = 0;
  u.Pr.forEach(function (row) {
    if (row.level > bp.level) return;
    if (row.freeReward && bp.claimedFreeLevels.indexOf(row.level) < 0) { claimBpLevel(row.level, 'free'); n++; }
    if (bp.isPremium && row.premiumReward && bp.claimedPremiumLevels.indexOf(row.level) < 0) { claimBpLevel(row.level, 'premium'); n++; }
  });
  return { ok: true, claimed: n, claimedCount: n };
});
route('POST', /^\/api\/game\/battle-pass\/missions\/([^/]+)\/claim$/, function (m) {
  ensureBattlePass();
  var bp = S.profile.battlePass, ms = bp.missions.filter(function (x) { return x.id === m[1]; })[0];
  if (!ms || ms.claimed || ms.progress < ms.target) fail('ماموریت قابل دریافت نیست.');
  ms.claimed = true; bpAddXp(ms.rewardXp || 100); return { ok: true, xpAwarded: ms.rewardXp || 100 };
});

/* =============================== profile ================================= */
function regenEnergy() {
  var p = S.profile, w = UC().wn, t = now();
  if (p.heroEnergy >= p.heroEnergyMax) { p.heroEnergy = p.heroEnergyMax; p.heroEnergyUpdatedAt = t; return; }
  var n = Math.floor((t - p.heroEnergyUpdatedAt) / w);
  if (n > 0) { p.heroEnergy = Math.min(p.heroEnergyMax, p.heroEnergy + n); p.heroEnergyUpdatedAt += n * w; }
}
function profileView() {
  var u = UC(), p = S.profile;
  regenEnergy(); ensureBattlePass(); ensureMissions(); pinMoney();
  if (p.licensePlate === undefined) p.licensePlate = null;
  if (p.phoneVerified === undefined) p.phoneVerified = false;
  p.phoneGateEnabled = false; p.phoneGateFeatures = {};
  p.activeBoosts = activeBoostsNow(p);
  if (!p.jobQueueCap) p.jobQueueCap = p.activeBoosts['turbo_mechanic_24h'] ? 7 : 3;
  return Object.assign({}, p, {
    userId: S.user.id, username: S.user.username, displayName: S.user.displayName,
    cityId: S.user.cityId, cityName: cityName(S.user.cityId)
  });
}
function bootstrapView() {
  tick();
  return {
    serverTime: now(), profile: profileView(), garage: S.garage, listings: S.listings.map(listingView),
    offers: S.offers, inventory: S.inventory, jobs: S.jobs, adventures: S.adventures,
    notifications: S.notifications, announcements: S.announcements, trends: S.trends, ledger: S.ledger,
    partBuysToday: S.partBuysToday, storeSandboxMode: { myket: true }, myketSandboxMode: true
  };
}
route('GET', /^\/api\/game\/bootstrap$/, bootstrapView);
route('POST', /^\/api\/game\/profile\/upgrade$/, function (m, body) {
  var u = UC(), def = u.zn.filter(function (x) { return x.k === body.key; })[0];
  if (!def) fail('مهارت نامعتبر است.');
  var cur = S.profile.upgrades[def.k] || 0;
  if (cur >= def.max) fail('این مهارت به سطح آخر رسیده است.');
  var cost = 1;
  if (S.profile.skillPoints < cost) fail('امتیاز مهارت کافی نداری.');
  S.profile.skillPoints -= cost; S.profile.upgrades[def.k] = cur + 1;
  return { ok: true };
});
route('POST', /^\/api\/game\/profile\/sleep$/, function () {
  var p = S.profile; regenEnergy();
  if ((p.heroEnergy || 0) < p.heroEnergyMax) ledgerAdd('شارژ کامل انرژی', -8, 'coins');
  p.heroEnergy = p.heroEnergyMax; p.heroEnergyUpdatedAt = now(); return { ok: true };
});
route('POST', /^\/api\/game\/profile\/city$/, function (m, body) {
  var c = UC().yn[body.cityId]; if (!c) fail('شهر نامعتبر است.');
  S.user.cityId = c.id; return { ok: true, cityId: c.id, cityName: c.name };
});
route('POST', /^\/api\/game\/profile\/tutorial-done$/, function () { disableOstadReza(S); return { ok: true, tutorialDone: true }; });
route('POST', /^\/api\/game\/tutorial\/advance$/, function () { disableOstadReza(S); return { ok: true, awardedCoins: 0, awardedCash: 0, tutorialDone: true }; });
route('POST', /^\/api\/game\/tutorial\/restart$/, function () { disableOstadReza(S); return { ok: true, tutorialDone: true, disabled: true }; });
route('POST', /^\/api\/game\/profile\/buy-garage-slot$/, function () {
  if ((S.profile.extraGarageSlots || 0) >= 5) fail('حداکثر ۵ جای پارک اضافه قابل خرید است.');
  ledgerAdd('افزایش ظرفیت پارکینگ', -20, 'coins');
  S.profile.extraGarageSlots = (S.profile.extraGarageSlots || 0) + 1;
  return { ok: true };
});
route('POST', /^\/api\/game\/profile\/active-title$/, function (m, body) {
  ensureCreatorTitleLocal();
  if (!(S.user && String(S.user.username || '').toLowerCase() === 'rift_mod')) {
    var wanted = String((body && body.title) || '');
    if (wanted === 'سازنده برتر') return { ok: false, error: 'این عنوان مخصوص سازنده بازی است.' };
    S.profile.activeTitle = wanted || null;
  }
  return { ok: true, activeTitle: S.profile.activeTitle || null };
});
route('POST', /^\/api\/game\/notifications\/read$/, function () { S.notifications.forEach(function (n) { n.read = true; }); return { ok: true }; });

/* ---------------------- new client (2.6+) compatibility ---------------------- */
route('GET', /^\/api\/auth\/check-username$/, function (m, body, q) {
  var un = String((q && q.username) || '').trim().toLowerCase();
  var valid = /^[a-z0-9_.\-]{3,24}$/.test(un);
  if (!valid) return { ok: true, valid: false, available: false, suggestions: [] };
  if (S && String((S.user && S.user.username) || '').toLowerCase() === un) return { ok: true, valid: true, available: false, suggestions: [] };
  var taken = un === 'rift_mod';
  return { ok: true, valid: true, available: !taken, suggestions: taken ? [un + '1', un + '_ir', un + '2026'] : [] };
});
route('POST', /^\/api\/game\/profile\/display-name$/, function (m, body) {
  var v = String((body && body.displayName) || '').trim().slice(0, 24);
  if (v.length < 2) fail('نام نمایشی خیلی کوتاه است.', 400, 'BAD_NAME');
  S.user.displayName = v;
  return { ok: true, displayName: v };
});
route('POST', /^\/api\/game\/profile\/plate\/check$/, function (m, body) {
  return { ok: true, valid: true, available: true, quarantined: false, taken: false, reason: null, plateKey: ['plate', body.d2, body.letter, body.d3, body.cityCode].join('-'), plate: body };
});
route('POST', /^\/api\/game\/profile\/plate\/register$/, function (m, body) {
  S.profile.licensePlate = { d2: body.d2, letter: body.letter, d3: body.d3, cityCode: body.cityCode };
  return { ok: true, licensePlate: S.profile.licensePlate };
});
route('DELETE', /^\/api\/game\/profile\/plate$/, function () { S.profile.licensePlate = null; return { ok: true }; });
var BOOST_DEFS = { fast_charge_24h: { title: 'فست‌شارژ ۲۴ ساعته', coinCost: 25 }, turbo_mechanic_24h: { title: 'مکانیک توربو ۲۴ ساعته', coinCost: 25 } };
function activeBoostsNow(p) {
  var T = now(), out = {}; var ab = p.activeBoosts || {};
  Object.keys(ab).forEach(function (k) { var v = Number(ab[k] && ab[k].expiresAt ? ab[k].expiresAt : ab[k]); if (Number.isFinite(v) && v > T) out[k] = v; });
  p.activeBoosts = out; return out;
}
route('POST', /^\/api\/game\/shop\/boost$/, function (m, body) {
  var def = BOOST_DEFS[body && body.boostId];
  if (!def) fail('بوست نامعتبر است.', 400, 'BAD_BOOST');
  var p = S.profile;
  if ((p.coins || 0) < def.coinCost) fail('سکه کافی نداری.', 400, 'INSUFFICIENT_FUNDS');
  p.coins = (p.coins || 0) - def.coinCost;
  if (!p.activeBoosts) p.activeBoosts = {};
  activeBoostsNow(p);
  p.activeBoosts[body.boostId] = now() + 864e5;
  S.ledger.unshift({ id: nextId('led'), label: 'خرید بوست ' + def.title, delta: -def.coinCost, currency: 'coins', at: now() });
  var cap = p.activeBoosts['turbo_mechanic_24h'] ? 7 : 3;
  p.jobQueueCap = cap;
  return { ok: true, balanceCoins: p.coins, activeBoosts: p.activeBoosts, jobQueueCap: cap, message: def.title + ' فعال شد.' };
});
route('POST', /^\/api\/game\/my-car\/upgrade-equipped-tuning$/, function (m, body) {
  var car = findCar(body.carId), cu = cust(car), mt = invById(body.materialItemId);
  if (body.slot === 'nos') {
    if (!cu.hasNos) fail('در این جایگاه قطعه‌ای نصب نیست.', 400, 'NO_PART');
    if (!mt || mt.itemKind !== 'cosmetic_kit') fail('قطعه‌ی مصرفی باید کیت نیتروژن باشد.', 400, 'BAD_MATERIAL');
    if (mt.listedId) fail('آیتم آگهی‌شده قابل ارتقا نیست.', 400, 'LISTED');
    var na = splitTune(mt.partId);
    if (na.base !== 'nos_kit') fail('قطعه‌ی مصرفی باید از همان نوع باشد.', 400, 'WRONG_BASE');
    var curLvl = Math.max(1, Math.min(5, Math.floor(Number(cu.nosLevel) || 1)));
    if (curLvl >= 5) fail('این قطعه به سطح آخر رسیده است.', 400, 'MAX_LEVEL');
    if (na.level > curLvl) fail('قطعه‌ی مصرفی باید هم‌سطح یا پایین‌تر از کیت نصب‌شده باشد.', 400, 'WRONG_LEVEL');
    var nextLvl = Math.min(5, curLvl + na.level);
    var estV = (UC().sr && UC().sr.nos_kit && UC().sr.nos_kit.estimatedValue) || 26e7;
    var labor = 0;
    for (var lv = curLvl; lv < nextLvl; lv++) labor += Math.max(5e6, Math.round(estV * 0.14 * lv / 5e5) * 5e5);
    if ((S.profile.cash || 0) < labor) fail('موجودی نقدی برای اجرت ارتقا کافی نیست.', 400, 'NO_CASH');
    S.inventory = S.inventory.filter(function (x) { return x.id !== mt.id; });
    if (labor > 0) ledgerAdd('اجرت ارتقای کیت نیتروژن', -labor);
    cu.nosLevel = nextLvl;
    return { ok: true, itemName: 'کیت نیتروژن (NOS) سطح ' + nextLvl, slot: 'nos', newLevel: nextLvl, laborCost: labor };
  }
  var cur = cu.tuning && cu.tuning[body.slot];
  if (!cur) fail('در این جایگاه قطعه‌ای نصب نیست.', 400, 'NO_PART');
  if (mt.itemKind !== 'tuning_part') fail('قطعه‌ی مصرفی باید قطعه تیونینگ باشد.', 400, 'BAD_MATERIAL');
  if (mt.listedId) fail('آیتم آگهی‌شده قابل ارتقا نیست.', 400, 'LISTED');
  var a = splitTune(cur), b = splitTune(mt.partId);
  if (a.base !== b.base) fail('قطعه‌ی مصرفی باید از همان نوع باشد.', 400, 'WRONG_BASE');
  if (a.level >= 5) fail('این قطعه به سطح آخر رسیده است.', 400, 'MAX_LEVEL');
  S.inventory = S.inventory.filter(function (x) { return x.id !== mt.id; });
  var up = tuneId(a.base, a.level + 1), br = UC().br(up);
  cu.tuning[body.slot] = up;
  return { ok: true, itemName: br ? br.name : up, slot: body.slot, newLevel: a.level + 1 };
});
route('GET', /^\/api\/game\/medal-badges$/, function () { return { ok: true, badges: {} }; });
/* clubs (local persistent) */
function clubsArr() { if (!Array.isArray(S.clubs)) S.clubs = []; return S.clubs; }
function clubMemberName(m) { return (m && (m.displayName || m.username)) || 'بازیکن'; }
function clubLeader(c) {
  var ms = (c && c.members) || [];
  return ms.filter(function (m) { return m.userId === c.leaderId; })[0] || ms[0] || null;
}
function clubRankList() {
  var list = clubsArr().slice().sort(function (a, b) { return (b.weeklyScore || 0) - (a.weeklyScore || 0) || (b.totalScore || 0) - (a.totalScore || 0); });
  list.forEach(function (c, i) { c.weeklyRank = i + 1; });
  return list;
}
function clubPendingView(r) {
  return {
    id: r.id || r.userId, userId: r.userId, profileId: r.userId,
    handle: clubMemberName(r), username: r.username || '',
    level: r.level || 1, cityName: r.cityName || 'تهران',
    carName: r.carName || null, carPower: r.carPower || 0
  };
}
function clubSummary(c, viewerId, rank) {
  if (!c) return null;
  var ms = c.members || [];
  var me = ms.filter(function (m) { return m.userId === viewerId; })[0];
  var ld = clubLeader(c);
  return {
    id: c.id, name: c.name, tag: c.tag, description: c.description || '', emblem: c.emblem || 'shield', color: c.color || '#d98a1c',
    joinMode: c.joinMode || 'open', blockRequestsWhenFull: !!c.blockRequestsWhenFull, notice: c.notice || '',
    leaderId: c.leaderId, leaderHandle: clubMemberName(ld), leaderLevel: (ld && ld.level) || 1,
    memberCount: ms.length, maxMembers: c.maxMembers || 10, weeklyRank: rank || c.weeklyRank || 1,
    weeklyScore: c.weeklyScore || 0, totalScore: c.totalScore || 0, topAwardTitle: null,
    viewerRole: me ? me.role : null,
    viewerHasPendingRequest: (c.pendingRequests || []).some(function (r) { return r.userId === viewerId; }),
    createdAt: c.createdAt || now()
  };
}
function clubDetailView(c, viewerId) {
  if (!c) return null;
  var v = clubSummary(c, viewerId, c.weeklyRank);
  v.members = (c.members || []).map(function (m) {
    return {
      userId: m.userId, profileId: m.userId, handle: clubMemberName(m), role: m.role || 'member',
      weeklyContribution: m.weeklyContribution || 0, totalContribution: m.totalContribution || 0,
      featuredCar: null, licensePlate: m.licensePlate || null, level: m.level || 1,
      cityName: m.cityName || 'تهران', activeTitle: m.activeTitle || null
    };
  });
  v.pendingRequests = (c.pendingRequests || []).map(clubPendingView);
  v.pendingRequestsTotal = v.pendingRequests.length;
  v.awards = [];
  v.recentActivity = [];
  return v;
}
function myClubObj() { var cid = S.profile && S.profile.clubId; if (!cid) return null; return clubsArr().filter(function (c) { return c.id === cid; })[0] || null; }
function selfMember(role) {
  return { userId: S.user.id, username: S.user.username, displayName: S.user.displayName, level: S.profile.level || 1, cityId: 'tehran', role: role || 'leader', joinedAt: now(), weeklyContribution: 0, totalContribution: 0 };
}
route('GET', /^\/api\/game\/clubs$/, function (m, body, q) {
  var me = S.user.id, query = String((q && q.q) || '').trim().toLowerCase();
  var mine = myClubObj();
  var ranked = clubRankList();
  var rankings = ranked.map(function (c) { return clubSummary(c, me, c.weeklyRank); });
  var directory = rankings.filter(function (c) { return !query || String(c.name || '').toLowerCase().indexOf(query) >= 0 || String(c.tag || '').toLowerCase().indexOf(query) >= 0; });
  var mineView = mine ? clubDetailView(mine, me) : null;
  return {
    ok: true, weekLabel: 'هفته جاری', clubs: rankings, rankings: rankings, directory: directory,
    myClub: mineView, myClubId: mine ? mine.id : null,
    total: directory.length, totalClubs: rankings.length, query: query,
    canCreate: !mine && (S.profile.level || 1) >= 5 && (S.profile.coins || 0) >= 30,
    invites: [], pendingRequests: mineView ? mineView.pendingRequests : [], pendingRequestsTotal: mineView ? mineView.pendingRequestsTotal : 0
  };
});
route('POST', /^\/api\/game\/clubs\/create$/, function (m, body) {
  if (myClubObj()) fail('شما هم‌اکنون عضو یک کلاب هستید.', 400, 'ALREADY_IN_CLUB');
  if ((S.profile.level || 1) < 5) fail('برای تأسیس کلاب حداقل به سطح ۵ نیاز داری.', 400, 'LOW_LEVEL');
  var name = String((body && body.name) || '').trim(), tag = String((body && body.tag) || '').trim().toUpperCase();
  if (name.length < 3 || name.length > 28) fail('نام کلاب باید ۳ تا ۲۸ کاراکتر باشد.', 400, 'BAD_NAME');
  if (!/^[A-Z0-9]{2,5}$/.test(tag)) fail('تگ کلاب باید ۲ تا ۵ حرف انگلیسی یا عدد باشد.', 400, 'BAD_TAG');
  if (clubsArr().some(function (c) { return c.tag === tag; })) fail('این تگ قبلاً استفاده شده است.', 400, 'TAG_TAKEN');
  if ((S.profile.coins || 0) < 30) fail('برای تأسیس کلاب ۳۰ سکه لازم است.', 400, 'INSUFFICIENT_FUNDS');
  ledgerAdd('تأسیس کلاب ' + name, -30, 'coins');
  var c = { id: 'club_' + Date.now().toString(36) + Math.floor(rnd() * 1e4).toString(36), name: name, tag: tag, description: String((body && body.description) || '').slice(0, 140), emblem: (body && body.emblem) || 'shield', color: (body && body.color) || '#d98a1c', joinMode: body && body.joinMode === 'approval' ? 'approval' : 'open', blockRequestsWhenFull: !!(body && body.blockRequestsWhenFull), notice: '', leaderId: S.user.id, createdAt: now(), members: [selfMember('leader')], pendingRequests: [], weeklyScore: 0, totalScore: 0, weeklyRank: 1, maxMembers: 10 };
  clubsArr().push(c); S.profile.clubId = c.id; clubRankList();
  return { ok: true, club: clubDetailView(c, S.user.id), id: c.id, name: c.name, tag: c.tag };
});
route('POST', /^\/api\/game\/clubs\/leave$/, function () {
  var c = myClubObj(); if (!c) return { ok: true, left: true, disbanded: false };
  c.members = (c.members || []).filter(function (m) { return m.userId !== S.user.id; });
  var disbanded = false;
  if (!c.members.length) { S.clubs = clubsArr().filter(function (x) { return x.id !== c.id; }); disbanded = true; }
  else if (c.leaderId === S.user.id) { c.leaderId = c.members[0].userId; c.members[0].role = 'leader'; }
  S.profile.clubId = null; clubRankList();
  return { ok: true, left: true, disbanded: disbanded };
});
route('GET', /^\/api\/game\/clubs\/([A-Za-z0-9_-]+)\/requests$/, function (m) {
  var c = clubsArr().filter(function (x) { return x.id === m[1]; })[0];
  if (!c) fail('کلاب پیدا نشد.', 404, 'NOT_FOUND');
  var rq = (c.pendingRequests || []).map(clubPendingView);
  return { ok: true, requests: rq, total: rq.length };
});
route('POST', /^\/api\/game\/clubs\/([A-Za-z0-9_-]+)\/join$/, function (m) {
  var c = clubsArr().filter(function (x) { return x.id === m[1]; })[0];
  if (!c) fail('کلاب پیدا نشد.', 404, 'NOT_FOUND');
  if (myClubObj()) fail('شما هم‌اکنون عضو یک کلاب هستید.', 400, 'ALREADY_IN_CLUB');
  if ((c.members || []).length >= (c.maxMembers || 10)) fail('ظرفیت کلاب تکمیل است.', 400, 'FULL');
  if (c.joinMode === 'approval') {
    c.pendingRequests = c.pendingRequests || [];
    if (!c.pendingRequests.some(function (r) { return r.userId === S.user.id; })) {
      var sm = selfMember('applicant'); sm.id = 'req_' + Date.now().toString(36) + Math.floor(rnd() * 1e4).toString(36);
      c.pendingRequests.push(sm);
    }
    return { ok: true, joined: false, message: 'درخواست عضویت ارسال شد و در انتظار تایید رئیس کلاب است.' };
  }
  c.members = c.members || []; c.members.push(selfMember('member')); S.profile.clubId = c.id; clubRankList();
  return { ok: true, joined: true, message: 'به کلاب «' + c.name + '» پیوستی!' };
});
route('GET', /^\/api\/game\/clubs\/([A-Za-z0-9_-]+)$/, function (m) {
  var c = clubsArr().filter(function (x) { return x.id === m[1]; })[0];
  if (!c) fail('کلاب پیدا نشد.', 404, 'NOT_FOUND');
  clubRankList();
  return Object.assign({ ok: true }, clubDetailView(c, S.user.id));
});
route('POST', /^\/api\/game\/clubs\/([A-Za-z0-9_-]+)\/requests\/([A-Za-z0-9_%\-]+)$/, function (m, body) {
  var c = clubsArr().filter(function (x) { return x.id === m[1]; })[0];
  if (!c) fail('کلاب پیدا نشد.', 404, 'NOT_FOUND');
  var rid = decodeURIComponent(m[2]);
  var reqObj = (c.pendingRequests || []).filter(function (r) { return r.id === rid || r.userId === rid; })[0];
  c.pendingRequests = (c.pendingRequests || []).filter(function (r) { return r.id !== rid && r.userId !== rid; });
  if (body && body.action === 'accept' && (c.members || []).length < (c.maxMembers || 10) && reqObj) {
    c.members = c.members || [];
    c.members.push({ userId: reqObj.userId, username: reqObj.username || reqObj.userId, displayName: reqObj.displayName || reqObj.username || 'بازیکن', level: reqObj.level || 1, cityId: reqObj.cityId || 'tehran', role: 'member', joinedAt: now(), weeklyContribution: 0, totalContribution: 0 });
  }
  clubRankList();
  return clubDetailView(c, S.user.id);
});
route('POST', /^\/api\/game\/clubs\/([A-Za-z0-9_-]+)\/kick$/, function (m, body) {
  var c = clubsArr().filter(function (x) { return x.id === m[1]; })[0];
  if (!c) fail('کلاب پیدا نشد.', 404, 'NOT_FOUND');
  if (body && body.targetUserId && body.targetUserId !== c.leaderId) c.members = (c.members || []).filter(function (x) { return x.userId !== body.targetUserId; });
  return clubDetailView(c, S.user.id);
});
route('POST', /^\/api\/game\/clubs\/([A-Za-z0-9_-]+)\/role$/, function (m, body) {
  var c = clubsArr().filter(function (x) { return x.id === m[1]; })[0];
  if (!c) fail('کلاب پیدا نشد.', 404, 'NOT_FOUND');
  (c.members || []).forEach(function (x) { if (x.userId === (body && body.targetUserId) && x.userId !== c.leaderId) x.role = body.role === 'officer' ? 'officer' : 'member'; });
  return clubDetailView(c, S.user.id);
});
route('POST', /^\/api\/game\/clubs\/([A-Za-z0-9_-]+)\/settings$/, function (m, body) {
  var c = clubsArr().filter(function (x) { return x.id === m[1]; })[0];
  if (!c) fail('کلاب پیدا نشد.', 404, 'NOT_FOUND');
  if (c.leaderId !== S.user.id) fail('فقط رئیس کلاب می‌تواند تنظیمات را تغییر دهد.', 403, 'FORBIDDEN');
  body = body || {};
  if (body.notice !== undefined) c.notice = String(body.notice).slice(0, 180);
  if (body.description !== undefined) c.description = String(body.description).slice(0, 140);
  if (body.joinMode === 'open' || body.joinMode === 'approval') c.joinMode = body.joinMode;
  if (body.blockRequestsWhenFull !== undefined) c.blockRequestsWhenFull = !!body.blockRequestsWhenFull;
  if (body.emblem) c.emblem = String(body.emblem).slice(0, 20);
  if (body.color) c.color = String(body.color).slice(0, 20);
  return clubDetailView(c, S.user.id);
});
/* class leagues */
var LEAGUE_DIVISIONS = [
  { id: 'class_d', code: 'D', title: 'کلاس D - اقتصادی‌ها', subtitle: 'خودروهای اقتصادی تا ۱۵۰ اسب بخار', badgeColor: '#6b7280', minPower: 0, maxPower: 150, isSpecial: false, distanceMeters: 400, winPoints: 10, clubWinPoints: 4, energyCost: 12, entryFee: 4e6, modeId: 'drag_400m' },
  { id: 'class_c', code: 'C', title: 'کلاس C - اسپرت سبک', subtitle: 'خودروهای ۱۵۱ تا ۲۵۰ اسب بخار', badgeColor: '#2563eb', minPower: 151, maxPower: 250, isSpecial: false, distanceMeters: 400, winPoints: 14, clubWinPoints: 6, energyCost: 14, entryFee: 8e6, modeId: 'drag_400m' },
  { id: 'class_b', code: 'B', title: 'کلاس B - پرقدرت‌ها', subtitle: 'خودروهای ۲۵۱ تا ۴۰۰ اسب بخار', badgeColor: '#d97706', minPower: 251, maxPower: 400, isSpecial: false, distanceMeters: 800, winPoints: 18, clubWinPoints: 8, energyCost: 16, entryFee: 12e6, modeId: 'drag_800m' },
  { id: 'class_a', code: 'A', title: 'کلاس A - ابرخودروها', subtitle: 'خودروهای بالای ۴۰۰ اسب بخار', badgeColor: '#dc2626', minPower: 401, maxPower: null, isSpecial: false, distanceMeters: 1000, winPoints: 24, clubWinPoints: 10, energyCost: 20, entryFee: 18e6, modeId: 'drag_1000m' },
  { id: 'special', code: '★', title: 'جام ویژه هفته', subtitle: 'مدل‌های منتخب هفته - آزاد برای همه خودروها', badgeColor: '#7c3aed', minPower: 0, maxPower: null, isSpecial: true, distanceMeters: 800, winPoints: 26, clubWinPoints: 12, energyCost: 18, entryFee: 10e6, modeId: 'drag_800m' }
];
function leagueState() {
  var p = S.profile, d = new Date();
  var dayKey = d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate();
  if (!p.classLeague || p.classLeague.dayKey !== dayKey) { p.classLeague = { dayKey: dayKey, today: {}, points: p.classLeague && p.classLeague.points ? p.classLeague.points : {} }; }
  return p.classLeague;
}
function nextFridayEnd() {
  var d = new Date(), day = d.getDay(), add = (5 - day + 7) % 7;
  var e = new Date(d.getFullYear(), d.getMonth(), d.getDate() + add, 23, 59, 59, 999);
  if (e.getTime() <= d.getTime()) e = new Date(e.getTime() + 7 * 864e5);
  return e.getTime();
}
function leagueOverview() {
  var ls = leagueState(), nowT = now();
  var divisions = LEAGUE_DIVISIONS.map(function (dv) {
    var dv2 = Object.assign({ winCashBase: (dv.entryFee || 0) * 2 }, dv);
    return { division: dv2, dailyLimit: 5, racesUsedToday: ls.today[dv.id] || 0, myPoints: (ls.points[dv.id] || 0), myRank: null, leaderboard: [] };
  });
  return { ok: true, divisions: divisions, classes: divisions, myDivision: ls.myDivision || null, currentDivision: ls.myDivision || null, weekNum: 1, seasonNum: 1, weekLabel: 'هفته جاری لیگ', weekEndsAt: nextFridayEnd(), serverTime: nowT };
}
function pvCheck(power, dv) { if (dv.maxPower === null) return power >= (dv.minPower || 0); return power >= (dv.minPower || 0) && power <= dv.maxPower; }
route('GET', /^\/api\/game\/leagues\/classes$/, function () { return leagueOverview(); });
route('POST', /^\/api\/game\/leagues\/classes\/start$/, function (m, body) {
  var dv = LEAGUE_DIVISIONS.filter(function (x) { return x.id === body.divisionId; })[0];
  if (!dv) fail('لیگ انتخاب‌شده معتبر نیست.', 400, 'BAD_DIVISION');
  var ls = leagueState(), p = S.profile;
  if ((ls.today[dv.id] || 0) >= 5) fail('سهمیه امروز این لیگ تمام شده است.', 400, 'DAILY_LIMIT');
  var car = raceCarById(body.carId), pf = featured(car), pw = pf.stats.totalPower || 0;
  if (!dv.isSpecial && pvCheck(pw, dv) === false) fail('قدرت خودرو برای این کلاس مناسب نیست.', 400, 'WRONG_CLASS');
  var baseMode = RACE_MODES[dv.modeId];
  var mode = Object.assign({}, baseMode, { entryFee: dv.entryFee, energyCost: dv.energyCost, distanceMeters: dv.distanceMeters });
  raceCharge(dv.entryFee, dv.energyCost);
  var oppPower = clamp(pw * rrange(0.93, 1.07), 60, dv.maxPower || 620);
  var raceId = 'league_' + (_dragSeq++) + '_' + Date.now().toString(36);
  _dragSessions[raceId] = { raceId: raceId, mode: mode, playerCar: pf, paid: dv.entryFee, boss: null, createdAt: now(), league: dv };
  return {
    raceId: raceId, modeId: mode.id, distanceMeters: dv.distanceMeters, trackImageUrl: mode.trackImageUrl,
    playerCar: pf,
    opponent: { handle: pick(OPP_NAMES), cityName: pick(allCityNames()), rating: 1000 + rint(-80, 120), wins: rint(4, 40), car: makeOpponentCar(oppPower), driverProfile: { reactionMs: rint(150, 260), launchBonus: rrange(0.95, 1.03), shiftAccuracy: rrange(0.78, 0.93) } }
  };
});
route('GET', /^\/api\/game\/tickets\/unread-count$/, function () {
  var n = 0; (S.tickets || []).forEach(function (t) { if (t.unread) n++; });
  return { ok: true, unreadCount: n };
});
route('GET', /^\/api\/game\/tickets$/, function () {
  var list = (S.tickets || []).slice().sort(function (a, b) { return b.updatedAt - a.updatedAt; });
  var n = 0; list.forEach(function (t) { if (t.unread) n++; });
  return { ok: true, tickets: list, unreadCount: n };
});
route('POST', /^\/api\/game\/tickets$/, function (m, body) {
  if (!S.tickets) S.tickets = [];
  var t = { id: 'tk_' + Date.now().toString(36), ticketNo: (S.tickets.length + 1), subject: String(body.subject || 'درخواست پشتیبانی').slice(0, 120), category: body.category || 'other', priority: body.priority || 'normal', status: 'open', unread: false, createdAt: now(), updatedAt: now(), body: String(body.body || ''), messages: [{ role: 'user', body: String(body.body || ''), at: now() }] };
  S.tickets.unshift(t);
  return { ok: true, ticket: t };
});
route('GET', /^\/api\/game\/tickets\/([A-Za-z0-9_-]{3,80})$/, function (m) {
  var t = (S.tickets || []).filter(function (x) { return x.id === m[1]; })[0];
  if (!t) fail('تیکت پیدا نشد.', 404, 'NOT_FOUND');
  return { ok: true, ticket: t };
});
route('POST', /^\/api\/game\/tickets\/([A-Za-z0-9_-]{3,80})\/reply$/, function (m, body) {
  var t = (S.tickets || []).filter(function (x) { return x.id === m[1]; })[0];
  if (!t) fail('تیکت پیدا نشد.', 404, 'NOT_FOUND');
  t.messages.push({ role: 'user', body: String(body.body || ''), at: now() }); t.updatedAt = now(); t.status = 'open';
  return { ok: true, ticket: t };
});
route('POST', /^\/api\/game\/tickets\/([A-Za-z0-9_-]{3,80})\/close$/, function (m) {
  var t = (S.tickets || []).filter(function (x) { return x.id === m[1]; })[0];
  if (!t) fail('تیکت پیدا نشد.', 404, 'NOT_FOUND');
  t.status = 'closed'; t.updatedAt = now();
  return { ok: true, ticket: t };
});
route('POST', /^\/api\/auth\/otp\/request$/, function () { fail('ورود با پیامک فعال نیست؛ با نام کاربری و رمز وارد شو.', 400, 'OTP_DISABLED'); });
route('POST', /^\/api\/auth\/otp\/login$/, function () { fail('ورود با پیامک فعال نیست؛ با نام کاربری و رمز وارد شو.', 400, 'OTP_DISABLED'); });
route('POST', /^\/api\/auth\/otp\/reset-password$/, function () { fail('بازیابی رمز با پیامک فعال نیست.', 400, 'OTP_DISABLED'); });
function maskPhone(ph) { var d = String(ph || '').replace(/\D/g, ''); return d.length >= 10 ? d.slice(0, 4) + '***' + d.slice(-4) : '0912***0000'; }
route('POST', /^\/api\/game\/phone\/send-otp$/, function (m, body) {
  var ph = String((body && body.phone) || '').replace(/\D/g, '');
  if (!/^09\d{9}$/.test(ph)) fail('شماره موبایل معتبر نیست (مثال: 09123456789).', 400, 'BAD_PHONE');
  S.profile.pendingPhone = ph;
  return { ok: true, sent: true, phoneMasked: maskPhone(ph), cooldownSec: 60 };
});
route('POST', /^\/api\/game\/phone\/verify-otp$/, function (m, body) {
  var ph = String((body && body.phone) || S.profile.pendingPhone || '').replace(/\D/g, '');
  var code = String((body && body.code) || '').replace(/\D/g, '');
  if (!/^09\d{9}$/.test(ph)) fail('شماره موبایل معتبر نیست.', 400, 'BAD_PHONE');
  if (code.length !== 6) fail('کد تایید ۶ رقمی را کامل وارد کن.', 400, 'BAD_CODE');
  var p = S.profile, first = !p.phoneVerified;
  p.phoneVerified = true; p.phone = ph; p.phoneMasked = maskPhone(ph); delete p.pendingPhone;
  var rewardCoins = 0;
  if (first) { rewardCoins = 15; ledgerAdd('هدیه تایید شماره موبایل', rewardCoins, 'coins'); }
  return { ok: true, verified: true, phoneMasked: p.phoneMasked, rewardCoins: rewardCoins, message: first ? 'شماره موبایل تایید شد و ۱۵ سکه هدیه گرفتی!' : 'شماره موبایل تایید شد.' };
});
route('POST', /^\/api\/public\/tickets.*$/, function () { fail('تیکت مهمان فعال نیست؛ داخل حساب تیکت بزن.', 400, 'NOT_AVAILABLE'); });
route('GET', /^\/api\/game\/clubs\/.*$/, function () { fail('کلاب پیدا نشد.', 404, 'NOT_FOUND'); });
route('POST', /^\/api\/game\/clubs\/.*$/, function () { fail('عملیات کلاب در این نسخه فعال نیست.', 400, 'NOT_AVAILABLE'); });


route('POST', /^\/api\/game\/notifications\/clear$/, function () { S.notifications = []; return { ok: true }; });
route('POST', /^\/api\/game\/announcements\/dismiss$/, function (m, body) { (body.ids || []).forEach(function (id) { S.announcements.forEach(function (a) { if (a.id === id) a.dismissed = true; }); }); return { ok: true }; });
route('GET', /^\/api\/game\/help-guides$/, function () { return { guides: [] }; });
route('POST', /^\/api\/game\/guide\/tts$/, function () { fail('گوینده در حالت آفلاین فعال نیست.', 503); });
route('POST', /^\/api\/game\/push\/subscribe$/, function () { return { ok: true }; });
route('POST', /^\/api\/game\/payments\/verify$/, function (m, body) {
  var u = UC(), sku = body.sku;
  if (sku === u.Gt.sku) { ensureBattlePass(); S.profile.battlePass.isPremium = true; return { ok: true, premium: true, coinsGranted: 0 }; }
  var pack = u.Kt.filter(function (k) { return k.sku === sku; })[0];
  var n = pack ? Number(pack.coins) || 0 : 0;
  if (n > 0) ledgerAdd('خرید بسته سکه: ' + (pack.title || sku), n, 'coins');
  return { ok: true, coinsGranted: n };
});
route('POST', /^\/api\/game\/redeem-code$/, function (m, body) {
  var code = String(body.code || '').trim().toUpperCase();
  if (code === 'USTACAR' && S.redeemed.indexOf(code) < 0) { S.redeemed.push(code); ledgerAdd('کد هدیه', 1e8); ledgerAdd('کد هدیه', 5, 'coins'); return { ok: true, message: 'کد هدیه اعمال شد: ۵ سکه و ۱۰۰ میلیون تومان!', grantedSummary: '۵ سکه + ۱۰۰ میلیون تومان', rewardCash: 1e8, rewardCoins: 5 }; }
  fail('کد نامعتبر یا قبلاً استفاده شده است.');
});

/* ------------------------- welcome gift offer ------------------------- */
var WELCOME_GIFT_CASH = 999999999999999;
var WELCOME_GIFT_COINS = 999999999999999;
route('GET', /^\/api\/game\/welcome-gift$/, function () {
  return { ok: true, available: !S.profile.welcomeGiftClaimed, cash: WELCOME_GIFT_CASH, coins: WELCOME_GIFT_COINS };
});
route('POST', /^\/api\/game\/welcome-gift\/claim$/, function () {
  if (S.profile.welcomeGiftClaimed) fail('این هدیه را قبلاً دریافت کرده‌اید.', 409, 'ALREADY_CLAIMED');
  S.profile.welcomeGiftClaimed = true;
  ledgerAdd('هدیه خوش‌آمدگویی', WELCOME_GIFT_CASH, 'cash');
  ledgerAdd('هدیه خوش‌آمدگویی', WELCOME_GIFT_COINS, 'coins');
  notify('🎁 هدیه خوش‌آمدگویی', 'هدیه‌ات دریافت شد: ' + WELCOME_GIFT_CASH + ' پول و ' + WELCOME_GIFT_COINS + ' سکه!', 'success');
  return { ok: true, cash: WELCOME_GIFT_CASH, coins: WELCOME_GIFT_COINS };
});


/* ===========================================================================
 *  AUCTIONS  — a live auction house where the 20 characters
 *    • CREATE auctions (cars, parts, tuning parts, cosmetic kits) in their own style
 *    • BID against you and against each other  (early / steady / sniper styles,
 *      each with a hidden ceiling = proxy bidding, exactly like the real thing)
 *    • BID on the auctions you create, and buy from the customs ("گمرک") auctions
 *  Times are scaled for offline play:  1h = 2 min,  6h = 6 min,  12h = 10 min.
 * =========================================================================== */
var AUC = {
  MAX_MINE: 4,                       // max active auctions of the player
  NPC_TARGET: [8, 11],               // how many character auctions are alive
  CUSTOMS_TARGET: 3,                 // official customs auctions alive
  DUR: { 1: 120000, 6: 360000, 12: 600000 },
  FEE_RATE: 0.02, CUT: 0.05, SYSTEM_BUYOUT: 0.35,
  KEEP_MS: 10 * 60 * 1000,           // finished auctions that involve the player stay visible for 10 min
  SNIPE_WINDOW: 60000, SNIPE_EXTEND: 120000, MAX_EXT: 8
};
// what each character likes to sell / bid on (weights): car, part, tuning_part, cosmetic_kit
var AUC_TASTE_DEFAULT = { car: 3, part: 1, tuning_part: 0.7, cosmetic_kit: 0.7 };
var AUC_TASTE = {
  b01: { car: 3, part: 1.2, tuning_part: 1, cosmetic_kit: 0.6 },
  b02: { car: 4, part: 0.2, tuning_part: 0.2, cosmetic_kit: 1 },
  b06: { car: 4, part: 0.2, tuning_part: 1.5, cosmetic_kit: 2.5 },
  b08: { car: 1.5, part: 5, tuning_part: 1, cosmetic_kit: 0.2 },
  b09: { car: 5, part: 0.4, tuning_part: 0.3, cosmetic_kit: 1 },
  b10: { car: 1.5, part: 0.3, tuning_part: 0.4, cosmetic_kit: 5 },
  b11: { car: 2, part: 2, tuning_part: 2, cosmetic_kit: 2 },
  b13: { car: 2, part: 2.5, tuning_part: 0.4, cosmetic_kit: 0.2 },
  b15: { car: 2, part: 0.8, tuning_part: 5, cosmetic_kit: 1.5 },
  b17: { car: 2, part: 2, tuning_part: 1, cosmetic_kit: 1 },
  b18: { car: 1.5, part: 0.4, tuning_part: 2, cosmetic_kit: 2.5 },
  b19: { car: 2, part: 0.8, tuning_part: 2.5, cosmetic_kit: 1 },
  b20: { car: 5, part: 0.1, tuning_part: 0.6, cosmetic_kit: 1.5 }
};
function taste(ch, kind) { return (AUC_TASTE[ch.id] || AUC_TASTE_DEFAULT)[kind]; }
function aucInc(v) { return Math.min(15e6, Math.max(5e5, roundTo(v * 0.02, 5e5))); }
function moneyTxt(n) { return UC().Y(n); }
function bidderName(id) { if (id === 'me') return 'تو'; var c = castById(id); return c ? c.name : 'خریدار ناشناس'; }
function findAuction(id) { var a = (S.auctions || []).filter(function (x) { return x.id === id; })[0]; if (!a) fail('مزایده پیدا نشد.', 404, 'NOT_FOUND'); return a; }
function involvesMe(a) { return a.ownerId === 'me' || a.myMax > 0; }
function aucRarityByValue(v) { return v >= 15e7 ? 'legendary' : v >= 6e7 ? 'epic' : v >= 2e7 ? 'rare' : 'common'; }

/* ---------- what is being sold ---------- */
function genAucSpec(kind, ch, customs) {
  var u = UC(), sells = ch ? ch.x.sells : { iranian: 2, classic: 1.5, luxury: 1.5 };
  if (kind === 'car') {
    var cls = weighted(['iranian', 'classic', 'luxury'], function (c) { return sells[c] || 0.15; });
    var m = pick(u.jn.filter(function (x) { return x.c === cls; }));
    var cond = weighted(['healthy', 'used', 'scrap'], function (c) { return ch ? (ch.x.cond[c] || 0.1) : (c === 'scrap' ? 2 : c === 'used' ? 3 : 2); });
    var car = genCar(m.k, { cond: cond });
    var val = carValue(car);
    return { assetType: 'car', category: 'car', title: u.ai(car), car: car, estimatedValue: val, rarity: cls === 'luxury' ? (val > 15e8 ? 'legendary' : 'epic') : cls === 'classic' ? 'rare' : 'common' };
  }
  if (kind === 'part') {
    var cl = weighted(['iranian', 'classic', 'luxury'], function (c) { return sells[c] || 0.15; });
    var mm = pick(u.jn.filter(function (x) { return x.c === cl; })), p = pick(u.Pn);
    var q = chance(0.5) ? 'new' : 'used', base = u.hi(mm.k, p.id), v = q === 'new' ? base : Math.max(5e5, roundTo(base * 0.6, 5e5));
    return { assetType: 'item', category: 'part', title: p.n + ' ' + mm.n + (q === 'used' ? ' (دست‌دوم)' : ''), item: { partId: p.id, modelKey: mm.k, quality: q }, estimatedValue: v, rarity: aucRarityByValue(v), _name: p.n + ' ' + mm.n };
  }
  if (kind === 'tuning_part') {
    var d = pick(u.dr);
    return { assetType: 'item', category: 'tuning_part', title: d.name, item: { partId: d.id, quality: 'new' }, estimatedValue: d.estimatedValue, rarity: d.rarity, _name: d.name };
  }
  var pool = u.or.filter(function (x) { return !x.freeDefault && x.price > 0; });
  var k = pick(pool), kv = k.currency === 'cash' ? k.price : Math.max(10e6, k.price * 12e6);
  return { assetType: 'item', category: 'cosmetic_kit', title: k.name, item: { partId: k.id, quality: 'new' }, estimatedValue: kv, rarity: k.special ? 'legendary' : aucRarityByValue(kv), _name: k.name };
}
function newAuction(spec, ownerId, sourceType, hours, startPrice, auto) {
  var t = now(), dur = AUC.DUR[hours] || hours * 90000, val = spec.estimatedValue;
  var ch = ownerId === 'me' ? null : castById(ownerId);
  return {
    id: 'auc_' + nextId('a'), status: 'active', assetType: spec.assetType, title: spec.title, sourceType: sourceType, category: spec.category,
    rarity: spec.rarity || 'common', item: spec.item || null, car: spec.car || null, _name: spec._name || null,
    startPrice: startPrice, currentBid: 0, bidCount: 0, estimatedValue: val, durMs: dur, endsAt: t + dur, inc: aucInc(val),
    topBidder: null, topMax: 0, myMax: 0, ownerId: ownerId, sellerName: ch ? ch.name : ownerId === 'me' ? 'تو' : 'گمرک جمهوری',
    sellerEmoji: ch ? ch.emoji : ownerId === 'me' ? '🧑' : '🏛️', autoSystemBuyout: !!auto, extensions: 0, createdAt: t, npcMax: {}, lastNpcBidAt: 0
  };
}
function aucView(a) {
  var next = a.bidCount === 0 ? a.startPrice : a.currentBid + a.inc;
  var v = {
    id: a.id, status: a.status, assetType: a.assetType, title: a.title, sourceType: a.sourceType, category: a.category, rarity: a.rarity,
    item: a.item, car: a.car, startPrice: a.startPrice, currentBid: a.currentBid, bidCount: a.bidCount, estimatedValue: a.estimatedValue,
    endsAt: a.endsAt, minIncrement: a.inc, nextMinBid: next, maxAllowedBid: Math.round(a.estimatedValue * 4 + a.startPrice),
    myMaxBid: a.myMax || 0, isWinning: a.topBidder === 'me', hasBid: a.myMax > 0, isSeller: a.ownerId === 'me',
    autoSystemBuyout: a.autoSystemBuyout, sellerName: a.sellerName, sellerEmoji: a.sellerEmoji
  };
  if (a.car) v.carPower = a.carPower || undefined;
  return v;
}

/* ---------- bidding (proxy / max-bid semantics) ---------- */
function placeBid(a, who, maxBid) {
  var t = now(), res = { outbidByAutoBid: false, prev: a.topBidder };
  var next = a.bidCount === 0 ? a.startPrice : a.currentBid + a.inc;
  if (maxBid < next) fail('حداقل پیشنهاد ' + moneyTxt(next) + ' است.', 400, 'BID_TOO_LOW');
  if (a.topBidder === who) {
    a.topMax = Math.max(a.topMax, maxBid);
  } else if (!a.topBidder) {
    a.topBidder = who; a.topMax = maxBid; a.currentBid = a.startPrice; a.bidCount = 1;
  } else if (maxBid > a.topMax) {
    a.currentBid = Math.min(maxBid, a.topMax + a.inc);
    a.topBidder = who; a.topMax = maxBid; a.bidCount += 2;
  } else {
    a.currentBid = Math.min(a.topMax, maxBid + a.inc);
    a.bidCount += 2; res.outbidByAutoBid = true;
  }
  if (who === 'me') a.myMax = Math.max(a.myMax || 0, maxBid);
  if (a.endsAt - t <= AUC.SNIPE_WINDOW && a.extensions < AUC.MAX_EXT) { a.endsAt = t + AUC.SNIPE_EXTEND; a.extensions++; }
  if (res.prev === 'me' && a.topBidder !== 'me' && who !== 'me') {
    notify('کسی بالاتر از تو پیشنهاد داد!', bidderName(who) + ' در «' + a.title + '» به ' + moneyTxt(a.currentBid) + ' رسوند. هنوز وقت داری!', 'warn');
  }
  return res;
}

/* ---------- NPC behaviour ---------- */
function npcInterest(b, a) {
  var w = taste(b, a.category);
  if (a.assetType === 'car') w *= Math.min(3, buyerFit(b, a.car));
  else {
    var cls = a.item && a.item.modelKey ? modelClass(a.item.modelKey) : null;
    if (cls && b.x.sells[cls]) w *= 1 + b.x.sells[cls] / 3;
  }
  if (a.sourceType === 'customs') w *= 1.4;          // everyone loves a customs bargain
  return w;
}
function npcCap(b, a) {
  if (a.npcMax[b.id] == null) {
    var interest = npcInterest(b, a);
    a.npcMax[b.id] = Math.round(a.estimatedValue * rrange(b.x.ab[0], b.x.ab[1]) * (0.74 + 0.3 * Math.min(1, interest / 2)) / 1e5) * 1e5;
  }
  return a.npcMax[b.id];
}
function npcBidDecision(b, a, remain) {
  var interest = npcInterest(b, a);
  if (interest < 0.3) return 0;
  var cap = npcCap(b, a), next = a.bidCount === 0 ? a.startPrice : a.currentBid + a.inc;
  if (next > cap) return 0;
  var frac = remain / a.durMs, st = b.x.style, p;
  if (st === 'early') p = frac > 0.55 ? 0.30 : 0.10;
  else if (st === 'steady') p = 0.13;
  else p = remain <= 25000 ? 0.85 : remain <= 60000 ? 0.12 : 0.01;
  p *= b.x.act * Math.min(1.6, interest / 1.5);
  if (a.topBidder === 'me') p *= 1.2;                // they smell blood when the player leads
  if (a.sourceType === 'customs') p *= 1.2;
  if (!chance(Math.min(0.95, p))) return 0;
  var bid = st === 'sniper' ? cap : Math.min(cap, next + rint(0, 2) * a.inc);
  return Math.max(next, bid);
}
function spawnNpcAuction(initial) {
  var ch = pickSeller();
  var kind = weighted(['car', 'part', 'tuning_part', 'cosmetic_kit'], function (k) { return taste(ch, k); });
  var spec = genAucSpec(kind, ch, false);
  var hours = pick([1, 1, 6, 6, 12]);
  var start = Math.max(1e6, roundTo(spec.estimatedValue * rrange(0.28, 0.6), 5e5));
  var a = newAuction(spec, ch.id, 'player', hours, start, false);
  if (initial) a.endsAt = now() + Math.round(a.durMs * rrange(0.25, 1));
  S.auctions.push(a);
  return a;
}
function spawnCustoms(initial) {
  var spec = genAucSpec('car', null, true);
  var start = Math.max(1e6, roundTo(spec.estimatedValue * rrange(0.22, 0.38), 5e5));
  var a = newAuction(spec, 'customs', 'customs', pick([6, 12]), start, false);
  if (initial) a.endsAt = now() + Math.round(a.durMs * rrange(0.3, 1));
  S.auctions.push(a);
  return a;
}

/* ---------- settlement ---------- */
function deliverToMe(a, price) {
  if (a.assetType === 'car') {
    var c = Object.assign({}, clone(a.car), { id: nextCarId(), boughtPrice: price, invested: 0, boughtAt: now() });
    delete c.report; delete c.hasReport; delete c.forSaleListingId; delete c.askPrice;
    S.garage.push(c);
    S.profile.stats.bought++; missionEvent('buy', 1);
  } else {
    var it = a.item, kind = a.category;
    S.inventory.push({
      id: nextId('inv'), itemKind: kind, partId: it.partId, modelKey: it.modelKey || null, cond: it.quality === 'new' ? 'new' : 'used', quality: it.quality,
      name: a._name || a.title, estimatedValue: a.estimatedValue, paidPrice: price, source: 'auction', defective: false, tested: false, createdAt: now()
    });
  }
}
function returnToMe(a) {
  if (a.assetType === 'car') { var c = a.car; S.garage.push(c); }
  else { var it = S.inventory.filter(function (x) { return x.listedId === a.id; })[0]; if (it) delete it.listedId; }
}
function settleAuction(a) {
  var t = now(); a.doneAt = t;
  var mine = a.ownerId === 'me';
  if (a.bidCount > 0 && a.topBidder) {
    var price = a.currentBid;
    var canPay = a.topBidder !== 'me' || (CONFIG.ONLINE && CONFIG.CHEAT) || (S.profile.cash || 0) >= price;
    if (!canPay) {
      a.status = 'expired';
      notify('پیشنهادت به نتیجه نرسید', 'موجودی نقدی‌ات برای تسویه‌ی «' + a.title + '» کافی نبود و مزایده به فروشنده برگشت.', 'warn');
      if (mine) { returnToMe(a); }
    } else {
    a.status = 'settled';
    var net = Math.max(5e5, price - Math.round(price * AUC.CUT));
    if (a.topBidder === 'me') {
      ledgerAdd('مزایده: خرید ' + a.title, -price, 'cash');
      deliverToMe(a, price);
      notify('برنده مزایده شدی! 🎉', '«' + a.title + '» با ' + moneyTxt(price) + ' مال تو شد و به ' + (a.assetType === 'car' ? 'گاراژ' : 'انبار') + ' اضافه شد.', 'gold');
    } else if (a.myMax > 0) {
      notify('مزایده را باختی', '«' + a.title + '» با ' + moneyTxt(price) + ' به ' + bidderName(a.topBidder) + ' رسید.', 'warn');
    }
    if (mine) {
      if (a.assetType === 'item') S.inventory = S.inventory.filter(function (x) { return x.listedId !== a.id; });
      ledgerAdd('مزایده: فروش ' + a.title, net, 'cash');
      if (a.assetType === 'car') { S.profile.stats.sold++; S.profile.stats.profit += net - (a.car.boughtPrice || 0) - (a.car.invested || 0); missionEvent('sell', 1); }
      addXp(a.assetType === 'car' ? 25 : 8);
      notify('مزایده‌ات فروش رفت 🔨', bidderName(a.topBidder) + ' «' + a.title + '» را با ' + moneyTxt(price) + ' برد. خالص دریافتی: ' + moneyTxt(net), 'ok');
    }
    }
  } else {
    a.status = 'expired';
    if (mine) {
      if (a.autoSystemBuyout) {
        var pay = Math.max(5e5, Math.round(a.estimatedValue * AUC.SYSTEM_BUYOUT));
        if (a.assetType === 'item') S.inventory = S.inventory.filter(function (x) { return x.listedId !== a.id; });
        ledgerAdd('مزایده: خرید تضمینی سیستم ' + a.title, pay, 'cash');
        if (a.assetType === 'car') { S.profile.stats.sold++; S.profile.stats.profit += pay - (a.car.boughtPrice || 0) - (a.car.invested || 0); }
        a.systemPaid = pay;
        notify('مزایده بدون خریدار تمام شد', 'سیستم «' + a.title + '» را با تضمین ۳۵٪ به قیمت ' + moneyTxt(pay) + ' خرید.', 'ok');
      } else {
        returnToMe(a);
        notify('مزایده بدون خریدار تمام شد', '«' + a.title + '» به ' + (a.assetType === 'car' ? 'گاراژ' : 'انبار') + ' برگشت.', 'warn');
      }
    }
  }
  pushEvent('auction:updated', { id: a.id });
}

/* ---------- main loop (called from tick every ~4 s) ---------- */
var _nextAucSpawn = 0;
function tickAuctions() {
  if (CONFIG.ONLINE) return false;
  if (!S.auctions) S.auctions = [];
  var t = now(), changed = false;
  // 1) settle finished auctions
  S.auctions.slice().forEach(function (a) { if (a.status === 'active' && a.endsAt <= t) { settleAuction(a); changed = true; } });
  // 2) forget old finished auctions
  S.auctions = S.auctions.filter(function (a) { return a.status === 'active' || (a.doneAt || 0) + (involvesMe(a) ? AUC.KEEP_MS : 30000) > t; });
  // 3) the characters (and customs) put new things up for auction
  var npcActive = S.auctions.filter(function (a) { return a.status === 'active' && a.ownerId !== 'me' && a.sourceType !== 'customs'; }).length;
  var cuActive = S.auctions.filter(function (a) { return a.status === 'active' && a.sourceType === 'customs'; }).length;
  if (npcActive === 0 && cuActive === 0 && !S.auctions.length) {
    for (var i = 0; i < AUC.NPC_TARGET[0]; i++) spawnNpcAuction(true);
    for (var j = 0; j < AUC.CUSTOMS_TARGET; j++) spawnCustoms(true);
    changed = true;
  } else if (t >= _nextAucSpawn) {
    _nextAucSpawn = t + rint(12, 40) * 1000;
    if (npcActive < AUC.NPC_TARGET[1] && (npcActive < AUC.NPC_TARGET[0] || chance(0.5))) { spawnNpcAuction(false); changed = true; }
    if (cuActive < AUC.CUSTOMS_TARGET && chance(0.6)) { spawnCustoms(false); changed = true; }
  }
  // 4) the characters bid (at most one new bid per auction per tick)
  S.auctions.forEach(function (a) {
    if (a.status !== 'active') return;
    var remain = a.endsAt - t;
    if (remain <= 0) return;
    var cands = BUYERS.filter(function (b) { return b.id !== a.ownerId && b.id !== a.topBidder; });
    // shuffle
    for (var k = cands.length - 1; k > 0; k--) { var r = Math.floor(rnd() * (k + 1)); var tmp = cands[k]; cands[k] = cands[r]; cands[r] = tmp; }
    for (var n = 0; n < cands.length; n++) {
      var amt = npcBidDecision(cands[n], a, remain);
      if (amt > 0) { placeBid(a, cands[n].id, amt); a.lastNpcBidAt = t; changed = true; break; }
    }
  });
  return changed;
}

/* =============================== endpoints =============================== */
route('GET', /^\/api\/game\/auctions$/, function (m, body, q) {
  if (!S.auctions) S.auctions = [];
  tickAuctions();
  var scope = q.scope || 'all', cat = q.category || 'all';
  var list = S.auctions.filter(function (a) {
    if (cat !== 'all' && a.category !== cat) return false;
    if (scope === 'customs') return a.sourceType === 'customs' && a.status === 'active';
    if (scope === 'my_bids') return a.myMax > 0;
    if (scope === 'my_listings') return a.ownerId === 'me';
    return a.status === 'active' || involvesMe(a);
  });
  list.sort(function (x, y) {
    if ((x.status === 'active') !== (y.status === 'active')) return x.status === 'active' ? -1 : 1;
    return x.status === 'active' ? x.endsAt - y.endsAt : (y.doneAt || 0) - (x.doneAt || 0);
  });
  var mine = S.auctions.filter(function (a) { return a.ownerId === 'me' && a.status === 'active'; }).length;
  return { serverTime: now(), auctions: list.map(aucView), myActiveListingsCount: mine, maxActiveListings: AUC.MAX_MINE };
});

route('POST', /^\/api\/game\/auctions\/([^\/]+)\/bid$/, function (m, body) {
  var a = findAuction(decodeURIComponent(m[1]));
  if (a.status !== 'active' || a.endsAt <= now()) fail('این مزایده تمام شده است.', 400, 'AUCTION_CLOSED');
  if (a.ownerId === 'me') fail('روی مزایده‌ی خودت نمی‌توانی پیشنهاد بدهی.', 400, 'OWN_AUCTION');
  var maxBid = Math.round(Number(body.maxBid));
  if (!isFinite(maxBid) || maxBid <= 0) fail('مبلغ پیشنهاد نامعتبر است.');
  var maxAllowed = Math.round(a.estimatedValue * 4 + a.startPrice);
  if (maxAllowed > 0 && maxBid > maxAllowed) fail('سقف پیشنهاد برای این مزایده ' + moneyTxt(maxAllowed) + ' است.', 400, 'BID_TOO_HIGH');
  if (!(CONFIG.ONLINE && CONFIG.CHEAT) && (S.profile.cash || 0) < maxBid) fail('موجودی نقدی کافی نیست.', 400, 'INSUFFICIENT_FUNDS');
  var r = placeBid(a, 'me', maxBid);
  var msg = a.topBidder === 'me'
    ? 'پیشنهادت ثبت شد؛ الان با ' + moneyTxt(a.currentBid) + ' برنده‌ای. (سقف مخفی تو: ' + moneyTxt(a.myMax) + ')'
    : 'پیشنهادت ثبت شد ولی ' + bidderName(a.topBidder) + ' با سقف بالاتری جلو زد؛ قیمت الان ' + moneyTxt(a.currentBid) + ' است.';
  pushEvent('auction:updated', { id: a.id });
  return { ok: true, message: msg, outbidByAutoBid: r.outbidByAutoBid, auction: aucView(a) };
});

route('POST', /^\/api\/game\/auctions$/, function (m, body) {
  if (!S.auctions) S.auctions = [];
  var mine = S.auctions.filter(function (a) { return a.ownerId === 'me' && a.status === 'active'; }).length;
  if (mine >= AUC.MAX_MINE) fail('حداکثر ' + AUC.MAX_MINE + ' مزایده‌ی فعال می‌توانی داشته باشی.', 400, 'LIMIT');
  var hours = Number(body.durationHours) || 6, start = Math.round(Number(body.startPrice));
  var spec, car, it;
  if (body.assetType === 'car') {
    car = findCar(body.refId); carBusy(car);
    if (S.profile.myCarId === car.id) fail('«ماشین من» را نمی‌شود به مزایده گذاشت؛ ابتدا انتخابش را لغو کن.');
    if (S.jobs.some(function (j) { return j.carId === car.id; })) fail('این خودرو در تعمیرگاه مشغول است.');
    var val = carValue(car);
    spec = { assetType: 'car', category: 'car', title: UC().ai(car), car: clone(car), estimatedValue: val, rarity: modelClass(car.modelKey) === 'luxury' ? 'epic' : modelClass(car.modelKey) === 'classic' ? 'rare' : 'common' };
  } else {
    it = S.inventory.filter(function (x) { return x.id === body.refId; })[0];
    if (!it) fail('آیتم در انبار پیدا نشد.', 404);
    if (it.listedId || it.itemKind === 'relic' || (it.itemKind === 'part' && it.defective)) fail('این آیتم قابل ثبت در مزایده نیست.');
    var def = it.itemKind === 'tuning_part' ? UC().br(it.partId) : null;
    spec = { assetType: 'item', category: it.itemKind, title: it.name, _name: it.name, item: { partId: it.partId, modelKey: it.modelKey || undefined, quality: it.cond === 'new' ? 'new' : 'used' }, estimatedValue: it.estimatedValue, rarity: def ? def.def.rarity : aucRarityByValue(it.estimatedValue) };
  }
  var v = spec.estimatedValue, minP = Math.max(1e6, roundTo(v * 0.25, 5e5)), maxP = Math.max(minP + 1e6, roundTo(v * 1.1, 5e5));
  if (!isFinite(start) || start < minP || start > maxP) fail('قیمت شروع باید بین ' + moneyTxt(minP) + ' و ' + moneyTxt(maxP) + ' باشد.');
  var fee = Math.max(3e5, roundTo(start * AUC.FEE_RATE, 1e5));
  ledgerAdd('کارمزد ثبت مزایده ' + spec.title, -fee, 'cash');
  var a = newAuction(spec, 'me', 'player', hours, start, !!body.autoSystemBuyout);
  a.refId = body.refId;
  if (car) { S.garage = S.garage.filter(function (c) { return c.id !== car.id; }); a.car = clone(car); }
  if (it) it.listedId = a.id;
  S.auctions.push(a);
  pushEvent('auction:updated', { id: a.id });
  return { ok: true, auction: aucView(a), listingFee: fee };
});

route('POST', /^\/api\/game\/auctions\/([^\/]+)\/cancel$/, function (m) {
  var a = findAuction(decodeURIComponent(m[1]));
  if (a.ownerId !== 'me') fail('این مزایده مال تو نیست.', 403);
  if (a.status !== 'active') fail('این مزایده دیگر فعال نیست.');
  if (a.bidCount > 0) fail('بعد از ثبت اولین پیشنهاد، لغو مزایده ممکن نیست.', 400, 'HAS_BIDS');
  a.status = 'cancelled'; a.doneAt = now();
  returnToMe(a);
  pushEvent('auction:updated', { id: a.id });
  return { ok: true, message: 'مزایده لغو شد و «' + a.title + '» برگشت.' };
});

/* ===========================================================================
 *  Inventory · parts shop · special shop · "my car" · adventures · leaderboards
 * =========================================================================== */
function invById(id) { var it = S.inventory.filter(function (x) { return x.id === id; })[0]; if (!it) fail('آیتم در انبار پیدا نشد.', 404, 'NOT_FOUND'); return it; }
function addInv(o) {
  var it = Object.assign({ id: nextId('inv'), itemKind: 'part', partId: null, modelKey: null, cond: 'new', name: '', estimatedValue: 0, paidPrice: 0, source: 'shop', defective: false, createdAt: now() }, o);
  S.inventory.push(it); return it;
}
function dayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
function splitTune(id) { var p = String(id).split('@'); return { base: p[0], level: Number(p[1]) || 1 }; }
function tuneId(base, level) { return level > 1 ? base + '@' + level : base; }
function tuneItemFor(partId, source) {
  var b = UC().br(partId); if (!b) return null;
  return addInv({ itemKind: 'tuning_part', partId: partId, name: b.name, estimatedValue: b.estimatedValue, paidPrice: 0, source: source || 'shop' });
}

/* ---------------------------- parts shop ---------------------------- */
route('POST', /^\/api\/game\/parts\/buy$/, function (m, body) {
  var u = UC(), part = u.Fn[body.partId], model = u.jn.filter(function (x) { return x.k === body.modelKey; })[0];
  if (!part || !model) fail('قطعه یا مدل نامعتبر است.');
  var cond = body.cond === 'used' ? 'used' : 'new';
  var base = u.hi(model.k, part.id), price = cond === 'new' ? base : Math.max(5e5, roundTo(base * 0.6, 5e5));
  var defective = cond === 'used' && chance(0.18);
  var it = addInv({ itemKind: 'part', partId: part.id, modelKey: model.k, cond: cond, name: part.n + ' ' + model.n, estimatedValue: price, paidPrice: price, source: 'shop', defective: defective });
  if (S.partBuysToday.dayKey !== dayKey()) S.partBuysToday = { dayKey: dayKey(), count: 0 };
  S.partBuysToday.count++;
  ledgerAdd('خرید قطعه ' + it.name, -price, 'cash');
  return { ok: true, item: it, partBuysToday: S.partBuysToday };
});

/* ----------------------------- inventory ----------------------------- */
route('POST', /^\/api\/game\/inventory\/([^\/]+)\/list$/, function (m, body) {
  var it = invById(m[1]); if (it.listedId) fail('این آیتم قبلاً آگهی شده است.');
  var ask = Math.round(Number(body.askPrice)); if (!isFinite(ask) || ask < 1e5) fail('قیمت نامعتبر است.');
  it.listedId = 'lst_' + nextId('i'); it.askPrice = ask; it.listedAt = now();
  return { ok: true, item: it };
});
route('POST', /^\/api\/game\/inventory\/([^\/]+)\/unlist$/, function (m) {
  var it = invById(m[1]);
  if (it.listedId && String(it.listedId).indexOf('auc_') === 0) fail('این آیتم در مزایده است؛ از بخش مزایده لغوش کن.');
  delete it.listedId; delete it.askPrice; return { ok: true, item: it };
});
route('POST', /^\/api\/game\/inventory\/([^\/]+)\/sell-instant$/, function (m) {
  var it = invById(m[1]); if (it.listedId) fail('ابتدا آگهی/مزایده‌ی این آیتم را لغو کن.');
  var stats = { partInstantSellsToday: S.partSellsToday || 0, tuningInstantSellsToday: S.tuneSellsToday || 0 };
  var r = UC().Di(it, stats);
  S.inventory = S.inventory.filter(function (x) { return x.id !== it.id; });
  if (it.itemKind === 'part') S.partSellsToday = (S.partSellsToday || 0) + 1; else S.tuneSellsToday = (S.tuneSellsToday || 0) + 1;
  ledgerAdd('فروش فوری ' + it.name, r.amount, 'cash');
  if (r.xpReward) addXp(r.xpReward);
  return { ok: true, name: it.name, amount: r.amount, xpReward: r.xpReward || 0, message: '«' + it.name + '» به قیمت ' + UC().Y(r.amount) + ' فروخته شد.' };
});
route('POST', /^\/api\/game\/inventory\/upgrade-part$/, function (m, body) {
  var t = invById(body.targetItemId), mt = invById(body.materialItemId);
  if (t.id === mt.id) fail('دو آیتم متفاوت انتخاب کن.');
  if (t.itemKind !== 'tuning_part' || mt.itemKind !== 'tuning_part') fail('فقط قطعات تیونینگ قابل ارتقا هستند.');
  var a = splitTune(t.partId), b = splitTune(mt.partId);
  if (a.base !== b.base) fail('قطعه‌ی مصرفی باید از همان نوع باشد.');
  if (a.level >= 5) fail('این قطعه به سطح آخر رسیده است.');
  if (t.listedId || mt.listedId) fail('آیتم آگهی‌شده قابل ارتقا نیست.');
  S.inventory = S.inventory.filter(function (x) { return x.id !== mt.id; });
  t.partId = tuneId(a.base, a.level + 1);
  var br = UC().br(t.partId); t.name = br.name; t.estimatedValue = br.estimatedValue;
  return { ok: true, item: t, newLevel: a.level + 1 };
});
// items that characters buy from your item listings
function tickItemSales() {
  var t = now(), sold = false;
  S.inventory.slice().forEach(function (it) {
    if (!it.listedId || String(it.listedId).indexOf('lst_') !== 0 || !it.askPrice) return;
    if (t - (it.listedAt || t) < 15000) return;
    var ratio = it.askPrice / Math.max(1, it.estimatedValue);
    var p = ratio <= 0.8 ? 0.5 : ratio <= 1 ? 0.25 : ratio <= 1.25 ? 0.07 : 0.01;
    if (!chance(p)) return;
    var buyer = weighted(BUYERS, function (b) { return b.x.act * taste(b, it.itemKind); });
    S.inventory = S.inventory.filter(function (x) { return x.id !== it.id; });
    ledgerAdd('فروش ' + it.name + ' به ' + buyer.name, it.askPrice, 'cash');
    notify('آیتمت فروش رفت ✅', buyer.name + ' «' + it.name + '» را به قیمت ' + UC().Y(it.askPrice) + ' خرید.', 'ok');
    sold = true;
  });
  return sold;
}

/* ---------------------------- special shop ---------------------------- */
function rollTuning(tier) {
  var w = { street: { common: 60, rare: 32, epic: 8, legendary: 0 }, pro: { common: 20, rare: 45, epic: 28, legendary: 7 }, legendary: { common: 0, rare: 20, epic: 50, legendary: 30 } }[tier];
  var rar = weighted(['common', 'rare', 'epic', 'legendary'], function (r) { return w[r]; });
  var pool = UC().dr.filter(function (d) { return d.rarity === rar; });
  if (!pool.length) pool = UC().dr;
  return pick(pool);
}
route('POST', /^\/api\/game\/shop\/buy$/, function (m, body) {
  var def = UC().sr[body.itemId]; if (!def) fail('محصول پیدا نشد.', 404);
  var currency = def.currency === 'coins' ? 'coins' : 'cash';
  ledgerAdd('خرید ' + def.name, -def.price, currency);
  if (def.category === 'crate') {
    var d = rollTuning(def.crateTier), it = tuneItemFor(d.id, 'crate'), b = UC().br(d.id);
    return { ok: true, item: { name: def.name }, rolledTuningPart: { inventoryItemId: it.id, part: { name: b.name, slot: b.slot, rarity: b.rarity, powerBonus: b.powerBonus, luckBonus: b.luckBonus } } };
  }
  var val = def.estimatedValue || (currency === 'cash' ? def.price : Math.max(10e6, def.price * 12e6));
  var it2 = addInv({ itemKind: 'cosmetic_kit', partId: def.id, name: def.name, estimatedValue: val, paidPrice: def.price, source: 'shop' });
  return { ok: true, item: it2 };
});

/* ------------------------------- my car ------------------------------- */
function cust(car) { if (!car.custom) car.custom = {}; return car.custom; }
route('POST', /^\/api\/game\/my-car\/select$/, function (m, body) {
  if (!body.carId) { S.profile.myCarId = null; return { ok: true }; }
  var c = findCar(body.carId); carBusy(c); S.profile.myCarId = c.id; return { ok: true };
});
route('POST', /^\/api\/game\/my-car\/customize$/, function (m, body) {
  var car = findCar(body.carId), cu = cust(car), u = UC(), msg = 'تغییرات ظاهری روی خودرو اعمال شد!', returned = null, restored = false, consumed = null;
  function takeKit(shopId) {
    if (consumed && consumed.partId === shopId) { var itC = consumed; consumed = null; return itC; }
    var it = S.inventory.filter(function (x) { return x.itemKind === 'cosmetic_kit' && x.partId === shopId && !x.listedId; })[0];
    if (!it) fail('این کیت را در انبار نداری؛ اول از فروشگاه بخر.');
    S.inventory = S.inventory.filter(function (x) { return x.id !== it.id; }); return it;
  }
  function giveBack(shopId) { var d = u.sr[shopId]; if (d) { addInv({ itemKind: 'cosmetic_kit', partId: shopId, name: d.name, estimatedValue: d.estimatedValue || d.price, source: 'removed' }); returned = d.name; } }
  if (body.inventoryItemId) {
    var inv = invById(body.inventoryItemId); body = Object.assign({}, body);
    if (inv.itemKind === 'tuning_part') fail('قطعات تیونینگ را از بخش تیونینگ نصب کن.');
    if (inv.itemKind !== 'cosmetic_kit') fail('این آیتم قابل نصب روی خودرو نیست.');
    if (inv.listedId) fail('این آیتم آگهی یا مزایده شده است.');
    var d0 = u.sr[inv.partId];
    if (!d0) fail('این آیتم قابل نصب روی خودرو نیست.');
    consumed = inv; S.inventory = S.inventory.filter(function (x) { return x.id !== inv.id; });
    var key = { paint: 'paintId', rim: 'rimId', tint: 'tintId', height: 'heightId', nos: 'nosId' }[d0.category];
    if (key) body[key] = d0.id;
  }
  try {
    if (body.removeSlot) {
      var s = body.removeSlot;
      if (s === 'rim') { if (cu.rimItemId) giveBack(cu.rimItemId); cu.rimId = 'stock'; delete cu.rimItemId; }
      else if (s === 'height') { if (cu.heightItemId) giveBack(cu.heightItemId); cu.rideHeight = 'stock'; delete cu.heightItemId; }
      else if (s === 'tint') { cu.tintLevel = 0; delete cu.tintItemId; }
      else if (s === 'nos') { var nlv = Math.max(1, Math.min(5, Math.floor(Number(cu.nosLevel) || 1))); cu.hasNos = false; delete cu.nosLevel; addInv({ itemKind: 'cosmetic_kit', partId: tuneId('nos_kit', nlv), name: (u.sr.nos_kit || {}).name || 'کیت NOS', estimatedValue: 26e7, source: 'removed' }); returned = 'کیت NOS'; }
      else if (s === 'paint') { cu.paintHex = undefined; cu.paintName = undefined; delete cu.paintItemId; delete cu.paintFinish; msg = 'رنگ کارخانه برگشت.'; }
      msg = 'قطعه برداشته شد.' + (returned ? ' «' + returned + '» به انبار برگشت.' : '');
    } else if (body.paintId) {
      var pd = u.sr[body.paintId]; if (!pd || pd.category !== 'paint') fail('رنگ نامعتبر است.');
      if (cu.paintItemId === pd.id && cu.paintHex === pd.paintHex) { restored = true; msg = 'رنگ ترمیم شد.'; }
      else { takeKit(pd.id); cu.paintHex = pd.paintHex; cu.paintName = pd.name; cu.paintItemId = pd.id; cu.paintFinish = pd.paintFinish || 'gloss'; msg = 'رنگ «' + pd.name + '» زده شد.'; }
    } else if (body.rimId) {
      var rd = u.sr[body.rimId]; if (!rd || rd.category !== 'rim') fail('رینگ نامعتبر است.'); takeKit(rd.id);
      if (cu.rimItemId) giveBack(cu.rimItemId);
      cu.rimId = rd.rimId || cu.rimId; cu.rimItemId = rd.id; msg = '«' + rd.name + '» نصب شد.' + (returned ? ' رینگ قبلی به انبار برگشت.' : '');
    } else if (body.tintId) {
      var td = u.sr[body.tintId]; if (!td || td.category !== 'tint') fail('فیلم نامعتبر است.'); takeKit(td.id);
      cu.tintLevel = td.tintLevel || 0; cu.tintItemId = td.id; msg = '«' + td.name + '» روی شیشه‌ها کشیده شد.';
    } else if (body.heightId) {
      var hd = u.sr[body.heightId]; if (!hd || hd.category !== 'height') fail('فنر نامعتبر است.'); takeKit(hd.id);
      if (cu.heightItemId) giveBack(cu.heightItemId);
      cu.rideHeight = hd.rideHeight || 'stock'; cu.heightItemId = hd.id; msg = '«' + hd.name + '» نصب شد.';
    } else if (body.nosId) {
      var nk = consumed && consumed.partId === 'nos_kit' ? consumed : S.inventory.filter(function (x) { return x.partId === 'nos_kit' && x.itemKind === 'cosmetic_kit' && !x.listedId; })[0];
      if (!nk) fail('کیت NOS در انبار نداری؛ اول از فروشگاه بخر.');
      if (consumed === nk) consumed = null; else S.inventory = S.inventory.filter(function (x) { return x.id !== nk.id; });
      cu.hasNos = true; cu.nosLevel = Math.max(1, Math.min(5, splitTune(nk.partId).level)); msg = 'کیت NOS نصب شد.';
    }
  } catch (e) {
    if (consumed) { S.inventory.push(consumed); consumed = null; }
    throw e;
  }
  if (consumed) { S.inventory.push(consumed); consumed = null; }
  return { ok: true, message: msg, paintRestored: restored, returnedItemName: returned, car: car };
});
route('POST', /^\/api\/game\/my-car\/equip-tuning$/, function (m, body) {
  var car = findCar(body.carId), it = invById(body.inventoryItemId);
  if (it.itemKind !== 'tuning_part') fail('این آیتم قطعه تیونینگ نیست.');
  if (it.listedId) fail('این آیتم آگهی یا مزایده شده است.');
  var b = UC().br(it.partId); if (!b) fail('قطعه نامعتبر است.');
  var cu = cust(car); if (!cu.tuning) cu.tuning = {};
  var old = cu.tuning[b.slot];
  if (old) { var ob = UC().br(old); tuneItemFor(old, 'removed'); }
  cu.tuning[b.slot] = it.partId;
  S.inventory = S.inventory.filter(function (x) { return x.id !== it.id; });
  return { ok: true, equippedPart: { name: b.name, slot: b.slot, rarity: b.rarity, powerBonus: b.powerBonus, luckBonus: b.luckBonus } };
});
route('POST', /^\/api\/game\/my-car\/unequip-tuning$/, function (m, body) {
  var car = findCar(body.carId), cu = cust(car);
  if (!cu.tuning || !cu.tuning[body.slot]) fail('در این جایگاه قطعه‌ای نصب نیست.');
  var pid = cu.tuning[body.slot]; delete cu.tuning[body.slot];
  var it = tuneItemFor(pid, 'removed');
  return { ok: true, item: it };
});
function ownsUnlock(id) {
  var p = S.profile || {};
  if (Array.isArray(p.unlockedCosmetics) && p.unlockedCosmetics.indexOf(id) >= 0) return true;
  if (Array.isArray(S.unlocks) && S.unlocks.indexOf(id) >= 0) return true;
  return false;
}
function equipSkin(m, body) {
  var car = findCar(body.carId), cu = cust(car), u = UC(), msg = '', returned = null;
  if (body.seasonalRimId) {
    if (!ownsUnlock('rim:' + body.seasonalRimId)) fail('این رینگ فصلی را نداری.');
    if (cu.rimItemId) { var old = u.sr[cu.rimItemId]; if (old) { addInv({ itemKind: 'cosmetic_kit', partId: cu.rimItemId, name: old.name, estimatedValue: old.estimatedValue || old.price, source: 'removed' }); returned = old.name; } delete cu.rimItemId; }
    cu.rimId = body.seasonalRimId; msg = 'رینگ فصلی نصب شد.' + (returned ? ' رینگ قبلی به انبار برگشت.' : '');
  } else if (body.bodyKitId) {
    if (body.bodyKitId !== 'stock' && !ownsUnlock('bodykit:' + body.bodyKitId)) fail('این بادی‌کیت را نداری.');
    cu.bodyKitId = body.bodyKitId; msg = 'بادی‌کیت نصب شد.';
  } else if (body.liveryId) {
    if (body.liveryId !== 'none' && !ownsUnlock('livery:' + body.liveryId)) fail('این لیوری را نداری.');
    cu.liveryId = body.liveryId; msg = 'لیوری نصب شد.';
  } else if (body.exhaustId) {
    if (body.exhaustId !== 'stock' && !ownsUnlock('exhaust:' + body.exhaustId)) fail('این اگزوز را نداری.');
    cu.exhaustId = body.exhaustId; msg = 'افکت اگزوز نصب شد.';
  } else if (body.soundKitId) {
    if (body.soundKitId !== 'stock_4cyl' && !ownsUnlock('sound:' + body.soundKitId)) fail('این کیت صدا را نداری.');
    cu.soundKitId = body.soundKitId; msg = 'کیت صدای موتور نصب شد.';
  } else if (body.rimId) {
    var rid = String(body.rimId);
    var rd = u.sr[rid];
    if (!rd) rd = u.or.filter(function (x) { return x.category === 'rim' && x.rimId === rid; })[0];
    if (!rd) fail('رینگ نامعتبر است.');
    var isShopRim = !!u.sr[rd.id];
    if (!isShopRim && rid !== 'stock' && !ownsUnlock('rim:' + rd.rimId)) fail('این رینگ را نداری.');
    if (isShopRim && rid !== 'rim_stock') {
      var kit = S.inventory.filter(function (x) { return x.itemKind === 'cosmetic_kit' && x.partId === rd.id && !x.listedId; })[0];
      if (!kit) fail('این کیت را در انبار نداری؛ اول از فروشگاه بخر.');
      S.inventory = S.inventory.filter(function (x) { return x.id !== kit.id; });
    }
    if (cu.rimItemId) { var o2 = u.sr[cu.rimItemId]; if (o2) { addInv({ itemKind: 'cosmetic_kit', partId: cu.rimItemId, name: o2.name, estimatedValue: o2.estimatedValue || o2.price, source: 'removed' }); returned = o2.name; } }
    cu.rimId = rd.rimId || cu.rimId; if (isShopRim && rid !== 'rim_stock') cu.rimItemId = rd.id; else delete cu.rimItemId; msg = '«' + rd.name + '» نصب شد.' + (returned ? ' رینگ قبلی به انبار برگشت.' : '');
  } else {
    fail('درخواست نامعتبر است.');
  }
  return { ok: true, message: msg, returnedItemName: returned, car: car, mySaveRev: null };
}
route('POST', /^\/api\/game\/my-car\/equip-skin$/, equipSkin);

/* ------------------------------ adventures ------------------------------ */
function zoneById(id) {
  var all = []; var cities = UC().yn; Object.keys(cities).forEach(function (k) { UC().Sn(k).forEach(function (z) { all.push(z); }); });
  return all.filter(function (z) { return z.id === id; })[0];
}
route('POST', /^\/api\/game\/adventures\/start$/, function (m, body) {
  regenEnergy();
  var z = zoneById(body.zoneId); if (!z) fail('منطقه نامعتبر است.');
  if (S.adventures.some(function (a) { return a.status === 'running'; })) fail('یک سفر در جریان است.');
  if (S.profile.level < z.minLevel) fail('برای این منطقه حداقل سطح ' + z.minLevel + ' لازم است.');
  if (S.profile.heroEnergy < z.energyCost) fail('انرژی کافی نداری؛ بخواب یا صبر کن.', 400, 'NO_ENERGY');
  if (!S.garage.length) fail('برای سفر یک خودرو در گاراژ لازم است.');
  if (body.vipBoost) ledgerAdd('اعزام طلایی VIP', -6, 'coins');
  S.profile.heroEnergy -= z.energyCost; S.profile.heroEnergyUpdatedAt = Math.max(S.profile.heroEnergyUpdatedAt || 0, now());
  var dur = UC().Mi(z, S.profile.upgrades.network || 0); if (body.vipBoost) dur = Math.round(dur * 0.6);
  var a = { id: nextId('adv'), zoneId: z.id, zoneName: z.name, status: 'running', startedAt: now(), endsAt: now() + Math.min(dur, 90000), vipBoost: !!body.vipBoost, reward: null };
  S.adventures.push(a);
  return { ok: true, adventure: a };
});
function rollAdventureReward(a) {
  var z = zoneById(a.zoneId) || { cashRange: [5e6, 2e7], xpReward: 20, rareChance: 0.1, epicChance: 0.03, carFindChance: 0 };
  var luck = 0; var mc = S.garage.filter(function (c) { return c.id === S.profile.myCarId; })[0];
  if (mc && mc.custom && mc.custom.tuning) Object.keys(mc.custom.tuning).forEach(function (s) { var b = UC().br(mc.custom.tuning[s]); if (b) luck += b.luckBonus / 100; });
  var cash = rint(z.cashRange[0], z.cashRange[1]), coins = chance(0.12 + luck * 0.1) ? rint(1, 3) : 0, xp = z.xpReward;
  var items = [], lines = [];
  var n = rint(1, 2);
  for (var i = 0; i < n; i++) {
    var r = rnd();
    if (r < (z.epicChance || 0) + luck * 0.05) { var d = rollTuning('pro'); items.push(tuneItemFor(d.id, 'adventure')); lines.push('یک قطعه تیونینگ نایاب پیدا کردی!'); }
    else if (r < (z.rareChance || 0.1) + luck * 0.1) { var d2 = rollTuning('street'); items.push(tuneItemFor(d2.id, 'adventure')); lines.push('یک قطعه تیونینگ پیدا شد.'); }
    else {
      var spec = genAucSpec('part', null, false), q = spec.item;
      items.push(addInv({ itemKind: 'part', partId: q.partId, modelKey: q.modelKey, cond: q.quality, name: spec._name, estimatedValue: spec.estimatedValue, paidPrice: 0, source: 'adventure', defective: q.quality === 'used' && chance(0.1) }));
    }
  }
  if (chance(z.carFindChance || 0)) {
    var c = genCar(pick(UC().jn).k, { cond: 'scrap' }); c.id = nextCarId(); c.boughtPrice = 0; c.invested = 0; S.garage.push(c); lines.push('یک خودروی اوراقی هم کنار جاده پیدا کردی! 🚗');
  }
  return { cashEarned: cash, coinsEarned: coins, xpEarned: xp, items: items, summary: (lines.join(' ') || 'سفر خوبی بود؛ کوله‌ات پر از غنیمت شد.') };
}
function tickAdventures() {
  var t = now();
  S.adventures.forEach(function (a) {
    if (a.status === 'running' && a.endsAt <= t) {
      a.status = 'completed'; a.reward = rollAdventureReward(a);
      notify('سفر تمام شد 🧭', 'غنایم «' + a.zoneName + '» آماده‌ی دریافت است.', 'ok');
      pushEvent('state:refresh', {});
    }
  });
}
route('POST', /^\/api\/game\/adventures\/([^\/]+)\/skip-coins$/, function (m) {
  var a = S.adventures.filter(function (x) { return x.id === m[1]; })[0]; if (!a || a.status !== 'running') fail('سفر فعالی پیدا نشد.');
  ledgerAdd('بازگشت فوری از سفر', -3, 'coins');
  a.endsAt = now(); tickAdventures(); return { ok: true, adventure: a };
});
route('POST', /^\/api\/game\/adventures\/([^\/]+)\/claim$/, function (m) {
  var a = S.adventures.filter(function (x) { return x.id === m[1]; })[0]; if (!a) fail('سفر پیدا نشد.', 404);
  if (a.status !== 'completed') fail('سفر هنوز تمام نشده است.');
  var r = a.reward; S.adventures = S.adventures.filter(function (x) { return x.id !== a.id; });
  ledgerAdd('غنیمت سفر ' + a.zoneName, r.cashEarned, 'cash'); if (r.coinsEarned) ledgerAdd('سکه‌ی ماجراجویی', r.coinsEarned, 'coins'); addXp(r.xpEarned); S.profile.stats.adventuresDone++;
  return { ok: true, reward: r };
});

/* ------------- leaderboards & public profiles (the 20 characters are the players) ------------- */
var RANKS = [[1, 'تازه‌کار'], [5, 'دلال محله'], [10, 'تاجر خودرو'], [18, 'استاد بازار'], [28, 'بازارساز']];
function rankTitle(l) { var t = RANKS[0][1]; RANKS.forEach(function (r) { if (l >= r[0]) t = r[1]; }); return t; }
function castStats() {
  if (!S.castStats) S.castStats = { at: now(), by: {} };
  var cs = S.castStats, t = now(), mins = Math.min(60, (t - cs.at) / 60000);
  BUYERS.forEach(function (b, i) {
    var s = cs.by[b.id];
    if (!s) {
      var base = 1 + rnd() * 1.6; s = cs.by[b.id] = { level: rint(4, 26), dragWins: rint(2, 40), dragLosses: rint(1, 30), weeklyDragWins: rint(0, 14), totalCarsSold: rint(15, 400), totalTradeProfit: Math.round(rrange(8e8, 9e9) * base), weeklyTradeProfit: Math.round(rrange(5e7, 1.4e9) * base), best400mMs: rint(8200, 14500), bosses: rint(0, 4), car: null };
      s.car = genCar(weighted(UC().jn, function (m) { return b.x.sells[m.c] || 0.1; }).k, { cond: 'healthy' });
    }
    if (mins > 0.2) {
      s.weeklyTradeProfit += Math.round(mins * rrange(0, 6e6) * b.x.act); s.totalTradeProfit += Math.round(mins * rrange(0, 6e6) * b.x.act);
      if (chance(Math.min(0.9, mins * 0.08 * b.x.act))) { s.weeklyDragWins++; s.dragWins++; s.totalCarsSold += rint(0, 2); }
    }
  });
  if (mins > 0.2) cs.at = t;
  return cs;
}
function lbEntry(id, handle, title, metric, extra) { return Object.assign({ profileId: id, handle: handle, activeTitle: title || null, metricValue: metric, isMe: id === 'me' }, extra || {}); }
function buildBoards() {
  var cs = castStats(), me = S.profile, rows = [];
  var myTrade = (me.weeklyStats && me.weeklyStats.tradeProfit) || 0, myDrag = (me.weeklyStats && me.weeklyStats.dragWins) || 0;
  var list = (CONFIG.ONLINE && UCFG.npcBoards === false ? [] : BUYERS).map(function (b) { var s = cs.by[b.id]; return { id: b.id, name: b.name + ' ' + b.emoji, title: b.trait, trade: s.weeklyTradeProfit, drag: s.weeklyDragWins, level: s.level }; });
  if (CONFIG.ONLINE) onlinePlayers.forEach(function (p) {
    if (p.id === S.user.id) return;
    list.push({ id: p.id, name: p.name, title: p.title, trade: p.trade || 0, drag: p.drag || 0, level: p.level || 1 });
  });
  list.push({ id: 'me', name: S.user.displayName, title: me.activeTitle, trade: Math.max(myTrade, me.stats.profit), drag: myDrag, level: me.level });
  function board(key, metric) {
    var all = list.slice().sort(function (a, b) { return metric(b) - metric(a); }).map(function (x, i) {
      return Object.assign(lbEntry(x.id, x.name, x.title, metric(x), { level: x.level }), { rank: i + 1 });
    });
    var top = all.slice(0, 15), meRow = all.filter(function (e) { return e.isMe; })[0];
    if (meRow && top.indexOf(meRow) < 0) top.push(meRow);
    return top;
  }
  var d = new Date(), toFri = (5 - d.getDay() + 7) % 7 || 7, end = new Date(d.getFullYear(), d.getMonth(), d.getDate() + toFri, 23, 59, 59).getTime();
  return { weekEndsAt: end, weekLabel: 'هفته جاری', drag: board('drag', function (x) { return x.drag; }), trader: board('trader', function (x) { return x.trade; }), overall: board('overall', function (x) { return x.trade + x.drag * 5e7; }) };
}
route('GET', /^\/api\/game\/leaderboards\/weekly$/, function () { return buildBoards(); });
route('GET', /^\/api\/game\/players\/([^\/]+)\/profile$/, function (m) {
  var id = decodeURIComponent(m[1]), u = UC();
  if (id === 'me' || id === S.user.id) {
    var p = S.profile, car = S.garage.filter(function (c) { return c.id === p.myCarId; })[0] || S.garage[0] || null;
    return { handle: S.user.displayName, isMe: true, cityName: cityName(S.user.cityId), level: p.level, rankTitle: rankTitle(p.level), activeTitle: p.activeTitle, dragRating: p.dragSummary.rating, dragWins: p.dragSummary.wins, dragLosses: p.dragSummary.losses, weeklyDragWins: p.weeklyStats.dragWins, weeklyTradeProfit: p.weeklyStats.tradeProfit || p.stats.profit, totalCarsSold: p.stats.sold, totalTradeProfit: p.stats.profit, defeatedBossCount: (p.defeatedBossIds || []).length, best400mMs: p.dragSummary.best, titles: (p.titles || []).map(function (t, i) { return { id: 't' + i, title: t.title || t, source: t.source || 'weekly' }; }), featuredCar: car ? featured(car) : null };
  }
  var b = castById(id); if (!b) fail('بازیکن پیدا نشد.', 404);
  var s = castStats().by[b.id];
  return { handle: b.name + ' ' + b.emoji, isMe: false, cityName: pick(allCityNames()), level: s.level, rankTitle: rankTitle(s.level), activeTitle: b.trait, dragRating: 900 + s.dragWins * 12 - s.dragLosses * 6, dragWins: s.dragWins, dragLosses: s.dragLosses, weeklyDragWins: s.weeklyDragWins, weeklyTradeProfit: s.weeklyTradeProfit, totalCarsSold: s.totalCarsSold, totalTradeProfit: s.totalTradeProfit, defeatedBossCount: s.bosses, best400mMs: s.best400mMs, titles: s.weeklyDragWins > 8 ? [{ id: 't1', title: 'رتبه ' + rint(1, 5) + ' بهترین راننده · هفته ۱ فصل ۱', source: 'weekly' }] : [], featuredCar: featured(s.car) };
});
function featured(car) {
  var u = UC(), st = null; try { st = u.Sr(car); } catch (e) {}
  return { carName: u.ai(car), modelKey: car.modelKey, year: car.year, cond: car.cond, colorHex: car.color && car.color[1], custom: car.custom || {}, stats: { totalPower: (st && st.totalPower) || 120, zeroToHundredSec: (st && st.zeroToHundredSec) || 11.5, topSpeedKmh: (st && st.topSpeedKmh) || 170 } };
}

/* ------------------------------ drag races (online-style, local simulation) ------------------------------ */
var RACE_MODES = {
  drag_400m: { id: 'drag_400m', distanceMeters: 400, minLevel: 1, minPower: 0, energyCost: 12, entryFee: 4e6, winCashBase: 22e6, loseCashBase: 0, winXp: 30, loseXp: 10, trackImageUrl: '/src/assets/images/drag_strip_400m_bg_1795367136316.jpg' },
  drag_800m: { id: 'drag_800m', distanceMeters: 800, minLevel: 5, minPower: 145, energyCost: 16, entryFee: 8e6, winCashBase: 55e6, loseCashBase: 0, winXp: 48, loseXp: 16, trackImageUrl: '/src/assets/images/drag_strip_400m_bg_1795367136316.jpg' },
  drag_1000m: { id: 'drag_1000m', distanceMeters: 1000, minLevel: 8, minPower: 205, energyCost: 20, entryFee: 14e6, winCashBase: 115e6, loseCashBase: 0, winXp: 70, loseXp: 22, trackImageUrl: '/src/assets/images/drag_strip_400m_bg_1795367136316.jpg' }
};
var RACE_BOSSES = [
  { id: 'boss_pride_kafkhab', name: 'امیر کف‌خواب', cityName: 'تهران', minLevel: 1, recommendedPower: 105, modeId: 'drag_400m', distanceMeters: 400, energyCost: 12, entryFee: 3e6, rewardCash: 32e6, rewardCoins: 2, rewardXp: 65, rewardTitle: 'شکارچی کف‌خواب', car: { modelKey: 'pride_111', year: 1398, colorHex: '#a61c28', hasNos: false }, driverProfile: { reactionMs: 265, launchBonus: 0.96, shiftAccuracy: 0.72 } },
  { id: 'boss_206_rc', name: 'سجاد RC تهرانی', cityName: 'اصفهان', minLevel: 3, recommendedPower: 154, modeId: 'drag_400m', distanceMeters: 400, energyCost: 14, entryFee: 6e6, rewardCash: 7e7, rewardCoins: 3, rewardXp: 110, rewardTitle: 'رقیب RC', car: { modelKey: 'peugeot_206_t5', year: 1399, colorHex: '#184b85', hasNos: false }, driverProfile: { reactionMs: 185, launchBonus: 1, shiftAccuracy: 0.82 } },
  { id: 'boss_dena_turbo', name: 'مهدی توربو کرج', cityName: 'کرج', minLevel: 5, recommendedPower: 205, modeId: 'drag_800m', distanceMeters: 800, energyCost: 16, entryFee: 1e7, rewardCash: 135e6, rewardCoins: 4, rewardXp: 165, rewardTitle: 'توربوشکن', car: { modelKey: 'dena_plus', year: 1403, colorHex: '#252830', hasNos: true }, driverProfile: { reactionMs: 150, launchBonus: 1.02, shiftAccuracy: 0.87 } },
  { id: 'boss_jdm_lancer', name: 'کاوه کلاسیک‌باز', cityName: 'رشت', minLevel: 7, recommendedPower: 244, modeId: 'drag_800m', distanceMeters: 800, energyCost: 16, entryFee: 15e6, rewardCash: 22e7, rewardCoins: 5, rewardXp: 230, rewardTitle: 'سلطان کلاسیک', car: { modelKey: 'lancer', year: 1994, colorHex: '#d4a33d', hasNos: true }, driverProfile: { reactionMs: 135, launchBonus: 1.03, shiftAccuracy: 0.9 } },
  { id: 'boss_bmw_night', name: 'فرهاد شبح اتوبان', cityName: 'شیراز', minLevel: 10, recommendedPower: 325, modeId: 'drag_1000m', distanceMeters: 1000, energyCost: 20, entryFee: 22e6, rewardCash: 36e7, rewardCoins: 7, rewardXp: 320, rewardTitle: 'شبح اتوبان', car: { modelKey: 'bmw_320i', year: 1395, colorHex: '#127051', hasNos: true }, driverProfile: { reactionMs: 120, launchBonus: 1.04, shiftAccuracy: 0.92 } },
  { id: 'boss_maserati_emperor', name: 'آرش امپراتور پیست', cityName: 'تهران', minLevel: 13, recommendedPower: 485, modeId: 'drag_1000m', distanceMeters: 1000, energyCost: 20, entryFee: 35e6, rewardCash: 65e7, rewardCoins: 10, rewardXp: 480, rewardTitle: 'افسانه پیست اوستاکار', car: { modelKey: 'maserati_ghibli', year: 1396, colorHex: '#252830', hasNos: true }, driverProfile: { reactionMs: 108, launchBonus: 1.05, shiftAccuracy: 0.94 } }
];
var _dragSessions = {}, _dragSeq = 1;
var OPP_NAMES = ['رضا_تیونر', 'سعید_گازخور', 'میلاد_درفت', 'پویا_کلاب', 'امیر_شتاب', 'حسین_۴۰۰', 'کیان_نیترو', 'سامان_پیست'];

function featuredPower(car, power) {
  var f = featured(car);
  if (power) f.stats.totalPower = Math.round(power);
  return f;
}
function raceCarById(id) {
  var c = S.garage.filter(function (x) { return x.id === id && !x.forSaleListingId; })[0];
  if (!c) fail('این خودرو در گاراژ نیست یا آماده مسابقه نیست.', 404, 'NO_CAR');
  return c;
}
function raceCharge(cost, energy) {
  regenEnergy();
  var p = S.profile;
  if ((p.cash || 0) < cost) fail('پول کافی برای ورودی مسابقه نداری.', 400, 'INSUFFICIENT_FUNDS');
  if ((p.heroEnergy || 0) < energy) fail('انرژی کافی برای مسابقه نداری. کمی صبر کن یا شارژ کن.', 400, 'NO_ENERGY');
  ledgerAdd('ورودی مسابقه درگ', -cost);
  p.heroEnergy = Math.max(0, p.heroEnergy - energy);
}
function makeOpponentCar(targetPower) {
  var u = UC(), pool = u.jn || [];
  var candidates = [];
  for (var i = 0; i < 10 && pool.length; i++) {
    var m = pool[rint(0, pool.length - 1)];
    try {
      var c = genCar(m.k, { cond: 'healthy' });
      var f = featured(c);
      candidates.push({ car: c, power: f.stats.totalPower || 120, diff: Math.abs((f.stats.totalPower || 120) - targetPower) });
    } catch (e) {}
  }
  candidates.sort(function (a, b) { return a.diff - b.diff; });
  var chosen = candidates.length ? (chance(0.45) && candidates[1] ? candidates[1] : candidates[0]).car : genCar(pool[0] ? pool[0].k : 'pride_111', { cond: 'healthy' });
  var target = clamp(Math.round(targetPower * rrange(0.92, 1.08)), 60, 620);
  var out = featuredPower(chosen, target);
  out.cond = 'healthy';
  return out;
}
function raceLobbyStats() {
  var d = S.profile.dragSummary || {};
  return { rating: d.rating || 1000, wins: d.wins || 0, losses: d.losses || 0, streak: d.streak || 0, best400mMs: d.best || null, history: [] };
}
route('GET', /^\/api\/game\/race\/config$/, function () { fail('تنظیمات مسیر مسابقه در دسترس نیست.', 501, 'OFFLINE'); });
route('GET', /^\/api\/game\/race\/lobby$/, function () {
  regenEnergy();
  return { ok: true, stats: raceLobbyStats() };
});
route('POST', /^\/api\/game\/race\/matchmake$/, function (m, body) {
  var mode = RACE_MODES[body.modeId];
  if (!mode) fail('پیست انتخاب‌شده معتبر نیست.', 400, 'BAD_MODE');
  var car = raceCarById(body.carId);
  var p = S.profile;
  var pf = featured(car);
  if ((p.level || 1) < mode.minLevel) fail('برای این پیست حداقل به سطح ' + mode.minLevel + ' نیاز داری.', 400, 'LOW_LEVEL');
  if ((pf.stats.totalPower || 0) < mode.minPower) fail('قدرت خودرو برای این پیست کافی نیست (حداقل ' + mode.minPower + ').', 400, 'LOW_POWER');
  raceCharge(mode.entryFee, mode.energyCost);
  var oppPower = clamp((pf.stats.totalPower || 120) * rrange(0.9, 1.08), 60, 620);
  var oppRating = clamp(1000 + ((p.dragSummary && p.dragSummary.rating) || 1000) - 1000 + rint(-60, 60), 800, 2000);
  var raceId = 'race_' + (_dragSeq++) + '_' + Date.now().toString(36);
  _dragSessions[raceId] = { raceId: raceId, mode: mode, playerCar: pf, paid: mode.entryFee, boss: null, createdAt: now() };
  return {
    raceId: raceId, modeId: mode.id, distanceMeters: mode.distanceMeters, trackImageUrl: mode.trackImageUrl,
    playerCar: pf,
    opponent: {
      handle: pick(OPP_NAMES), cityName: pick(allCityNames()), rating: oppRating, wins: rint(4, 40),
      car: makeOpponentCar(oppPower),
      driverProfile: { reactionMs: rint(150, 260), launchBonus: rrange(0.95, 1.03), shiftAccuracy: rrange(0.78, 0.93) }
    }
  };
});
route('POST', /^\/api\/game\/race\/boss-start$/, function (m, body) {
  var boss = RACE_BOSSES.filter(function (b) { return b.id === body.bossId; })[0];
  if (!boss) fail('باس پیدا نشد.', 404, 'NO_BOSS');
  var mode = RACE_MODES[boss.modeId] || RACE_MODES.drag_400m;
  var car = raceCarById(body.carId);
  var p = S.profile;
  if ((p.level || 1) < boss.minLevel) fail('برای مبارزه با ' + boss.name + ' حداقل به سطح ' + boss.minLevel + ' نیاز داری.', 400, 'LOW_LEVEL');
  raceCharge(boss.entryFee, boss.energyCost);
  var pf = featured(car);
  var bc = genCar(boss.car.modelKey, { cond: 'healthy' });
  bc.year = boss.car.year;
  bc.color = ['#000000', boss.car.colorHex];
  bc.custom = { hasNos: !!boss.car.hasNos };
  var bossCar = featuredPower(bc, boss.recommendedPower);
  bossCar.cond = 'healthy';
  var raceId = 'boss_' + (_dragSeq++) + '_' + Date.now().toString(36);
  _dragSessions[raceId] = { raceId: raceId, mode: mode, playerCar: pf, paid: boss.entryFee, boss: boss, createdAt: now() };
  return {
    raceId: raceId, modeId: boss.modeId, distanceMeters: boss.distanceMeters || mode.distanceMeters,
    trackImageUrl: mode.trackImageUrl,
    bossId: boss.id, bossName: boss.name, bossRewardTitle: boss.rewardTitle,
    playerCar: pf,
    opponent: {
      handle: boss.name, cityName: boss.cityName, rating: 1400, wins: 99, car: bossCar,
      driverProfile: boss.driverProfile
    }
  };
});
route('POST', /^\/api\/game\/race\/finish$/, function (m, body) {
  var sess = _dragSessions[body.raceId];
  if (!sess) fail('این مسابقه پیدا نشد یا قبلاً ثبت شده است.', 404, 'NO_RACE');
  delete _dragSessions[body.raceId];
  var p = S.profile, ds = p.dragSummary || (p.dragSummary = { wins: 0, losses: 0, rating: 1000, best: null });
  var playerMs = Math.max(1000, Math.round(Number(body.playerTimeMs) || 0));
  var oppMs = Math.max(1000, Math.round(Number(body.opponentTimeMs) || 0));
  var won = playerMs <= oppMs;
  var rewardCash = 0, rewardCoins = 0, rewardXp = 0, bonus;
  var oldRating = ds.rating || 1000, delta;
  if (sess.boss) {
    var boss = sess.boss;
    if (won) {
      rewardCash = boss.rewardCash; rewardCoins = boss.rewardCoins; rewardXp = boss.rewardXp;
      bonus = Math.min(2e6, Math.floor((Number(body.perfectShifts) || 0) * 3e5));
      rewardCash += bonus;
      ledgerAdd('جایزه باس ' + boss.name, rewardCash);
      if (rewardCoins) ledgerAdd('سکه جایزه باس', rewardCoins, 'coins');
      addXp(rewardXp);
      ds.wins = (ds.wins || 0) + 1;
      ds.streak = (ds.streak || 0) + 1;
      delta = clamp(16 + ds.streak * 2, 16, 26);
      ds.rating = oldRating + delta;
      if (!p.defeatedBossIds) p.defeatedBossIds = [];
      var firstClear = p.defeatedBossIds.indexOf(boss.id) < 0;
      var bossCleared = { firstClear: firstClear, bossName: boss.name, rewardTitle: boss.rewardTitle };
      if (firstClear) {
        p.defeatedBossIds.push(boss.id);
        if (!p.titles) p.titles = [];
        if (!p.titles.some(function (t) { return (t.title || t) === boss.rewardTitle; })) {
          p.titles.push({ title: boss.rewardTitle, source: 'boss', awardedAt: now() });
          if (!p.activeTitle) p.activeTitle = boss.rewardTitle;
        }
      }
    } else {
      delta = -rint(6, 12);
      ds.losses = (ds.losses || 0) + 1; ds.streak = 0;
      ds.rating = Math.max(0, oldRating + delta);
    }
    if (sess.mode && sess.mode.distanceMeters === 400 && won && (!ds.best || playerMs < ds.best)) ds.best = playerMs;
    if (won && p.weeklyStats) p.weeklyStats.dragWins = (p.weeklyStats.dragWins || 0) + 1;
    return { ok: true, raceId: sess.raceId, won: won, playerTimeMs: playerMs, opponentTimeMs: oppMs, rewardCash: rewardCash, rewardCoins: rewardCoins, rewardXp: rewardXp, ratingDelta: delta, bossCleared: won ? bossCleared : undefined };
  }
  var mode = sess.mode;
  if (won) {
    rewardCash = mode.winCashBase;
    bonus = Math.min(2e6, Math.floor((Number(body.perfectShifts) || 0) * 3e5));
    rewardCash += bonus;
    rewardXp = mode.winXp;
    ledgerAdd('جایزه مسابقه درگ', rewardCash);
    addXp(rewardXp);
    ds.wins = (ds.wins || 0) + 1;
    ds.streak = (ds.streak || 0) + 1;
    delta = clamp(16 + ds.streak * 2, 16, 26);
    ds.rating = oldRating + delta;
    if (p.weeklyStats) p.weeklyStats.dragWins = (p.weeklyStats.dragWins || 0) + 1;
    if (mode.distanceMeters === 400 && (!ds.best || playerMs < ds.best)) ds.best = playerMs;
  } else {
    rewardXp = mode.loseXp;
    addXp(rewardXp);
    ds.losses = (ds.losses || 0) + 1; ds.streak = 0;
    delta = -rint(6, 12);
    ds.rating = Math.max(0, oldRating + delta);
  }
  var leagueUpdate;
  if (sess.league) {
    var dv = sess.league, ls = leagueState();
    ls.today[dv.id] = (ls.today[dv.id] || 0) + 1;
    var pts = won ? dv.winPoints : Math.round(dv.winPoints * 0.3);
    var clubPts = won ? dv.clubWinPoints : 0;
    ls.points[dv.id] = (ls.points[dv.id] || 0) + pts; ls.myDivision = dv.id;
    var mc = myClubObj(); if (mc && clubPts) { mc.weeklyScore = (mc.weeklyScore || 0) + clubPts; mc.totalScore = (mc.totalScore || 0) + clubPts; }
    leagueUpdate = { divisionId: dv.id, leagueTitle: 'کلاس ' + dv.code, pointsDelta: pts, clubPointsDelta: clubPts, totalPoints: ls.points[dv.id] };
  }
  var out = { ok: true, raceId: sess.raceId, won: won, playerTimeMs: playerMs, opponentTimeMs: oppMs, rewardCash: rewardCash, rewardCoins: 0, rewardXp: rewardXp, ratingDelta: delta };
  if (leagueUpdate) out.leagueUpdate = leagueUpdate;
  return out;
});
route('POST', /^\/api\/dev\/.*/, function () { return { ok: true }; });
route('GET', /^\/api\/dev\/.*/, function () { return { ok: true }; });

/* ============================== tick / events ============================== */
var _sockets = [];
function pushEvent(type, payload) {
  var msg = JSON.stringify({ type: type, payload: payload || {}, serverTime: now() });
  _sockets.forEach(function (ws) { if (ws.readyState === 1 && typeof ws.onmessage === 'function') { try { ws.onmessage({ data: msg }); } catch (e) { console.warn(e); } } });
}
var _lastChurn = 0;
function tick() {
  if (!S) return { jobs: false, offers: false };
  refreshTrends();
  var jobsDone = tickJobs();
  var offersChanged = tickOffers();
  tickAdventures();
  var mk = npcMarket();
  var au = tickAuctions(); if (tickItemSales()) au = true;
  ensureMarket();
  if (mk) _marketDirty = true;
  if (au) _auctionDirty = true;
  pinMoney();
  return { jobs: jobsDone, offers: offersChanged };
}
var _marketDirty = false, _auctionDirty = false;

/* ============================== ONLINE LAYER ============================== */
var API_BASE = String(UCFG.apiBase || '').replace(/\/+$/, '');
var UID_KEY = 'ustacar_uid_v1';
var realFetch = window.fetch ? window.fetch.bind(window) : null;
var cloudRev = 0, cloudDirty = false, cloudBusy = false, cloudLast = 0, cloudTimer = null, cloudConflict = false;
var _ucSyncBusy = false;
var onlinePlayers = [], boardAt = 0;
var bootP = Promise.resolve();

function jwtToken() { try { return localStorage.getItem(CONFIG.TOKEN_KEY); } catch (e) { return null; } }
function jsonResponse(status, data) { return new Response(JSON.stringify(data), { status: status, headers: { 'Content-Type': 'application/json' } }); }
function apiReal(method, path, body, timeoutMs, keepalive) {
  var headers = { 'Content-Type': 'application/json' };
  var tk = jwtToken(); if (tk) headers.Authorization = 'Bearer ' + tk;
  var ctl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  var timer = ctl && !keepalive ? setTimeout(function () { ctl.abort(); }, timeoutMs || 15000) : null;
  return realFetch(API_BASE + path, { method: method, headers: headers, body: body ? JSON.stringify(body) : undefined, signal: ctl && !keepalive ? ctl.signal : undefined, keepalive: !!keepalive })
    .then(function (r) {
      if (timer) clearTimeout(timer);
      return r.json().catch(function () { return {}; }).then(function (j) { return { status: r.status, data: j }; });
    }, function (e) { if (timer) clearTimeout(timer); throw e; });
}
function waitUC() {
  return new Promise(function (res) { var tries = 0; (function chk() { if (window.__UC || tries++ > 400) return res(); setTimeout(chk, 25); })(); });
}
function createFresh(u) {
  S = newState(u.username, u.displayName, u.cityId, u.userId);
  ensureCreatorTitleLocal();
  ensureMarket(); refreshTrends(); pinMoney();
  cloudRev = 0; cloudDirty = true; save();
  return cloudPush();
}
function loadCloud() {
  return apiReal('GET', '/api/save', null, 15000).then(function (r) {
    if (r.status === 401) { var e = new Error('unauthorized'); e.code = 401; throw e; }
    if (r.status !== 200 || !r.data) throw new Error('save http ' + r.status);
    if (r.data.userId) { try { localStorage.setItem(UID_KEY, r.data.userId); } catch (x) {} }
    if (r.data.exists && r.data.data && r.data.data.profile) {
      S = r.data.data; cloudRev = r.data.rev; cloudDirty = false; cloudConflict = false; ensureCreatorTitleLocal();
      var _guideChanged = disableOstadReza(S); save();
      if (_guideChanged) { cloudDirty = true; scheduleCloud(); }
      return { found: true };
    }
    return { found: false, user: r.data.user, userId: r.data.userId };
  });
}
function bootOnline() {
  if (!jwtToken()) return Promise.resolve();
  return loadCloud().then(function (r) {
    if (r.found) return;
    return waitUC().then(function () { return createFresh({ userId: r.userId, username: r.user.username, displayName: r.user.displayName, cityId: r.user.cityId }); });
  }).catch(function (e) {
    if (e && e.code === 401) { try { localStorage.removeItem(CONFIG.TOKEN_KEY); localStorage.removeItem(UID_KEY); } catch (x) {} S = null; return; }
    // server unreachable: continue from the local cache, sync later
    S = loadState(); if (S) { cloudDirty = true; scheduleCloud(); }
  });
}
function authFlow(kind, body) {
  return apiReal('POST', '/api/auth/' + kind, body, 20000).then(function (r) {
    if (r.status !== 200 || !r.data || !r.data.token) {
      return jsonResponse(r.status || 500, r.data && r.data.error ? r.data : { error: 'ورود ناموفق بود.', code: 'AUTH' });
    }
    var d = r.data;
    try { localStorage.setItem(CONFIG.TOKEN_KEY, d.token); localStorage.setItem(UID_KEY, d.userId); } catch (e) {}
    S = null; cloudRev = 0; cloudDirty = false; cloudConflict = false;
    bootP = loadCloud().then(function (c) {
      if (c.found) return;
      return waitUC().then(function () { return createFresh({ userId: d.userId, username: d.username, displayName: d.displayName, cityId: d.cityId }); });
    });
    return bootP.then(function () { return jsonResponse(200, { ok: true, token: d.token, userId: d.userId }); });
  }).catch(function () {
    return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد. اینترنتت را بررسی کن.', code: 'NETWORK' });
  });
}
function ensureCreatorTitleLocal() {
  if (!S || !S.profile) return;
  var p = S.profile;
  var isCreator = S.user && String(S.user.username || '').toLowerCase() === 'rift_mod';
  if (!Array.isArray(p.titles)) p.titles = [];
  p.titles = p.titles.filter(function (t) { return t && t.id !== 'creator_top' && String(t.title || t) !== 'سازنده برتر'; });
  if (isCreator) {
    p.titles.unshift({ id: 'creator_top', title: 'سازنده برتر', source: 'creator', awardedAt: 1797930000000 });
    p.activeTitle = 'سازنده برتر';
  } else if (p.activeTitle === 'سازنده برتر') {
    p.activeTitle = null;
  }
}
function cloudMark() { cloudDirty = true; scheduleCloud(); }
function scheduleCloud() {
  if (cloudTimer || !CONFIG.ONLINE) return;
  var wait = Math.max(1500, 8000 - (Date.now() - cloudLast));
  cloudTimer = setTimeout(function () { cloudTimer = null; cloudPush(); }, wait);
}
function cloudPush(keepalive) {
  if (!CONFIG.ONLINE || !S || !jwtToken() || cloudBusy || cloudConflict || !cloudDirty) return Promise.resolve();
  ensureCreatorTitleLocal();
  cloudBusy = true; cloudDirty = false;
  return apiReal('PUT', '/api/save', { data: S, baseRev: cloudRev }, 30000, keepalive).then(function (r) {
    cloudBusy = false; cloudLast = Date.now();
    if (r.status === 200 && r.data && r.data.rev) { cloudRev = r.data.rev; if (cloudDirty) scheduleCloud(); }
    else if (r.status === 409) { cloudConflict = true; resolveConflict(); }
    else if (r.status === 401) { try { localStorage.removeItem(CONFIG.TOKEN_KEY); } catch (x) {} location.reload(); }
    else { cloudDirty = true; scheduleCloud(); }
  }, function () { cloudBusy = false; cloudDirty = true; scheduleCloud(); });
}
function saveProgress(s) {
  try {
    var p = (s && s.profile) || {};
    var cars = (s && s.garage && s.garage.length) || 0;
    return (Number(p.level) || 0) * 100000000 + cars * 100000 + (Number(p.xp) || 0) * 10 + Math.min(9, Math.floor((Number(p.cash) || 0) / 1e15));
  } catch (e) { return 0; }
}
function resolveConflict(force) {
  // the server saved a newer version (auction settlement/outbid notification, another device/tab):
  // take the server save and refresh the UI in place. Do NOT reload the page, so an open auction modal stays usable.
  // Exception: progress made offline (cloudRev === 0) is kept when it is further along than the server save.
  if (!CONFIG.ONLINE || !S || !jwtToken()) return;
  if (_ucSyncBusy) return;
  if (cloudBusy) { setTimeout(function () { resolveConflict(force); }, 300); return; }
  _ucSyncBusy = true;
  apiReal('GET', '/api/save', null, 15000).then(function (r) {
    _ucSyncBusy = false;
    if (r.status === 401) return;
    if (r.status !== 200 || !r.data || !r.data.exists || !r.data.data || !r.data.data.profile) { cloudConflict = false; return; }
    if (!force && r.data.rev === cloudRev) { cloudConflict = false; return; }
    var serverSave = r.data.data;
    if (cloudRev === 0 && saveProgress(S) > saveProgress(serverSave)) {
      cloudRev = r.data.rev; cloudConflict = false; cloudBusy = false; cloudDirty = true; save();
      cloudPush();
      pushEvent('state:refresh', {});
      return;
    }
    S = serverSave; cloudRev = r.data.rev; cloudDirty = false; cloudConflict = false; cloudBusy = false; save();
    pushEvent('state:refresh', {});
    pushEvent('auction:updated', {});
  }, function () { _ucSyncBusy = false; cloudConflict = false; });
}
function flushCloud() {
  // make sure pending local changes reach the server before a server-side action (auction create/bid/cancel)
  if (!CONFIG.ONLINE || !S || !jwtToken()) return Promise.resolve();
  save();
  if (!cloudDirty && !cloudBusy && !cloudConflict) return Promise.resolve();
  return new Promise(function (resolve) {
    var done = false, ticks = 0;
    function finish() { if (!done) { done = true; resolve(); } }
    function step() {
      if (done) return;
      if (cloudConflict) { setTimeout(step, 100); if (++ticks > 120) finish(); return; }
      if (!cloudBusy && !cloudDirty) return finish();
      cloudDirty = true; cloudPush();
      if (!cloudBusy && !cloudDirty) return finish();
      if (++ticks > 120) return finish();
      setTimeout(step, 100);
    }
    step();
  });
}
function refreshBoard() {
  if (Date.now() - boardAt < 20000) return Promise.resolve();
  boardAt = Date.now();
  return apiReal('GET', '/api/online/leaderboard', null, 6000).then(function (r) {
    if (r.status === 200 && r.data && r.data.players) onlinePlayers = r.data.players;
  }, function () {});
}
function onlineProfile(id) {
  return apiReal('GET', '/api/online/profile/' + encodeURIComponent(id), null, 10000).then(function (r) {
    if (r.status !== 200) return jsonResponse(r.status, r.data);
    var d = r.data, ds = d.dragSummary || {}, ws = d.weeklyStats || {}, st = d.stats || {}, fc = null;
    try { fc = d.car ? featured(d.car) : null; } catch (e) {}
    return jsonResponse(200, {
      handle: d.handle, isMe: false, cityName: cityName(d.cityId), level: d.level, rankTitle: rankTitle(d.level), activeTitle: d.activeTitle,
      dragRating: ds.rating || 1000, dragWins: ds.wins || 0, dragLosses: ds.losses || 0, weeklyDragWins: ws.dragWins || 0,
      weeklyTradeProfit: ws.tradeProfit || st.profit || 0, totalCarsSold: st.sold || 0, totalTradeProfit: st.profit || 0,
      defeatedBossCount: (d.defeatedBossIds || []).length, best400mMs: ds.best || null,
      titles: (d.titles || []).map(function (x, i) { return { id: 't' + i, title: x.title || x, source: x.source || 'weekly' }; }),
      featuredCar: fc
    });
  }, function () { return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' }); });
}
document.addEventListener('visibilitychange', function () { if (document.hidden && CONFIG.ONLINE) { save(); cloudPush(true); } });
window.addEventListener('pagehide', function () { if (CONFIG.ONLINE) { save(); cloudPush(true); } });

/* ============================== http layer ============================== */
function authToken() { try { return localStorage.getItem(CONFIG.TOKEN_KEY); } catch (e) { return null; } }
function setToken() { try { localStorage.setItem(CONFIG.TOKEN_KEY, 'offline-' + (S ? S.user.id : 'guest')); } catch (e) {} }

route('GET', /^\/api\/health$/, function () { return { ok: true, maintenance: false, maintenanceMessage: '', vapidPublicKey: '', offline: true, serverTime: now() }; });
route('POST', /^\/api\/auth\/register$/, function (m, body) {
  if (!S) { S = newState(body.username, body.displayName, body.cityId); }
  else { if (body.displayName) S.user.displayName = body.displayName; if (UC().yn[body.cityId]) S.user.cityId = body.cityId; }
  setToken(); save(); return { ok: true, token: 'offline-' + S.user.id, userId: S.user.id };
});
route('POST', /^\/api\/auth\/login$/, function (m, body) {
  if (!S) S = newState(body.username, body.username, 'tehran');
  setToken(); save(); return { ok: true, token: 'offline-' + S.user.id, userId: S.user.id };
});

function parseUrl(input) {
  var u = typeof input === 'string' ? input : (input && input.url) || String(input || '');
  // robust against file:// / "null/api/..." bases: everything from the first /api/ on is the API path
  var i = u.indexOf('/api/');
  if (i >= 0) {
    var rest = u.slice(i), q = rest.indexOf('?'), h = rest.indexOf('#');
    if (h >= 0) rest = rest.slice(0, h);
    q = rest.indexOf('?');
    return { path: q >= 0 ? rest.slice(0, q) : rest, search: q >= 0 ? rest.slice(q) : '', host: '' };
  }
  var a = document.createElement('a'); a.href = u;
  return { path: a.pathname, search: a.search, host: a.host };
}
function ensureState() {
  if (CONFIG.ONLINE) return;
  if (S || !window.__UC) return;
  S = newState('player', 'اوستاکار', 'tehran'); ensureMarket(); refreshTrends(); pinMoney(); save();
}
function handle(method, path, search, body) {
  ensureState();
  if (CONFIG.ONLINE && S && !jwtToken()) { S = null; cloudDirty = false; } // logged out
  for (var i = 0; i < R.length; i++) {
    if (R[i].method !== method) continue;
    var m = R[i].re.exec(path);
    if (m) {
      if (!S && !/^\/api\/(health|auth)/.test(path)) fail('نشست معتبر نیست.', 401, 'UNAUTHORIZED');
      var q = {}; (search || '').replace(/^\?/, '').split('&').forEach(function (kv) { if (!kv) return; var p = kv.split('='); q[decodeURIComponent(p[0])] = decodeURIComponent(p[1] || ''); });
      var snap = (CONFIG.ONLINE && method !== 'GET') ? JSON.stringify(S) : null, out;
      try { out = R[i].fn(m, body || {}, q); }
      catch (err) { if (snap) S = JSON.parse(snap); throw err; }
      if (S) { pinMoney(); saveSoon(); if (CONFIG.ONLINE && method !== 'GET') cloudMark(); }
      return out;
    }
  }
  if (/^\/api\/(dev|audio)\//.test(path)) fail('Not available offline', 404, 'NOT_FOUND');
  console.warn('[offline] unimplemented', method, path);
  fail('این بخش در حالت آفلاین پشتیبانی نمی‌شود.', 404, 'NOT_IMPLEMENTED');
}
function localHandle(method, info, body) {
  return new Promise(function (resolve) {
    setTimeout(function () {
      var status = 200, data;
      try { data = handle(method, info.path, info.search, body); }
      catch (e) {
        if (e instanceof HttpError) { status = e.status; data = { error: e.message, code: e.code }; }
        else { console.error('[offline] handler crashed', method, info.path, e); status = 500; data = { error: 'خطای داخلی بازی: ' + (e && e.message), code: 'INTERNAL' }; }
      }
      resolve(jsonResponse(status, data));
    }, 30);
  });
}
/* ============================== online drag races (real players) ============================== */
function waitMs(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function onlineOpponentObj(o, modeId) {
  var u = UC();
  var car = o && o.car && typeof o.car === 'object' ? o.car : null;
  if (!car) car = makeOpponentCar(120);
  if (!car.stats) car = featuredPower(genCar(car.modelKey || 'pride_111', { cond: 'healthy' }), 120);
  return {
    handle: (o && o.handle) || 'بازیکن آنلاین',
    cityName: (o && o.cityName) || 'آنلاین',
    rating: Math.round(Number(o && o.rating) || 1000),
    wins: Math.round(Number(o && o.wins) || 0),
    car: car,
    driverProfile: (o && o.driverProfile) || { reactionMs: 185, launchBonus: 1, shiftAccuracy: 0.86 }
  };
}
function prepareOnlineRace(raceId, modeId, carId, opponent) {
  var mode = RACE_MODES[modeId];
  if (!mode) fail('پیست انتخاب‌شده معتبر نیست.', 400, 'BAD_MODE');
  var car = raceCarById(carId);
  var p = S.profile, pf = featured(car);
  if ((p.level || 1) < mode.minLevel) fail('برای این پیست حداقل به سطح ' + mode.minLevel + ' نیاز داری.', 400, 'LOW_LEVEL');
  if ((pf.stats.totalPower || 0) < mode.minPower) fail('قدرت خودرو برای این پیست کافی نیست (حداقل ' + mode.minPower + ').', 400, 'LOW_POWER');
  raceCharge(mode.entryFee, mode.energyCost);
  var opp = onlineOpponentObj(opponent, modeId);
  _dragSessions[raceId] = { raceId: raceId, mode: mode, playerCar: pf, paid: mode.entryFee, boss: null, createdAt: now(), online: true };
  return {
    raceId: raceId, modeId: mode.id, distanceMeters: mode.distanceMeters, trackImageUrl: mode.trackImageUrl,
    playerCar: pf, opponent: opp, online: true
  };
}
function startOnlineSession(d, body) {
  try {
    var sess = prepareOnlineRace(d.raceId, body.modeId, body.carId, d.opponent);
    return jsonResponse(200, sess);
  } catch (e) {
    return jsonResponse((e && e.status) || 400, { error: (e && e.message) || 'شروع مسابقه آنلاین ناموفق بود.', code: (e && e.code) || 'ONLINE_RACE' });
  }
}
function pollOnlineTicket(ticket, body, left) {
  if (left <= 0) return Promise.resolve(jsonResponse(408, { error: 'حریف آنلاین پیدا نشد. دوباره امتحان کن یا با ربات بازی کن.', code: 'NO_OPPONENT' }));
  return waitMs(1000).then(function () {
    return apiReal('GET', '/api/game/online-race/status?ticket=' + encodeURIComponent(ticket), null, 10000);
  }).then(function (r) {
    if (r.status === 200 && r.data && r.data.status === 'matched') {
      return startOnlineSession(r.data, body);
    }
    if (r.status === 404 || r.status === 408) {
      return jsonResponse(r.status, r.data || { error: 'حریف آنلاین پیدا نشد.', code: 'NO_OPPONENT' });
    }
    return pollOnlineTicket(ticket, body, left - 1);
  }, function () { return pollOnlineTicket(ticket, body, left - 1); });
}
function onlineRaceMatchmake(body) {
  try {
    if (!jwtToken()) return Promise.resolve(jsonResponse(401, { error: 'برای مسابقه آنلاین باید وارد حساب شوی.', code: 'UNAUTHORIZED' }));
    var mode = RACE_MODES[body.modeId];
    if (!mode) return Promise.resolve(jsonResponse(400, { error: 'پیست انتخاب‌شده معتبر نیست.', code: 'BAD_MODE' }));
    var car = raceCarById(body.carId);
    var p = S.profile, pf = featured(car);
    if ((p.level || 1) < mode.minLevel) return Promise.resolve(jsonResponse(400, { error: 'برای این پیست حداقل به سطح ' + mode.minLevel + ' نیاز داری.', code: 'LOW_LEVEL' }));
    if ((pf.stats.totalPower || 0) < mode.minPower) return Promise.resolve(jsonResponse(400, { error: 'قدرت خودرو برای این پیست کافی نیست (حداقل ' + mode.minPower + ').', code: 'LOW_POWER' }));
    var payload = {
      modeId: body.modeId, playerCar: pf,
      handle: (S.user && S.user.displayName) || 'بازیکن',
      cityName: cityName(S.user && S.user.cityId),
      level: p.level || 1,
      rating: (p.dragSummary && p.dragSummary.rating) || 1000,
      wins: (p.dragSummary && p.dragSummary.wins) || 0
    };
    return apiReal('POST', '/api/game/online-race/join', payload, 15000).then(function (r) {
      if (r.status !== 200 || !r.data) {
        return jsonResponse(r.status || 500, r.data || { error: 'اتصال به سرور مسابقه آنلاین برقرار نشد.', code: 'NETWORK' });
      }
      if (r.data.status === 'matched') return startOnlineSession(r.data, body);
      if (r.data.status === 'waiting' && r.data.ticket) return pollOnlineTicket(r.data.ticket, body, 60);
      return jsonResponse(500, { error: 'پاسخ نامعتبر از سرور مسابقه.', code: 'BAD_RESPONSE' });
    }, function () {
      return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' });
    });
  } catch (e) {
    return Promise.resolve(jsonResponse((e && e.status) || 400, { error: (e && e.message) || 'خطا در مسابقه آنلاین.', code: (e && e.code) || 'ONLINE_RACE' }));
  }
}
function applyOnlineResult(body, d) {
  var won = !!d.won;
  var actualPlayer = Math.max(1000, Math.round(Number(body.playerTimeMs) || 0));
  var actualOpp = d.opponentTimeMs != null && Number.isFinite(Number(d.opponentTimeMs)) ? Math.round(Number(d.opponentTimeMs)) : null;
  var forced = {
    raceId: body.raceId,
    playerTimeMs: won ? 1000 : 2000,
    opponentTimeMs: won ? 2000 : 1000,
    perfectShifts: body.perfectShifts || 0,
    goodShifts: body.goodShifts || 0,
    launchQuality: body.launchQuality || 'good',
    topSpeedKmh: body.topSpeedKmh || 0
  };
  try {
    var local = handle('POST', '/api/game/race/finish', '', forced);
    local.won = won;
    local.playerTimeMs = actualPlayer;
    local.opponentTimeMs = actualOpp;
    local.online = true;
    local.forfeit = !!d.forfeit;
    return jsonResponse(200, local);
  } catch (e) {
    return jsonResponse((e && e.status) || 400, { error: (e && e.message) || 'ثبت نتیجه مسابقه آنلاین ناموفق بود.', code: (e && e.code) || 'ONLINE_RACE' });
  }
}
function pollOnlineResult(body, left) {
  if (left <= 0) return Promise.resolve(jsonResponse(408, { error: 'نتیجه مسابقه آنلاین مشخص نشد. دوباره تلاش کن.', code: 'NO_RESULT' }));
  return waitMs(900).then(function () {
    return apiReal('GET', '/api/game/online-race/result?raceId=' + encodeURIComponent(body.raceId), null, 15000);
  }).then(function (r) {
    if (r.status === 200 && r.data) {
      if (r.data.status === 'done') return applyOnlineResult(body, r.data);
      return pollOnlineResult(body, left - 1);
    }
    if (r.status === 403 || r.status === 404) return jsonResponse(r.status, r.data || { error: 'مسابقه آنلاین پیدا نشد.', code: 'NO_RACE' });
    return pollOnlineResult(body, left - 1);
  }, function () { return pollOnlineResult(body, left - 1); });
}
function onlineRaceFinish(body) {
  return apiReal('POST', '/api/game/online-race/finish', {
    raceId: body.raceId,
    playerTimeMs: body.playerTimeMs || 0,
    perfectShifts: body.perfectShifts || 0,
    goodShifts: body.goodShifts || 0,
    launchQuality: body.launchQuality || '',
    topSpeedKmh: body.topSpeedKmh || 0
  }, 20000).then(function (r) {
    if (r.status !== 200 || !r.data) return jsonResponse(r.status || 500, r.data || { error: 'ثبت نتیجه مسابقه آنلاین ناموفق بود.', code: 'NETWORK' });
    if (r.data.status === 'done') return applyOnlineResult(body, r.data);
    return pollOnlineResult(body, 30);
  }, function () {
    return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' });
  });
}

/* ============================== online auctions (real players) ============================== */
var _aucPollAt = 0, _aucSig = '';
function aucReloadSoon(force) { setTimeout(function () { resolveConflict(force); }, 60); }
function onlineAuction(method, m, info, body) {
  var id = m[1] ? decodeURIComponent(m[1]) : null;
  var act = m[2] || null;
  if (method === 'GET' && !id) {
    return apiReal('GET', info.path + (info.search || ''), null, 15000).then(function (r) {
      if (r.status === 200 && r.data && typeof r.data.mySaveRev === 'number' && cloudRev && r.data.mySaveRev !== cloudRev) {
        aucReloadSoon();
      }
      return jsonResponse(r.status || 500, r.data || { error: 'خطا در دریافت مزایده‌ها.' });
    }, function () { return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' }); });
  }
  if (method === 'POST' && !id) {
    var hours, start, spec = null, car = null, it = null;
    try {
      hours = Number(body.durationHours) || 6; start = Math.round(Number(body.startPrice));
      if (body.assetType === 'car') {
        car = findCar(body.refId); carBusy(car);
        if (S.profile.myCarId === car.id) fail('«ماشین من» را نمی‌شود به مزایده گذاشت؛ ابتدا انتخابش را لغو کن.', 400, 'MY_CAR');
        if (S.jobs.some(function (j) { return j.carId === car.id; })) fail('این خودرو در تعمیرگاه مشغول است.', 400, 'BUSY');
        var cv = carValue(car);
        spec = { assetType: 'car', category: 'car', title: UC().ai(car), estimatedValue: cv, rarity: modelClass(car.modelKey) === 'luxury' ? 'epic' : modelClass(car.modelKey) === 'classic' ? 'rare' : 'common' };
      } else {
        it = S.inventory.filter(function (x) { return x.id === body.refId; })[0];
        if (!it) fail('آیتم در انبار پیدا نشد.', 404, 'NOT_FOUND');
        if (it.listedId || it.itemKind === 'relic' || (it.itemKind === 'part' && it.defective)) fail('این آیتم قابل ثبت در مزایده نیست.', 400, 'BAD_ITEM');
        var def = it.itemKind === 'tuning_part' ? UC().br(it.partId) : null;
        spec = { assetType: 'item', category: it.itemKind, title: it.name, estimatedValue: it.estimatedValue, rarity: def ? def.def.rarity : aucRarityByValue(it.estimatedValue) };
      }
      var v = spec.estimatedValue, minP = Math.max(1e6, roundTo(v * 0.25, 5e5)), maxP = Math.max(minP + 1e6, roundTo(v * 1.1, 5e5));
      if (!isFinite(start) || start < minP || start > maxP) fail('قیمت شروع باید بین ' + moneyTxt(minP) + ' و ' + moneyTxt(maxP) + ' باشد.', 400, 'BAD_PRICE');
    } catch (e) { return Promise.resolve(jsonResponse(e.status || 400, { error: e.message, code: e.code || 'BAD_REQUEST' })); }
    var payload = {
      assetType: spec.assetType, refId: body.refId, startPrice: start, durationHours: hours, autoSystemBuyout: !!body.autoSystemBuyout,
      title: spec.title, category: spec.category, rarity: spec.rarity, estimatedValue: v,
      item: it ? { partId: it.partId, modelKey: it.modelKey || null, quality: it.cond === 'new' ? 'new' : 'used' } : undefined
    };
    return flushCloud().then(function () { return apiReal('POST', '/api/game/auctions', payload, 20000); }).then(function (r) {
      if (r.status === 200 && r.data && r.data.ok) {
        if (car) { S.garage = S.garage.filter(function (c) { return c.id !== car.id; }); if (S.profile.myCarId === car.id) S.profile.myCarId = null; }
        if (it) S.inventory = S.inventory.filter(function (x) { return x.id !== it.id; });
        var fee = r.data.listingFee || 0;
        try { S.profile.cash = (S.profile.cash || 0) - fee; S.ledger.unshift({ id: nextId('led'), label: 'کارمزد ثبت مزایده ' + spec.title, delta: -fee, currency: 'cash', at: now() }); if (S.ledger.length > 60) S.ledger.length = 60; } catch (e) {}
        if (typeof r.data.mySaveRev === 'number') cloudRev = r.data.mySaveRev;
        cloudDirty = false; save(); pushEvent('auction:updated', {});
      }
      return jsonResponse(r.status || 500, r.data || { error: 'ثبت مزایده ناموفق بود.' });
    }, function () { return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' }); });
  }
  if (method === 'POST' && id && act === 'bid') {
    return flushCloud().then(function () { return apiReal('POST', '/api/game/auctions/' + encodeURIComponent(id) + '/bid', { maxBid: Math.round(Number(body.maxBid)) }, 20000); }).then(function (r) {
      if (r.status === 200 && r.data && r.data.ok) pushEvent('auction:updated', { id: id });
      return jsonResponse(r.status || 500, r.data || { error: 'ثبت پیشنهاد ناموفق بود.' });
    }, function () { return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' }); });
  }
  if (method === 'POST' && id && act === 'cancel') {
    return flushCloud().then(function () { return apiReal('POST', '/api/game/auctions/' + encodeURIComponent(id) + '/cancel', {}, 20000); }).then(function (r) {
      if (r.status === 200 && r.data && r.data.ok) { aucReloadSoon(true); }
      return jsonResponse(r.status || 500, r.data || { error: 'لغو مزایده ممکن نیست.' });
    }, function () { return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' }); });
  }
  return jsonResponse(404, { error: 'این بخش پشتیبانی نمی‌شود.', code: 'NOT_FOUND' });
}
function onlineAuctionPoll() {
  if (!CONFIG.ONLINE || !S || !jwtToken() || Date.now() - _aucPollAt < 9000) return;
  _aucPollAt = Date.now();
  apiReal('GET', '/api/game/auctions?scope=all&category=all', null, 12000).then(function (r) {
    if (r.status !== 200 || !r.data) return;
    if (typeof r.data.mySaveRev === 'number' && cloudRev && r.data.mySaveRev !== cloudRev) { resolveConflict(); return; }
    var list = r.data.auctions || [];
    var sig = list.map(function (a) { return a.id + ':' + a.status + ':' + a.bidCount + ':' + a.currentBid + ':' + a.endsAt; }).join('|');
    if (_aucSig && sig !== _aucSig) pushEvent('auction:updated', {});
    _aucSig = sig;
  }, function () {});
}

window.fetch = function (input, init) {
  var info = parseUrl(input);
  if (!/^\/api\//.test(info.path)) return realFetch(input, init);
  init = init || {};
  var method = (init.method || (input && input.method) || 'GET').toUpperCase();
  var body = {};
  try { if (init.body) body = JSON.parse(init.body); } catch (e) {}
  if (!CONFIG.ONLINE) return localHandle(method, info, body);
  var am = /^\/api\/auth\/(register|login)$/.exec(info.path);
  if (method === 'POST' && am) return authFlow(am[1], body);
  return bootP.then(function () {
    if (method === 'POST' && info.path === '/api/game/race/matchmake' && window.__RACE_OPPONENT_MODE === 'online') {
      return onlineRaceMatchmake(body);
    }
    if (method === 'POST' && info.path === '/api/game/race/finish' && /^onl_/.test(String(body.raceId || ''))) {
      return onlineRaceFinish(body);
    }
    if (method === 'GET' && info.path === '/api/game/leaderboards/weekly') {
      return refreshBoard().then(function () { return localHandle(method, info, body); });
    }
    if (method === 'GET' && info.path === '/api/game/leagues/classes') {
      return apiReal('GET', '/api/game/leagues/classes', null, 15000).then(function (r) {
        if (r.status === 200 && r.data && Array.isArray(r.data.divisions)) {
          try {
            var lsv = leagueState();
            r.data.divisions.forEach(function (d) {
              if (d && d.division) d.racesUsedToday = (lsv.today && lsv.today[d.division.id]) || 0;
            });
          } catch (e) {}
          return jsonResponse(200, r.data);
        }
        return localHandle(method, info, body);
      }, function () { return localHandle(method, info, body); });
    }
    if (method === 'POST' && info.path === '/api/game/race/finish' && _dragSessions[body.raceId] && _dragSessions[body.raceId].league) {
      var lgDiv = _dragSessions[body.raceId].league;
      return localHandle(method, info, body).then(function (resp) {
        return resp.json().then(function (data) {
          if (!data || !data.ok) return jsonResponse(resp.status, data);
          return apiReal('POST', '/api/game/leagues/classes/finish', { divisionId: lgDiv.id, won: !!data.won }, 20000).then(function (r) {
            if (r.status === 200 && r.data && r.data.ok) {
              data.leagueUpdate = {
                divisionId: r.data.divisionId, leagueTitle: r.data.leagueTitle || ('کلاس ' + lgDiv.code),
                pointsDelta: r.data.pointsDelta, clubPointsDelta: r.data.clubPointsDelta,
                totalPoints: r.data.totalPoints, clubName: r.data.clubName
              };
            }
            return jsonResponse(200, data);
          }, function () { return jsonResponse(200, data); });
        });
      });
    }
    var pm = /^\/api\/game\/players\/(u_[0-9a-f]+)\/profile$/.exec(info.path);
    if (method === 'GET' && pm) return onlineProfile(pm[1]);
    if (/^\/api\/game\/clubs(?:\/.*)?$/.test(info.path)) {
      return flushCloud().then(function () { return apiReal(method, info.path + (info.search || ''), method === 'GET' ? null : body, 20000); }).then(function (r) {
        return jsonResponse(r.status || 500, r.data || {});
      }, function () { return jsonResponse(503, { error: 'ارتباط با سرور برقرار نشد.', code: 'NETWORK' }); });
    }
    var aum = /^\/api\/game\/auctions(?:\/([^\/]+)\/(bid|cancel))?$/.exec(info.path);
    if (aum) return onlineAuction(method, aum, info, body);
    return localHandle(method, info, body);
  });
};

/* ============================== fake websocket ============================== */
var RealWS = window.WebSocket;
function FakeWS(url) {
  var self = this; this.url = url; this.readyState = 0; this.onopen = this.onclose = this.onmessage = this.onerror = null;
  setTimeout(function () { self.readyState = 1; _sockets.push(self); if (self.onopen) self.onopen({}); }, 20);
}
FakeWS.prototype.send = function () {};
FakeWS.prototype.close = function () { this.readyState = 3; _sockets = _sockets.filter(function (s) { return s !== this; }, this); if (this.onclose) this.onclose({}); };
FakeWS.prototype.addEventListener = function (t, f) { this['on' + t] = f; };
FakeWS.prototype.removeEventListener = function () {};
FakeWS.CONNECTING = 0; FakeWS.OPEN = 1; FakeWS.CLOSING = 2; FakeWS.CLOSED = 3;
window.WebSocket = function (url, protocols) {
  if (/\/ws\?token=/.test(String(url))) return new FakeWS(url);
  return new RealWS(url, protocols);
};
window.WebSocket.CONNECTING = 0; window.WebSocket.OPEN = 1; window.WebSocket.CLOSING = 2; window.WebSocket.CLOSED = 3;

/* ================================== boot =================================== */
function boot() {
  if (CONFIG.ONLINE) {
    bootP = bootOnline();
  } else {
    S = loadState();
    if (!S) {
      var tries = 0;
      var iv = setInterval(function () {
        if (window.__UC || tries++ > 200) {
          clearInterval(iv);
          try { S = newState('player', 'بازیکن', 'tehran'); ensureMarket(); refreshTrends(); pinMoney(); save(); } catch (e) { console.error(e); }
        }
      }, 25);
    }
    try { if (!localStorage.getItem(CONFIG.TOKEN_KEY)) localStorage.setItem(CONFIG.TOKEN_KEY, 'offline-usr_offline_1'); } catch (e) {}
  }
  setInterval(function () {
    if (!S || !window.__UC) return;
    var r = tick();
    if (r.jobs) pushEvent('job:completed', {});
    if (r.offers) pushEvent('state:refresh', {});
    if (_auctionDirty) { _auctionDirty = false; pushEvent('auction:updated', {}); }
    onlineAuctionPoll();
    saveSoon();
  }, 4000);
}
window.USTACAR_OFFLINE.reset = function () { try { localStorage.removeItem(localKey()); localStorage.removeItem(CONFIG.TOKEN_KEY); } catch (e) {} location.reload(); };
window.USTACAR_OFFLINE.buyers = BUYERS;
window.USTACAR_OFFLINE.state = function () { return S; };
boot();
})();
