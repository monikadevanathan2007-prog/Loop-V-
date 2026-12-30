// Demo backend: sample data kept in this browser only. No real accounts, no security.
window.createDemoApi = function () {
  const KEY = 'loop-demo-v1';
  const day = n => new Date(Date.now() - n * 864e5).toLocaleDateString('en-CA');
  const users = [
    { id: 'u1', full_name: 'Asha (student)', role: 'student', email: 'asha@demo.college', whatsapp: '919000000001', allow_whatsapp: true },
    { id: 'u2', full_name: 'Bala (student)', role: 'student', email: 'bala@demo.college', whatsapp: '', allow_whatsapp: false },
    { id: 'u3', full_name: 'Admin', role: 'admin', email: 'admin@demo.college', whatsapp: '', allow_whatsapp: false }
  ];
  const cats = ['ID cards','Books & notebooks','Wallets','Phones','Earphones','Keys','Bags','Water bottles','Electronics','Other']
    .map((name, i) => ({ id: i + 1, name, active: true }));
  const mk = (n, user_id, item_type, name, category_id, description, location, ago) => ({
    id: 'i' + n, code: 'LOOP-' + String(n).padStart(5, '0'), user_id, item_type, name, category_id, description, location,
    event_date: day(ago), image_url: '', contact_pref: 'whatsapp', status: 'active', hidden: false, created_at: new Date(Date.now() - ago * 864e5).toISOString() });
  const seed = () => ({ users, cats, secrets: {}, alerts: [], claims: [], flags: [], activity: [], seq: 4, items: [
    mk(1, 'u1', 'found', 'Black earphones', 5, 'Wired earphones in a small pouch.', 'Library, 2nd floor', 1),
    mk(2, 'u2', 'lost', 'Blue water bottle', 8, 'Steel bottle with a dent near the base.', 'Canteen', 2),
    mk(3, 'u1', 'lost', 'Data Structures notebook', 2, 'Spiral notebook, green cover.', 'Block A, Room 204', 3),
    mk(4, 'u1', 'found', 'Bunch of keys', 6, 'Three keys on a red keyring.', 'Parking area', 4)] });

  let db, meId = null, listener = () => {};
  try { db = JSON.parse(localStorage.getItem(KEY)); meId = localStorage.getItem(KEY + '-me'); } catch (e) {}
  db = db || seed();
  db.alerts = db.alerts || [];
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) {} };
  const user = () => db.users.find(u => u.id === meId && !u.suspended) || null;
  const item = id => db.items.find(i => i.id === id);
  const admin = () => user() && user().role === 'admin';
  const need = (c, m) => { if (!c) throw new Error(m || 'That change is not allowed'); };
  const snapshot = id => Object.fromEntries(db.claims.filter(c => c.item_id === id).map(c => [c.id, c.status]));
  const log = (i, status, note, snap) => {
    db.activity.unshift({ id: Date.now() + Math.random(), item_id: i.id, user_id: meId, previous_status: i.status,
      new_status: status, note, claim_snapshot: snap || null, undoable: !!snap, created_at: new Date().toISOString() });
    i.status = status; save();
  };
  const openStatus = id => db.claims.some(c => c.item_id === id && c.status === 'pending') ? 'claim_pending' : 'active';

  const open = i => ['active','claim_pending'].includes(i.status);
  const seen = () => db.items.filter(i => !i.hidden || i.user_id === meId || admin()).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const words = t => t.toLowerCase().split(/[^a-z0-9\u0b80-\u0bff]+/).filter(w => w.length > 2 && !['the','and','with','near','floor','room','block'].includes(w));
  function notify(n) {
    const mine = words(n.name + ' ' + n.location);
    db.items.filter(i => i.item_type !== n.item_type && i.category_id === n.category_id && i.user_id !== n.user_id && !i.hidden && open(i) &&
      Math.abs(new Date(i.event_date) - new Date(n.event_date)) <= 14 * 864e5 && words(i.name + ' ' + i.location).some(w => mine.includes(w)))
      .forEach(i => { if (!db.alerts.some(a => a.user_id === i.user_id && a.item_id === n.id))
        db.alerts.unshift({ id: Date.now() + Math.random(), user_id: i.user_id, item_id: n.id, about_item_id: i.id, read: false }); });
  }

  return {
    demo: true,
    users_demo: () => db.users,
    onChange(cb) { listener = cb; },
    async me() { return user(); },
    async signInDemo(id) { meId = id; try { localStorage.setItem(KEY + '-me', id); } catch (e) {} listener(); },
    async signOut() { meId = null; try { localStorage.removeItem(KEY + '-me'); } catch (e) {} listener(); },
    reset() { db = seed(); save(); },
    async data() {
      const items = seen().map(i => ({ ...i }));
      const mine = id => item(id) && item(id).user_id === meId;
      return { items, latest: items.filter(i => open(i) && !i.hidden).slice(0, 6).map(i => i.id),
        alerts: db.alerts.filter(a => a.user_id === meId && items.some(i => i.id === a.item_id)).map(a => ({ ...a })), categories: db.cats.map(c => ({ ...c })),
        claims: db.claims.filter(c => admin() || c.claimant_id === meId || mine(c.item_id)).map(c => ({ ...c })),
        activity: db.activity.filter(a => admin() || mine(a.item_id) || db.claims.some(c => c.item_id === a.item_id && c.claimant_id === meId)),
        people: Object.fromEntries(db.users.map(u => [u.id, u.full_name])) };
    },
    async getItems(ids) { return seen().filter(i => ids.includes(i.id)).map(i => ({ ...i })); },
    async search(f, offset) {
      const has = (a, b) => a.toLowerCase().includes(b.trim().toLowerCase());
      const rows = seen().filter(i => i.item_type === f.type && has(`${i.name} ${i.description} ${i.code}`, f.q) && has(i.location, f.loc)
        && (!f.cat || i.category_id === +f.cat) && (!f.from || i.event_date >= f.from) && (!f.to || i.event_date <= f.to)
        && (!f.status || (f.status === 'open' ? open(i) : i.status === f.status)));
      return { items: rows.slice(offset, offset + 20).map(i => ({ ...i })), more: rows.length > offset + 20 };
    },
    async candidates(n) { return seen().filter(i => i.item_type !== n.item_type && i.category_id === n.category_id && i.user_id !== n.user_id && !i.hidden && open(i)).slice(0, 30); },
    async stats() { return db.items.filter(i => !i.hidden).map(i => ({ item_type: i.item_type, status: i.status, n: 1 })); },
    async allItems() { return seen(); },
    async markRead(ids) { db.alerts.forEach(a => { if (ids.includes(a.id)) a.read = true; }); save(); },
    async secret(id) { return item(id).user_id === meId || admin() ? db.secrets[id] || '' : ''; },
    async saveItem(id, fields, photo, secret) {
      const same = db.items.find(i => i.id !== id && i.user_id === meId && i.status !== 'closed' &&
        i.item_type === (fields.item_type || item(id).item_type) && i.name.toLowerCase() === fields.name.toLowerCase() &&
        i.location.toLowerCase() === fields.location.toLowerCase() && i.event_date === fields.event_date);
      need(!same, 'You already reported this item for that place and date.');
      const image = photo ? await new Promise(r => { const f = new FileReader(); f.onload = () => r(f.result); f.readAsDataURL(photo.thumb); }) : null;
      let it = id && item(id);
      if (it) { need(it.user_id === meId && it.status === 'active', 'This report can no longer be edited.'); Object.assign(it, fields); }
      else {
        db.seq++;
        it = { ...fields, id: 'i' + db.seq, code: 'LOOP-' + String(db.seq).padStart(5, '0'), user_id: meId, image_url: '',
          status: 'active', hidden: false, created_at: new Date().toISOString() };
        db.items.push(it); notify(it); log(it, 'active', 'Reported');
      }
      if (image) it.image_url = image;
      db.secrets[it.id] = secret; save(); return it.id;
    },
    async submitClaim(id, proof) {
      const i = item(id);
      need(i.user_id !== meId, 'You cannot claim your own report');
      need(['active','claim_pending'].includes(i.status), 'This item is no longer open for claims');
      const mine = db.claims.filter(c => c.item_id === id && c.claimant_id === meId);
      need(mine.length < 2 && !mine.some(c => ['pending','approved'].includes(c.status)), 'You already have a claim on this item');
      need(proof.trim().length >= 10, 'Please give at least 10 characters of proof');
      db.claims.unshift({ id: 'c' + Date.now(), item_id: id, claimant_id: meId, proof: proof.trim(), status: 'pending', created_at: new Date().toISOString() });
      log(i, 'claim_pending', 'Claim submitted');
    },
    async decideClaim(cid, ok) {
      const c = db.claims.find(x => x.id === cid), i = item(c.item_id);
      need((i.user_id === meId || admin()) && c.claimant_id !== meId && c.status === 'pending');
      const snap = snapshot(i.id);
      if (ok) db.claims.filter(x => x.item_id === i.id && x.status === 'pending').forEach(x => { x.status = x.id === cid ? 'approved' : 'rejected'; });
      else c.status = 'rejected';
      log(i, ok ? 'claim_approved' : openStatus(i.id), ok ? 'Claim approved' : 'Claim rejected', snap);
    },
    async withdrawClaim(cid) {
      const c = db.claims.find(x => x.id === cid);
      need(c.claimant_id === meId && c.status === 'pending');
      c.status = 'withdrawn'; log(item(c.item_id), openStatus(c.item_id), 'Claim withdrawn');
    },
    async changeStatus(id, action) {
      const i = item(id), snap = snapshot(id), mine = i.user_id === meId, boss = admin();
      const ap = db.claims.find(c => c.item_id === id && c.status === 'approved'), other = ap && ap.claimant_id;
      const giver = i.item_type === 'found' ? i.user_id : other, receiver = i.item_type === 'found' ? other : i.user_id;
      const rules = {
        handover: [i.status === 'claim_approved' && (boss || meId === giver), 'handed_over', 'Marked as handed over'],
        confirm: [i.status === 'handed_over' && (boss || meId === receiver), 'recovered', 'Owner confirmed receipt'],
        found_it: [i.item_type === 'lost' && ['active','claim_pending'].includes(i.status) && mine, 'recovered', 'Owner found the item'],
        close: [['active','claim_pending','recovered'].includes(i.status) && (boss || mine), 'closed', 'Report closed'],
        reopen: [['claim_approved','closed'].includes(i.status) && (boss || mine), 'active', 'Report reopened']
      };
      const [allowed, target, label] = rules[action];
      need(allowed);
      db.claims.filter(c => c.item_id === id).forEach(c => {
        if ((['found_it','close'].includes(action) && c.status === 'pending') || (action === 'reopen' && c.status === 'approved')) c.status = 'rejected';
      });
      log(i, target, label, snap);
    },
    async undo(id) {
      const a = db.activity.find(x => x.item_id === id);
      need(a && a.undoable, 'There is nothing to undo');
      need(admin() || (a.user_id === meId && Date.now() - new Date(a.created_at) < 9e5), 'Only the person who made the change can undo it, within 15 minutes');
      db.claims.forEach(c => { if (a.claim_snapshot[c.id]) c.status = a.claim_snapshot[c.id]; });
      log(item(id), a.previous_status, 'Undid: ' + a.note);
    },
    async contact(id, uid) {
      const i = item(id), u = db.users.find(x => x.id === uid);
      const linked = db.claims.some(c => c.item_id === id && c.status === 'approved' &&
        ((c.claimant_id === meId && uid === i.user_id) || (c.claimant_id === uid && i.user_id === meId)));
      need(linked || (uid === i.user_id && i.contact_pref === 'whatsapp' && ['active','claim_pending'].includes(i.status)), 'Contact is not available for this item');
      need(u.allow_whatsapp && u.whatsapp, 'This person has not enabled WhatsApp contact');
      return u.whatsapp;
    },
    async flag(item_id, reason) {
      need(!db.flags.some(f => f.item_id === item_id && f.reporter_id === meId), 'You have already reported this listing');
      db.flags.push({ id: 'f' + Date.now(), item_id, reporter_id: meId, reason, resolved: false }); save();
    },
    async myContact() { return user(); },
    async saveProfile(full_name, whatsapp, allow_whatsapp, email_alerts) { Object.assign(user(), { full_name, whatsapp, allow_whatsapp, email_alerts }); save(); listener(); },
    async users() { need(admin()); return db.users; },
    async setUser(id, role, suspended) { need(admin() && id !== meId); Object.assign(db.users.find(u => u.id === id), { role, suspended }); save(); },
    async flags() { return db.flags.filter(f => !f.resolved); },
    async resolveFlag(id) { db.flags.find(f => f.id === id).resolved = true; save(); },
    async setHidden(id, hidden) { need(admin()); item(id).hidden = hidden; save(); },
    async deleteItem(id) {
      need(admin());
      db.items = db.items.filter(i => i.id !== id); db.claims = db.claims.filter(c => c.item_id !== id);
      db.activity = db.activity.filter(a => a.item_id !== id); db.flags = db.flags.filter(f => f.item_id !== id); save();
    },
    async addCategory(name) {
      need(!db.cats.some(c => c.name.toLowerCase() === name.toLowerCase()), 'That category already exists');
      db.cats.push({ id: db.cats.length + 1, name, active: true }); save();
    },
    async setCategory(id, active) { db.cats.find(c => c.id === id).active = active; save(); }
  };
};
