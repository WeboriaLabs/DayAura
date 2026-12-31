// Real accounts and sync. Does nothing until config.js is filled in.
(() => {
  const C = window.SUPA;
  if (!C?.url || !C?.key) return;
  const say = t => { $('#am').textContent = t; };
  $('#login').hidden = false;
  if (!window.supabase) { $('#authF').onsubmit = e => e.preventDefault(); say('Could not reach the login service. Check your internet and refresh.'); return; }
  const db = window.supabase.createClient(C.url, C.key);
  const empty = () => ({ habits: [], days: {}, theme: '', goals: [], owned: [] });
  const localSave = save;
  let uid = null, timer, opening = false;
  S = empty(); KEY = 'dayaura:signed-out';
  $('#authF small').textContent = 'Your journal is saved to your account.';
  const note = $('[data-p="profile"] small'); if (note) note.textContent = 'Your journal syncs to your account.';

  async function push() {
    clearTimeout(timer);
    if (!uid) return true;
    const { error } = await db.from('journals').upsert({ user_id: uid, data: S, updated_at: new Date().toISOString() });
    if (error) $('#stats').textContent = 'Not synced yet: ' + error.message;
    return !error;
  }
  save = () => {
    if (!uid) return;
    S.updated = Date.now(); localSave();
    clearTimeout(timer); timer = setTimeout(push, 1500);
  };

  async function open(user) {
    if (uid === user.id || opening) return;
    opening = true;
    const { data, error } = await db.from('journals').select('data').eq('user_id', user.id).maybeSingle();
    opening = false;
    // Never carry on after a failed read: saving then could overwrite the journal.
    if (error) return say('Could not load your journal: ' + error.message);
    uid = user.id; KEY = 'dayaura:' + uid;
    let local = null; try { local = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
    const remote = data?.data;
    const useLocal = local && (!remote || (local.updated || 0) > (remote.updated || 0));
    S = Object.assign(empty(), useLocal ? local : remote);
    S.name ||= user.user_metadata?.name;
    sel = null; shown = undefined; songShown = '';
    $('#login').hidden = true; $('#authF').reset(); say('');
    localSave(); if (useLocal) push();
    location.hash = 'home'; draw();
  }

  $('#authF').onsubmit = async e => {
    e.preventDefault();
    const email = $('#ae').value.trim(), password = $('#ap').value;
    say('One moment…');
    const { data, error } = e.submitter?.value === 'up'
      ? await db.auth.signUp({ email, password, options: { data: { name: $('#an').value.trim() }, emailRedirectTo: location.origin + location.pathname } })
      : await db.auth.signInWithPassword({ email, password });
    if (error) say(error.message);
    else if (data.session) open(data.user);
    else say('Check your email to confirm, then log in.');
  };

  const forgot = el('button', 'Forgot password?', async () => {
    const email = $('#ae').value.trim();
    if (!email) return say('Type your email first.');
    const { error } = await db.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
    say(error ? error.message : 'If that account exists, a reset link is on its way.');
  });
  $('#am').before(forgot);

  db.auth.onAuthStateChange(event => {
    if (event !== 'PASSWORD_RECOVERY') return;
    setTimeout(async () => {
      const password = prompt('Choose a new password (6+ characters)');
      if (!password) return;
      const { error } = await db.auth.updateUser({ password });
      alert(error ? error.message : 'Password changed.');
    });
  });

  $('#out').onclick = async () => {
    if (!(await push()) && !confirm('Some changes have not synced. Log out anyway? They stay on this device.')) return;
    await db.auth.signOut();
    location.reload();
  };
  addEventListener('online', push);
  db.auth.getSession().then(({ data }) => { if (data.session) open(data.session.user); });
})();
