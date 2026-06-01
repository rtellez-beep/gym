/* ==================== GymTrack App JS ==================== */

const App = (() => {
  /* ---- State ---- */
  let db = { usuario: null, rutinas: [], historial: [] };
  let diasSeleccionados = [];
  let editandoRutinaIdx = null;
  let ejCounter = 0;

  /* ---- Storage ---- */
  function load() {
    try {
      const raw = localStorage.getItem('gymtrack_v2');
      if (raw) db = JSON.parse(raw);
    } catch (_) {}
  }

  function save() {
    try { localStorage.setItem('gymtrack_v2', JSON.stringify(db)); } catch (_) {}
  }

  /* ---- Alert ---- */
  let alertTimer = null;
  function showAlert(msg, type = 'success') {
    const el = document.getElementById('alert-global');
    el.textContent = msg;
    el.className = 'alert-global show ' + type;
    clearTimeout(alertTimer);
    alertTimer = setTimeout(() => el.classList.remove('show'), 3200);
  }

  /* ---- Navigation ---- */
  function showSection(id) {
    // Hide splash
    const splash = document.getElementById('splash');
    splash.classList.add('hidden');
    document.getElementById('app').classList.remove('hidden');

    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-item').forEach(b => b.classList.remove('active'));

    const sec = document.getElementById('section-' + id);
    const navBtn = document.getElementById('nav-' + id);
    if (sec) sec.classList.add('active');
    if (navBtn) navBtn.classList.add('active');

    if (id === 'rutinas') renderRutinas();
    if (id === 'historial') renderHistorial();
    if (id === 'estadisticas') renderEstadisticas();
    if (id === 'registro') loadFormFromDB();
  }

  /* ---- Sidebar user ---- */
  function updateSidebarUser() {
    const wrap = document.getElementById('sidebar-user');
    if (!db.usuario) { wrap.style.display = 'none'; return; }
    wrap.style.display = 'flex';
    const initials = db.usuario.nombre.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('sidebar-avatar').textContent = initials;
    document.getElementById('sidebar-name').textContent = db.usuario.nombre.split(' ')[0];
    document.getElementById('sidebar-goal').textContent = db.usuario.objetivo;
  }

  /* ---- Perfil ---- */
  function loadFormFromDB() {
    if (!db.usuario) return;
    const u = db.usuario;
    document.getElementById('reg-nombre').value = u.nombre;
    document.getElementById('reg-edad').value = u.edad;
    document.getElementById('reg-peso').value = u.peso;
    document.getElementById('reg-estatura').value = u.estatura;
    document.getElementById('reg-objetivo').value = u.objetivo;
    document.getElementById('reg-notas').value = u.notas || '';
    renderProfileCard();
  }

  function guardarPerfil() {
    const nombre = document.getElementById('reg-nombre').value.trim();
    const edad = +document.getElementById('reg-edad').value;
    const peso = +document.getElementById('reg-peso').value;
    const estatura = +document.getElementById('reg-estatura').value;
    const objetivo = document.getElementById('reg-objetivo').value;
    const notas = document.getElementById('reg-notas').value.trim();

    if (!nombre || !edad || !peso || !estatura || !objetivo) {
      showAlert('Completa todos los campos obligatorios.', 'error'); return;
    }

    db.usuario = { nombre, edad, peso, estatura, objetivo, notas, fechaReg: new Date().toLocaleDateString('es') };
    save();
    renderProfileCard();
    updateSidebarUser();
    showAlert('¡Perfil guardado correctamente!');
  }

  function renderProfileCard() {
    const card = document.getElementById('perfil-card');
    if (!db.usuario) { card.classList.add('hidden'); return; }
    card.classList.remove('hidden');
    const u = db.usuario;

    const initials = u.nombre.split(' ').map(p => p[0]).join('').substring(0, 2).toUpperCase();
    document.getElementById('pc-avatar').textContent = initials;
    document.getElementById('pc-nombre').textContent = u.nombre;
    document.getElementById('pc-objetivo').textContent = u.objetivo;
    document.getElementById('pc-edad').textContent = u.edad;
    document.getElementById('pc-peso').textContent = u.peso;
    document.getElementById('pc-estatura').textContent = u.estatura;

    const imc = +(u.peso / Math.pow(u.estatura / 100, 2)).toFixed(1);
    document.getElementById('pc-imc').textContent = imc;

    let color = '#4cff91', cat = 'Peso normal', pct = 50;
    if (imc < 18.5)        { color = '#4db8ff'; cat = 'Bajo peso';   pct = (imc / 18.5) * 30; }
    else if (imc < 25)     { color = '#4cff91'; cat = 'Peso normal'; pct = 30 + ((imc - 18.5) / 6.5) * 40; }
    else if (imc < 30)     { color = '#ffb845'; cat = 'Sobrepeso';   pct = 70 + ((imc - 25) / 5) * 20; }
    else                   { color = '#ff4545'; cat = 'Obesidad';     pct = 92; }

    document.getElementById('pc-imc-fill').style.cssText = `width:${pct}%;background:${color};`;
    document.getElementById('pc-imc-cat').innerHTML = `<span style="color:${color};font-weight:500;">${cat}</span>`;

    const notasWrap = document.getElementById('pc-notas-wrap');
    if (u.notas) {
      notasWrap.classList.remove('hidden');
      document.getElementById('pc-notas').textContent = u.notas;
    } else {
      notasWrap.classList.add('hidden');
    }
  }

  /* ==================== RUTINAS ==================== */

  function abrirModalRutina(idx = null) {
    editandoRutinaIdx = idx;
    diasSeleccionados = [];
    document.querySelectorAll('.chip').forEach(c => c.classList.remove('selected'));
    document.getElementById('ejercicios-lista').innerHTML = '';
    document.getElementById('rutina-nombre').value = '';
    document.getElementById('rutina-desc').value = '';
    ejCounter = 0;

    if (idx !== null) {
      const r = db.rutinas[idx];
      document.getElementById('rutina-nombre').value = r.nombre;
      document.getElementById('rutina-desc').value = r.descripcion || '';
      diasSeleccionados = [...(r.dias || [])];
      document.querySelectorAll('.chip').forEach(c => {
        if (diasSeleccionados.includes(c.getAttribute('data-dia'))) c.classList.add('selected');
      });
      (r.ejercicios || []).forEach(e => agregarEjercicio(e));
      document.getElementById('modal-title').textContent = 'Editar Rutina';
    } else {
      agregarEjercicio();
      document.getElementById('modal-title').textContent = 'Nueva Rutina';
    }

    document.getElementById('modal-overlay').classList.remove('hidden');
  }

  function cerrarModal(e) {
    if (e.target === document.getElementById('modal-overlay')) cerrarModalBtn();
  }

  function cerrarModalBtn() {
    document.getElementById('modal-overlay').classList.add('hidden');
  }

  function toggleDia(el) {
    const dia = el.getAttribute('data-dia');
    const idx = diasSeleccionados.indexOf(dia);
    if (idx > -1) { diasSeleccionados.splice(idx, 1); el.classList.remove('selected'); }
    else          { diasSeleccionados.push(dia);       el.classList.add('selected'); }
  }

  function agregarEjercicio(data = null) {
    ejCounter++;
    const id = 'ej-row-' + ejCounter;
    const row = document.createElement('div');
    row.className = 'ej-input-row';
    row.id = id;
    row.innerHTML = `
      <input type="text" placeholder="Nombre del ejercicio" value="${data ? escHtml(data.nombre) : ''}" />
      <input type="number" placeholder="3" min="1" max="30" value="${data ? data.series : ''}" />
      <input type="number" placeholder="12" min="1" max="500" value="${data ? data.reps : ''}" />
      <input type="number" placeholder="0" min="0" step="0.5" value="${data ? (data.peso || '') : ''}" />
      <button class="btn-icon danger" onclick="document.getElementById('${id}').remove()" title="Eliminar">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
      </button>`;
    document.getElementById('ejercicios-lista').appendChild(row);
  }

  function guardarRutina() {
    const nombre = document.getElementById('rutina-nombre').value.trim();
    if (!nombre) { showAlert('El nombre de la rutina es obligatorio.', 'error'); return; }

    const filas = document.getElementById('ejercicios-lista').querySelectorAll('.ej-input-row');
    const ejercicios = [];
    filas.forEach(row => {
      const ins = row.querySelectorAll('input');
      const n = ins[0].value.trim();
      if (n) ejercicios.push({ nombre: n, series: +ins[1].value || 3, reps: +ins[2].value || 12, peso: +ins[3].value || 0 });
    });

    if (ejercicios.length === 0) { showAlert('Agrega al menos un ejercicio.', 'error'); return; }

    const rutina = {
      nombre,
      descripcion: document.getElementById('rutina-desc').value.trim(),
      dias: [...diasSeleccionados],
      ejercicios,
      creadaEn: new Date().toLocaleDateString('es')
    };

    if (editandoRutinaIdx !== null) {
      db.rutinas[editandoRutinaIdx] = rutina;
      showAlert('Rutina actualizada.');
    } else {
      db.rutinas.push(rutina);
      showAlert('¡Rutina guardada!');
    }

    save();
    cerrarModalBtn();
    renderRutinas();
  }

  function eliminarRutina(idx) {
    if (!confirm('¿Eliminar esta rutina?')) return;
    db.rutinas.splice(idx, 1);
    save(); renderRutinas();
    showAlert('Rutina eliminada.');
  }

  function renderRutinas() {
    const grid = document.getElementById('rutinas-grid');
    if (db.rutinas.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column:1/-1;">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
          </div>
          <h3>Sin rutinas aún</h3>
          <p>Haz clic en <strong>Nueva Rutina</strong> para crear tu primera rutina.</p>
        </div>`;
      return;
    }

    grid.innerHTML = db.rutinas.map((r, i) => {
      const dayBadges = (r.dias || []).map(d => `<span class="day-badge">${d}</span>`).join('');
      const ejRows = (r.ejercicios || []).map(e => `
        <div class="ej-list-row">
          <span>${escHtml(e.nombre)}</span>
          <span>${e.series}</span>
          <span>${e.reps}</span>
          <span>${e.peso ? e.peso + ' kg' : '—'}</span>
        </div>`).join('');

      return `
        <div class="rutina-card">
          <div class="rutina-card-header">
            <div>
              <div class="rutina-name">${escHtml(r.nombre)}</div>
              ${r.descripcion ? `<div class="rutina-desc">${escHtml(r.descripcion)}</div>` : ''}
            </div>
            <div class="rutina-actions">
              <button class="btn-icon" onclick="App.abrirModalRutina(${i})" title="Editar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
              </button>
              <button class="btn-icon danger" onclick="App.eliminarRutina(${i})" title="Eliminar">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
              </button>
            </div>
          </div>
          <div class="rutina-days">
            ${dayBadges || '<span class="day-badge" style="opacity:0.4;">Sin días</span>'}
          </div>
          <div class="rutina-exercises">
            <div class="ej-list-header">
              <span>Ejercicio</span><span>Series</span><span>Reps</span><span>Peso</span>
            </div>
            ${ejRows}
          </div>
          <div class="rutina-footer">
            <span class="ej-count"><strong>${r.ejercicios.length}</strong> ejercicios</span>
            <button class="btn-session" onclick="App.registrarSesion(${i})">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polygon points="5 3 19 12 5 21 5 3"/></svg>
              Iniciar sesión
            </button>
          </div>
        </div>`;
    }).join('');
  }

  /* ==================== HISTORIAL ==================== */

  function registrarSesion(rutinaIdx) {
    const r = db.rutinas[rutinaIdx];
    db.historial.unshift({
      rutina: r.nombre,
      ejercicios: r.ejercicios.length,
      dias: r.dias,
      fecha: new Date().toLocaleString('es'),
      timestamp: Date.now()
    });
    save();
    showAlert('✓ Sesión registrada en historial.');
  }

  function eliminarSesion(idx) {
    if (!confirm('¿Eliminar este registro?')) return;
    db.historial.splice(idx, 1);
    save(); renderHistorial();
  }

  function renderHistorial() {
    const cont = document.getElementById('historial-lista');
    if (db.historial.length === 0) {
      cont.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
          </div>
          <h3>Sin sesiones registradas</h3>
          <p>Inicia una sesión desde tus rutinas.</p>
        </div>`;
      return;
    }

    cont.innerHTML = db.historial.map((h, i) => {
      const dayBadges = (h.dias || []).map(d => `<span class="day-badge" style="font-size:10px;">${d}</span>`).join('');
      return `
        <div class="historial-item">
          <div class="historial-dot"></div>
          <div class="historial-info">
            <div class="historial-rutina">${escHtml(h.rutina)}</div>
            <div class="historial-meta">
              <span>📅 ${h.fecha}</span>
              <span>🏋️ ${h.ejercicios} ejercicios</span>
            </div>
            ${h.dias && h.dias.length ? `<div class="historial-days">${dayBadges}</div>` : ''}
          </div>
          <button class="btn-icon danger" onclick="App.eliminarSesion(${i})" title="Eliminar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4h6v2"/></svg>
          </button>
        </div>`;
    }).join('');
  }

  /* ==================== ESTADÍSTICAS ==================== */

  function renderEstadisticas() {
    const cont = document.getElementById('stats-content');
    const totalRutinas = db.rutinas.length;
    const totalEjs = db.rutinas.reduce((a, r) => a + r.ejercicios.length, 0);
    const totalSesiones = db.historial.length;
    const diasUnicos = new Set();
    db.rutinas.forEach(r => (r.dias || []).forEach(d => diasUnicos.add(d)));

    // Frecuencia por rutina
    const frecuencia = {};
    db.historial.forEach(h => { frecuencia[h.rutina] = (frecuencia[h.rutina] || 0) + 1; });
    const maxFrecuencia = Math.max(1, ...Object.values(frecuencia));

    const progRows = Object.entries(frecuencia)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([nombre, count]) => `
        <div class="progress-row">
          <span class="progress-lbl" title="${escHtml(nombre)}">${escHtml(nombre.length > 22 ? nombre.slice(0, 22) + '…' : nombre)}</span>
          <div class="progress-track">
            <div class="progress-fill" style="width:${Math.round((count / maxFrecuencia) * 100)}%"></div>
          </div>
          <span class="progress-val">${count}x</span>
        </div>`).join('');

    cont.innerHTML = `
      <div class="stats-grid">
        <div class="stat-box">
          <div class="stat-box-val">${totalRutinas}</div>
          <div class="stat-box-lbl">Rutinas creadas</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val">${totalEjs}</div>
          <div class="stat-box-lbl">Ejercicios totales</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val">${totalSesiones}</div>
          <div class="stat-box-lbl">Sesiones completadas</div>
        </div>
        <div class="stat-box">
          <div class="stat-box-val">${diasUnicos.size}</div>
          <div class="stat-box-lbl">Días activos / semana</div>
        </div>
      </div>
      ${Object.keys(frecuencia).length > 0 ? `
        <div class="progress-section">
          <div class="progress-title">FRECUENCIA POR RUTINA</div>
          ${progRows}
        </div>` : ''}
      ${db.usuario ? `
        <div class="progress-section">
          <div class="progress-title">DATOS CORPORALES</div>
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px;margin-top:0.5rem;">
            <div style="background:var(--dark3);border-radius:var(--radius-sm);padding:1rem;">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">PESO ACTUAL</div>
              <div style="font-family:var(--font-display);font-size:32px;color:var(--accent);">${db.usuario.peso}<span style="font-size:14px;color:var(--text-muted);margin-left:4px;">kg</span></div>
            </div>
            <div style="background:var(--dark3);border-radius:var(--radius-sm);padding:1rem;">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">ESTATURA</div>
              <div style="font-family:var(--font-display);font-size:32px;color:var(--accent);">${db.usuario.estatura}<span style="font-size:14px;color:var(--text-muted);margin-left:4px;">cm</span></div>
            </div>
            <div style="background:var(--dark3);border-radius:var(--radius-sm);padding:1rem;">
              <div style="font-size:11px;color:var(--text-muted);margin-bottom:4px;">IMC</div>
              <div style="font-family:var(--font-display);font-size:32px;color:var(--accent);">${(db.usuario.peso / Math.pow(db.usuario.estatura / 100, 2)).toFixed(1)}</div>
            </div>
          </div>
        </div>` : ''}`;
  }

  /* ---- Helpers ---- */
  function escHtml(str) {
    return String(str).replace(/[&<>"']/g, m => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
  }

  /* ---- Init ---- */
  function init() {
    load();
    if (db.usuario) {
      loadFormFromDB();
      updateSidebarUser();
    }
  }

  document.addEventListener('DOMContentLoaded', init);

  return { showSection, guardarPerfil, abrirModalRutina, cerrarModal, cerrarModalBtn, toggleDia, agregarEjercicio, guardarRutina, eliminarRutina, registrarSesion, eliminarSesion };
})();
