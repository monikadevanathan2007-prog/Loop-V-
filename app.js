(() => {
  const cfg = window.LOOP_CONFIG || {};
  const api = cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY ? createSupabaseApi(cfg) : createDemoApi();
  const $ = (s, el = document) => el.querySelector(s);
  const view = $('#view'), nav = $('#nav');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const today = () => new Date().toLocaleDateString('en-CA');
  const nice = d => new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const LABEL = { active: 'Active', claim_pending: 'Claim pending', claim_approved: 'Claim approved', handed_over: 'Handed over',
    recovered: 'Recovered', closed: 'Closed', pending: 'Pending', approved: 'Approved', rejected: 'Rejected', withdrawn: 'Withdrawn' };
  let me = null, D = null, filters = {}, photo = null, run = 0;

  const badge = s => `<span class="badge s-${s}">${LABEL[s]}</span>`;
  const cat = id => (D.categories.find(c => c.id === id) || {}).name || 'Other';
  const byId = id => D.items.find(i => i.id === id);
  const keep = list => { list.forEach(n => { const k = D.items.findIndex(i => i.id === n.id); if (k < 0) D.items.push(n); else D.items[k] = n; }); return list; };
  const total = (rows, test) => rows.filter(test).reduce((s, r) => s + r.n, 0);
  const isOpen = r => ['active','claim_pending'].includes(r.status);
  let page1 = [], more = false, seq = 0, timer;
  const empty = (title, text, link) => `<div class="empty"><div class="ring"></div><h3>${title}</h3><p>${text}</p>${link || ''}</div>`;
  const card = i => `<a class="card" href="#/item/${i.id}">
    <div class="thumb">${i.thumb_url || i.image_url ? `<img src="${esc(i.thumb_url || i.image_url)}" alt="" loading="lazy" decoding="async">` : `<span>${esc(cat(i.category_id))}</span>`}
    <b class="tag ${i.item_type}">${i.item_type === 'lost' ? 'Lost' : 'Found'}</b></div>
    <div class="body"><h3>${esc(i.name)}</h3><p>${esc(i.location)} · ${nice(i.event_date)}</p>${badge(i.status)}${i.hidden ? ' <span class="badge">Hidden</span>' : ''}</div></a>`;
  const grid = (list, ...e) => list.length ? `<div class="grid">${list.map(card).join('')}</div>` : empty(...e);

  function toast(msg, bad) {
    const t = $('#toast'); t.textContent = msg; t.className = 'show' + (bad ? ' bad' : '');
    clearTimeout(t.timer); t.timer = setTimeout(() => { t.className = ''; }, 4500);
  }
  function ask(title, text, okLabel = 'Confirm') {
    const d = $('#dialog');
    d.innerHTML = `<form method="dialog"><h3>${esc(title)}</h3><p>${esc(text)}</p><div class="row"><button value="no" class="btn ghost">Cancel</button><button value="yes" class="btn">${esc(okLabel)}</button></div></form>`;
    d.returnValue = ''; d.showModal();
    return new Promise(r => d.addEventListener('close', () => r(d.returnValue === 'yes'), { once: true }));
  }
  async function act(fn, done) {
    try { await fn(); if (done) toast(done); await render(); }
    catch (e) { toast(e.message || 'Something went wrong', true); }
  }

  /* ---------- matching suggestions: opposite type, same category, close date ---------- */
  async function matches(item) {
    const words = i => new Set((i.name + ' ' + i.description + ' ' + i.location).toLowerCase().split(/\W+/).filter(w => w.length > 2));
    const mine = words(item);
    return (await api.candidates(item))
      .map(o => {
        const gap = Math.abs(new Date(o.event_date) - new Date(item.event_date)) / 864e5;
        const shared = [...words(o)].filter(w => mine.has(w)).length;
        return [(o.category_id === item.category_id ? 5 : 0) + shared + (gap <= 7 ? 2 : 0), o];
      }).filter(x => x[0] >= 5).sort((a, b) => b[0] - a[0]).slice(0, 3).map(x => x[1]);
  }

  /* ---------- pages ---------- */
  const pages = {
    async home() {
      const rows = await api.stats(), fresh = D.alerts.filter(a => !a.read).length;
      return `<section class="hero">
          <div class="hero-copy"><span class="eyebrow"><i></i> YOUR CAMPUS. CONNECTED.</span>
            <h1>Good things find<br>their way <em>back.</em></h1>
            <p>A smarter, more thoughtful way to reunite campus communities with the things they’ve lost.</p>
            <div class="row"><a class="btn coral" href="#/report/lost"><span class="btn-icon">↗</span> I lost something</a><a class="btn hero-secondary" href="#/report/found">I found something <span>→</span></a></div>
          </div>
          <div class="hero-art" aria-hidden="true"><div class="orbit orbit-one"></div><div class="orbit orbit-two"></div><div class="orbit-core"><span>LOOP</span><small>REUNITED</small></div><span class="float-chip chip-one">✦ Found with care</span><span class="float-chip chip-two">↗ Back to its owner</span></div>
        </section>
        <div class="trust-strip"><span><b>01</b> Report in seconds</span><span><b>02</b> Find a possible match</span><span><b>03</b> Return it safely</span></div>
        ${fresh ? `<a class="panel line alert" href="#/dashboard/alerts"><b>${fresh} possible match${fresh > 1 ? 'es' : ''} for your reports</b><span>View →</span></a>` : ''}
        <div class="section-heading"><div><span class="eyebrow dark-eyebrow">THE COMMUNITY AT A GLANCE</span><h2>Small updates. Real reunions.</h2></div><span class="live-note"><i></i> Live campus activity</span></div>
        <div class="stats">${stat(total(rows, r => r.item_type === 'lost' && isOpen(r)), 'open lost')}${stat(total(rows, r => r.item_type === 'found' && isOpen(r)), 'open found')}${stat(total(rows, r => r.status === 'recovered'), 'items reunited')}</div>
        <div class="section-heading latest-heading"><div><span class="eyebrow dark-eyebrow">RECENTLY SHARED</span><h2>Latest reports</h2></div><a class="text-link" href="#/lost">Explore reports <span>→</span></a></div>
        ${grid(D.latest.map(byId).filter(Boolean), 'Nothing open right now', 'New reports will appear here.')}`;
    },
    lost: () => listing('lost'),
    found: () => listing('found'),
    async report(type, id) {
      if (id) keep(await api.getItems([id]));
      const i = id ? byId(id) : null;
      if (id && (!i || i.user_id !== me.id || i.status !== 'active')) return empty('Cannot edit', 'Only your own active reports can be edited.');
      const t = i ? i.item_type : type === 'found' ? 'found' : 'lost';
      const secret = i ? await api.secret(i.id) : '';
      const v = k => esc(i ? i[k] : '');
      photo = null;
      return `<h1>${i ? 'Edit report' : 'Report an item'}</h1>
      ${i ? '' : `<div class="tabs"><a href="#/report/lost" class="${t === 'lost' ? 'on' : ''}">I lost it</a><a href="#/report/found" class="${t === 'found' ? 'on' : ''}">I found it</a></div>`}
      <form id="itemForm" class="panel" data-id="${i ? i.id : ''}" data-type="${t}">
        <label>Item name<input name="name" required minlength="2" maxlength="80" value="${v('name')}"></label>
        <label>Category<select name="category_id" required><option value="">Choose…</option>${D.categories.filter(c => c.active || (i && c.id === i.category_id))
          .map(c => `<option value="${c.id}" ${i && i.category_id === c.id ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></label>
        <label>Public description<textarea name="description" required minlength="5" maxlength="1000" rows="3">${v('description')}</textarea>
          <small>Everyone can read this. Leave out ID numbers, phone numbers and secret marks.</small></label>
        <label>Private identifying details (optional)<textarea name="secret" maxlength="500" rows="2">${esc(secret)}</textarea>
          <small>Only you and admins see this. Use it to check claims.</small></label>
        <label>Where ${t === 'lost' ? 'did you lose' : 'did you find'} it?<input name="location" required minlength="2" maxlength="120" value="${v('location')}"></label>
        <label>Date ${t}<input type="date" name="event_date" required max="${today()}" value="${i ? v('event_date') : today()}"></label>
        <label>Photo (optional)<input type="file" name="photo" accept="image/*"><small>Cover ID numbers and faces before uploading.</small></label>
        <label>Contact preference<select name="contact_pref"><option value="claim_only">Claims in LOOP only</option>
          <option value="whatsapp" ${i && i.contact_pref === 'whatsapp' ? 'selected' : ''}>Also allow WhatsApp from college members</option></select>
          <small>WhatsApp shows your number. It also needs consent in Profile.</small></label>
        <button class="btn">${i ? 'Save changes' : 'Submit report'}</button>
      </form>`;
    },
    async item(id) {
      keep(await api.getItems([id]));
      const i = byId(id);
      if (!i) return empty('Item not found', 'It may have been removed.', '<a href="#/home">Go home</a>');
      const mine = i.user_id === me.id, admin = me.role === 'admin';
      const claims = D.claims.filter(c => c.item_id === i.id);
      const approved = claims.find(c => c.status === 'approved');
      const myClaim = claims.find(c => c.claimant_id === me.id && ['pending','approved'].includes(c.status));
      const giver = i.item_type === 'found' ? i.user_id : approved && approved.claimant_id;
      const receiver = i.item_type === 'found' ? approved && approved.claimant_id : i.user_id;
      const open = ['active','claim_pending'].includes(i.status);
      const secret = mine || admin ? await api.secret(i.id) : '';
      const history = D.activity.filter(a => a.item_id === i.id);
      const last = history[0];
      const btn = (action, label, cls = '') => `<button class="btn ${cls}" data-act="status" data-arg="${action}">${label}</button>`;
      const actions = [
        i.status === 'claim_approved' && (admin || giver === me.id) && btn('handover', 'Mark as handed over'),
        i.status === 'handed_over' && (admin || receiver === me.id) && btn('confirm', 'I received it'),
        i.item_type === 'lost' && open && mine && btn('found_it', 'I found it myself'),
        ['claim_approved','closed'].includes(i.status) && (mine || admin) && btn('reopen', 'Reopen', 'ghost'),
        ['active','claim_pending','recovered'].includes(i.status) && (mine || admin) && btn('close', 'Close report', 'ghost'),
        mine && i.status === 'active' && `<a class="btn ghost" href="#/report/${i.item_type}/${i.id}">Edit</a>`,
        last && last.undoable && (admin || (last.user_id === me.id && Date.now() - new Date(last.created_at) < 9e5)) && '<button class="btn ghost" data-act="undo">Undo last change</button>'
      ].filter(Boolean).join('');
      const wa = (uid, label) => `<button class="btn wa" data-act="contact" data-arg="${uid}">${label}</button>`;
      let contact = '';
      if (!mine && open && i.contact_pref === 'whatsapp') contact = wa(i.user_id, 'WhatsApp the reporter');
      if (approved && approved.claimant_id === me.id) contact = wa(i.user_id, 'WhatsApp the reporter');
      if (approved && mine) contact = wa(approved.claimant_id, i.item_type === 'found' ? 'WhatsApp the claimant' : 'WhatsApp the finder');
      const similar = await matches(i);
      return `<article class="detail">
        ${i.image_url ? `<img class="photo" src="${esc(i.image_url)}" alt="Photo of ${esc(i.name)}">` : ''}
        <p><b class="tag static ${i.item_type}">${i.item_type === 'lost' ? 'Lost' : 'Found'}</b> ${badge(i.status)}</p>
        <h1>${esc(i.name)}</h1><p class="muted">${esc(i.code)}</p><p>${esc(i.description)}</p>
        <dl><dt>Category</dt><dd>${esc(cat(i.category_id))}</dd><dt>Place</dt><dd>${esc(i.location)}</dd>
        <dt>Date ${i.item_type}</dt><dd>${nice(i.event_date)}</dd><dt>Reported</dt><dd>${nice(i.created_at)} by ${esc((D.people[i.user_id] || 'Member').split(' ')[0])}</dd></dl>
        ${secret ? `<div class="note"><b>Private details</b><br>${esc(secret)}</div>` : ''}
        <div class="row">${contact}${actions}</div></article>
        ${!mine && open && !myClaim ? `<form id="claimForm" class="panel" data-id="${i.id}"><h2>${i.item_type === 'found' ? 'Is this yours?' : 'Did you find this?'}</h2>
          <label>${i.item_type === 'found' ? 'Describe something only the owner would know' : 'Say where you found it and describe it'}<textarea name="proof" required minlength="10" maxlength="1000" rows="3"></textarea></label>
          <button class="btn">${i.item_type === 'found' ? 'Submit claim' : 'I found it'}</button></form>` : ''}
        ${claims.length ? `<h2>${mine || admin ? 'Claims' : 'Your claim'}</h2>${claims.map(c => `<div class="panel"><p><b>${esc(D.people[c.claimant_id] || 'Member')}</b> ${badge(c.status)}</p><p>${esc(c.proof)}</p><div class="row">
          ${(mine || admin) && c.claimant_id !== me.id && c.status === 'pending' ? `<button class="btn" data-act="approve" data-arg="${c.id}">Approve</button><button class="btn ghost" data-act="reject" data-arg="${c.id}">Reject</button>` : ''}
          ${c.claimant_id === me.id && c.status === 'pending' ? `<button class="btn ghost" data-act="withdraw" data-arg="${c.id}">Withdraw</button>` : ''}</div></div>`).join('')}` : ''}
        ${history.length ? `<h2>History</h2><ul class="timeline">${history.map(a => `<li>${esc(a.note)} <small>${nice(a.created_at)}</small></li>`).join('')}</ul>` : ''}
        ${similar.length ? `<h2>Possible matches</h2>${grid(similar)}` : ''}
        ${admin ? `<div class="row"><button class="btn ghost" data-act="hide" data-arg="${!i.hidden}">${i.hidden ? 'Unhide' : 'Hide'} listing</button><button class="btn danger" data-act="delete">Delete listing</button></div>` : ''}
        ${!mine ? '<p><button class="link" data-act="flagopen">Report this listing as suspicious</button></p><form id="flagForm" class="panel" hidden><label>What is wrong?<input name="reason" required minlength="5" maxlength="300"></label><button class="btn">Send to admin</button></form>' : ''}`;
    },
    dashboard(tab = 'lost') {
      const mine = D.items.filter(i => i.user_id === me.id);
      const myClaims = D.claims.filter(c => c.claimant_id === me.id);
      const requests = D.claims.filter(c => c.status === 'pending' && byId(c.item_id) && byId(c.item_id).user_id === me.id);
      const rows = list => list.length ? list.map(c => { const i = byId(c.item_id); return i ? `<a class="panel line" href="#/item/${i.id}"><span><b>${esc(i.name)}</b><br><small>${esc(c.proof)}</small></span>${badge(c.status)}</a>` : ''; }).join('') : empty('Nothing here', 'Claims will show up here.');
      const recovered = D.items.filter(i => ['recovered','closed'].includes(i.status) && (i.user_id === me.id || myClaims.some(c => c.item_id === i.id && c.status === 'approved')));
      const alerts = D.alerts.filter(a => byId(a.item_id));
      if (tab === 'alerts') { const ids = alerts.filter(a => !a.read).map(a => a.id); if (ids.length) api.markRead(ids).catch(() => {}); }
      const sets = {
        alerts: [`Alerts (${alerts.filter(a => !a.read).length})`, () => alerts.length ? alerts.map(a => { const i = byId(a.item_id), own = byId(a.about_item_id);
          return `<a class="panel line" href="#/item/${i.id}"><span><b>${esc(i.name)}</b> · ${esc(i.location)}<br><small>May match your report: ${esc(own ? own.name : 'item')}</small></span>${a.read ? '' : '<span class="badge s-claim_pending">New</span>'}</a>`; }).join('') : empty('No matches yet', 'We will tell you here when a similar report is posted.')],
        lost: ['My lost', () => grid(mine.filter(i => i.item_type === 'lost'), 'No lost reports', 'Lost something?', '<a href="#/report/lost">Report it</a>')],
        found: ['My found', () => grid(mine.filter(i => i.item_type === 'found'), 'No found reports', 'Found something?', '<a href="#/report/found">Report it</a>')],
        claims: ['My claims', () => rows(myClaims)],
        requests: [`Requests (${requests.length})`, () => rows(requests)],
        recovered: ['Recovered', () => grid(recovered, 'Nothing recovered yet', 'Completed handovers appear here.')],
        activity: ['Activity', () => D.activity.length ? `<ul class="timeline">${D.activity.slice(0, 30).map(a => `<li><a href="#/item/${a.item_id}">${esc((byId(a.item_id) || {}).name || 'Item')}</a>: ${esc(a.note)} <small>${nice(a.created_at)}</small></li>`).join('')}</ul>` : empty('No activity', 'Your actions will appear here.')]
      };
      const key = sets[tab] ? tab : 'lost';
      return `<h1>My dashboard</h1><div class="tabs">${Object.entries(sets).map(([k, s]) => `<a href="#/dashboard/${k}" class="${k === key ? 'on' : ''}">${s[0]}</a>`).join('')}</div>${sets[key][1]()}`;
    },
    async profile() {
      const c = await api.myContact();
      return `<h1>Profile</h1><form id="profileForm" class="panel"><p class="muted">${esc(me.email)}</p>
        <label>Full name<input name="full_name" required minlength="2" maxlength="80" value="${esc(me.full_name)}"></label>
        <label>WhatsApp number with country code<input name="whatsapp" inputmode="numeric" pattern="[0-9]{10,15}" placeholder="91XXXXXXXXXX" value="${esc(c.whatsapp)}"></label>
        <label class="check"><input type="checkbox" name="emails" ${c.email_alerts === false ? '' : 'checked'}> Email me about possible matches</label>
        <label class="check"><input type="checkbox" name="allow" ${c.allow_whatsapp ? 'checked' : ''}> I agree to share this number through LOOP when a listing or approved claim allows it</label>
        <button class="btn">Save profile</button></form>
        <h2>My data</h2><div class="panel"><div class="row"><button class="btn ghost" data-act="csv" data-arg="mine">Export CSV</button><button class="btn ghost" data-act="backup">JSON backup</button></div>
        <label>Restore a backup<input type="file" id="restore" accept=".json,application/json"><small>Re-creates missing reports as new, active ones. Claims and photos are not restored.</small></label></div>
        <div class="row">${me.role === 'admin' ? '<a class="btn" href="#/admin">Admin panel</a>' : ''}<button class="btn ghost" data-act="logout">Log out</button></div>`;
    },
    async admin() {
      if (me.role !== 'admin') return empty('Admins only', 'You do not have access to this page.');
      const [users, flags, rows] = await Promise.all([api.users(), api.flags(), api.stats()]);
      keep(await api.getItems(flags.map(f => f.item_id)));
      const n = s => total(rows, r => r.status === s);
      const done = n('recovered') + n('closed');
      return `<h1>Admin</h1><div class="stats">${stat(total(rows, () => true), 'reports')}${stat(D.claims.filter(c => c.status === 'pending').length, 'pending claims')}${stat(n('recovered'), 'recovered')}${stat(users.length, 'users')}</div>
        <div class="panel">${Object.keys(LABEL).slice(0, 6).map(s => `<div class="line"><span>${LABEL[s]}</span><b>${n(s)}</b></div>`).join('')}<small>${done} report(s) finished. Hidden listings are not counted.</small></div>
        <button class="btn ghost" data-act="csv" data-arg="all">Export all reports (CSV)</button>
        <h2>Claims to resolve</h2>${D.claims.filter(c => c.status === 'pending').map(c => `<a class="panel line" href="#/item/${c.item_id}"><span>${esc((byId(c.item_id) || {}).name)}<br><small>by ${esc(D.people[c.claimant_id])}</small></span>${badge(c.status)}</a>`).join('') || empty('All clear', 'No pending claims.')}
        <h2>Suspicious listings</h2>${flags.map(f => `<div class="panel"><a href="#/item/${f.item_id}">${esc((byId(f.item_id) || {}).name || 'Item')}</a><p>${esc(f.reason)}</p><button class="btn ghost" data-act="resolve" data-arg="${f.id}">Mark reviewed</button></div>`).join('') || empty('No flags', 'Nothing has been reported.')}
        <h2>Users</h2>${users.map(u => `<div class="panel"><b>${esc(u.full_name)}</b> ${u.suspended ? badge('rejected').replace('Rejected', 'Suspended') : ''}<br><small>${esc(u.email)} · ${u.role}</small>
          ${u.id === me.id ? '' : `<div class="row"><button class="btn ghost" data-act="suspend" data-arg="${u.id}" data-role="${u.role}" data-on="${!u.suspended}">${u.suspended ? 'Restore' : 'Suspend'}</button><button class="btn ghost" data-act="role" data-arg="${u.id}" data-role="${u.role === 'admin' ? 'student' : 'admin'}" data-on="${!!u.suspended}">${u.role === 'admin' ? 'Remove admin' : 'Make admin'}</button></div>`}</div>`).join('')}
        <h2>Categories</h2><div class="panel">${D.categories.map(c => `<div class="line"><span>${esc(c.name)}</span><button class="link" data-act="category" data-arg="${c.id}" data-on="${!c.active}">${c.active ? 'Disable' : 'Enable'}</button></div>`).join('')}</div>
        <form id="catForm" class="panel"><label>New category<input name="name" required minlength="2" maxlength="40"></label><button class="btn">Add</button></form>`;
    }
  };
  const stat = (n, label) => `<div><b>${n}</b><span>${label}</span></div>`;

  async function listing(type) {
    filters = { type, q: '', cat: '', loc: '', from: '', to: '', status: 'open' };
    const first = await api.search(filters, 0);
    page1 = keep(first.items); more = first.more; seq++;
    return `<h1>${type === 'lost' ? 'Lost items' : 'Found items'}</h1>
      <form id="filters" class="filters"><input name="q" type="search" placeholder="Search name, description or ID" aria-label="Search">
      <details><summary>Filters</summary><div class="fgrid">
      <label>Category<select name="cat"><option value="">All</option>${D.categories.map(c => `<option value="${c.id}">${esc(c.name)}</option>`).join('')}</select></label>
      <label>Place<input name="loc" placeholder="e.g. Library"></label><label>From<input type="date" name="from"></label><label>To<input type="date" name="to"></label>
      <label>Status<select name="status"><option value="open">Open</option><option value="">All</option>${Object.keys(LABEL).slice(0, 6).map(s => `<option value="${s}">${LABEL[s]}</option>`).join('')}</select></label>
      </div></details></form><div id="results">${results()}</div>`;
  }
  const results = () => grid(page1, 'No matching items', 'Try fewer filters or another word.')
    + (more ? '<p class="center"><button class="btn ghost" data-act="more">Load more</button></p>' : '');
  async function find(append) {
    const mine = ++seq;
    try {
      const r = await api.search({ ...filters }, append ? page1.length : 0);
      if (mine !== seq || !$('#results')) return;
      page1 = append ? page1.concat(keep(r.items)) : keep(r.items); more = r.more;
      $('#results').innerHTML = results();
    } catch (e) { toast(e.message, true); }
  }

  function authPage() {
    if (api.demo) return `<div class="panel auth"><h1>Welcome to LOOP</h1><p><b>Demo mode.</b> Sample data stays in this browser. Pick a person to explore.</p>
      ${api.users_demo().map(u => `<button class="btn ${u.role === 'admin' ? 'ghost' : ''}" data-act="demo" data-arg="${u.id}">Continue as ${esc(u.full_name)}</button>`).join('')}
      <button class="link" data-act="reset">Reset demo data</button></div>`;
    return `<form id="loginForm" class="panel auth"><h1>Welcome to LOOP</h1>
      <label>Full name (new accounts only)<input name="name" maxlength="80" autocomplete="name"></label>
      <label>College email<input type="email" name="email" required autocomplete="email"></label>
      <label>Password<input type="password" name="password" minlength="8" autocomplete="current-password"></label>
      <button class="btn" value="in">Log in</button><button class="btn ghost" value="up">Create account</button>
      <button class="link" value="forgot">Forgot password?</button></form>`;
  }

  async function render() {
    const token = ++run;
    try {
      me = await api.me();
      nav.hidden = !me;
      if (api.recovering) { view.innerHTML = '<form id="pwForm" class="panel auth"><h1>New password</h1><label>Password<input type="password" name="password" required minlength="8" autocomplete="new-password"></label><button class="btn">Save password</button></form>'; return; }
      if (!me) { view.innerHTML = authPage(); return; }
      if (me.suspended) { view.innerHTML = empty('Account suspended', 'Contact your college admin.', '<button class="btn" data-act="logout">Log out</button>'); return; }
      if (!D) view.innerHTML = '<div class="loading" role="status"><div class="ring spin"></div>Loading…</div>';
      D = await api.data();
      const [, page = 'home', a, b] = location.hash.split('/');
      const html = await (pages[page] || pages.home)(a, b);
      if (token !== run) return;
      view.innerHTML = html;
      nav.querySelectorAll('a').forEach(l => l.classList.toggle('on', l.hash.split('/')[1] === (pages[page] ? page : 'home')));
    } catch (e) {
      view.innerHTML = empty('Could not load', esc(e.message), '<button class="btn" data-act="retry">Try again</button>');
    }
  }

  /* ---------- exports ---------- */
  function download(name, text, type) {
    if (window.LOOP_PREVIEW) return toast('Downloads are off in this online preview. They work in the full app.');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  async function exportCsv(all) {
    const keys = ['code','item_type','name','description','location','event_date','status'];
    // Leading = + - @ would run as a formula in a spreadsheet.
    const cell = v => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
    const list = all ? await api.allItems() : D.items.filter(i => i.user_id === me.id);
    download('loop-reports.csv', '\ufeff' + [[...keys, 'category'].join(','), ...list.map(i => [...keys.map(k => cell(i[k])), cell(cat(i.category_id))].join(','))].join('\r\n'), 'text/csv');
  }
  async function backup() {
    const items = [];
    for (const i of D.items.filter(i => i.user_id === me.id)) {
      items.push({ item_type: i.item_type, name: i.name, category: cat(i.category_id), description: i.description, location: i.location,
        event_date: i.event_date, contact_pref: i.contact_pref, status: i.status, secret: await api.secret(i.id) });
    }
    download('loop-backup.json', JSON.stringify({ app: 'LOOP', version: 1, items }, null, 2), 'application/json');
  }
  async function restore(file) {
    if (file.size > 1e6) throw new Error('That file is too large.');
    let json; try { json = JSON.parse(await file.text()); } catch (e) { throw new Error('This is not a valid JSON file.'); }
    if (json.app !== 'LOOP' || !Array.isArray(json.items)) throw new Error('This is not a LOOP backup.');
    if (!(await ask('Restore backup?', `${json.items.length} report(s) in file. Missing open reports will be added.`, 'Restore'))) return;
    let added = 0, skipped = 0;
    for (const r of json.items) {
      const c = D.categories.find(x => x.name === r.category);
      const good = c && ['lost','found'].includes(r.item_type) && r.status !== 'closed' && /^\d{4}-\d\d-\d\d$/.test(r.event_date) && r.event_date <= today()
        && [r.name, r.description, r.location].every(v => typeof v === 'string' && v.trim().length >= 2);
      if (!good) { skipped++; continue; }
      try {
        await api.saveItem(null, { item_type: r.item_type, name: r.name.trim(), category_id: c.id, description: r.description, location: r.location.trim(),
          event_date: r.event_date, contact_pref: r.contact_pref === 'whatsapp' ? 'whatsapp' : 'claim_only' }, null, String(r.secret || '').slice(0, 500));
        added++;
      } catch (e) { skipped++; }
    }
    toast(`Restored ${added}, skipped ${skipped}.`);
  }

  // Resizing also strips location data stored inside phone photos.
  async function shrink(file, max = 1200, quality = 0.75) {
    if (!file) return null;
    let img; try { img = await createImageBitmap(file); } catch (e) { throw new Error('That photo format is not supported. Use JPG or PNG.'); }
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const c = document.createElement('canvas'); c.width = img.width * k; c.height = img.height * k;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(img, 0, 0, c.width, c.height);
    return new Promise(r => c.toBlob(r, 'image/jpeg', quality));
  }

  /* ---------- adaptive theme ---------- */
  const themeButton = $('#themeToggle');
  const themeMedia = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  let themeMode = localStorage.getItem('loop-theme') || 'system';
  const applyTheme = () => {
    const resolved = themeMode === 'system' ? (themeMedia && themeMedia.matches ? 'dark' : 'light') : themeMode;
    document.documentElement.dataset.theme = resolved;
    if (themeButton) {
      const label = themeMode[0].toUpperCase() + themeMode.slice(1);
      themeButton.innerHTML = `${themeMode === 'dark' ? '☾' : themeMode === 'light' ? '☀' : '◐'} <span>${label}</span>`;
      themeButton.title = `Theme: ${themeMode}. Click to change.`;
      themeButton.setAttribute('aria-label', `Theme is ${themeMode}. Click to change theme.`);
    }
  };
  applyTheme();
  if (themeMedia) themeMedia.addEventListener('change', () => { if (themeMode === 'system') applyTheme(); });
  themeButton?.addEventListener('click', () => {
    themeMode = themeMode === 'system' ? 'light' : themeMode === 'light' ? 'dark' : 'system';
    localStorage.setItem('loop-theme', themeMode); applyTheme();
  });

  /* ---------- events ---------- */
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b) return;
    const { act: name, arg } = b.dataset;
    const id = location.hash.split('/')[2];
    const confirmThen = async (title, text, fn, done) => { if (await ask(title, text)) await act(fn, done); };
    if (name === 'demo') { D = null; location.hash = '#/home'; await api.signInDemo(arg); }
    if (name === 'reset') { api.reset(); toast('Demo data reset'); render(); }
    if (name === 'retry') render();
    if (name === 'more') { b.disabled = true; await find(true); }
    if (name === 'logout') { D = null; await act(() => api.signOut()); }
    if (name === 'status') await confirmThen('Change status?', b.textContent + '. You can undo this for 15 minutes.', () => api.changeStatus(id, arg), 'Status updated');
    if (name === 'undo') await confirmThen('Undo last change?', 'The previous status will be restored.', () => api.undo(id), 'Change undone');
    if (name === 'approve') await confirmThen('Approve this claim?', 'Check the proof carefully. Other pending claims will be rejected.', () => api.decideClaim(arg, true), 'Claim approved');
    if (name === 'reject') await confirmThen('Reject this claim?', 'The claimant will see it as rejected.', () => api.decideClaim(arg, false), 'Claim rejected');
    if (name === 'withdraw') await confirmThen('Withdraw claim?', 'You have at most two attempts per item.', () => api.withdrawClaim(arg), 'Claim withdrawn');
    if (name === 'contact') {
      try {
        const num = await api.contact(id, arg), i = byId(id);
        const url = `https://wa.me/${encodeURIComponent(num)}?text=${encodeURIComponent(`Hi, I am contacting you about ${i.name} (${i.code}) on LOOP.`)}`;
        if (window.LOOP_PREVIEW) toast('Preview: WhatsApp would open here.');
        else if (await ask('Open WhatsApp?', 'Meet in a public place on campus. Never pay to get an item back.', 'Open')) window.open(url, '_blank', 'noopener');
      } catch (err) { toast(err.message, true); }
    }
    if (name === 'flagopen') $('#flagForm').hidden = false;
    if (name === 'hide') await act(() => api.setHidden(id, arg === 'true'), 'Listing updated');
    if (name === 'delete') await confirmThen('Delete listing?', 'This permanently removes it and its claims.', async () => { await api.deleteItem(id); history.replaceState(null, '', '#/home'); }, 'Listing deleted');
    if (name === 'resolve') await act(() => api.resolveFlag(arg), 'Marked reviewed');
    if (name === 'suspend' || name === 'role') await confirmThen('Update this user?', b.textContent + '?', () => api.setUser(arg, b.dataset.role, b.dataset.on === 'true'), 'User updated');
    if (name === 'category') await act(() => api.setCategory(+arg, b.dataset.on === 'true'), 'Category updated');
    if (name === 'csv') { try { await exportCsv(arg === 'all'); } catch (err) { toast(err.message, true); } }
    if (name === 'backup') { try { await backup(); } catch (err) { toast(err.message, true); } }
  });

  document.addEventListener('submit', async e => {
    const f = e.target;
    if (f.closest('dialog')) return;
    e.preventDefault();
    if (f.id === 'filters') return;
    const d = Object.fromEntries(new FormData(f));
    const button = e.submitter || $('button', f);
    button.disabled = true;
    try {
      if (f.id === 'itemForm') {
        const fields = { name: d.name.trim(), category_id: +d.category_id, description: d.description.trim(), location: d.location.trim(), event_date: d.event_date, contact_pref: d.contact_pref };
        if (fields.name.length < 2 || fields.location.length < 2 || fields.description.length < 5) throw new Error('Please fill in the fields properly, not only spaces.');
        if (!f.dataset.id) fields.item_type = f.dataset.type;
        const id = await api.saveItem(f.dataset.id || null, fields, photo && { full: await shrink(photo), thumb: await shrink(photo, 400, 0.65) }, d.secret.trim());
        toast('Report saved'); location.hash = '#/item/' + id;
      }
      if (f.id === 'claimForm') await act(() => api.submitClaim(f.dataset.id, d.proof), 'Sent for review');
      if (f.id === 'flagForm') await act(() => api.flag(location.hash.split('/')[2], d.reason), 'Sent to admin');
      if (f.id === 'profileForm') await act(() => api.saveProfile(d.full_name.trim(), d.whatsapp, !!d.allow, !!d.emails), 'Profile saved');
      if (f.id === 'catForm') await act(() => api.addCategory(d.name.trim()), 'Category added');
      if (f.id === 'pwForm') await act(() => api.setPassword(d.password), 'Password updated');
      if (f.id === 'loginForm') {
        const mode = button.value;
        if (mode === 'forgot') { await api.resetPassword(d.email); toast('If that account exists, a reset link is on its way.'); }
        else if ((d.password || '').length < 8) throw new Error('Enter a password of at least 8 characters.');
        else if (mode === 'up') {
          if ((d.name || '').trim().length < 2) throw new Error('Enter your full name to create an account.');
          toast(await api.signUp(d.name.trim(), d.email, d.password) || 'Account created');
        } else await api.signIn(d.email, d.password);
      }
    } catch (err) { toast(err.message || 'Something went wrong', true); }
    button.disabled = false;
  });

  const onFilter = e => {
    const f = e.target.closest('#filters'); if (!f) return;
    Object.assign(filters, Object.fromEntries(new FormData(f)));
    clearTimeout(timer); timer = setTimeout(() => find(false), 300);
  };
  document.addEventListener('input', onFilter);
  document.addEventListener('change', async e => {
    if (e.target.name === 'photo') photo = e.target.files[0] || null;
    if (e.target.id === 'restore' && e.target.files[0]) await act(() => restore(e.target.files[0]));
    onFilter(e);
  });
  window.addEventListener('hashchange', () => { window.scrollTo(0, 0); render(); });
  api.onChange(render);
  render();
})();
