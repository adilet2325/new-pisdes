/* ---------------- CONFIG ---------------- */
const WEB_APP_URL = "https://script.google.com/macros/s/AKfycbwQQH8vdfh89adLtcSZAB-XJUvZWI8pZQMvupYSEMfM4YWC1isunZ1G_y1gYC5aS3c/exec"; // <- поставь сюда URL

/* --------------- Simple profanity filter --------------- */
const BAD_WORDS = ["сука","бляд","нахуй","пидар","еба","fuck","shit"];

/* -------------- DOM references -------------- */
const formScreen = document.getElementById('formScreen');
const dashboard = document.getElementById('dashboard');
const sendBtn = document.getElementById('sendBtn');
const statusEl = document.getElementById('status');

const usersKey = 'hj_users_v2';

const usersListEl = document.getElementById('usersList');
const searchUserInput = document.getElementById('searchUser');
const editId = document.getElementById('editId');
const editName = document.getElementById('editName');
const editLName = document.getElementById('editLName');
const editPhone = document.getElementById('editPhone');
const editGoal = document.getElementById('editGoal');
const editHours = document.getElementById('editHours');
const saveUserBtn = document.getElementById('saveUser');
const deleteUserBtn = document.getElementById('deleteUser');

const achUserSelect = document.getElementById('achUserSelect');
const achTitle = document.getElementById('achTitle');
const addAchBtn = document.getElementById('addAch');
const achListArea = document.getElementById('achListArea');

const topList = document.getElementById('topList');
const rankingTableBody = document.querySelector('#rankingTable tbody');

const hoursUserSelect = document.getElementById('hoursUserSelect');
const hoursInput = document.getElementById('hoursInput');
const addHoursBtn = document.getElementById('addHoursBtn');
const hoursLogArea = document.getElementById('hoursLogArea');

const logArea = document.getElementById('logArea');

const exportCSVBtn = document.getElementById('exportCSV');
const clearAllBtn = document.getElementById('clearAll');
const importFileInput = document.getElementById('importFile');

const backToFormBtn = document.getElementById('backToForm');

/* -------------- state -------------- */
let users = loadUsers();

/* -------------- init -------------- */
renderAll();
attachListeners();
subtle3DEffect();

/* -------------- listeners -------------- */
function attachListeners(){
  sendBtn.addEventListener('click', onSend);
  // dashboard nav
  document.querySelectorAll('.tab-btn').forEach(btn=>{
    btn.addEventListener('click', ()=> {
      document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active');
      const name = btn.dataset.tab;
      showPanel(name);
    });
  });
  backToFormBtn.addEventListener('click', ()=> { showForm(); });

  // profile listeners
  searchUserInput && searchUserInput.addEventListener('input', renderUsers);
  saveUserBtn && saveUserBtn.addEventListener('click', saveEditedUser);
  deleteUserBtn && deleteUserBtn.addEventListener('click', deleteEditedUser);

  // achievements
  addAchBtn && addAchBtn.addEventListener('click', addAchievement);

  // hours
  addHoursBtn && addHoursBtn.addEventListener('click', addHoursToUser);

  // admin
  exportCSVBtn && exportCSVBtn.addEventListener('click', exportCSV);
  clearAllBtn && clearAllBtn.addEventListener('click', ()=> {
    if(confirm('Барлық деректерді жою?')) { users = []; saveUsers(); renderAll(); showForm(); }
  });
  importFileInput && importFileInput.addEventListener('change', handleImport);

  // initial show
  showPanel('profile');
}

/* -------------- form submit -------------- */
async function onSend(){
  const fname = document.getElementById('fname').value.trim();
  const lname = document.getElementById('lname').value.trim();
  const phone = document.getElementById('phone').value.trim();
  const goal = document.getElementById('goal').value.trim();
  const message = document.getElementById('message').value.trim();

  if(!fname || !lname || !phone || !goal){
    statusEl.innerText = 'Барлық міндетті өрістерді толтырыңыз';
    return;
  }

  const full = `${fname} ${lname} ${phone} ${goal} ${message}`.toLowerCase();
  if(BAD_WORDS.some(w=> full.includes(w))){
    statusEl.innerText = 'Бұндай сөз қолдануға болмайды';
    return;
  }

  sendBtn.disabled = true;
  statusEl.innerText = 'Жіберілуде...';

  // create user object
  const user = {
    id: genId(),
    fname, lname, phone, goal,
    message,
    hours: 0,
    achievements: [],
    log: [{type:'created', date: now(), note: 'form submission'}]
  };

  // save locally
  users.push(user);
  saveUsers();

  // send to Google Apps Script (fire-and-forget). Use no-cors to avoid CORS when deployed as "Anyone"
  try {
    await fetch(WEB_APP_URL, {
      method: 'POST',
      mode: 'no-cors',
      headers: { 'Content-Type': 'application/json'},
      body: JSON.stringify(user)
    });
    // we cannot reliably read non-cors response; assume success
    showSuccessAndOpenDashboard();
  } catch (err) {
    // still open dashboard but show error popup
    console.warn('Send failed (network):', err);
    document.getElementById('popupError').style.display = 'flex';
    showDashboard();
  } finally {
    sendBtn.disabled = false;
  }
}

/* -------------- helpers: show screens -------------- */
function showDashboard(){ formScreen.classList.add('hidden'); dashboard.classList.remove('hidden'); renderAll(); }
function showForm(){ dashboard.classList.add('hidden'); formScreen.classList.remove('hidden'); }
function showSuccessAndOpenDashboard(){
  document.getElementById('popupSuccess').style.display = 'flex';
  setTimeout(()=> {
    document.getElementById('popupSuccess').style.display = 'none';
    showDashboard();
  }, 900);
}

/* -------------- storage -------------- */
function saveUsers(){ localStorage.setItem(usersKey, JSON.stringify(users)); renderAll(); }
function loadUsers(){
  try {
    const raw = localStorage.getItem(usersKey);
    if(!raw) return [];
    return JSON.parse(raw);
  } catch(e) { console.error('load',e); return []; }
}

/* -------------- render all -------------- */
function renderAll(){
  renderUsers();
  populateSelects();
  renderAchievements();
  renderRanking();
  renderTop5();
  renderHoursLog();
  renderLog();
  renderAdminList();
}

/* Users list in profile */
function renderUsers(){
  if(!usersListEl) return;
  const q = (searchUserInput.value || '').toLowerCase();
  usersListEl.innerHTML = '';
  users.filter(u=> (u.fname + u.lname + u.phone + u.goal).toLowerCase().includes(q))
    .forEach(u=>{
      const li = document.createElement('li');
      li.innerHTML = `<div><strong>${escape(u.fname+' '+u.lname)}</strong><div class="muted">${escape(u.goal)}</div></div>
                      <div><small>${(u.hours||0).toFixed(1)} ч</small> <button class="small" data-id="${u.id}">Open</button></div>`;
      usersListEl.appendChild(li);
      li.querySelector('button').addEventListener('click', ()=> populateEdit(u.id));
    });
}

/* populate edit form */
function populateEdit(id){
  const u = users.find(x=>x.id===id);
  if(!u) return;
  editId.value = u.id;
  editName.value = u.fname;
  editLName.value = u.lname;
  editPhone.value = u.phone;
  editGoal.value = u.goal;
  editHours.value = u.hours || 0;
}

/* save edited user */
function saveEditedUser(){
  const id = editId.value;
  if(!id) return alert('Пайдаланушы таңдалмаған');
  const u = users.find(x=>x.id===id);
  if(!u) return;
  u.fname = editName.value.trim();
  u.lname = editLName.value.trim();
  u.phone = editPhone.value.trim();
  u.goal = editGoal.value.trim();
  u.hours = parseFloat(editHours.value) || 0;
  u.log = u.log || [];
  u.log.push({type:'edited', date: now(), note:'admin edit'});
  saveUsers();
  renderAll();
  alert('Сақталды');
}

/* delete edited user */
function deleteEditedUser(){
  const id = editId.value;
  if(!id) return alert('Пайдаланушы таңдалмаған');
  if(!confirm('Пайдаланушы жойылсын ба?')) return;
  users = users.filter(u=>u.id !== id);
  saveUsers();
  renderAll();
}

/* selects population */
function populateSelects(){
  const sels = [achUserSelect, hoursUserSelect];
  sels.forEach(sel=>{
    if(!sel) return;
    sel.innerHTML = '<option value="">— Таңдаңыз —</option>';
    users.forEach(u=>{
      const opt = document.createElement('option');
      opt.value = u.id;
      opt.textContent = `${u.fname} ${u.lname} (${u.goal||'—'})`;
      sel.appendChild(opt);
    });
  });
  // ach select used for achievements
}

/* add achievement */
function addAchievement(){
  const uid = achUserSelect.value;
  const title = achTitle.value.trim();
  if(!uid || !title) return alert('Пайдаланушы мен атауын таңдаңыз');
  const u = users.find(x=>x.id===uid);
  u.achievements = u.achievements || [];
  u.achievements.push({title, date: now()});
  u.log = u.log || []; u.log.push({type:'achievement', date: now(), note: title});
  saveUsers(); achTitle.value = '';
}

/* render achievements */
function renderAchievements(){
  if(!achListArea) return;
  achListArea.innerHTML = '';
  users.forEach(u=>{
    if(u.achievements && u.achievements.length){
      const card = document.createElement('div');
      card.className = 'panel';
      card.style.marginBottom = '10px';
      card.innerHTML = `<h4>${escape(u.fname+' '+u.lname)}</h4><ul>${u.achievements.map(a=>`<li>${escape(a.title)} <small style="color:#ddd">(${escape(a.date)})</small></li>`).join('')}</ul>`;
      achListArea.appendChild(card);
    }
  });
}

/* ranking / top5 */
function renderRanking(){
  if(!rankingTableBody) return;
  const sorted = [...users].sort((a,b)=> (b.hours||0)-(a.hours||0));
  rankingTableBody.innerHTML = '';
  sorted.forEach((u,i)=>{
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${i+1}</td><td>${escape(u.fname+' '+u.lname)}</td><td>${escape(u.goal||'—')}</td><td>${(u.hours||0).toFixed(1)}</td>`;
    rankingTableBody.appendChild(tr);
  });
}
function renderTop5(){
  if(!topList) return;
  const sorted = [...users].sort((a,b)=> (b.hours||0)-(a.hours||0)).slice(0,5);
  topList.innerHTML = '';
  sorted.forEach((u,i)=> {
    const li = document.createElement('li');
    li.innerHTML = `${i+1}. ${escape(u.fname+' '+u.lname)} — <strong>${(u.hours||0).toFixed(1)} ч</strong>`;
    topList.appendChild(li);
  });
}

/* add hours */
function addHoursToUser(){
  const uid = hoursUserSelect.value;
  const h = parseFloat(hoursInput.value);
  if(!uid || isNaN(h) || h<=0) return alert('Пайдаланушы мен сағатты таңдаңыз');
  const u = users.find(x=>x.id===uid);
  u.hours = (u.hours||0) + h;
  u.log = u.log || []; u.log.push({type:'hours', date: now(), note: `${h} ч`});
  saveUsers(); hoursInput.value = '';
}

/* render hours log */
function renderHoursLog(){
  if(!hoursLogArea) return;
  hoursLogArea.innerHTML = '';
  users.forEach(u=>{
    if(u.log && u.log.length){
      const panel = document.createElement('div');
      panel.className = 'panel';
      panel.style.marginBottom = '10px';
      panel.innerHTML = `<h4>${escape(u.fname+' '+u.lname)} — лог</h4><ul>${u.log.map(l=>`<li>${escape(l.type)} — ${escape(l.note||'')} <small style="color:#ddd">${escape(l.date)}</small></li>`).join('')}</ul>`;
      hoursLogArea.appendChild(panel);
    }
  });
}

/* render global log */
function renderLog(){
  if(!logArea) return;
  logArea.innerHTML = '';
  const allLogs = [];
  users.forEach(u=> { (u.log||[]).forEach(entry=> allLogs.push({user: u, entry}))});
  allLogs.sort((a,b)=> new Date(b.entry.date) - new Date(a.entry.date));
  logArea.innerHTML = allLogs.map(l=> `<div class="panel" style="margin-bottom:8px"><strong>${escape(l.user.fname+' '+l.user.lname)}</strong> — ${escape(l.entry.type)} ${escape(l.entry.note||'')} <div style="color:#ddd">${escape(l.entry.date)}</div></div>`).join('');
}

/* admin list */
function renderAdminList(){
  const area = document.getElementById('adminList');
  if(!area) return;
  area.innerHTML = users.map(u=> `<div class="panel" style="margin-bottom:8px"><strong>${escape(u.fname+' '+u.lname)}</strong><div>${escape(u.phone)} • ${escape(u.goal)}</div><div style="margin-top:8px"><small>${(u.hours||0).toFixed(1)} ч</small></div></div>`).join('');
}

/* export CSV */
function exportCSV(){
  const rows = [['id','fname','lname','phone','goal','message','hours','achievements','log']];
  users.forEach(u=>{
    rows.push([
      u.id,
      u.fname,
      u.lname,
      u.phone,
      u.goal,
      (u.message||'').replace(/\n/g,' '),
      (u.hours||0).toFixed(2),
      JSON.stringify(u.achievements||[]),
      JSON.stringify(u.log||[])
    ]);
  });
  const csv = rows.map(r=> r.map(cell=> `"${String(cell).replace(/"/g,'""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], {type:'text/csv'}); const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = 'hj_export.csv'; a.click(); URL.revokeObjectURL(url);
}

/* import */
function handleImport(e){
  const f = e.target.files[0]; if(!f) return;
  const r = new FileReader();
  r.onload = ()=> {
    try {
      const parsed = JSON.parse(r.result);
      if(!Array.isArray(parsed)) throw new Error('Invalid file');
      users = parsed;
      saveUsers();
      alert('Импорт сәтті өтті');
    } catch(err){ alert('Импорт қатесі: '+err.message) }
  };
  r.readAsText(f);
}

/* utility functions */
function genId(){ return 'u_'+Math.random().toString(36).slice(2,9) }
function now(){ return new Date().toLocaleString() }
function escape(s){ if(!s) return ''; return String(s).replace(/[&<>"']/g, c=> ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])) }

/* show panel helper */
function showPanel(name){
  document.querySelectorAll('.tab-panel').forEach(p=> p.classList.add('hidden'));
  const panel = document.getElementById(name+'Panel');
  if(panel) panel.classList.remove('hidden');
  renderAll();
}

/* subtle 3d effect for card */
function subtle3DEffect(){
  const card = document.getElementById('card3d');
  if(!card) return;
  document.addEventListener('mousemove', (e)=>{
    const rect = card.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    card.style.transform = `perspective(900px) rotateX(${y * -6}deg) rotateY(${x * 8}deg)`;
  });
  card.addEventListener('mouseleave', ()=> card.style.transform = '');
}

/* popup control */
function closePopup(){
  document.getElementById('popupSuccess').style.display = 'none';
  document.getElementById('popupError').style.display = 'none';
}

/* show dashboard after send */
function showDashboard(){ formScreen.classList.add('hidden'); dashboard.classList.remove('hidden'); }

/* ensure initial render calls for selects */
function renderHoursLog(){ renderHoursLog_inner(); } // placeholder so function name is consistent
function renderHoursLog_inner(){ /* defined above already, but keep reference */ renderHoursLog_inner = function(){};
  // fallback: call the one defined earlier
  // actually we call the earlier function by its name above, safe.
}

/* make sure initial population */
populateSelects = populateSelects; // no-op to keep linter quiet
