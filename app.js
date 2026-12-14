/* The House Menu, households edition (shown with a "Beta" label) — app.
   A separate copy of The House Menu where anyone can sign up, start a household and invite others.
   Plain JavaScript, no build step. Data lives in this edition's own Supabase project when config.js
   is filled in; otherwise the page runs as a preview with sample data held in memory. */
(() => {
'use strict';

/* ---------- Setup ---------- */
const CFG = window.RECIPE_CONFIG || {};
const LIVE = !!(window.supabase && CFG.supabaseUrl && CFG.supabaseKey && !/YOUR-/.test(CFG.supabaseUrl + CFG.supabaseKey));
const RECOVERY = /type=recovery/.test(location.hash);
const SITE = CFG.siteName || 'The House Menu';
const TAG = CFG.siteTag == null ? 'Beta' : CFG.siteTag;   // label beside the name in headings, not part of it
const P = CFG.storagePrefix || 'hmh-';   // keeps saved settings apart from The House Menu's
const WEEK0 = Number.isInteger(CFG.weekStartsOn) ? CFG.weekStartsOn : 0;
const BASE = (() => { try { return new URL('.', document.currentScript.src).pathname; } catch { return '/'; } })();   // the site's folder, like /house-menu-beta/
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const safeUrl = u => (typeof u === 'string' && /^https:\/\/[^\s]+$/i.test(u.trim())) ? u.trim() : '';
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return ''; } };
const initial = t => (String(t || '').trim().match(/[A-Za-z0-9]/) || ['·'])[0].toUpperCase();
const people = n => n === 1 ? '1 person' : `${n} people`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : /(sh|ch|s|x)$/.test(w) ? 'es' : 's'}`;
const main = $('#main');
function brandHtml() {   // the label stays on the same line as the name's last word
  if (!TAG) return esc(SITE);
  const i = SITE.lastIndexOf(' ');
  return `${esc(SITE.slice(0, i + 1))}<span class="nb">${esc(SITE.slice(i + 1))} <span class="beta">${esc(TAG)}</span></span>`;
}
const cleanCode = c => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
const fmtCode = c => c ? `${c.slice(0, 5)}-${c.slice(5)}` : '';
const joinUrl = c => `${location.origin}${BASE}join/${c}`;
function namesLine(a) {
  if (a.length <= 2) return a.join(' & ');
  if (a.length <= 4) return `${a.slice(0, -1).join(', ')} & ${a[a.length - 1]}`;
  return `${a.slice(0, 3).join(', ')} & ${a.length - 3} more`;
}

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch { /* private mode */ } },
};
/* An invite link opened before signing in is kept here until the person has an account. */
const pending = {
  get() { const v = store.get(P + 'invite', null); return v && v.code && Date.now() - v.t < 14 * 864e5 ? v : null; },
  set(code) { const c = cleanCode(code); if (c) store.set(P + 'invite', { code: c, t: Date.now() }); },
  clear() { store.del(P + 'invite'); },
};

/* ---------- Dates (always local, never UTC) ---------- */
const pad = n => String(n).padStart(2, '0');
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const parseISO = s => { const [y, m, d] = String(s).slice(0, 10).split('-').map(Number); return new Date(y, m - 1, d); };
const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const weekStart = d => addDays(d, -((d.getDay() - WEEK0 + 7) % 7));
const fmtUS = s => { const d = parseISO(s); return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`; };
const fmtStamp = ts => { const d = new Date(ts); return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()}`; };
const longDate = d => d.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
const dayName = d => d.toLocaleDateString('en-US', { weekday: 'long' });
const monthDay = d => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
const daysAgo = s => Math.round((today() - parseISO(s)) / 864e5);
function relDays(s) {
  const n = daysAgo(s);
  if (n <= 0) return n === 0 ? 'Today' : 'Upcoming';
  if (n === 1) return 'Yesterday';
  if (n < 14) return `${n} days ago`;
  if (n < 63) return `${Math.round(n / 7)} weeks ago`;
  const m = Math.round(n / 30.4);
  return m < 12 ? `${plural(m, 'month')} ago` : 'Over a year ago';
}
function fmtMin(m) {
  m = Math.round(+m || 0); if (!m) return '';
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} hr ${r} min` : `${h} hr`;
}

/* ---------- Icons ---------- */
const I = {
  star: '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linejoin="round"><path d="M12 3.3l2.6 5.5 6 .8-4.4 4.2 1.1 6L12 16.9l-5.3 2.9 1.1-6L3.4 9.6l6-.8z"/></svg>',
  check: '<svg viewBox="0 0 24 24" aria-hidden="true" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  x: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  minus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12h12"/></svg>',
  plus: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 6v12M6 12h12"/></svg>',
  prev: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 6l-6 6 6 6"/></svg>',
  next: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 6l6 6-6 6"/></svg>',
  search: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
  diamond: '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 0l7 7-7 7-7-7z"/></svg>',
  camera: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>',
};

/* ---------- State ---------- */
const S = {
  user: null, households: [], hid: null, household: null, invite: null, flash: '', signupEmail: '',
  me: null, members: [], recipes: [], ratings: [], cooks: [], notes: [], plan: [],
  photoUrls: {}, photoAt: 0, loadedAt: 0,
  q: '', view: Object.assign({ sort: 'course', protein: '', cuisine: '', time: '' }, store.get(P + 'view', {})),
  wk: weekStart(today()), scale: {}, histOpen: false, route: { name: '' }, menuY: 0, draft: null,
};
let API = null;

const COURSE_ORDER = ['Chicken', 'Poultry', 'Turkey', 'Beef', 'Pork', 'Lamb', 'Seafood', 'Fish', 'Vegetarian', 'Vegan', 'Pasta', 'Soup', 'Salad', 'Sides', 'Other'];
const PROTEINS = ['Chicken', 'Turkey', 'Beef', 'Pork', 'Lamb', 'Seafood', 'Vegetarian', 'Vegan'];
const CUISINES = ['American', 'Chinese', 'French', 'Greek', 'Indian', 'Italian', 'Japanese', 'Korean', 'Mediterranean', 'Mexican', 'Middle Eastern', 'Spanish', 'Thai', 'Vietnamese'];
const courseRank = c => { const i = COURSE_ORDER.indexOf(c); return i < 0 ? 50 : i; };
const byCourse = (a, b) => courseRank(a) - courseRank(b) || a.localeCompare(b);
const uniq = a => [...new Set(a)];
const byId = id => S.recipes.find(r => r.id === id);
const memberName = uid => (S.members.find(m => m.user_id === uid) || {}).name || 'Former member';

/* ---------- Data access: Supabase ---------- */
function liveApi() {
  const sb = window.supabase.createClient(CFG.supabaseUrl, CFG.supabaseKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  });
  const ok = ({ data, error }) => { if (error) throw error; return data; };
  const back = () => location.origin + BASE;   // where links in sign-up and reset emails land
  let uid = null, meta = {};
  const setUser = u => { uid = (u && u.id) || null; meta = (u && u.user_metadata) || {}; };
  async function soleMember(hid) {
    const rows = ok(await sb.from('household_members').select('user_id').eq('household_id', hid));
    return rows.length <= 1;
  }
  async function clearPhotos(hid) {   // before a household disappears, so its photos don't linger
    for (let i = 0; i < 100; i++) {
      const files = ok(await sb.storage.from('photos').list(hid, { limit: 100 }));
      if (!files || !files.length) return;
      ok(await sb.storage.from('photos').remove(files.map(f => `${hid}/${f.name}`)));
      if (files.length < 100) return;
    }
  }
  return {
    onAuth(fn) { sb.auth.onAuthStateChange((ev, s) => { setUser(s && s.user); fn(ev, s); }); },
    async session() { const { data } = await sb.auth.getSession(); setUser(data.session && data.session.user); return data.session; },
    userId: () => uid,
    userName: () => String(meta.name || '').trim().slice(0, 40),
    async email() { const { data } = await sb.auth.getUser(); return (data.user && data.user.email) || ''; },
    async signIn(email, password) { const d = ok(await sb.auth.signInWithPassword({ email, password })); setUser(d.user); },
    async signUp(email, password, name) {
      const d = ok(await sb.auth.signUp({ email, password, options: { emailRedirectTo: back(), data: { name } } }));
      if (d.session) setUser(d.user);
      return { confirm: !d.session };
    },
    async signOut() { await sb.auth.signOut(); },
    async sendReset(email) { ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: back() })); },
    async setPassword(password) { ok(await sb.auth.updateUser({ password })); },
    async households() {
      const rows = ok(await sb.from('household_members').select('household_id,name,role,joined_at,households(name)').eq('user_id', uid).order('joined_at'));
      return rows.map(r => ({ id: r.household_id, name: (r.households && r.households.name) || 'Household', myName: r.name, role: r.role }));
    },
    async loadAll(hid) {
      const since = iso(addDays(today(), -180));
      const rs = await Promise.all([
        sb.from('household_members').select('user_id,name,role,joined_at').eq('household_id', hid).order('joined_at'),
        sb.from('recipes').select('*').eq('household_id', hid).order('title'),
        sb.from('ratings').select('recipe_id,user_id,stars').eq('household_id', hid),
        sb.from('cooks').select('id,recipe_id,cooked_on,counted,created_at').eq('household_id', hid),
        sb.from('notes').select('id,recipe_id,body,author,created_at').eq('household_id', hid).order('created_at', { ascending: false }),
        sb.from('plan').select('id,plan_date,recipe_id').eq('household_id', hid).gte('plan_date', since),
      ]);
      const [members, recipes, ratings, cooks, notes, plan] = rs.map(ok);
      return { members, recipes, ratings, cooks, notes, plan };
    },
    async saveRecipe(r) {
      const row = recipeRow(r);
      if (r.id) return ok(await sb.from('recipes').update(row).eq('id', r.id).select().single());
      return ok(await sb.from('recipes').insert(Object.assign(row, { household_id: S.hid })).select().single());
    },
    async deleteRecipe(id) { ok(await sb.from('recipes').delete().eq('id', id)); },
    async setRating(recipe_id, stars) {
      if (!stars) { ok(await sb.from('ratings').delete().eq('recipe_id', recipe_id).eq('user_id', uid)); return; }
      ok(await sb.from('ratings').upsert({ recipe_id, user_id: uid, stars, updated_at: new Date().toISOString() }));
    },
    async addCook(recipe_id, cooked_on, counted) { return ok(await sb.from('cooks').insert({ recipe_id, cooked_on, counted }).select().single()); },
    async deleteCook(id) { ok(await sb.from('cooks').delete().eq('id', id)); },
    async addNote(recipe_id, body) { return ok(await sb.from('notes').insert({ recipe_id, body }).select().single()); },
    async deleteNote(id) { ok(await sb.from('notes').delete().eq('id', id)); },
    async addPlan(plan_date, recipe_id) { return ok(await sb.from('plan').insert({ plan_date, recipe_id }).select().single()); },
    async deletePlan(id) { ok(await sb.from('plan').delete().eq('id', id)); },
    async uploadPhoto(file) {
      const blob = await shrink(file);
      const path = `${S.hid}/${crypto.randomUUID()}.jpg`;   // one folder per household
      ok(await sb.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg', upsert: false }));
      return path;
    },
    async removePhoto(path) { if (path) await sb.storage.from('photos').remove([path]); },
    async photoUrls(paths) {
      if (!paths.length) return {};
      const data = ok(await sb.storage.from('photos').createSignedUrls(paths, 60 * 60 * 12));
      const out = {}; for (const d of data) if (d.signedUrl) out[d.path] = d.signedUrl; return out;
    },
    async importRecipe(url) {
      const { data, error } = await sb.functions.invoke(CFG.importFunction || 'import-recipe', { body: { url } });
      if (error) {
        let msg = error.message || 'the import service did not answer';
        try { const j = await error.context.json(); if (j && j.error) msg = j.error; } catch { /* not JSON */ }
        throw new Error(msg);
      }
      if (data && data.error) throw new Error(data.error);
      return data;
    },
    async createHousehold(name, myName) { return ok(await sb.rpc('create_household', { p_name: name, p_my_name: myName })); },
    async inviteInfo(code) { return ok(await sb.rpc('invite_info', { p_code: code })); },
    async joinHousehold(code, myName) { return ok(await sb.rpc('join_household', { p_code: code, p_my_name: myName })); },
    async invite(hid, fresh = false) { return ok(await sb.rpc('household_invite', { p_household: hid, p_fresh: fresh })); },
    async renameHousehold(hid, name) { ok(await sb.from('households').update({ name }).eq('id', hid)); },
    async setMyName(hid, name) { ok(await sb.from('household_members').update({ name }).eq('household_id', hid).eq('user_id', uid)); },
    async removeMember(hid, user) { ok(await sb.rpc('remove_member', { p_household: hid, p_user: user })); },
    async leaveHousehold(hid) {
      if (await soleMember(hid)) await clearPhotos(hid);
      ok(await sb.rpc('leave_household', { p_household: hid }));
    },
    async deleteAccount() {
      const mine = ok(await sb.from('household_members').select('household_id').eq('user_id', uid));
      for (const m of mine) if (await soleMember(m.household_id)) await clearPhotos(m.household_id);
      ok(await sb.rpc('delete_my_account'));
      await sb.auth.signOut({ scope: 'local' });
    },
  };
}

/* ---------- Data access: preview (in memory) ---------- */
function demoApi() {
  const db = demoSeed();
  let uid = 'u-jack', n = 1, fresh = 0;
  const nid = () => `demo-${Date.now().toString(36)}-${n++}`;
  const now = () => new Date().toISOString();
  const no = m => { throw new Error(m); };
  const mine = () => db.members.filter(m => m.user_id === uid);
  const isMem = hid => db.members.some(m => m.household_id === hid && m.user_id === uid);
  const code = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', b = crypto.getRandomValues(new Uint8Array(10)); return [...b].map(x => a[x % 32]).join(''); };
  const copy = x => Object.assign({}, x);
  const add = (k, row) => { const r = Object.assign({ id: nid(), household_id: (db.recipes.find(x => x.id === row.recipe_id) || {}).household_id }, row); db[k].push(r); return copy(r); };
  function leave(hid) {
    const me = db.members.find(m => m.household_id === hid && m.user_id === uid); if (!me) return;
    db.members = db.members.filter(m => m !== me);
    db.ratings = db.ratings.filter(r => !(r.household_id === hid && r.user_id === uid));
    const left = db.members.filter(m => m.household_id === hid);
    if (!left.length) {
      db.households = db.households.filter(h => h.id !== hid);
      for (const k of ['recipes', 'ratings', 'cooks', 'notes', 'plan', 'invites']) db[k] = db[k].filter(x => x.household_id !== hid);
    } else if (me.role === 'owner' && !left.some(m => m.role === 'owner')) left[0].role = 'owner';
  }
  return {
    demo: true,
    userId: () => uid,
    setUser(u) { uid = u; },
    newUser() { uid = `u-new-${++fresh}`; db.users[uid] = { name: ['Sam', 'Riley', 'Pat', 'Morgan', 'Jamie'][(fresh - 1) % 5] }; },
    demoUsers: () => ['u-jack', 'u-aly'].filter(u => db.users[u]).map(u => ({ id: u, name: db.users[u].name })),
    userName: () => (db.users[uid] || {}).name || '',
    async email() { return 'preview'; },
    async signOut() {},
    async households() {
      return mine().map(m => { const h = db.households.find(x => x.id === m.household_id); return { id: h.id, name: h.name, myName: m.name, role: m.role }; });
    },
    async loadAll(hid) {
      const f = k => db[k].filter(x => x.household_id === hid).map(copy);
      return { members: f('members').sort((a, b) => a.joined_at.localeCompare(b.joined_at)), recipes: f('recipes'), ratings: f('ratings'), cooks: f('cooks'), notes: f('notes'), plan: f('plan') };
    },
    async saveRecipe(r) {
      const row = Object.assign({ created_at: now() }, r, recipeRow(r), { id: r.id || nid(), household_id: r.household_id || S.hid, updated_at: now() });
      db.recipes = db.recipes.filter(x => x.id !== row.id).concat(row);
      return copy(row);
    },
    async deleteRecipe(id) { db.recipes = db.recipes.filter(x => x.id !== id); for (const k of ['ratings', 'cooks', 'notes', 'plan']) db[k] = db[k].filter(x => x.recipe_id !== id); },
    async setRating(recipe_id, stars) {
      db.ratings = db.ratings.filter(x => !(x.recipe_id === recipe_id && x.user_id === uid));
      if (stars) add('ratings', { recipe_id, user_id: uid, stars });
    },
    async addCook(recipe_id, cooked_on, counted) { return add('cooks', { recipe_id, cooked_on, counted, created_at: now() }); },
    async deleteCook(id) { db.cooks = db.cooks.filter(x => x.id !== id); },
    async addNote(recipe_id, body) { return add('notes', { recipe_id, body, author: uid, created_at: now() }); },
    async deleteNote(id) { db.notes = db.notes.filter(x => x.id !== id); },
    async addPlan(plan_date, recipe_id) { return add('plan', { plan_date, recipe_id }); },
    async deletePlan(id) { db.plan = db.plan.filter(x => x.id !== id); },
    async uploadPhoto(file) { return URL.createObjectURL(await shrink(file)); },
    async removePhoto() {},
    async photoUrls(paths) { const o = {}; for (const p of paths) o[p] = p; return o; },
    async importRecipe() { throw new Error('Importing from a link starts working once this app is connected to its Supabase project. In this preview, type a recipe in by hand'); },
    async createHousehold(name, myName) {
      if (mine().length >= 5) no('You can be in up to 5 households');
      const id = nid();
      db.households.push({ id, name });
      db.members.push({ household_id: id, user_id: uid, name: myName, role: 'owner', joined_at: now() });
      db.users[uid].name = db.users[uid].name || myName;
      return id;
    },
    async inviteInfo(c) {
      const i = db.invites.find(x => x.code === cleanCode(c) && !x.revoked); if (!i) return null;
      const h = db.households.find(x => x.id === i.household_id), m = db.members.find(x => x.household_id === i.household_id && x.user_id === i.created_by);
      return h ? { household: h.name, invited_by: m ? m.name : '' } : null;
    },
    async joinHousehold(c, myName) {
      const i = db.invites.find(x => x.code === cleanCode(c) && !x.revoked);
      if (!i) no('That invite code isn’t valid anymore. Ask for a new one');
      if (!isMem(i.household_id)) {
        if (mine().length >= 5) no('You can be in up to 5 households');
        db.members.push({ household_id: i.household_id, user_id: uid, name: myName, role: 'member', joined_at: now() });
        db.users[uid].name = db.users[uid].name || myName;
      }
      return i.household_id;
    },
    async invite(hid, again) {
      if (!isMem(hid)) no('You’re not in this household');
      if (again) db.invites.forEach(x => { if (x.household_id === hid) x.revoked = true; });
      let i = db.invites.find(x => x.household_id === hid && !x.revoked);
      if (!i) { i = { code: code(), household_id: hid, created_by: uid, expires_at: new Date(Date.now() + 14 * 864e5).toISOString(), revoked: false }; db.invites.push(i); }
      return { code: i.code, expires_at: i.expires_at };
    },
    async renameHousehold(hid, name) { db.households.find(x => x.id === hid).name = name; },
    async setMyName(hid, name) { db.members.find(m => m.household_id === hid && m.user_id === uid).name = name; },
    async removeMember(hid, user) {
      const me = db.members.find(m => m.household_id === hid && m.user_id === uid);
      if (!me || me.role !== 'owner') no('Only the household’s owner can remove people');
      db.members = db.members.filter(m => !(m.household_id === hid && m.user_id === user));
      db.ratings = db.ratings.filter(r => !(r.household_id === hid && r.user_id === user));
      db.invites.forEach(x => { if (x.household_id === hid) x.revoked = true; });
    },
    async leaveHousehold(hid) { leave(hid); },
    async deleteAccount() {
      for (const m of mine()) leave(m.household_id);
      db.notes = db.notes.filter(x => x.author !== uid);
      delete db.users[uid];
    },
  };
}

function recipeRow(r) {
  return {
    title: r.title, description: r.description || null, protein: r.protein || null, cuisine: r.cuisine || null,
    servings: r.servings || null, prep_minutes: r.prep_minutes ?? null, cook_minutes: r.cook_minutes ?? null,
    total_minutes: r.total_minutes ?? null, ingredients: r.ingredients || [], steps: r.steps || [],
    source_url: r.source_url || null, image_url: r.image_url || null, photo_path: r.photo_path || null,
  };
}

async function shrink(file, max = 1600) {
  let src;
  try { src = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch {
    src = await new Promise((res, rej) => {
      const im = new Image();
      im.onload = () => res(im);
      im.onerror = () => rej(new Error("that photo couldn't be read. Try a JPEG or PNG"));
      im.src = URL.createObjectURL(file);
    });
  }
  const w = src.width, h = src.height, k = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
  return await new Promise((res, rej) => c.toBlob(b => b ? res(b) : rej(new Error('the photo could not be prepared')), 'image/jpeg', 0.85));
}

/* ---------- Derived values ---------- */
function stats(id) {
  const cs = S.cooks.filter(c => c.recipe_id === id);
  let last = null; for (const c of cs) if (!last || c.cooked_on > last) last = c.cooked_on;
  const count = cs.filter(c => c.counted).length;
  const rs = S.members.map(m => ({ m, stars: (S.ratings.find(r => r.recipe_id === id && r.user_id === m.user_id) || {}).stars || 0 }));
  const rated = rs.filter(x => x.stars);
  const avg = rated.length ? rated.reduce((a, b) => a + b.stars, 0) / rated.length : 0;
  return { cs, last, count, rs, avg };
}
const thisWeekDates = () => { const s = weekStart(today()); return [iso(s), iso(addDays(s, 6))]; };
function onThisWeek(id) { const [a, b] = thisWeekDates(); return S.plan.some(p => p.recipe_id === id && p.plan_date >= a && p.plan_date <= b); }
function photoSrc(r) {
  if (r.photo_path) return /^blob:/.test(r.photo_path) ? r.photo_path : (S.photoUrls[r.photo_path] || '');
  return safeUrl(r.image_url);
}
async function loadPhotos(force) {
  if (force || Date.now() - S.photoAt > 6 * 3600e3) { S.photoUrls = {}; S.photoAt = Date.now(); }
  const need = uniq(S.recipes.map(r => r.photo_path).filter(p => p && !S.photoUrls[p]));
  if (!need.length) return;
  try { Object.assign(S.photoUrls, await API.photoUrls(need)); } catch { /* show placeholders */ }
}
async function loadData() {
  const d = await API.loadAll(S.hid);
  Object.assign(S, d);
  S.loadedAt = Date.now();
  S.me = S.members.find(m => m.user_id === API.userId()) || null;
  await loadPhotos();
}

/* ---------- Ingredient scaling ---------- */
const FR = { '½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875, '⅕': .2, '⅖': .4, '⅗': .6, '⅘': .8, '⅙': 1 / 6, '⅚': 5 / 6 };
const FRC = Object.keys(FR).join('');
const NUM = `(?:\\d+[ \\u00a0]+\\d+\\/\\d+|\\d+\\/\\d+|\\d+[ \\u00a0]*[${FRC}]|[${FRC}]|\\d+(?:\\.\\d+)?)`;
const QRE = new RegExp(`^(\\s*)(${NUM})(?:(\\s*(?:-|–|to)\\s*)(${NUM}))?`);
const FRE = new RegExp(`^(\\d*)\\s*([${FRC}])$`);
function qv(s) {
  s = String(s).replace(/ /g, ' ').trim();
  let m;
  if ((m = s.match(/^(\d+)\s+(\d+)\/(\d+)$/))) return +m[1] + (+m[3] ? m[2] / m[3] : 0);
  if ((m = s.match(/^(\d+)\/(\d+)$/))) return +m[2] ? m[1] / m[2] : NaN;
  if ((m = s.match(FRE))) return (+m[1] || 0) + FR[m[2]];
  return parseFloat(s);
}
function qf(x) {
  if (!isFinite(x) || x <= 0) return '';
  if (x >= 20) return String(Math.round(x));
  if (x >= 10) { const h = Math.round(x * 2) / 2; return h % 1 ? `${Math.floor(h)}½` : String(h); }
  const w = Math.floor(x), f = x - w;
  const opts = [[0, ''], [.125, '1/8'], [.25, '¼'], [1 / 3, '1/3'], [.5, '½'], [2 / 3, '2/3'], [.75, '¾'], [1, '']];
  let best = opts[0], d = 9;
  for (const o of opts) { const dd = Math.abs(f - o[0]); if (dd < d) { d = dd; best = o; } }
  const whole = w + (best[0] === 1 ? 1 : 0), frac = best[0] === 1 ? '' : best[1];
  if (!whole && !frac) return String(Math.round(x * 100) / 100);
  if (!frac) return String(whole);
  if (!whole) return frac;
  return frac.includes('/') ? `${whole} ${frac}` : `${whole}${frac}`;
}
function scaleLine(line, k) {
  const m = line.match(QRE);
  if (!m) return esc(line);
  const [all, lead, a, sep, b] = m;
  let qty = all.slice(lead.length);
  if (k !== 1) {
    const va = qv(a), vb = b ? qv(b) : NaN;
    if (isFinite(va)) qty = qf(va * k) + (b && isFinite(vb) ? sep + qf(vb * k) : '');
  }
  return `${esc(lead)}<span class="q">${esc(qty)}</span>${esc(line.slice(all.length))}`;
}
function sections(lines) {
  const out = [{ head: '', items: [] }];
  (lines || []).forEach((raw, i) => {
    const t = String(raw || '').trim();
    if (!t) return;
    const h = t.match(/^#+\s*(.+)$/);
    if (h) out.push({ head: h[1].trim(), items: [] });
    else out[out.length - 1].items.push({ t, i });
  });
  return out.filter((g, i) => i > 0 || g.items.length);
}
function scaleState(r) {
  const base = +r.servings || 0;
  const cur = S.scale[r.id] ?? (base || 1);
  return { base, cur, k: base ? cur / base : cur };
}

/* ---------- Check marks while cooking (kept on this device for 12 hours) ---------- */
function checks(id) {
  const c = store.get(P + 'ck-' + id, null);
  if (!c || Date.now() - c.t > 12 * 3600e3) return { t: Date.now(), i: [], s: [] };
  return c;
}

/* ---------- Small UI helpers ---------- */
function paint(el, html) {
  if (typeof el === 'string') el = $(el);
  if (!el) return;
  const a = document.activeElement;
  const fid = a && a !== document.body && el.contains(a) ? a.id : '';
  el.innerHTML = html;
  if (fid) { const n = document.getElementById(fid); if (n) n.focus({ preventScroll: true }); }
}
let toastTimer = 0;
function toast(msg, undo) {
  const box = $('#toast');
  const t = document.createElement('div'); t.className = 't';
  const p = document.createElement('span'); p.textContent = msg; t.append(p);
  const close = () => { clearTimeout(toastTimer); t.remove(); };
  if (undo) {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = 'Undo';
    b.addEventListener('click', async () => { close(); try { await undo(); } catch (e) { fail(e); } });
    t.append(b);
  }
  box.replaceChildren(t);
  const arm = ms => { clearTimeout(toastTimer); toastTimer = setTimeout(close, ms); };
  arm(undo ? 10000 : 5000);
  t.addEventListener('mouseenter', () => clearTimeout(toastTimer));
  t.addEventListener('focusin', () => clearTimeout(toastTimer));
  t.addEventListener('mouseleave', () => arm(4000));
}
function fail(e, what = "That didn't save") {
  console.error(e);
  const m = String((e && e.message) || e || '').replace(/\.$/, '');
  toast(`${what}${m ? ': ' + m : ''}. Please try again.`);
}
const dlg = $('#dlg');
let dlgReturn = null;
function openDialog(html) {
  dlgReturn = document.activeElement;
  dlg.innerHTML = html;
  if (!dlg.open) dlg.showModal();
  const f = $('[autofocus]', dlg); if (f) f.focus();
}
function closeDialog() { if (dlg.open) dlg.close(); }
dlg.addEventListener('close', () => {
  dlg.innerHTML = '';
  if (dlgReturn && document.contains(dlgReturn)) dlgReturn.focus({ preventScroll: true });
});
dlg.addEventListener('click', e => { if (e.target === dlg) closeDialog(); });
const dlgTop = title => `<div class="dlg-top"><h2 id="dlg-title">${esc(title)}</h2><button class="icon-btn" type="button" data-act="close" aria-label="Close">${I.x}</button></div>`;

/* Pictures that fail to load fall back to the monogram */
document.addEventListener('error', e => {
  const im = e.target;
  if (!(im instanceof HTMLImageElement)) return;
  const box = im.closest('.thumb,.ph'); if (!box) return;
  const s = document.createElement('span'); s.className = 'ini'; s.setAttribute('aria-hidden', 'true'); s.textContent = im.dataset.ini || '';
  const fig = box.closest('figure'); const cap = fig && fig.querySelector('.ph-src'); if (cap) cap.remove();
  im.replaceWith(s);
}, true);

function thumbHtml(r) {
  const src = photoSrc(r);
  return `<span class="thumb">${src
    ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" data-ini="${esc(initial(r.title))}">`
    : `<span class="ini" aria-hidden="true">${esc(initial(r.title))}</span>`}</span>`;
}
function starsRead(n, size = '') {
  return [1, 2, 3, 4, 5].map(i => I.star.replace('<svg', `<svg class="${i <= n ? 'on' : ''}${size}"`)).join('');
}

/* ---------- Shell ---------- */
function setNav(name) {
  $$('.tabs a').forEach(a => { if (a.dataset.nav === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
}
function showShell() {
  $('#top').hidden = false;
  document.body.classList.add('app');
  document.body.classList.toggle('no-hh', !S.hid);
  $('#brand').innerHTML = brandHtml();
  const nm = (S.me && S.me.name) || API.userName() || '';
  $('#acct-i').dataset.i = initial(nm);   // drawn by CSS so it isn't read as part of the button's name
  $('#acct-n').textContent = nm || 'Account';
  $('#acct-x').textContent = nm ? ', account' : '';
}
function hideShell() { $('#top').hidden = true; document.body.classList.remove('app'); }
function showDemoBar() {
  const bar = $('#demo-bar');
  bar.hidden = false;
  const u = API.userId();
  bar.innerHTML = `<span>Preview: changes reset when you reload.</span>
    <span class="seg" role="group" aria-label="Preview as">${API.demoUsers().map(m =>
      `<button type="button" data-act="demo-as" data-id="${esc(m.id)}" aria-pressed="${u === m.id}">${esc(m.name)}</button>`).join('')}<button type="button" data-act="demo-new" aria-pressed="${/^u-new/.test(u)}">New account</button></span>`;
}

/* ---------- Router ----------
   Each screen has its own address, like …/week, …/recipe/<id> or …/join/<code>, with no '#'.
   On GitHub Pages an address with no file behind it gets 404.html, a copy of index.html,
   so any of them can be opened, refreshed or shared. Links in the older #/ form still work. */
const WORDS = { r: 'recipe', new: 'add' };   // screen → word in the address, where they differ
const SCREENS = { recipe: 'r', add: 'new' };
function pathTo(name = 'menu', id = '') {
  if (!name || name === 'menu') return BASE;
  return BASE + (WORDS[name] || name) + (id ? '/' + encodeURIComponent(id) : '');
}
function here() {   // the screen the address bar names
  let p = location.pathname.startsWith(BASE) ? location.pathname.slice(BASE.length) : '';
  p = p.replace(/^index\.html$/, '').replace(/\/+$/, '');
  const i = p.indexOf('/'), word = i < 0 ? p : p.slice(0, i);
  let id = i < 0 ? '' : p.slice(i + 1);
  try { id = decodeURIComponent(id); } catch { /* keep it as typed */ }
  return { name: SCREENS[word] || word || 'menu', id };
}
function oldLink() {   // #/week → week, for links shared before the addresses changed
  const m = location.hash.match(/^#\/([^/]*)\/?(.*)$/);
  if (!m) return false;
  let id = m[2];
  try { id = decodeURIComponent(id); } catch { /* keep it as typed */ }
  history.replaceState(null, '', pathTo(SCREENS[m[1]] || m[1] || 'menu', id) + location.search);
  return true;
}
function tidyUrl() {   // a bare '#' left behind, e.g. once a sign-in link has been read
  if (!location.hash && /#$/.test(location.href)) history.replaceState(history.state, '', location.pathname + location.search);
}
function go(path, opts = {}) {   // show the screen for an address, adding it to the back button's history
  if (path !== location.pathname || location.hash) {
    history[opts.replace ? 'replaceState' : 'pushState'](null, '', path);
    route();
  } else if (opts.force) route();
}
function route(opts = {}) {
  if (/access_token|error_description|type=recovery/.test(location.hash)) return;
  if (!S.user) return;
  const prev = S.route.name;
  if (prev === 'menu') S.menuY = scrollY;
  const { name, id: arg } = here();
  S.route = { name, id: arg };
  if (name === 'join' && arg) viewJoin(arg);
  else if (name === 'welcome' || !S.hid || !S.me) { S.route.name = 'welcome'; viewWelcome(); }
  else if (name === 'r' && arg) viewRecipe(arg);
  else if (name === 'week') viewWeek();
  else if (name === 'new') viewEditor(null);
  else if (name === 'edit' && arg) viewEditor(arg);
  else if (name === 'household') viewHousehold();
  else { S.route.name = 'menu'; if (location.pathname !== BASE) history.replaceState(null, '', BASE); viewMenu(); }
  if (opts.keepScroll != null) scrollTo(0, opts.keepScroll);
  else if (S.route.name === 'menu' && prev === 'r') scrollTo(0, S.menuY);
  else scrollTo(0, 0);
  if (prev && !opts.quiet) { const h1 = $('h1', main); if (h1) h1.focus({ preventScroll: true }); }
}

/* ---------- Menu ---------- */
function filtered() {
  const q = S.q.trim().toLowerCase();
  const v = S.view;
  let list = S.recipes.filter(r => {
    if (v.protein && (r.protein || 'Other') !== v.protein) return false;
    if (v.cuisine && r.cuisine !== v.cuisine) return false;
    if (v.time && !(r.total_minutes && r.total_minutes <= +v.time)) return false;
    if (q) {
      const hay = [r.title, r.description, r.protein, r.cuisine, ...(r.ingredients || []),
        ...S.notes.filter(n => n.recipe_id === r.id).map(n => n.body)].join(' ').toLowerCase();
      if (!q.split(/\s+/).every(w => hay.includes(w))) return false;
    }
    return true;
  });
  const st = new Map(list.map(r => [r.id, stats(r.id)]));
  const t = r => r.title.toLowerCase();
  const sorters = {
    course: (a, b) => t(a).localeCompare(t(b)),
    az: (a, b) => t(a).localeCompare(t(b)),
    top: (a, b) => st.get(b.id).avg - st.get(a.id).avg || st.get(b.id).count - st.get(a.id).count || t(a).localeCompare(t(b)),
    longest: (a, b) => (st.get(a.id).last || '0000') .localeCompare(st.get(b.id).last || '0000') || t(a).localeCompare(t(b)),
    recent: (a, b) => (st.get(b.id).last || '0000').localeCompare(st.get(a.id).last || '0000') || t(a).localeCompare(t(b)),
    most: (a, b) => st.get(b.id).count - st.get(a.id).count || t(a).localeCompare(t(b)),
    quick: (a, b) => (a.total_minutes || 1e4) - (b.total_minutes || 1e4) || t(a).localeCompare(t(b)),
    newest: (a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')),
  };
  list.sort(sorters[v.sort] || sorters.course);
  return list;
}
function ratingsCompact(st) {
  if (st.rs.length > 3) {   // bigger households: your rating plus the average
    const mine = st.rs.find(x => S.me && x.m.user_id === S.me.user_id);
    const rated = st.rs.filter(x => x.stars);
    return (mine ? (mine.stars
      ? `<span class="r"><span>You</span>${I.star}<b>${mine.stars}</b><span class="sr"> out of 5</span></span>`
      : '<span class="r none"><span>You</span> <span aria-hidden="true">–</span><span class="sr"> not rated</span></span>') : '')
      + (rated.length ? `<span class="r"><span>Average</span>${I.star}<b>${Math.round(st.avg * 10) / 10}</b><span class="sr"> out of 5</span><span class="muted">, ${plural(rated.length, 'rating')}</span></span>` : '');
  }
  return st.rs.map(({ m, stars }) => stars
    ? `<span class="r"><span>${esc(m.name)}</span>${I.star}<b>${stars}</b><span class="sr"> out of 5</span></span>`
    : `<span class="r none"><span>${esc(m.name)}</span> <span aria-hidden="true">–</span><span class="sr"> not rated</span></span>`).join('');
}
function dishHtml(r) {
  const st = stats(r.id);
  const t = fmtMin(r.total_minutes);
  return `<li class="dish"><a href="${pathTo('r', r.id)}">
    ${thumbHtml(r)}
    <span class="d-body">
      <span class="d-head"><span class="d-title">${esc(r.title)}</span>${t ? `<span class="lead" aria-hidden="true"></span><span class="d-time"><span class="sr">, </span>${esc(t)}</span>` : ''}</span>
      ${r.description ? `<span class="d-desc">${esc(r.description)}</span>` : ''}
      <span class="d-meta">${ratingsCompact(st)}<span>${st.last ? `Last made ${fmtUS(st.last)}` : 'Not made yet'}</span>${st.count ? `<span>Made ${plural(st.count, 'time')}</span>` : ''}${onThisWeek(r.id) ? '<span class="wk">On this week’s plan</span>' : ''}</span>
    </span></a></li>`;
}
function tonightHtml() {
  const t = iso(today());
  const ps = S.plan.filter(p => p.plan_date === t).map(p => byId(p.recipe_id)).filter(Boolean);
  if (ps.length) return `<p class="tonight"><span class="it">Tonight</span>${ps.map(r => `<a href="${pathTo('r', r.id)}">${esc(r.title)}</a>`).join('<span aria-hidden="true">&amp;</span>')}</p>`;
  return `<p class="tonight"><span class="it">Tonight</span><span>Nothing planned.</span> <a href="${pathTo('week')}">Plan the week</a></p>`;
}
function viewMenu() {
  setNav('menu');
  document.title = `${S.household.name} · ${SITE}`;
  const proteins = uniq(S.recipes.map(r => r.protein || 'Other')).sort(byCourse);
  const cuisines = uniq(S.recipes.map(r => r.cuisine).filter(Boolean)).sort();
  const v = S.view;
  const opt = (val, label, cur) => `<option value="${esc(val)}"${val === cur ? ' selected' : ''}>${esc(label)}</option>`;
  main.innerHTML = `<div class="wrap view menu">
    <header class="mast">
      <p class="mast-who">${esc(namesLine(S.members.map(m => m.name)))}</p>
      <h1 tabindex="-1">${esc(S.household.name)}</h1>
      <div class="orn" aria-hidden="true">${I.diamond}</div>
      <p class="mast-date">${esc(longDate(today()))}</p>
      ${tonightHtml()}
      ${S.members.length < 2 ? `<p class="mast-invite"><a href="${pathTo('household')}">Invite the others</a> to plan dinners together.</p>` : ''}
    </header>
    ${S.recipes.length ? `<div class="tools" role="search" aria-label="Find a recipe">
      <div class="tools-row">
        <div class="srch"><label class="f" for="q">Search</label><div class="srch-in">${I.search}<input id="q" type="search" placeholder="Dish, ingredient or note" value="${esc(S.q)}" autocomplete="off"></div></div>
        <div class="t-sort"><label class="f" for="sort">Sort</label><select id="sort">
          ${opt('course', 'By course', v.sort)}${opt('top', 'Top rated', v.sort)}${opt('longest', 'Longest since made', v.sort)}${opt('recent', 'Recently made', v.sort)}${opt('most', 'Most made', v.sort)}${opt('quick', 'Quickest', v.sort)}${opt('az', 'A to Z', v.sort)}${opt('newest', 'Newest added', v.sort)}
        </select></div>
        <div><label class="f" for="cuis">Cuisine</label><select id="cuis">${opt('', 'All cuisines', v.cuisine)}${cuisines.map(c => opt(c, c, v.cuisine)).join('')}</select></div>
        <div><label class="f" for="tm">Time</label><select id="tm">${opt('', 'Any time', v.time)}${opt('30', '30 min or less', v.time)}${opt('45', '45 min or less', v.time)}${opt('60', '1 hr or less', v.time)}</select></div>
      </div>
      <div class="chips" role="group" aria-label="Course">
        <button type="button" class="chip" data-act="chip" data-v="" aria-pressed="${!v.protein}">All</button>
        ${proteins.map(p => `<button type="button" class="chip" data-act="chip" data-v="${esc(p)}" aria-pressed="${v.protein === p}">${esc(p)}</button>`).join('')}
      </div>
    </div>` : ''}
    <div id="list"></div>
  </div>`;
  renderList();
}
function renderList() {
  const box = $('#list'); if (!box) return;
  if (!S.recipes.length) {
    box.innerHTML = `<div class="empty"><h2>The menu is empty</h2><p>Add the first dinner your household loves, from a link or by hand.</p><a class="btn primary" href="${pathTo('new')}">Add a recipe</a></div>`;
    return;
  }
  const items = filtered();
  const v = S.view;
  const filteredOn = S.q || v.protein || v.cuisine || v.time;
  const count = `<p class="count-line" aria-live="polite"><span>${filteredOn ? `${items.length} of ${plural(S.recipes.length, 'dish')}` : plural(items.length, 'dish')}</span>${filteredOn ? '<button type="button" class="btn quiet small" data-act="clear-filters">Clear filters</button>' : ''}</p>`;
  if (!items.length) { box.innerHTML = count + `<div class="empty"><h2>Nothing matches</h2><p>Try a different word or clear the filters.</p></div>`; return; }
  if (v.sort === 'course') {
    const groups = new Map();
    for (const r of items) { const g = r.protein || 'Other'; if (!groups.has(g)) groups.set(g, []); groups.get(g).push(r); }
    box.innerHTML = count + [...groups.keys()].sort(byCourse).map((g, i) => {
      const rs = groups.get(g);
      return `<section aria-labelledby="c-${i}"><div class="course"><div><h2 id="c-${i}">${esc(g)}</h2><span class="n">${plural(rs.length, 'dish')}</span></div></div>
        <ul class="dishes">${rs.map(dishHtml).join('')}</ul></section>`;
    }).join('');
  } else {
    box.innerHTML = count + `<ul class="dishes flat">${items.map(dishHtml).join('')}</ul>`;
  }
}
function saveView() { store.set(P + 'view', S.view); }

/* ---------- Recipe page ---------- */
function viewRecipe(id) {
  setNav('');
  const r = byId(id);
  if (!r) {
    document.title = SITE;
    main.innerHTML = `<div class="wrap view"><div class="empty"><h1 tabindex="-1" class="it" style="font-size:40px;margin-bottom:10px">Not on the menu</h1><p>That recipe may have been deleted.</p><a class="btn" href="${pathTo()}">Back to the menu</a></div></div>`;
    return;
  }
  document.title = `${r.title} · ${SITE}`;
  const src = photoSrc(r);
  const facts = [['Total', fmtMin(r.total_minutes)], ['Prep', fmtMin(r.prep_minutes)], ['Cook', fmtMin(r.cook_minutes)], ['Serves', r.servings ? String(+r.servings) : '']]
    .filter(f => f[1]).map(([k, val]) => `<div><dt>${k}</dt><dd>${esc(val)}</dd></div>`).join('');
  const steps = sections(r.steps);
  const nSteps = steps.reduce((a, g) => a + g.items.length, 0);
  const sUrl = safeUrl(r.source_url);
  main.innerHTML = `<article class="wrap view recipe" aria-labelledby="r-title">
    <a class="back" href="${pathTo()}">‹ The menu</a>
    <header class="r-head">
      <div>
        ${r.protein || r.cuisine ? `<p class="r-kicker">${esc([r.protein, r.cuisine].filter(Boolean).join(' · '))}</p>` : ''}
        <h1 id="r-title" tabindex="-1">${esc(r.title)}</h1>
        ${r.description ? `<p class="r-dek">${esc(r.description)}</p>` : ''}
        ${facts ? `<dl class="facts">${facts}</dl>` : ''}
      </div>
      <figure class="r-photo">
        <div class="ph">${src ? `<img src="${esc(src)}" alt="Photo of ${esc(r.title)}" referrerpolicy="no-referrer" data-ini="${esc(initial(r.title))}">` : `<span class="ini" aria-hidden="true">${esc(initial(r.title))}</span>`}</div>
        <figcaption>
          <span class="btn small file-btn">${I.camera}<span>${r.photo_path ? 'Replace our photo' : 'Add our photo'}</span><input type="file" id="rp-file" accept="image/*" aria-label="${r.photo_path ? 'Replace our photo' : 'Add a photo of our version'}"></span>
          ${!r.photo_path && src ? '<span class="muted ph-src"> Photo from the original recipe</span>' : ''}
        </figcaption>
      </figure>
    </header>
    <div class="panel atable" id="atable">${tableHtml(r)}</div>
    <div class="cook">
      <section class="ingr" aria-labelledby="h-ingr">
        <div class="sec-head"><h2 id="h-ingr">Ingredients</h2><div id="scaler">${scalerHtml(r)}</div></div>
        <div id="ilist">${ingrHtml(r)}</div>
        <button type="button" class="btn quiet small reset" data-act="reset-checks">Clear check marks</button>
      </section>
      <section class="meth" aria-labelledby="h-meth">
        <div class="sec-head"><h2 id="h-meth">Method</h2><span class="muted">${plural(nSteps, 'step')}</span></div>
        <div id="slist">${stepsHtml(r)}</div>
      </section>
    </div>
    <section class="notes" aria-labelledby="h-notes">
      <h2 id="h-notes">Kitchen notes</h2>
      <p class="intro">Tweaks and reminders for next time.</p>
      <ul class="nlist" id="nlist">${notesHtml(r)}</ul>
      <form class="nform" id="nform">
        <label class="f" for="nbody">Add a note</label>
        <textarea id="nbody" rows="3" maxlength="2000" placeholder="e.g. Use half the salt it calls for"></textarea>
        <div class="row"><button class="btn primary" type="submit" id="nsave">Save note</button></div>
      </form>
    </section>
    <footer class="r-foot">
      ${sUrl ? `<a class="src" href="${esc(sUrl)}" target="_blank" rel="noopener noreferrer">Original recipe on ${esc(host(sUrl))}<span class="sr"> (opens in a new tab)</span></a>` : '<span class="src muted">Our own recipe</span>'}
      <a class="btn" href="${pathTo('edit', r.id)}">Edit recipe</a>
      <button type="button" class="btn danger" data-act="delete-recipe">Delete</button>
    </footer>
  </article>`;
}
function tableHtml(r) {
  const st = stats(r.id);
  return `<section class="rates">${st.rs.map(({ m, stars }) => m.user_id === (S.me && S.me.user_id) ? `<fieldset class="stars" id="my-stars">
      <legend class="h-sm">${esc(m.name)}’s rating<span class="sr"> (yours)</span></legend>
      ${starInputs(stars)}
    </fieldset>`
    : `<div><h2 class="h-sm">${esc(m.name)}’s rating</h2>
      <div class="read-stars">${stars ? `${starsRead(stars)}<span class="sr">${stars} out of 5 stars</span>` : '<span class="none">Not rated yet</span>'}</div></div>`).join('')}</section>`
    + `<section class="lastmade" id="lastmade">${lastMadeHtml(r)}</section>`;
}
function starInputs(cur) {
  return [1, 2, 3, 4, 5].map(n => `<input class="sr" type="radio" name="rate" id="rate-${n}" value="${n}"${cur === n ? ' checked' : ''}><label class="star${n <= cur ? ' on' : ''}" for="rate-${n}">${I.star}<span class="sr">${plural(n, 'star')}</span></label>`).join('')
    + (cur ? '<button type="button" class="btn quiet small clear" id="rate-clear" data-act="clear-rate">Clear</button>' : '');
}
function lastMadeHtml(r) {
  const st = stats(r.id);
  const hist = [...st.cs].sort((a, b) => b.cooked_on.localeCompare(a.cooked_on));
  return `<h2 class="h-sm">Last made</h2>
    <p class="big">${st.last ? fmtUS(st.last) : 'Not yet'}</p>
    <p class="sub">${st.last ? `${relDays(st.last)} · ` : ''}${st.count ? `Made ${plural(st.count, 'time')}` : 'No times counted yet'}</p>
    <div class="acts">
      <button type="button" class="btn primary" id="b-made" data-act="made-today">${I.check}<span>Made it today</span></button>
      <button type="button" class="btn" id="b-made-o" data-act="made-other">Other date</button>
      <button type="button" class="btn" id="b-plan" data-act="plan-recipe">Add to a day</button>
    </div>
    ${hist.length ? `<details class="history" id="hist"${S.histOpen ? ' open' : ''}><summary>History</summary><ul>${hist.map(c =>
      `<li><span>${fmtUS(c.cooked_on)}${c.counted ? '' : ' <span class="muted">(not counted)</span>'}</span><button type="button" class="btn quiet small" id="dc-${esc(c.id)}" data-act="del-cook" data-id="${esc(c.id)}" aria-label="Remove ${fmtUS(c.cooked_on)}">Remove</button></li>`).join('')}</ul></details>` : ''}`;
}
function scalerHtml(r) {
  const { base, cur, k } = scaleState(r);
  const label = base ? `Serves ${qf(cur)}` : (k === 1 ? 'Single batch' : `${qf(cur)} × batch`);
  return `<div class="scaler" role="group" aria-label="Servings">
      <button type="button" class="icon-btn" id="sc-dn" data-act="scale" data-d="-1" aria-label="Fewer servings"${(base ? cur <= 1 : cur <= .5) ? ' disabled' : ''}>${I.minus}</button>
      <output id="srv" aria-live="polite">${esc(label)}</output>
      <button type="button" class="icon-btn" id="sc-up" data-act="scale" data-d="1" aria-label="More servings">${I.plus}</button>
    </div>`;
}
function ingrHtml(r) {
  const { base, k } = scaleState(r);
  const ck = checks(r.id).i;
  const groups = sections(r.ingredients);
  if (!groups.length) return '<p class="muted" style="padding:14px 0">No ingredients yet. Add them from Edit recipe.</p>';
  return (k !== 1 ? `<p class="scaled">Amounts scaled from ${base ? `${+base} servings` : 'the original'}. Check seasoning to taste.</p>` : '')
    + groups.map(g => `${g.head ? `<h3 class="sub">${esc(g.head)}</h3>` : ''}<ul class="ilist">${g.items.map(({ t, i }) => {
      const done = ck.includes(i);
      return `<li class="${done ? 'done' : ''}"><label><input type="checkbox" data-ck="i" data-ix="${i}" id="ck-i-${i}"${done ? ' checked' : ''}><span>${scaleLine(t, k)}</span></label></li>`;
    }).join('')}</ul>`).join('');
}
function stepsHtml(r) {
  const ck = checks(r.id).s;
  const groups = sections(r.steps);
  if (!groups.length) return '<p class="muted" style="padding:14px 0">No steps yet. Add them from Edit recipe.</p>';
  let n = 0;
  return groups.map(g => `${g.head ? `<h3 class="sub">${esc(g.head)}</h3>` : ''}<ol class="slist" start="${n + 1}">${g.items.map(({ t, i }) => {
    n++;
    const done = ck.includes(i);
    return `<li class="${done ? 'done' : ''}"><label><input type="checkbox" data-ck="s" data-ix="${i}" id="ck-s-${i}"${done ? ' checked' : ''}><span class="num" aria-hidden="true">${n}</span><span class="s-text"><span class="sr">Step ${n}: </span>${esc(t)}</span></label></li>`;
  }).join('')}</ol>`).join('');
}
function notesHtml(r) {
  const ns = S.notes.filter(n => n.recipe_id === r.id).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  if (!ns.length) return '';
  return ns.map(n => {
    const who = memberName(n.author);
    const mine = S.me && n.author === S.me.user_id;
    return `<li><span class="who" aria-hidden="true">${esc(initial(who))}</span>
      <div><p class="body">${esc(n.body)}</p><p class="by">${esc(who)} · ${fmtStamp(n.created_at)}</p></div>
      ${mine ? `<button type="button" class="btn quiet small" id="dn-${esc(n.id)}" data-act="del-note" data-id="${esc(n.id)}" aria-label="Delete your note from ${fmtStamp(n.created_at)}">Delete</button>` : '<span></span>'}</li>`;
  }).join('');
}
function refreshRecipeBits(id) {
  const r = byId(id); if (!r) return;
  if (S.route.name === 'r' && S.route.id === id) paint('#lastmade', lastMadeHtml(r));
  if (S.route.name === 'week') paint('#days', daysHtml());
}

/* ---------- Actions ---------- */
async function madeOn(recipeId, dateStr, counted = true) {
  if (S.cooks.some(c => c.recipe_id === recipeId && c.cooked_on === dateStr)) { toast(`Already logged for ${fmtUS(dateStr)}`); return; }
  try {
    const row = await API.addCook(recipeId, dateStr, counted);
    S.cooks.push(row);
    refreshRecipeBits(recipeId);
    toast(`Logged as made on ${fmtUS(dateStr)}`, async () => {
      await API.deleteCook(row.id);
      S.cooks = S.cooks.filter(c => c.id !== row.id);
      refreshRecipeBits(recipeId);
      toast('Removed from the history');
    });
  } catch (e) { fail(e); }
}
async function setRating(recipeId, stars) {
  const me = S.me.user_id;
  const prev = S.ratings.find(x => x.recipe_id === recipeId && x.user_id === me);
  const before = prev ? prev.stars : 0;
  const apply = n => {
    S.ratings = S.ratings.filter(x => !(x.recipe_id === recipeId && x.user_id === me));
    if (n) S.ratings.push({ recipe_id: recipeId, user_id: me, stars: n });
    paint('#my-stars', `<legend class="h-sm">${esc(S.me.name)}’s rating<span class="sr"> (yours)</span></legend>${starInputs(n)}`);
  };
  apply(stars);
  if (!stars) { const r1 = $('#rate-1'); if (r1) r1.focus(); }
  try { await API.setRating(recipeId, stars); toast(stars ? `Your rating is saved: ${stars} out of 5` : 'Your rating is cleared'); }
  catch (e) { apply(before); fail(e); }
}
function addToDayDialog(recipeId) {
  const r = byId(recipeId);
  const s = weekStart(today());
  const t = iso(today());
  const block = (label, start) => `<p class="daypick-h">${label}</p><div class="daypick">${[0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = addDays(start, i), di = iso(d);
    const taken = S.plan.filter(p => p.plan_date === di).map(p => (byId(p.recipe_id) || {}).title).filter(Boolean);
    return `<button type="button" class="${di === t ? 'today' : ''}" data-act="plan-on" data-date="${di}" data-id="${esc(recipeId)}"><b>${dayName(d)}</b><span>${monthDay(d)}${taken.length ? ` · ${esc(taken.join(', '))}` : ''}</span></button>`;
  }).join('')}</div>`;
  openDialog(`<div class="dlg-in">${dlgTop(`Plan ${r ? r.title : 'this dinner'}`)}${block('This week', s)}${block('Next week', addDays(s, 7))}</div>`);
}
function madeOtherDialog(recipeId) {
  openDialog(`<form class="dlg-in" id="madeform" data-id="${esc(recipeId)}">${dlgTop('When did you make it?')}
    <div><label class="f" for="md-date">Date</label><input type="date" id="md-date" value="${iso(today())}" max="${iso(today())}" required autofocus></div>
    <label class="check"><input type="checkbox" id="md-count" checked><span>Count this toward the number of times we’ve made it<span class="hint" style="display:block">Turn this off when filling in a date from before we started using the menu.</span></span></label>
    <div class="acts"><button type="button" class="btn quiet" data-act="close">Cancel</button><button type="submit" class="btn primary">Save date</button></div>
  </form>`);
}
function confirmDialog(title, body, okLabel, onOk) {
  openDialog(`<div class="dlg-in">${dlgTop(title)}<p>${esc(body)}</p>
    <div class="acts"><button type="button" class="btn quiet" data-act="close" autofocus>Cancel</button><button type="button" class="btn primary" id="dlg-ok">${esc(okLabel)}</button></div></div>`);
  $('#dlg-ok').addEventListener('click', async () => { closeDialog(); await onOk(); });
}
async function accountDialog() {
  const email = await API.email().catch(() => '');
  const others = S.households.filter(x => x.id !== S.hid);
  const nm = (S.me && S.me.name) || API.userName() || 'Account';
  openDialog(`<div class="dlg-in">${dlgTop(nm)}
    ${email && !API.demo ? `<p class="muted">Signed in as ${esc(email)}</p>` : API.demo ? '<p class="muted">This is the preview. Signing in, passwords and email start working once the app is connected.</p>' : ''}
    <ul class="menu-list">
      ${S.hid ? `<li><button type="button" data-act="go-household">${esc(S.household.name)}: people and invites</button></li>` : ''}
      ${others.map(x => `<li><button type="button" data-act="switch-hh" data-id="${esc(x.id)}">Switch to ${esc(x.name)}</button></li>`).join('')}
      ${S.hid ? '' : '<li><button type="button" data-act="delete-account">Delete my account</button></li>'}
      ${API.demo ? '' : '<li><button type="button" data-act="chpw">Change password</button></li>'}
      ${S.hid ? '<li><button type="button" data-act="backup">Download a backup of our recipes</button></li>' : ''}
      ${API.demo ? '' : '<li><button type="button" data-act="signout">Sign out</button></li>'}
    </ul></div>`);
}
function passwordDialog() {
  openDialog(`<form class="dlg-in" id="pwform">${dlgTop('Change password')}
    <div><label class="f" for="pw-new">New password</label><div class="pw"><input type="password" id="pw-new" autocomplete="new-password" minlength="8" required autofocus><button type="button" data-act="pw-toggle" aria-pressed="false" aria-controls="pw-new">Show</button></div><p class="hint">At least 8 characters.</p></div>
    <p class="err" id="pw-err" role="alert" hidden></p>
    <div class="acts"><button type="button" class="btn quiet" data-act="close">Cancel</button><button type="submit" class="btn primary">Save password</button></div>
  </form>`);
}
function backup() {
  const data = { exported_at: new Date().toISOString(), site: SITE, household: S.household && S.household.name, members: S.members, recipes: S.recipes, ratings: S.ratings, cooks: S.cooks, notes: S.notes, plan: S.plan };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `menu-backup-${iso(today())}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  toast('Backup downloaded. Photos stay in Supabase.');
}

/* ---------- This week ---------- */
function viewWeek() {
  setNav('week');
  const s = S.wk, e = addDays(s, 6);
  const diff = Math.round((s - weekStart(today())) / 864e5);
  const title = diff === 0 ? 'This week' : diff === 7 ? 'Next week' : diff === -7 ? 'Last week' : `Week of ${monthDay(s)}`;
  document.title = `${title} · ${SITE}`;
  const sameMonth = s.getMonth() === e.getMonth();
  const range = `${s.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })} – ${sameMonth ? e.getDate() : e.toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}, ${e.getFullYear()}`;
  main.innerHTML = `<div class="wrap view week">
    <div class="wk-head">
      <div><h1 tabindex="-1">${esc(title)}</h1><p class="wk-range">${esc(range)}</p></div>
      <div class="wk-nav">
        <button type="button" class="icon-btn" data-act="wk" data-d="-7" aria-label="Previous week">${I.prev}</button>
        ${diff ? '<button type="button" class="btn small" data-act="wk" data-d="0">Back to this week</button>' : ''}
        <button type="button" class="icon-btn" data-act="wk" data-d="7" aria-label="Next week">${I.next}</button>
      </div>
    </div>
    <ol class="days" id="days">${daysHtml()}</ol>
    ${ideasHtml()}
  </div>`;
}
function daysHtml() {
  const t = iso(today());
  return [0, 1, 2, 3, 4, 5, 6].map(i => {
    const d = addDays(S.wk, i), di = iso(d);
    const ps = S.plan.filter(p => p.plan_date === di);
    return `<li class="day${di === t ? ' today' : ''}">
      <h2>${dayName(d)}<small>${di === t ? 'Today · ' : ''}${monthDay(d)}</small></h2>
      <div>
        ${ps.length ? `<ul class="plans">${ps.map(p => {
          const r = byId(p.recipe_id); if (!r) return '';
          const made = S.cooks.some(c => c.recipe_id === r.id && c.cooked_on === di);
          return `<li class="plan"><a class="p-title" href="${pathTo('r', r.id)}">${esc(r.title)}</a><span class="lead" aria-hidden="true"></span>
            ${made ? `<span class="made">${I.check}Made</span>` : di <= t ? `<button type="button" class="btn small" id="pm-${esc(p.id)}" data-act="plan-made" data-id="${esc(p.id)}">Mark made<span class="sr"> on ${dayName(d)}</span></button>` : ''}
            <button type="button" class="btn quiet small" id="pr-${esc(p.id)}" data-act="plan-remove" data-id="${esc(p.id)}" aria-label="Remove ${esc(r.title)} from ${dayName(d)}">Remove</button></li>`;
        }).join('')}</ul>` : ''}
        <button type="button" class="btn quiet small add" id="add-${di}" data-act="plan-add" data-date="${di}">+ Add dinner<span class="sr"> for ${dayName(d)}</span></button>
      </div></li>`;
  }).join('');
}
function ideasHtml() {
  const [a, b] = [iso(S.wk), iso(addDays(S.wk, 6))];
  const planned = new Set(S.plan.filter(p => p.plan_date >= a && p.plan_date <= b).map(p => p.recipe_id));
  const list = S.recipes.filter(r => !planned.has(r.id)).map(r => ({ r, st: stats(r.id) }))
    .filter(x => x.st.avg >= 4 && x.st.last && daysAgo(x.st.last) >= 21)
    .sort((x, y) => x.st.last.localeCompare(y.st.last)).slice(0, 4);
  if (!list.length) return '';
  return `<section class="ideas" aria-labelledby="h-ideas"><h2 id="h-ideas">Due for a comeback</h2><p class="intro">Favorites you haven’t made in three weeks or more.</p>
    <ul class="dishes flat">${list.map(x => dishHtml(x.r)).join('')}</ul></section>`;
}
function pickItems(q, date) {
  q = q.trim().toLowerCase();
  const rows = S.recipes.map(r => ({ r, st: stats(r.id) }))
    .filter(x => !q || (x.r.title + ' ' + (x.r.protein || '') + ' ' + (x.r.cuisine || '')).toLowerCase().includes(q))
    .sort((x, y) => (x.st.last || '0000').localeCompare(y.st.last || '0000') || x.r.title.localeCompare(y.r.title));
  if (!rows.length) return '<li class="muted" style="padding:14px 4px">No recipes match.</li>';
  return rows.map(({ r, st }) => `<li><button type="button" data-act="pick" data-id="${esc(r.id)}" data-date="${date}"><span class="pt">${esc(r.title)}</span><span class="pm">${st.last ? `Last ${fmtUS(st.last)}` : 'Not made yet'}</span></button></li>`).join('');
}
async function addPlan(date, recipeId) {
  try {
    const row = await API.addPlan(date, recipeId);
    S.plan.push(row);
    if (S.route.name === 'week') paint('#days', daysHtml());
    const r = byId(recipeId);
    toast(`${r ? r.title : 'Dinner'} is on for ${dayName(parseISO(date))}, ${monthDay(parseISO(date))}`, async () => {
      await API.deletePlan(row.id);
      S.plan = S.plan.filter(p => p.id !== row.id);
      if (S.route.name === 'week') paint('#days', daysHtml());
    });
  } catch (e) { fail(e); }
}

/* ---------- Editor ---------- */
function guessProtein(lines) {
  const t = ' ' + lines.join(' ').toLowerCase().replace(/(chicken|beef|vegetable|fish|bone)\s+(stock|broth|bouillon|base)|fish sauce|oyster sauce/g, ' ') + ' ';
  const has = re => re.test(t);
  if (has(/\b(shrimp|prawns?|salmon|cod|tuna|halibut|tilapia|scallops?|crab|lobster|mussels?|clams?|fish|trout|mahi)\b/)) return 'Seafood';
  if (has(/\bturkey\b/)) return 'Turkey';
  if (has(/\bchicken\b/)) return 'Chicken';
  if (has(/\b(beef|steak|brisket|chuck|sirloin|short ribs?)\b/)) return 'Beef';
  if (has(/\b(pork|sausages?|bacon|ham|prosciutto|pancetta|chorizo)\b/)) return 'Pork';
  if (has(/\blamb\b/)) return 'Lamb';
  return 'Vegetarian';
}
function viewEditor(id) {
  setNav(id ? '' : 'new');
  const r = id ? byId(id) : null;
  if (id && !r) { viewRecipe(id); return; }
  const d = r || { title: '', description: '', protein: '', cuisine: '', servings: '', prep_minutes: '', cook_minutes: '', total_minutes: '', ingredients: [], steps: [], source_url: '', image_url: '', photo_path: '' };
  S.draft = { photo_path: d.photo_path || '', image_url: d.image_url || '', file: null, preview: '' };
  document.title = `${r ? 'Edit recipe' : 'Add a recipe'} · ${SITE}`;
  const val = v => esc(v ?? '');
  const cuisines = uniq([...CUISINES, ...S.recipes.map(x => x.cuisine).filter(Boolean)]).sort();
  const proteins = uniq([...PROTEINS, ...S.recipes.map(x => x.protein).filter(Boolean)]).sort(byCourse);
  main.innerHTML = `<div class="wrap view"><form class="ed" id="ed" novalidate>
    <a class="back" href="${r ? pathTo('r', r.id) : pathTo()}">‹ ${r ? 'Back to the recipe' : 'The menu'}</a>
    <h1 tabindex="-1">${r ? 'Edit recipe' : 'Add a recipe'}</h1>
    <p class="intro">${r ? 'Changes show up for everyone in the household as soon as you save.' : 'Paste a link to fill this in from the recipe’s page, or type it in yourself.'}</p>
    <section class="importer" aria-labelledby="imp-h">
      <h2 class="imp-h" id="imp-h">${r ? 'Fill in again from a link' : 'From a link'}</h2>
      <label class="f" for="imp-url">Recipe link</label>
      <div class="row"><input type="url" id="imp-url" inputmode="url" placeholder="https://" value="${r ? val(d.source_url) : ''}" autocomplete="off"><button type="button" class="btn primary" id="imp-go" data-act="import">Fill in</button></div>
      <p class="status" id="imp-status" role="status"></p>
    </section>
    <fieldset>
      <legend>The dish</legend>
      <div class="fld"><label class="f" for="f-title">Name <span class="muted">(required)</span></label><input type="text" id="f-title" value="${val(d.title)}" required maxlength="200" aria-describedby="f-title-err"><p class="err" id="f-title-err" hidden>Give the recipe a name.</p></div>
      <div class="fld"><label class="f" for="f-desc">Menu description</label><input type="text" id="f-desc" value="${val(d.description)}" maxlength="240" aria-describedby="f-desc-h"><p class="hint" id="f-desc-h">One line, like a restaurant menu: “crisp skin, lemon and garlic pan sauce.”</p></div>
      <div class="grid2">
        <div class="fld"><label class="f" for="f-protein">Course</label><input type="text" id="f-protein" list="dl-protein" value="${val(d.protein)}" maxlength="40" aria-describedby="f-protein-h"><p class="hint" id="f-protein-h">Groups the menu: Chicken, Beef, Seafood…</p></div>
        <div class="fld"><label class="f" for="f-cuisine">Cuisine</label><input type="text" id="f-cuisine" list="dl-cuisine" value="${val(d.cuisine)}" maxlength="40"></div>
      </div>
      <div class="grid3">
        <div class="fld"><label class="f" for="f-serv">Serves</label><input type="number" id="f-serv" min="1" max="99" step="1" inputmode="numeric" value="${val(d.servings)}"></div>
        <div class="fld"><label class="f" for="f-prep">Prep (min)</label><input type="number" id="f-prep" min="0" max="2000" inputmode="numeric" value="${val(d.prep_minutes)}"></div>
        <div class="fld"><label class="f" for="f-cook">Cook (min)</label><input type="number" id="f-cook" min="0" max="2000" inputmode="numeric" value="${val(d.cook_minutes)}"></div>
        <div class="fld"><label class="f" for="f-total">Total (min)</label><input type="number" id="f-total" min="0" max="4000" inputmode="numeric" value="${val(d.total_minutes)}" aria-describedby="f-total-h"><p class="hint" id="f-total-h">Left blank, it’s prep plus cook.</p></div>
      </div>
      <datalist id="dl-protein">${proteins.map(p => `<option value="${esc(p)}">`).join('')}</datalist>
      <datalist id="dl-cuisine">${cuisines.map(c => `<option value="${esc(c)}">`).join('')}</datalist>
    </fieldset>
    <fieldset>
      <legend>Photo</legend>
      <div class="ph-edit" id="ph-edit">${photoEditHtml(d.title)}</div>
    </fieldset>
    <fieldset>
      <legend>Ingredients</legend>
      <label class="f" for="f-ingr">One ingredient per line</label>
      <textarea id="f-ingr" rows="11" aria-describedby="f-ingr-h">${esc((d.ingredients || []).join('\n'))}</textarea>
      <p class="hint" id="f-ingr-h">Start a line with # to add a heading, like “# For the sauce”. Amounts at the start of a line scale with servings.</p>
    </fieldset>
    <fieldset>
      <legend>Method</legend>
      <label class="f" for="f-steps">One step per line</label>
      <textarea id="f-steps" rows="12" aria-describedby="f-steps-h">${esc((d.steps || []).join('\n'))}</textarea>
      <p class="hint" id="f-steps-h">Keep each step short. A line starting with # becomes a heading.</p>
    </fieldset>
    <fieldset>
      <legend>Source</legend>
      <label class="f" for="f-src">Original recipe link</label>
      <input type="url" id="f-src" inputmode="url" value="${val(d.source_url)}" placeholder="https://">
    </fieldset>
    <p class="err" id="ed-err" role="alert" hidden></p>
    <div class="ed-acts">
      <button type="submit" class="btn primary" id="ed-save">Save recipe</button>
      <a class="btn quiet" href="${r ? pathTo('r', r.id) : pathTo()}">Cancel</a>
      <span class="spacer"></span>
      ${r ? '<button type="button" class="btn danger" data-act="delete-recipe">Delete recipe</button>' : ''}
    </div>
  </form></div>`;
}
function photoEditHtml(title) {
  const D = S.draft;
  const src = D.preview || (D.photo_path ? (/^blob:/.test(D.photo_path) ? D.photo_path : S.photoUrls[D.photo_path]) : '') || safeUrl(D.image_url);
  const has = !!src;
  const hint = D.preview ? 'This photo will be saved with the recipe.' : D.photo_path ? 'Your photo of the dish.' : D.image_url ? 'Photo from the recipe’s website. Add your own any time.' : 'Add a photo of your version, from your phone or computer.';
  return `<div class="ph">${has ? `<img src="${esc(src)}" alt="" referrerpolicy="no-referrer" data-ini="${esc(initial(title))}">` : `<span class="ini" aria-hidden="true">${esc(initial(title || 'R'))}</span>`}</div>
    <div><div class="acts">
      <span class="btn file-btn">${I.camera}<span>${D.photo_path || D.preview ? 'Replace photo' : 'Upload a photo'}</span><input type="file" id="ph-file" accept="image/*" aria-label="${D.photo_path || D.preview ? 'Replace photo' : 'Upload a photo'}"></span>
      ${has ? '<button type="button" class="btn quiet" id="ph-rm" data-act="ph-remove">Remove photo</button>' : ''}
    </div><p class="hint">${hint}</p></div>`;
}
const numOrNull = v => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : null; };
const lines = v => String(v || '').split(/\r?\n/).map(s => s.replace(/^\s*(?:[-•*▢□]|\d+[.)])\s+/, '').trim()).filter(Boolean);
async function doImport() {
  const inp = $('#imp-url'), st = $('#imp-status'), go = $('#imp-go');
  const url = inp.value.trim();
  if (!/^https?:\/\/\S+$/i.test(url)) { st.textContent = 'Paste the full link, starting with https://'; inp.focus(); return; }
  go.disabled = true; st.textContent = 'Reading the recipe…';
  try {
    const d = await API.importRecipe(url);
    const set = (sel, v) => { const el = $(sel); if (el && v != null && v !== '') el.value = v; };
    set('#f-title', d.title); set('#f-desc', d.description); set('#f-cuisine', d.cuisine);
    set('#f-serv', d.servings); set('#f-prep', d.prep_minutes); set('#f-cook', d.cook_minutes); set('#f-total', d.total_minutes);
    if (d.ingredients && d.ingredients.length) $('#f-ingr').value = d.ingredients.join('\n');
    if (d.steps && d.steps.length) $('#f-steps').value = d.steps.join('\n');
    $('#f-src').value = d.source_url || url;
    if (!$('#f-protein').value) $('#f-protein').value = guessProtein(d.ingredients || []);
    if (d.image_url) { S.draft.image_url = d.image_url; paint('#ph-edit', photoEditHtml(d.title)); }
    const missing = !(d.ingredients || []).length || !(d.steps || []).length;
    st.textContent = missing
      ? `Got what we could from ${host(url)}. Some parts were missing, so fill those in below.`
      : `Filled in from ${host(url)}. Give it a once-over, trim anything you don’t need, then save.`;
    $('#f-title').focus();
  } catch (e) {
    st.textContent = `Couldn’t read that page: ${String(e.message || e).replace(/\.$/, '')}. You can still type the recipe in below.`;
  } finally { go.disabled = false; }
}
async function saveEditor() {
  const err = $('#ed-err'); err.hidden = true;
  const title = $('#f-title').value.trim();
  const tErr = $('#f-title-err');
  if (!title) { tErr.hidden = false; $('#f-title').setAttribute('aria-invalid', 'true'); $('#f-title').focus(); return; }
  tErr.hidden = true; $('#f-title').removeAttribute('aria-invalid');
  const id = S.route.name === 'edit' ? S.route.id : null;
  const old = id ? byId(id) : null;
  const prep = numOrNull($('#f-prep').value), cook = numOrNull($('#f-cook').value);
  let total = numOrNull($('#f-total').value);
  if (total == null && (prep != null || cook != null)) total = (prep || 0) + (cook || 0);
  const serv = numOrNull($('#f-serv').value);
  const rec = Object.assign({}, old || {}, {
    title, description: $('#f-desc').value.trim(), protein: $('#f-protein').value.trim(), cuisine: $('#f-cuisine').value.trim(),
    servings: serv || null, prep_minutes: prep, cook_minutes: cook, total_minutes: total,
    ingredients: lines($('#f-ingr').value).map(s => s.replace(/^#\s*/, '# ').replace(/^# $/, '')), steps: lines($('#f-steps').value),
    source_url: safeUrl($('#f-src').value) || null, image_url: safeUrl(S.draft.image_url) || null, photo_path: S.draft.photo_path || null,
  });
  if (old) rec.id = old.id;
  const btn = $('#ed-save'); btn.disabled = true; btn.textContent = 'Saving…';
  let uploaded = '';
  try {
    if (S.draft.file) { uploaded = await API.uploadPhoto(S.draft.file); rec.photo_path = uploaded; }
    const saved = await API.saveRecipe(rec);
    if (old && old.photo_path && old.photo_path !== saved.photo_path) API.removePhoto(old.photo_path).catch(() => {});
    S.recipes = S.recipes.filter(x => x.id !== saved.id).concat(saved);
    await loadPhotos();
    toast(old ? 'Recipe saved' : `${saved.title} is on the menu`);
    go(pathTo('r', saved.id), { replace: true });   // Back then skips the finished form
  } catch (e) {
    if (uploaded) API.removePhoto(uploaded).catch(() => {});
    err.textContent = `Couldn’t save the recipe: ${String(e.message || e).replace(/\.$/, '')}. Please try again.`;
    err.hidden = false;
    btn.disabled = false; btn.textContent = 'Save recipe';
  }
}
async function quickPhoto(file) {
  const r = byId(S.route.id); if (!r || !file) return;
  toast('Uploading your photo…');
  let path = '';
  try {
    path = await API.uploadPhoto(file);
    const saved = await API.saveRecipe(Object.assign({}, r, { photo_path: path }));
    if (r.photo_path && r.photo_path !== path) API.removePhoto(r.photo_path).catch(() => {});
    S.recipes = S.recipes.map(x => x.id === saved.id ? saved : x);
    await loadPhotos();
    route({ keepScroll: scrollY, quiet: true });
    toast('Photo saved');
  } catch (e) { if (path) API.removePhoto(path).catch(() => {}); fail(e, "The photo didn't upload"); }
}
async function deleteRecipe(id) {
  const r = byId(id); if (!r) return;
  confirmDialog(`Delete ${r.title}?`, 'This removes the recipe with its ratings, notes, history and plans. It can’t be undone.', 'Delete recipe', async () => {
    try {
      await API.deleteRecipe(id);
      if (r.photo_path) API.removePhoto(r.photo_path).catch(() => {});
      S.recipes = S.recipes.filter(x => x.id !== id);
      for (const k of ['ratings', 'cooks', 'notes', 'plan']) S[k] = S[k].filter(x => x.recipe_id !== id);
      go(pathTo(), { replace: true });
      toast(`${r.title} was deleted`);
    } catch (e) { fail(e, "That didn't delete"); }
  });
}

/* ---------- Sign in and create an account ---------- */
function viewLogin(mode = 'in', msg = '', note = '') {
  hideShell();
  S.route = { name: 'login' };
  const titles = { in: 'Sign in', up: 'Create an account', forgot: 'Reset your password', sent: 'Check your email', confirm: 'Check your email', newpw: 'Choose a new password' };
  document.title = `${titles[mode] || 'Sign in'} · ${SITE}`;
  const inv = (mode === 'in' || mode === 'up') ? pending.get() : null;
  const pwField = (id, ac, label, hint = '') => `<div><label class="f" for="${id}">${label}</label><div class="pw"><input type="password" id="${id}" autocomplete="${ac}" required${ac === 'new-password' ? ' minlength="8"' : ''}${hint ? ` aria-describedby="${id}-h"` : ''}><button type="button" data-act="pw-toggle" aria-pressed="false" aria-controls="${id}">Show</button></div>${hint ? `<p class="hint" id="${id}-h">${hint}</p>` : ''}</div>`;
  const forms = {
    in: `<form id="f-in" novalidate>
        <h2 class="login-h">Sign in</h2>
        <div><label class="f" for="li-email">Email</label><input type="email" id="li-email" autocomplete="username" inputmode="email" required></div>
        ${pwField('li-pw', 'current-password', 'Password')}
        <p class="err" id="li-err" role="alert"${msg ? '' : ' hidden'}>${esc(msg)}</p>
        <button class="btn primary" type="submit" id="li-go">Sign in</button>
        <p class="alt"><button type="button" class="btn quiet" data-act="login-mode" data-m="forgot">Forgot your password?</button></p>
        <p class="alt switch">New here? <button type="button" class="btn quiet" data-act="login-mode" data-m="up">Create an account</button></p>
      </form>`,
    up: `<form id="f-up" novalidate>
        <h2 class="login-h">Create an account</h2>
        <div><label class="f" for="su-name">Your first name</label><input type="text" id="su-name" autocomplete="given-name" maxlength="40" required aria-describedby="su-name-h"><p class="hint" id="su-name-h">Shown next to your ratings and notes.</p></div>
        <div><label class="f" for="su-email">Email</label><input type="email" id="su-email" autocomplete="email" inputmode="email" required></div>
        ${pwField('su-pw', 'new-password', 'Password', 'At least 8 characters.')}
        <p class="err" id="su-err" role="alert" hidden></p>
        <button class="btn primary" type="submit" id="su-go">Create account</button>
        <p class="alt switch">Already have an account? <button type="button" class="btn quiet" data-act="login-mode" data-m="in">Sign in</button></p>
      </form>`,
    forgot: `<form id="f-forgot" novalidate>
        <h2 class="login-h">Reset your password</h2>
        <p class="msg">Enter your email and we’ll send a link to choose a new password.</p>
        <div><label class="f" for="fg-email">Email</label><input type="email" id="fg-email" autocomplete="username" inputmode="email" required></div>
        <p class="err" id="fg-err" role="alert" hidden></p>
        <button class="btn primary" type="submit" id="fg-go">Send the link</button>
        <p class="alt"><button type="button" class="btn quiet" data-act="login-mode" data-m="in">Back to sign in</button></p>
      </form>`,
    sent: `<div class="login-sent"><h2 class="login-h">Check your email</h2><p>If there’s an account for that email, a reset link is on its way. Open it on this device.</p>
        <p class="alt"><button type="button" class="btn quiet" data-act="login-mode" data-m="in">Back to sign in</button></p></div>`,
    confirm: `<div class="login-sent"><h2 class="login-h">Check your email</h2><p>We sent a link to <b>${esc(S.signupEmail || 'your email')}</b>. Open it on this device to finish creating your account.</p>
        ${pending.get() ? '<p class="muted">Your invite will be waiting when you come back.</p>' : ''}
        <p class="alt"><button type="button" class="btn quiet" data-act="login-mode" data-m="in">Back to sign in</button></p></div>`,
    newpw: `<form id="f-newpw" novalidate>
        <h2 class="login-h">Choose a new password</h2>
        ${pwField('np-pw', 'new-password', 'New password', 'At least 8 characters.')}
        <p class="err" id="np-err" role="alert" hidden></p>
        <button class="btn primary" type="submit" id="np-go">Save and sign in</button>
      </form>`,
  };
  main.innerHTML = `<div class="login"><div class="login-card">
    <div class="orn" aria-hidden="true">${I.diamond}</div>
    <h1 tabindex="-1">${brandHtml()}</h1>
    <p class="it muted tagline">Dinner plans for your household</p>
    ${note ? `<p class="note" role="status">${esc(note)}</p>` : ''}
    ${inv ? `<p class="invite-note" id="inv-note">You’ve been invited to join a household. ${mode === 'up' ? 'Create an account' : 'Sign in'} to accept.</p>` : ''}
    ${forms[mode] || forms.in}
  </div></div>`;
  const first = $('input', main); if (first) first.focus();
  if (inv) API.inviteInfo(inv.code).then(i => {
    const box = $('#inv-note'); if (!box) return;
    if (i) box.textContent = `${i.invited_by ? `${i.invited_by} invited you` : 'You’re invited'} to join ${i.household}. ${mode === 'up' ? 'Create an account' : 'Sign in'} to accept.`;
    else { box.textContent = 'That invite link has expired. You can still create an account and start your own household.'; pending.clear(); }
  }).catch(() => {});
}
function friendlyAuth(e) {
  const m = String((e && e.message) || e || '');
  if (/invalid login/i.test(m)) return 'That email and password don’t match.';
  if (/email not confirmed/i.test(m)) return 'Confirm your email first: open the link we sent you.';
  if (/already registered|already been registered/i.test(m)) return 'There’s already an account with that email. Try signing in.';
  if (/password should|weak password|at least \d+ characters/i.test(m)) return 'Choose a longer password, at least 8 characters.';
  if (/signups? not allowed|signup is disabled/i.test(m)) return 'New accounts are turned off right now.';
  if (/email address not authorized/i.test(m)) return 'The app can’t send email to that address yet.';
  if (/invalid.*email|unable to validate email/i.test(m)) return 'Check the email address.';
  if (/rate limit|too many/i.test(m)) return 'Too many tries. Wait a minute, then try again.';
  if (/failed to fetch|network/i.test(m)) return 'Couldn’t reach the server. Check your connection.';
  return m ? m.replace(/\.$/, '') + '.' : 'Something went wrong.';
}

/* ---------- Start or join a household ---------- */
function viewWelcome() {
  setNav('');
  document.title = `Get started · ${SITE}`;
  const nm = (S.me && S.me.name) || API.userName() || '';
  const first = !S.households.length;
  main.innerHTML = `<div class="wrap view welcome">
    ${first ? '' : `<a class="back" href="${pathTo('household')}">‹ Your household</a>`}
    <header class="w-head">
      <h1 tabindex="-1">${first ? 'Set up your household' : 'Start or join another household'}</h1>
      <p class="intro">${first
        ? 'A household shares one menu: recipes, everyone’s ratings and notes, and the week’s plan. Start one and invite the others, or join someone’s with their invite.'
        : 'You can be in up to five households, like your own and your parents’.'}</p>
    </header>
    <div class="w-cols">
      <form class="panel w-card" id="f-create" novalidate>
        <h2>Start a household</h2>
        <p class="muted">You’ll get a link to invite the others.</p>
        <div class="fld"><label class="f" for="hc-name">Household name</label><input type="text" id="hc-name" maxlength="60" required autocomplete="off" aria-describedby="hc-name-h"><p class="hint" id="hc-name-h">The title of your menu, like “The Rivera Table”. You can change it later.</p></div>
        <div class="fld"><label class="f" for="hc-me">Your name</label><input type="text" id="hc-me" maxlength="40" required value="${esc(nm)}" autocomplete="given-name"></div>
        <p class="err" id="hc-err" role="alert" hidden></p>
        <button class="btn primary" type="submit" id="hc-go">Start the household</button>
      </form>
      <form class="panel w-card" id="f-joincode" novalidate>
        <h2>Join with an invite</h2>
        <p class="muted">Ask someone in the household to send you their invite link or code.</p>
        <div class="fld"><label class="f" for="jc-code">Invite code</label><input type="text" id="jc-code" maxlength="20" required autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="jc-code-h"><p class="hint" id="jc-code-h">10 letters and numbers, like ABCDE-FGHJK.${API.demo ? ' In this preview, TABLE-PREVW joins The Preview Table.' : ''}</p></div>
        <div class="fld"><label class="f" for="jc-me">Your name</label><input type="text" id="jc-me" maxlength="40" required value="${esc(nm)}" autocomplete="given-name"></div>
        <p class="err" id="jc-err" role="alert" hidden></p>
        <button class="btn" type="submit" id="jc-go">Join</button>
      </form>
    </div>
  </div>`;
}

async function viewJoin(code) {
  setNav('');
  const c = cleanCode(code);
  pending.set(c);
  document.title = `Join a household · ${SITE}`;
  main.innerHTML = `<div class="wrap view join"><div class="panel j-card" id="j-card" aria-busy="true"><p class="muted">Checking the invite…</p></div></div>`;
  let info = null, err = '';
  try { info = await API.inviteInfo(c); } catch (e) { err = friendlyAuth(e); }
  if (S.route.name !== 'join') return;
  const nm = API.userName() || (S.me && S.me.name) || '';
  const box = $('#j-card'); box.removeAttribute('aria-busy');
  if (!info) {
    pending.clear();
    box.innerHTML = `<h1 tabindex="-1">That invite isn’t valid</h1>
      <p class="muted">${esc(err || 'It may have expired, been used up, or been replaced with a new link. Ask for a fresh one.')}</p>
      <div class="acts"><a class="btn" href="${pathTo()}">${S.hid ? 'Back to the menu' : 'Start your own household'}</a></div>`;
  } else {
    box.innerHTML = `<p class="kicker">${info.invited_by ? `${esc(info.invited_by)} invited you to` : 'You’re invited to'}</p>
      <h1 tabindex="-1">${esc(info.household)}</h1>
      <p class="muted">Join to share its recipes, ratings, notes and the week’s plan.</p>
      <form id="f-join" data-code="${esc(c)}" novalidate>
        <div class="fld"><label class="f" for="j-me">Your name</label><input type="text" id="j-me" maxlength="40" required value="${esc(nm)}" autocomplete="given-name" aria-describedby="j-me-h"><p class="hint" id="j-me-h">How you’ll appear next to your ratings and notes.</p></div>
        <p class="err" id="j-err" role="alert" hidden></p>
        <div class="acts"><button class="btn primary" type="submit" id="j-go">Join ${esc(info.household)}</button><button type="button" class="btn quiet" data-act="join-cancel">Not now</button></div>
      </form>`;
  }
  const h1 = $('h1', box); if (h1) h1.focus({ preventScroll: true });
}

/* ---------- Household page ---------- */
function viewHousehold() {
  setNav('');
  const h = S.household;
  document.title = `${h.name} · ${SITE}`;
  main.innerHTML = `<div class="wrap view hh">
    <a class="back" href="${pathTo()}">‹ The menu</a>
    <h1 tabindex="-1">${esc(h.name)}</h1>
    <p class="intro">${people(S.members.length)} ${S.members.length === 1 ? 'shares' : 'share'} this menu.</p>

    <section class="hh-sec" aria-labelledby="hh-inv">
      <h2 id="hh-inv">Invite people</h2>
      <p class="muted">Anyone with this link or code can join for 14 days, up to 10 people. Only send it to people you want in the household.</p>
      <div id="invite-box">${inviteHtml()}</div>
    </section>

    <section class="hh-sec" aria-labelledby="hh-people">
      <h2 id="hh-people">People</h2>
      <ul class="people" id="people">${peopleHtml()}</ul>
    </section>

    <section class="hh-sec" aria-labelledby="hh-names">
      <h2 id="hh-names">Names</h2>
      <form class="inline-f" id="f-hhname" novalidate>
        <label class="f" for="hn-name">Household name</label>
        <input type="text" id="hn-name" maxlength="60" required value="${esc(h.name)}" autocomplete="off">
        <button class="btn" type="submit">Save</button>
      </form>
      <form class="inline-f" id="f-myname" novalidate>
        <label class="f" for="mn-name">Your name in this household</label>
        <input type="text" id="mn-name" maxlength="40" required value="${esc(S.me.name)}" autocomplete="given-name">
        <button class="btn" type="submit">Save</button>
      </form>
    </section>

    <section class="hh-sec" aria-labelledby="hh-all">
      <h2 id="hh-all">Your households</h2>
      <ul class="menu-list">${S.households.map(x => `<li>${x.id === S.hid
        ? `<span class="cur">${esc(x.name)} <span class="tag">Open now</span></span>`
        : `<button type="button" data-act="switch-hh" data-id="${esc(x.id)}">${esc(x.name)}<span class="sr">: switch to it</span></button>`}</li>`).join('')}</ul>
      <div class="acts">
        ${S.households.length < 5 ? `<a class="btn" href="${pathTo('welcome')}">Start or join another household</a>` : ''}
        <button type="button" class="btn danger" id="b-leave" data-act="leave-hh">Leave ${esc(h.name)}</button>
      </div>
    </section>

    <section class="hh-sec" aria-labelledby="hh-acct">
      <h2 id="hh-acct">Your account</h2>
      <p class="muted" id="acct-email">${API.demo ? 'Preview account' : ''}</p>
      <div class="acts">
        ${API.demo ? '' : '<button type="button" class="btn" data-act="chpw">Change password</button>'}
        <button type="button" class="btn" data-act="backup">Download a backup of our recipes</button>
        ${API.demo ? '' : '<button type="button" class="btn" data-act="signout">Sign out</button>'}
      </div>
      <h3>Delete your account</h3>
      <p class="muted">This deletes your login and your ratings and notes in every household. Households you share stay for the others. A household where you’re the only member is deleted with its recipes and photos.</p>
      <div class="acts"><button type="button" class="btn danger" id="b-delacct" data-act="delete-account">Delete my account</button></div>
    </section>
  </div>`;
  if (!API.demo) API.email().then(e => { const el = $('#acct-email'); if (el && e) el.textContent = `Signed in as ${e}`; }).catch(() => {});
  if (!S.invite || S.invite.hid !== S.hid) refreshInvite(false);
}
function inviteHtml() {
  const v = S.invite && S.invite.hid === S.hid ? S.invite : null;
  if (!v) return '<p class="muted" aria-live="polite">Getting your invite link…</p>';
  const share = typeof navigator.share === 'function';
  return `<label class="f" for="inv-url">Invite link</label>
    <input type="text" id="inv-url" readonly value="${esc(joinUrl(v.code))}">
    <p class="inv-code">Or share the code <b>${esc(fmtCode(v.code))}</b><span class="muted">. Works until ${esc(fmtStamp(v.expires_at))}.</span></p>
    <div class="acts">
      ${share ? '<button type="button" class="btn primary" id="inv-share" data-act="share-invite">Share the invite</button>' : ''}
      <button type="button" class="btn${share ? '' : ' primary'}" id="inv-copy" data-act="copy-invite">Copy link</button>
      <button type="button" class="btn quiet" id="inv-new" data-act="new-invite">Make a new link</button>
    </div>`;
}
function peopleHtml() {
  const owner = S.me && S.me.role === 'owner';
  return S.members.map(m => {
    const you = S.me && m.user_id === S.me.user_id;
    return `<li><span class="who" aria-hidden="true">${esc(initial(m.name))}</span>
      <span class="p-n">${esc(m.name)}${you ? ' <span class="tag">You</span>' : ''}${m.role === 'owner' ? ' <span class="tag">Owner</span>' : ''}</span>
      ${owner && !you ? `<button type="button" class="btn quiet small" id="rm-${esc(m.user_id)}" data-act="remove-member" data-id="${esc(m.user_id)}">Remove<span class="sr"> ${esc(m.name)}</span></button>` : '<span></span>'}</li>`;
  }).join('');
}
async function refreshInvite(fresh) {
  const hid = S.hid;
  try {
    const v = await API.invite(hid, fresh);
    S.invite = Object.assign({ hid }, v);
    if (S.route.name === 'household' && S.hid === hid) paint('#invite-box', inviteHtml());
    if (fresh) { toast('New invite link made. The old one no longer works'); const b = $('#inv-copy'); if (b) b.focus(); }
  } catch (e) {
    paint('#invite-box', `<p class="err">Couldn’t get an invite link: ${esc(friendlyAuth(e))}</p>`);
  }
}
async function copyInvite() {
  const inp = $('#inv-url'); if (!inp) return;
  try { await navigator.clipboard.writeText(inp.value); toast('Invite link copied'); }
  catch { inp.focus(); inp.select(); toast('The link is selected. Copy it from here'); }
}
async function shareInvite() {
  const v = S.invite; if (!v) return;
  try {
    await navigator.share({ title: `Join ${S.household.name}`, text: `Join ${S.household.name} on ${SITE} to plan dinners together. Invite code: ${fmtCode(v.code)}`, url: joinUrl(v.code) });
  } catch (e) { if (!e || e.name !== 'AbortError') copyInvite(); }
}
async function reloadHouseholds() { S.households = await API.households(); S.household = S.households.find(x => x.id === S.hid) || null; }
function removeMemberDialog(userId) {
  const m = S.members.find(x => x.user_id === userId); if (!m) return;
  confirmDialog(`Remove ${m.name}?`, `${m.name} will lose access to this household’s menu right away, and their ratings here are removed. Their notes stay. This also turns off the current invite link.`, `Remove ${m.name}`, async () => {
    try {
      await API.removeMember(S.hid, userId);
      S.invite = null;
      await loadData();
      route({ keepScroll: scrollY, quiet: true });
      const h = $('#hh-people'); if (h) { h.setAttribute('tabindex', '-1'); h.focus(); }
      toast(`${m.name} was removed`);
    } catch (e) { fail(e, 'That didn’t work'); }
  });
}
function leaveDialog() {
  const h = S.household, alone = S.members.length <= 1;
  confirmDialog(`Leave ${h.name}?`, alone
    ? `You’re the only one here, so leaving deletes ${h.name} with its ${plural(S.recipes.length, 'recipe')}, photos, notes and history. This can’t be undone.`
    : 'You’ll lose access to its menu. Your ratings there are removed and your notes stay for the others. You can come back with a new invite.',
  alone ? 'Leave and delete' : 'Leave household', async () => {
    try {
      await API.leaveHousehold(S.hid);
      await reloadHouseholds();
      const next = S.households[0];
      await useHousehold(next ? next.id : null, { go: next ? pathTo() : pathTo('welcome') });
      toast(`You left ${h.name}`);
    } catch (e) { fail(e, 'That didn’t work'); }
  });
}
function deleteAccountDialog() {
  openDialog(`<form class="dlg-in" id="delform">${dlgTop('Delete your account?')}
    <p>This deletes your login and your ratings and notes in every household. Households you share stay for the others. Any household where you’re the only member is deleted with its recipes and photos.</p>
    <p><b>This can’t be undone.</b> To keep your recipes, download a backup first.</p>
    <p class="err" id="del-err" role="alert" hidden></p>
    <div class="acts"><button type="button" class="btn quiet" data-act="close" autofocus>Cancel</button><button type="submit" class="btn primary" id="del-go">Delete my account</button></div>
  </form>`);
}

/* Forms on these screens, keyed by form id */
const nameOf = sel => { const el = $(sel); return el ? el.value.trim().replace(/\s+/g, ' ') : ''; };
function need(input, errSel, text) {
  const er = $(errSel); er.textContent = text; er.hidden = false; $(input).setAttribute('aria-invalid', 'true'); $(input).focus();
}
const HFORMS = {
  'f-up': async () => {
    const name = nameOf('#su-name'), email = $('#su-email').value.trim(), pw = $('#su-pw').value, er = $('#su-err'), go = $('#su-go');
    $$('#f-up [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    if (!name) return need('#su-name', '#su-err', 'Enter your first name.');
    if (!/^\S+@\S+\.\S+$/.test(email)) return need('#su-email', '#su-err', 'Enter your email address.');
    if (pw.length < 8) return need('#su-pw', '#su-err', 'Use at least 8 characters for your password.');
    if (API.demo) return;
    go.disabled = true; go.textContent = 'Creating your account…';
    try {
      const r = await API.signUp(email, pw, name);
      if (r.confirm) { S.signupEmail = email; viewLogin('confirm'); }
      else await afterSignIn();
    } catch (err) { er.textContent = friendlyAuth(err); er.hidden = false; go.disabled = false; go.textContent = 'Create account'; }
  },
  'f-create': async () => {
    const name = nameOf('#hc-name'), me = nameOf('#hc-me'), go = $('#hc-go');
    $('#hc-err').hidden = true; $$('#f-create [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    if (!name) return need('#hc-name', '#hc-err', 'Give your household a name.');
    if (!me) return need('#hc-me', '#hc-err', 'Enter your name.');
    go.disabled = true;
    try {
      const hid = await API.createHousehold(name, me);
      await reloadHouseholds();
      await useHousehold(hid, { go: pathTo('household') });
      toast(`${name} is ready. Invite the others here.`);
    } catch (err) { $('#hc-err').textContent = friendlyAuth(err); $('#hc-err').hidden = false; go.disabled = false; }
  },
  'f-joincode': async () => {
    const c = cleanCode($('#jc-code').value), me = nameOf('#jc-me'), go = $('#jc-go');
    $('#jc-err').hidden = true; $$('#f-joincode [aria-invalid]').forEach(x => x.removeAttribute('aria-invalid'));
    if (c.length !== 10) return need('#jc-code', '#jc-err', 'Enter the 10-character invite code.');
    if (!me) return need('#jc-me', '#jc-err', 'Enter your name.');
    go.disabled = true;
    try { await joinWith(c, me); }
    catch (err) { $('#jc-err').textContent = friendlyAuth(err); $('#jc-err').hidden = false; go.disabled = false; }
  },
  'f-join': async f => {
    const me = nameOf('#j-me'), go = $('#j-go');
    $('#j-err').hidden = true;
    if (!me) return need('#j-me', '#j-err', 'Enter your name.');
    go.disabled = true;
    try { await joinWith(f.dataset.code, me); }
    catch (err) { $('#j-err').textContent = friendlyAuth(err); $('#j-err').hidden = false; go.disabled = false; }
  },
  'f-hhname': async () => {
    const name = nameOf('#hn-name');
    if (!name) { $('#hn-name').focus(); return; }
    try {
      await API.renameHousehold(S.hid, name);
      S.household.name = name;
      route({ keepScroll: scrollY, quiet: true });
      $('#hn-name').focus();
      toast('Household name saved');
    } catch (err) { fail(err); }
  },
  'f-myname': async () => {
    const name = nameOf('#mn-name');
    if (!name) { $('#mn-name').focus(); return; }
    try {
      await API.setMyName(S.hid, name);
      S.me.name = name; const m = S.members.find(x => x.user_id === S.me.user_id); if (m) m.name = name;
      showShell(); route({ keepScroll: scrollY, quiet: true });
      $('#mn-name').focus();
      toast('Your name is saved');
    } catch (err) { fail(err); }
  },
  delform: async () => {
    const go = $('#del-go'), er = $('#del-err');
    go.disabled = true; go.textContent = 'Deleting…';
    try {
      S.flash = 'Your account was deleted.';
      await API.deleteAccount();
      closeDialog();
      pending.clear(); store.del(P + 'household');
      if (API.demo) { API.newUser(); await afterSignIn(); toast('Your account was deleted'); }
    } catch (err) { S.flash = ''; er.textContent = `Couldn’t delete the account: ${friendlyAuth(err)}`; er.hidden = false; go.disabled = false; go.textContent = 'Delete my account'; }
  },
};
async function joinWith(code, me) {
  const hid = await API.joinHousehold(code, me);
  pending.clear();
  await reloadHouseholds();
  const h = S.households.find(x => x.id === hid);
  await useHousehold(hid, { go: pathTo() });
  toast(`Welcome to ${h ? h.name : 'the household'}`);
}

/* ---------- Event wiring ---------- */
const ACTS = {
  close: () => closeDialog(),
  reload: () => location.reload(),
  account: () => accountDialog(),
  signout: async () => { closeDialog(); await API.signOut(); },
  chpw: () => passwordDialog(),
  backup: () => { closeDialog(); backup(); },
  'demo-as': async el => { API.setUser(el.dataset.id); await afterSignIn(); showDemoBar(); },
  'demo-new': async () => { API.newUser(); await afterSignIn(); showDemoBar(); },
  'go-household': () => { closeDialog(); go(pathTo('household')); },
  'switch-hh': async el => { closeDialog(); const h = S.households.find(x => x.id === el.dataset.id); if (!h) return; await useHousehold(h.id, { go: pathTo() }); toast(`Switched to ${h.name}`); },
  'copy-invite': () => copyInvite(),
  'share-invite': () => shareInvite(),
  'new-invite': () => confirmDialog('Make a new invite link?', 'The current link and code will stop working. Anyone who already joined stays in the household.', 'Make a new link', () => refreshInvite(true)),
  'remove-member': el => removeMemberDialog(el.dataset.id),
  'leave-hh': () => leaveDialog(),
  'delete-account': () => { closeDialog(); deleteAccountDialog(); },
  'join-cancel': () => { pending.clear(); go(pathTo()); },
  'pw-toggle': el => { const inp = document.getElementById(el.getAttribute('aria-controls')); const show = inp.type === 'password'; inp.type = show ? 'text' : 'password'; el.textContent = show ? 'Hide' : 'Show'; el.setAttribute('aria-pressed', String(show)); },
  'login-mode': el => viewLogin(el.dataset.m),
  chip: el => { S.view.protein = el.dataset.v; saveView(); $$('.chip').forEach(c => c.setAttribute('aria-pressed', String(c === el))); renderList(); },
  'clear-filters': () => { S.q = ''; S.view = Object.assign(S.view, { protein: '', cuisine: '', time: '' }); saveView(); viewMenu(); const q = $('#q'); if (q) q.focus(); },
  'made-today': () => madeOn(S.route.id, iso(today()), true),
  'made-other': () => madeOtherDialog(S.route.id),
  'plan-recipe': () => addToDayDialog(S.route.id),
  'plan-on': el => { closeDialog(); addPlan(el.dataset.date, el.dataset.id); },
  'del-cook': async el => {
    const c = S.cooks.find(x => x.id === el.dataset.id); if (!c) return;
    try { await API.deleteCook(c.id); S.cooks = S.cooks.filter(x => x.id !== c.id); refreshRecipeBits(c.recipe_id); const s = $('#hist summary'); if (s) s.focus(); toast(`Removed ${fmtUS(c.cooked_on)} from the history`); }
    catch (e) { fail(e); }
  },
  'clear-rate': () => setRating(S.route.id, 0),
  scale: el => {
    const r = byId(S.route.id); if (!r) return;
    const { base, cur } = scaleState(r);
    const step = base ? 1 : .5;
    S.scale[r.id] = Math.min(base ? 99 : 10, Math.max(step, cur + step * +el.dataset.d));
    paint('#scaler', scalerHtml(r)); paint('#ilist', ingrHtml(r));
    if (document.activeElement === document.body) { const b = $(+el.dataset.d > 0 ? '#sc-up' : '#sc-dn'); if (b && !b.disabled) b.focus(); else { const o = $('#sc-up'); if (o) o.focus(); } }
  },
  'reset-checks': () => { const r = byId(S.route.id); if (!r) return; store.set(P + 'ck-' + r.id, { t: Date.now(), i: [], s: [] }); paint('#ilist', ingrHtml(r)); paint('#slist', stepsHtml(r)); toast('Check marks cleared'); },
  'del-note': async el => {
    const n = S.notes.find(x => x.id === el.dataset.id); if (!n) return;
    try {
      await API.deleteNote(n.id); S.notes = S.notes.filter(x => x.id !== n.id);
      paint('#nlist', notesHtml(byId(n.recipe_id))); $('#nbody').focus();
      toast('Note deleted', async () => { const row = await API.addNote(n.recipe_id, n.body); S.notes.push(row); paint('#nlist', notesHtml(byId(n.recipe_id))); });
    } catch (e) { fail(e, "That didn't delete"); }
  },
  'delete-recipe': () => deleteRecipe(S.route.id),
  wk: el => { const d = +el.dataset.d; S.wk = d ? addDays(S.wk, d) : weekStart(today()); viewWeek(); const b = $(`[data-act="wk"][data-d="${d}"]`) || $('h1', main); b.focus(); },
  'plan-add': el => {
    const date = el.dataset.date, d = parseISO(date);
    openDialog(`<div class="dlg-in">${dlgTop(`Dinner for ${dayName(d)}, ${monthDay(d)}`)}
      <div><label class="f" for="pk-q">Find a recipe</label><input type="search" id="pk-q" data-date="${date}" autocomplete="off" autofocus></div>
      <p class="hint" style="margin-top:-6px">Longest since you made it comes first.</p>
      <ul class="pick" id="pk-list">${pickItems('', date)}</ul></div>`);
  },
  pick: el => { closeDialog(); addPlan(el.dataset.date, el.dataset.id); },
  'plan-remove': async el => {
    const p = S.plan.find(x => x.id === el.dataset.id); if (!p) return;
    try {
      await API.deletePlan(p.id); S.plan = S.plan.filter(x => x.id !== p.id); paint('#days', daysHtml());
      const add = document.getElementById('add-' + p.plan_date); if (add) add.focus();
      toast('Removed from the plan', async () => { const row = await API.addPlan(p.plan_date, p.recipe_id); S.plan.push(row); paint('#days', daysHtml()); });
    } catch (e) { fail(e); }
  },
  'plan-made': async el => {
    const p = S.plan.find(x => x.id === el.dataset.id); if (!p) return;
    await madeOn(p.recipe_id, p.plan_date, true);
    const add = document.getElementById('add-' + p.plan_date); if (add && document.activeElement === document.body) add.focus();
  },
  import: () => doImport(),
  'ph-remove': () => { S.draft = Object.assign(S.draft, { photo_path: '', image_url: '', file: null, preview: '' }); paint('#ph-edit', photoEditHtml($('#f-title').value)); const f = $('#ph-file'); if (f) f.focus(); },
};

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACTS[el.dataset.act];
  if (!fn) return;
  e.preventDefault();
  Promise.resolve(fn(el, e)).catch(err => fail(err));
});

let qTimer = 0;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.id === 'q') { clearTimeout(qTimer); qTimer = setTimeout(() => { S.q = t.value; renderList(); }, 120); }
  if (t.id === 'pk-q') paint('#pk-list', pickItems(t.value, t.dataset.date));
  if (t.id === 'f-title' && t.value.trim()) { $('#f-title-err').hidden = true; t.removeAttribute('aria-invalid'); }
});

document.addEventListener('change', e => {
  const t = e.target;
  if (t.id === 'sort') { S.view.sort = t.value; saveView(); renderList(); }
  else if (t.id === 'cuis') { S.view.cuisine = t.value; saveView(); renderList(); }
  else if (t.id === 'tm') { S.view.time = t.value; saveView(); renderList(); }
  else if (t.name === 'rate') setRating(S.route.id, +t.value);
  else if (t.dataset.ck) {
    const id = S.route.id, c = checks(id), key = t.dataset.ck, ix = +t.dataset.ix;
    c[key] = t.checked ? uniq([...c[key], ix]) : c[key].filter(x => x !== ix);
    c.t = Date.now(); store.set(P + 'ck-' + id, c);
    t.closest('li').classList.toggle('done', t.checked);
  }
  else if (t.id === 'ph-file' && t.files && t.files[0]) {
    const f = t.files[0];
    if (S.draft.preview) URL.revokeObjectURL(S.draft.preview);
    S.draft.file = f; S.draft.preview = URL.createObjectURL(f);
    paint('#ph-edit', photoEditHtml($('#f-title').value));
    const nf = $('#ph-file'); if (nf) nf.focus();
  }
  else if (t.id === 'rp-file' && t.files && t.files[0]) quickPhoto(t.files[0]);
});

document.addEventListener('toggle', e => { if (e.target.id === 'hist') S.histOpen = e.target.open; }, true);

document.addEventListener('submit', async e => {
  const f = e.target;
  e.preventDefault();
  if (f.id === 'ed') return saveEditor();
  if (HFORMS[f.id]) return HFORMS[f.id](f);
  if (f.id === 'nform') {
    const ta = $('#nbody'), body = ta.value.trim();
    if (!body) { ta.focus(); return; }
    const b = $('#nsave'); b.disabled = true;
    try { const row = await API.addNote(S.route.id, body); S.notes.push(row); ta.value = ''; paint('#nlist', notesHtml(byId(S.route.id))); toast('Note saved'); }
    catch (err) { fail(err); }
    finally { b.disabled = false; ta.focus(); }
    return;
  }
  if (f.id === 'madeform') {
    const date = $('#md-date').value, counted = $('#md-count').checked, id = f.dataset.id;
    if (!date) return;
    if (date > iso(today())) { $('#md-date').setCustomValidity('Pick today or an earlier date.'); f.reportValidity(); return; }
    closeDialog(); await madeOn(id, date, counted);
    return;
  }
  if (f.id === 'pwform') {
    const pw = $('#pw-new').value, er = $('#pw-err');
    if (pw.length < 8) { er.textContent = 'Use at least 8 characters.'; er.hidden = false; $('#pw-new').focus(); return; }
    try { await API.setPassword(pw); closeDialog(); toast('Password changed'); }
    catch (err) { er.textContent = friendlyAuth(err); er.hidden = false; }
    return;
  }
  if (f.id === 'f-in') {
    const email = $('#li-email').value.trim(), pw = $('#li-pw').value, er = $('#li-err'), go = $('#li-go');
    if (API.demo) return;
    if (!email || !pw) { er.textContent = 'Enter your email and password.'; er.hidden = false; (email ? $('#li-pw') : $('#li-email')).focus(); return; }
    go.disabled = true; go.textContent = 'Signing in…';
    try { await API.signIn(email, pw); await afterSignIn(); }
    catch (err) { er.textContent = friendlyAuth(err); er.hidden = false; go.disabled = false; go.textContent = 'Sign in'; $('#li-pw').focus(); }
    return;
  }
  if (f.id === 'f-forgot') {
    const email = $('#fg-email').value.trim(), er = $('#fg-err');
    if (!email) { er.textContent = 'Enter your email.'; er.hidden = false; return; }
    $('#fg-go').disabled = true;
    try { await API.sendReset(email); viewLogin('sent'); }
    catch (err) { er.textContent = friendlyAuth(err); er.hidden = false; $('#fg-go').disabled = false; }
    return;
  }
  if (f.id === 'f-newpw') {
    const pw = $('#np-pw').value, er = $('#np-err');
    if (pw.length < 8) { er.textContent = 'Use at least 8 characters.'; er.hidden = false; $('#np-pw').focus(); return; }
    try { await API.setPassword(pw); history.replaceState(null, '', BASE); S.recovery = false; toast('Password saved'); await afterSignIn(); }
    catch (err) { er.textContent = friendlyAuth(err); er.hidden = false; }
  }
});

window.addEventListener('popstate', () => route());
window.addEventListener('hashchange', () => { tidyUrl(); if (oldLink()) route(); });
document.addEventListener('click', e => {   // links within the app change screens without reloading the page
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  const a = e.target.closest('a[href]');
  if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
  const raw = a.getAttribute('href');
  if (raw.charAt(0) === '#') {   // "Skip to content": move focus and leave the address alone
    const el = document.getElementById(raw.slice(1));
    if (el) { e.preventDefault(); el.focus(); }
    return;
  }
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || !u.pathname.startsWith(BASE) || /\.[a-z0-9]+$/i.test(u.pathname)) return;
  e.preventDefault();
  go(u.pathname);
});
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !S.user || !S.hid || API.demo) return;
  if (Date.now() - S.loadedAt < 30000) return;
  const n = S.route.name;
  const busy = n === 'new' || n === 'edit' || dlg.open || (document.activeElement && /TEXTAREA|INPUT/.test(document.activeElement.tagName) && document.activeElement.value);
  try {
    await loadData();
    if (!S.me) { await afterSignIn(); toast('You’re no longer in that household'); return; }   // removed by the owner
    if (!busy) route({ keepScroll: scrollY, quiet: true });
  } catch { /* try again next time */ }
});

/* ---------- Start ---------- */
async function afterSignIn() {
  S.user = API.userId();
  try { S.households = await API.households(); }
  catch (e) { viewLogin('in', `Couldn’t load your households: ${friendlyAuth(e)}`); return; }
  if (/access_token|type=recovery|type=signup/.test(location.hash)) history.replaceState(null, '', BASE);
  tidyUrl();
  const inv = pending.get();
  if (inv && here().name !== 'join') history.replaceState(null, '', pathTo('join', inv.code));
  const saved = store.get(P + 'household', null);
  const h = S.households.find(x => x.id === saved) || S.households[0];
  await useHousehold(h ? h.id : null);
}
async function useHousehold(hid, opts = {}) {
  S.hid = hid || null;
  S.household = S.households.find(x => x.id === hid) || null;
  if (hid) store.set(P + 'household', hid);
  S.q = ''; S.scale = {}; S.wk = weekStart(today()); S.invite = null; S.photoUrls = {}; S.photoAt = 0;
  Object.assign(S, { me: null, members: [], recipes: [], ratings: [], cooks: [], notes: [], plan: [] });
  if (hid) {
    try { await loadData(); }
    catch (e) { fail(e, 'Couldn’t load the menu'); }
  }
  showShell();
  if (API.demo) showDemoBar();
  S.route = { name: '' };
  if (opts.go) go(opts.go, { force: true });
  else route();
}
async function start() {
  try { history.scrollRestoration = 'manual'; } catch { /* the app sets the scroll itself */ }
  $$('a[data-to]').forEach(a => { a.href = pathTo(a.dataset.to); });   // the header's links, whatever the address
  $$('link[href]').forEach(l => l.setAttribute('href', l.href));   // tab icon and manifest keep pointing at the site's folder after the address changes
  oldLink();
  if (!LIVE) {
    API = demoApi();
    await afterSignIn();
    return;
  }
  API = liveApi();
  if (RECOVERY) S.recovery = true;
  const at = here();
  if (at.name === 'join' && /^[A-Za-z0-9-]+$/.test(at.id)) pending.set(at.id);
  const linkErr = /error_description=/.test(location.hash) ? new URLSearchParams(location.hash.slice(1)) : null;
  API.onAuth(ev => {
    if (ev === 'PASSWORD_RECOVERY') { S.recovery = true; viewLogin('newpw'); }
    else if (ev === 'SIGNED_OUT') {
      Object.assign(S, { user: null, me: null, hid: null, household: null, households: [], invite: null });
      viewLogin('in', '', S.flash); S.flash = '';
    }
  });
  const s = await API.session().catch(() => null);
  if (S.recovery) { viewLogin('newpw'); return; }
  if (linkErr) history.replaceState(null, '', location.pathname + location.search);   // an expired or used email link
  tidyUrl();
  if (!s) {
    const why = linkErr && linkErr.get('error_code') === 'otp_expired' ? 'That email link has expired or was already used. Sign in, or reset your password to get a new link.'
      : linkErr ? 'That email link didn’t work. Sign in, or reset your password to get a new link.' : '';
    viewLogin(pending.get() && !why ? 'up' : 'in', why); return;
  }
  await afterSignIn();
}

/* ---------- Recipes shown in the preview (the same ones supabase/recipes.sql loads) ---------- */
const PREVIEW_RECIPES = [];   // the published copy carries no sample recipes
function demoSeed() {
  const h = 'h-home', t = new Date().toISOString();
  return {
    users: { 'u-jack': { name: 'Sam' }, 'u-aly': { name: 'Riley' } },
    households: [{ id: h, name: 'The Preview Table' }],
    members: [
      { household_id: h, user_id: 'u-jack', name: 'Sam', role: 'owner', joined_at: '2026-12-01T12:00:00Z' },
      { household_id: h, user_id: 'u-aly', name: 'Riley', role: 'member', joined_at: '2026-12-02T12:00:00Z' },
    ],
    invites: [{ code: 'TABLEPREVW', household_id: h, created_by: 'u-jack', expires_at: new Date(Date.now() + 14 * 864e5).toISOString(), revoked: false }],
    recipes: PREVIEW_RECIPES.map(r => Object.assign({ created_at: t }, r, { image_url: null, photo_path: null, household_id: h })),
    ratings: [], cooks: [], notes: [], plan: [],
  };
}

start().catch(e => { console.error(e); main.innerHTML = `<div class="wrap view"><div class="empty"><h1 class="it" style="font-size:40px">The kitchen is closed</h1><p>Something went wrong while loading: ${esc(e.message || e)}</p><button class="btn" type="button" data-act="reload">Try again</button></div></div>`; });
})();
