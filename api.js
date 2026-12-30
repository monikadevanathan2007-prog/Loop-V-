// Real backend: every call goes to Supabase. The database enforces all permissions.
window.createSupabaseApi = function (cfg) {
  const sb = supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, { auth: { flowType: 'pkce' } });
  let me = null, recovering = false;
  const must = ({ data, error }) => {
    if (!error) return data;
    if (error.code === '23505') throw new Error('You have already submitted this.');
    if (error.code === '23514') throw new Error('One of the fields is too short, too long or invalid.');
    throw new Error(error.message);
  };
  const rpc = async (fn, args) => must(await sb.rpc(fn, args));
  const home = () => location.origin + location.pathname;

  async function loadMe() {
    const { data: { session } } = await sb.auth.getSession();
    if (!session) return (me = null);
    const p = must(await sb.from('profiles').select('*').eq('id', session.user.id).single());
    return (me = { ...p, email: session.user.email });
  }
  // Reusing a signed link lets the browser cache the photo instead of downloading it again.
  const links = new Map();
  async function withUrls(items) {
    const need = [...new Set(items.flatMap(i => [i.image_path, i.thumb_path]))].filter(p => p && !(links.get(p)?.until > Date.now()));
    if (need.length) must(await sb.storage.from('item-images').createSignedUrls(need, 3600))
      .forEach(u => links.set(u.path, { url: u.signedUrl, until: Date.now() + 3e6 }));
    items.forEach(i => { i.image_url = links.get(i.image_path)?.url || ''; i.thumb_url = links.get(i.thumb_path)?.url || ''; });
    return items;
  }
  const OPEN = ['active', 'claim_pending'];
  const newest = () => sb.from('items').select('*').order('created_at', { ascending: false }).order('id');
  const byIds = async ids => ids.length ? withUrls(must(await newest().in('id', ids.slice(0, 200)))) : [];
  async function upload(file, suffix = '') {
    const path = `${me.id}/${crypto.randomUUID()}${suffix}.jpg`;
    must(await sb.storage.from('item-images').upload(path, file, { contentType: 'image/jpeg' }));
    return path;
  }

  return {
    demo: false,
    get recovering() { return recovering; },
    onChange(cb) {
      let last;
      sb.auth.onAuthStateChange((event, session) => {
        const uid = session ? session.user.id : null;
        if (event === 'PASSWORD_RECOVERY') recovering = true;
        else if (uid === last) return;
        last = uid;
        setTimeout(cb, 0);
      });
    },
    me: loadMe,
    async signUp(name, email, password) {
      const d = must(await sb.auth.signUp({ email, password, options: { data: { full_name: name }, emailRedirectTo: home() } }));
      return d.session ? '' : 'Check your email to confirm your account, then log in.';
    },
    async signIn(email, password) { must(await sb.auth.signInWithPassword({ email, password })); },
    async signOut() { await sb.auth.signOut(); me = null; },
    async resetPassword(email) { must(await sb.auth.resetPasswordForEmail(email, { redirectTo: home() })); },
    async setPassword(password) { must(await sb.auth.updateUser({ password })); recovering = false; },

    async data() {
      const [mine, latest, claims, activity, categories, people, alerts] = await Promise.all([
        newest().eq('user_id', me.id),
        newest().in('status', OPEN).eq('hidden', false).limit(6),
        sb.from('claims').select('*').order('created_at', { ascending: false }),
        sb.from('activity').select('*').order('id', { ascending: false }).limit(50),
        sb.from('categories').select('*').order('id'),
        sb.from('profiles').select('id,full_name'),
        sb.from('notifications').select('*').order('id', { ascending: false }).limit(20)
      ]).then(r => r.map(must));
      const items = await withUrls([...new Map([...mine, ...latest].map(i => [i.id, i])).values()]);
      const have = new Set(items.map(i => i.id));
      const wanted = [...claims, ...alerts, ...activity].map(x => x.item_id).filter(id => !have.has(id));
      items.push(...await byIds([...new Set(wanted)]));
      return { items, latest: latest.map(i => i.id), claims, activity, alerts, categories,
        people: Object.fromEntries(people.map(p => [p.id, p.full_name])) };
    },
    getItems: byIds,
    async search(f, offset) {
      let q = newest().eq('item_type', f.type);
      if (f.q.trim()) q = q.ilike('search_text', `%${f.q.trim().toLowerCase().replace(/[\\%_]/g, '\\$&')}%`);
      if (f.loc.trim()) q = q.ilike('location', `%${f.loc.trim().replace(/[\\%_]/g, '\\$&')}%`);
      if (f.cat) q = q.eq('category_id', +f.cat);
      if (f.from) q = q.gte('event_date', f.from);
      if (f.to) q = q.lte('event_date', f.to);
      if (f.status) q = q.in('status', f.status === 'open' ? OPEN : [f.status]);
      const rows = must(await q.range(offset, offset + 20));
      return { items: await withUrls(rows.slice(0, 20)), more: rows.length > 20 };
    },
    async candidates(i) {
      return withUrls(must(await newest().eq('item_type', i.item_type === 'lost' ? 'found' : 'lost')
        .eq('category_id', i.category_id).neq('user_id', i.user_id).in('status', OPEN).eq('hidden', false).limit(30)));
    },
    stats: () => rpc('college_stats'),
    async allItems() {
      const all = [];
      for (let from = 0; ; from += 1000) {
        const rows = must(await newest().range(from, from + 999));
        all.push(...rows);
        if (rows.length < 1000) return all;
      }
    },
    async markRead(ids) { must(await sb.from('notifications').update({ read: true }).in('id', ids)); },
    async secret(itemId) {
      const d = must(await sb.from('item_secrets').select('details').eq('item_id', itemId).maybeSingle());
      return d ? d.details : '';
    },
    async saveItem(id, fields, photo, secret) {
      const row = { ...fields };
      if (photo) { row.image_path = await upload(photo.full); row.thumb_path = await upload(photo.thumb, '_t'); }
      let itemId = id;
      if (id) {
        const d = must(await sb.from('items').update(row).eq('id', id).select('id'));
        if (!d.length) throw new Error('This report can no longer be edited.');
      } else {
        const res = await sb.from('items').insert({ ...row, user_id: me.id, college_id: me.college_id }).select('id').single();
        if (res.error && photo) await sb.storage.from('item-images').remove([row.image_path, row.thumb_path]);
        if (res.error && res.error.code === '23505') throw new Error('You already reported this item for that place and date.');
        itemId = must(res).id;
      }
      if (secret) {
        const old = must(await sb.from('item_secrets').select('item_id').eq('item_id', itemId).maybeSingle());
        must(old ? await sb.from('item_secrets').update({ details: secret }).eq('item_id', itemId)
                 : await sb.from('item_secrets').insert({ item_id: itemId, details: secret }));
      } else if (id) must(await sb.from('item_secrets').delete().eq('item_id', itemId));
      return itemId;
    },
    submitClaim: (p_item, p_proof) => rpc('submit_claim', { p_item, p_proof }),
    decideClaim: (p_claim, p_approve) => rpc('decide_claim', { p_claim, p_approve }),
    withdrawClaim: (p_claim) => rpc('withdraw_claim', { p_claim }),
    changeStatus: (p_item, p_action) => rpc('change_status', { p_item, p_action }),
    undo: (p_item) => rpc('undo_status', { p_item }),
    contact: (p_item, p_user) => rpc('get_contact', { p_item, p_user }),
    async flag(item_id, reason) { must(await sb.from('flags').insert({ item_id, reporter_id: me.id, reason })); },
    async myContact() { return must(await sb.from('private_contacts').select('*').eq('user_id', me.id).single()); },
    async saveProfile(full_name, whatsapp, allow_whatsapp, email_alerts) {
      must(await sb.from('profiles').update({ full_name }).eq('id', me.id));
      must(await sb.from('private_contacts').update({ whatsapp: whatsapp || null, allow_whatsapp, email_alerts }).eq('user_id', me.id));
    },
    users: () => rpc('admin_users'),
    setUser: (p_user, p_role, p_suspended) => rpc('admin_set_user', { p_user, p_role, p_suspended }),
    async flags() { return must(await sb.from('flags').select('*').eq('resolved', false)); },
    async resolveFlag(id) { must(await sb.from('flags').update({ resolved: true }).eq('id', id)); },
    setHidden: (p_item, p_hidden) => rpc('admin_set_hidden', { p_item, p_hidden }),
    async deleteItem(id) { must(await sb.from('items').delete().eq('id', id)); },
    async addCategory(name) { must(await sb.from('categories').insert({ name })); },
    async setCategory(id, active) { must(await sb.from('categories').update({ active }).eq('id', id)); }
  };
};
