/* app.js — Fixed & defensive version for Portfolio Regret Tracker
   - robust theme toggle
   - settings toggle handling (sound, notifications)
   - reset data
   - project CRUD helpers (safe)
   - won't throw if some elements are missing on a page
*/

// Storage keys
const KEY_PROJECTS = 'prt_projects_v1';
const KEY_THEME = 'prt_theme';
const KEY_SOUND = 'prt_sound';

// Helpers
const $ = sel => document.querySelector(sel);
const $$ = sel => Array.from(document.querySelectorAll(sel));
const uid = () => Math.random().toString(36).slice(2, 9);
const safe = (fn) => { try { return fn(); } catch (e) { console.error('Safe error:', e); } };

// Escape HTML
function escapeHtml(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[c])); }

// Load state
let projects = JSON.parse(localStorage.getItem(KEY_PROJECTS) || '[]');
let soundOn = (localStorage.getItem(KEY_SOUND) || 'true') === 'true';

// Initialize on DOM ready
window.addEventListener('DOMContentLoaded', () => {
    safe(initTheme);
    safe(bindModeButtons);
    safe(highlightNav);
    safe(renderAllPages);
    safe(bindGlobalEvents);
    safe(createStars);
});

// THEME
function initTheme() {
    const saved = localStorage.getItem(KEY_THEME);
    if (saved === 'dark') document.body.classList.add('dark');
    updateModeButtons();
}

function toggleTheme() {
    document.body.classList.toggle('dark');
    const isDark = document.body.classList.contains('dark');
    localStorage.setItem(KEY_THEME, isDark ? 'dark' : 'light');
    updateModeButtons();
    createStars(); // refresh star layer density for theme
}

function updateModeButtons() {
    const modeButtons = $$('#modeToggle');
    modeButtons.forEach(b => {
        b.textContent = document.body.classList.contains('dark') ? '☀️' : '🌙';
    });
}

function bindModeButtons() {
    document.addEventListener('click', (e) => {
        if (!e.target) return;
        const id = e.target.id || '';
        if (id === 'modeToggle') toggleTheme();
    });
}

// NAV highlight
function highlightNav() {
    const path = window.location.pathname.split('/').pop() || 'index.html';
    const pageMap = { 'index.html': 'home', 'projects.html': 'projects', 'settings.html': 'settings' };
    const key = pageMap[path] || 'home';
    $$('.nav-link').forEach(a => {
        if (a.dataset && a.dataset.page === key) a.classList.add('active');
        else a.classList.remove('active');
    });
}

// PROJECT STORAGE helpers (safe)
function saveProjects() { localStorage.setItem(KEY_PROJECTS, JSON.stringify(projects)); }

function addProject(title, status = 'idea') {
    if (!title || !title.trim()) return;
    projects.unshift({ id: uid(), title: title.trim(), status, created: Date.now() });
    saveProjects();
    renderAllPages();
}

function deleteProject(id) {
    projects = projects.filter(p => p.id !== id);
    saveProjects();
    renderAllPages();
}

function updateProjectStatus(id, status) {
    const p = projects.find(x => x.id === id);
    if (!p) return;
    p.status = status;
    saveProjects();
    renderAllPages();
}

function editProjectTitle(id, newTitle) {
    const p = projects.find(x => x.id === id);
    if (!p || !newTitle) return;
    p.title = newTitle;
    saveProjects();
    renderAllPages();
}

function clearFinished() {
    if (!confirm('Delete all finished (✅) projects?')) return;
    projects = projects.filter(p => p.status !== 'done');
    saveProjects();
    renderAllPages();
}

// Regret calc and roast
const roastMessages = [
    [80, "💀 Your project graveyard is large... time to resurrect something!"],
    [50, "😬 You start more than you finish."],
    [20, "🙂 Decent, but you can ship more!"],
    [0, "🚀 Respect — you finish what you start!"]
];

function computeRegret() {
    const total = projects.length;
    const unfinished = projects.filter(p => p.status !== 'done').length;
    const percent = total ? Math.round((unfinished / total) * 100) : 0;
    let roast = roastMessages[roastMessages.length - 1][1];
    for (const [t, msg] of roastMessages) {
        if (percent >= t) { roast = msg; break; }
    }
    return { total, unfinished, finished: total - unfinished, percent, roast };
}

// Confetti (small)
function confettiBurst() {
    try {
        const c = document.createElement('canvas');
        c.style.position = 'fixed';
        c.style.left = 0;
        c.style.top = 0;
        c.style.width = '100%';
        c.style.height = '100%';
        c.width = innerWidth;
        c.height = innerHeight;
        c.style.zIndex = 9999;
        document.body.appendChild(c);
        const ctx = c.getContext('2d');
        const pieces = [];
        for (let i = 0; i < 80; i++) {
            pieces.push({ x: innerWidth / 2, y: innerHeight / 3, vx: (Math.random() - 0.5) * 6, vy: (Math.random() * -6) - 2, r: 6 + Math.random() * 8, col: `hsl(${Math.random()*360} 70% 60%)` });
        }
        let t = 0;
        const frame = () => {
            ctx.clearRect(0, 0, c.width, c.height);
            t++;
            for (const p of pieces) {
                p.vy += 0.15;
                p.x += p.vx;
                p.y += p.vy;
                ctx.fillStyle = p.col;
                ctx.fillRect(p.x, p.y, p.r, p.r);
            }
            if (t > 130) { document.body.removeChild(c); return; }
            requestAnimationFrame(frame);
        };
        frame();
    } catch (e) {
        console.error('Confetti error', e);
    }
}

// tiny sound
function playDing() {
    if (!soundOn) return;
    try {
        const ctx = new(window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.value = 880;
        g.gain.value = 0.03;
        o.connect(g);
        g.connect(ctx.destination);
        o.start();
        o.stop(ctx.currentTime + 0.07);
    } catch (e) { /* ignore audio init errors */ }
}

// Render functions (safe checks)
function renderIndex() {
    const rp = $('#regretPercent');
    if (!rp) return;
    const s = computeRegret();
    $('#regretPercent').textContent = s.percent + '%';
    const bar = $('#regretBar');
    if (bar) bar.style.width = s.percent + '%';
    const roast = $('#roastMsg');
    if (roast) roast.textContent = s.roast;
    const metaTotal = $('#metaTotal');
    if (metaTotal) metaTotal.textContent = s.total;
    const metaUn = $('#metaUnfinished');
    if (metaUn) metaUn.textContent = s.unfinished;
    const metaFin = $('#metaFinished');
    if (metaFin) metaFin.textContent = s.finished;

    const recent = $('#recentList');
    if (recent) {
        recent.innerHTML = '';
        if (projects.length === 0) {
            recent.innerHTML = `<div class="small">No projects yet — add from Projects page.</div>`;
        } else {
            projects.slice(0, 6).forEach(p => {
                const div = document.createElement('div');
                div.className = 'project-item';
                div.innerHTML = `<div class="project-left">
            <div>
              <div class="project-title">${escapeHtml(p.title)}</div>
              <div class="project-meta">${p.status}</div>
            </div>
          </div>
          <div class="small">${new Date(p.created).toLocaleDateString()}</div>`;
                recent.appendChild(div);
            });
        }
    }
}

function renderProjectsPage() {
    const list = $('#projectsList');
    if (!list) return;
    list.innerHTML = '';
    // reads filter button if present
    const act = $$('.filter').find(b => b.classList && b.classList.contains('active'));
    const filter = act ? act.dataset.filter : 'all';
    const filtered = projects.filter(p => {
        if (filter === 'all') return true;
        if (filter === 'unfinished') return p.status !== 'done';
        if (filter === 'done') return p.status === 'done';
        return true;
    });
    if (filtered.length === 0) { list.innerHTML = '<div class="small">No projects match.</div>'; return; }
    filtered.forEach(p => {
        const item = document.createElement('div');
        item.className = 'project-item';
        const left = document.createElement('div');
        left.className = 'project-left';
        left.innerHTML = `<div><div class="project-title">${escapeHtml(p.title)}</div><div class="project-meta">${p.status} • ${new Date(p.created).toLocaleDateString()}</div></div>`;
        const actions = document.createElement('div');
        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'btn btn-small';
        toggleBtn.textContent = p.status === 'done' ? 'Undo' : 'Mark Done';
        toggleBtn.addEventListener('click', () => {
            const newStatus = p.status === 'done' ? 'started' : 'done';
            updateProjectStatus(p.id, newStatus);
            if (newStatus === 'done') { confettiBurst();
                playDing(); }
        });
        const editBtn = document.createElement('button');
        editBtn.className = 'btn ghost btn-small';
        editBtn.textContent = 'Edit';
        editBtn.addEventListener('click', () => {
            const newTitle = prompt('Edit project title', p.title);
            if (newTitle && newTitle.trim()) editProjectTitle(p.id, newTitle.trim());
        });
        const delBtn = document.createElement('button');
        delBtn.className = 'btn ghost btn-small';
        delBtn.textContent = 'Delete';
        delBtn.addEventListener('click', () => {
            if (confirm('Delete this project?')) deleteProject(p.id);
        });
        actions.appendChild(toggleBtn);
        actions.appendChild(editBtn);
        actions.appendChild(delBtn);
        item.appendChild(left);
        item.appendChild(actions);
        list.appendChild(item);
    });
}

function renderAllPages() {
    safe(renderIndex);
    safe(renderProjectsPage);
    // set settings toggles if present
    const soundBox = $('#soundToggle');
    if (soundBox) soundBox.checked = soundOn;
}

// Bind global events (forms, settings)
function bindGlobalEvents() {
    // project add form (projects page)
    const pf = $('#projectForm');
    if (pf) {
        pf.addEventListener('submit', e => {
            e.preventDefault();
            const titleInput = $('#projectTitle');
            const statusSelect = $('#projectStatus');
            if (!titleInput || !statusSelect) return;
            const title = titleInput.value.trim();
            const status = statusSelect.value || 'idea';
            if (!title) return;
            addProject(title, status);
            titleInput.value = '';
            statusSelect.value = 'idea';
        });
    }

    // index actions
    const clearBtn = $('#clearFinished');
    if (clearBtn) clearBtn.addEventListener('click', clearFinished);
    const simBtn = $('#simulate');
    if (simBtn) simBtn.addEventListener('click', () => confettiBurst());

    // filter buttons
    $$('.filter').forEach(btn => btn.addEventListener('click', ev => {
        $$('.filter').forEach(x => x.classList.remove('active'));
        ev.currentTarget.classList.add('active');
        renderAllPages();
    }));

    // settings toggles
    const soundToggle = $('#soundToggle');
    if (soundToggle) {
        soundToggle.checked = soundOn;
        soundToggle.addEventListener('change', e => {
            soundOn = !!e.target.checked;
            localStorage.setItem(KEY_SOUND, soundOn ? 'true' : 'false');
        });
    }

    const notifyToggle = $('#notifyToggle');
    if (notifyToggle) {
        notifyToggle.addEventListener('change', async e => {
            if (e.target.checked) {
                if ('Notification' in window) {
                    const p = await Notification.requestPermission();
                    if (p !== 'granted') { alert('Notifications denied');
                        e.target.checked = false; }
                } else {
                    alert('Notifications not supported');
                    e.target.checked = false;
                }
            }
        });
    }

    // reset data
    const resetBtn = $('#resetData');
    if (resetBtn) resetBtn.addEventListener('click', () => {
        if (confirm('Reset all projects & settings? This cannot be undone.')) {
            localStorage.removeItem(KEY_PROJECTS);
            localStorage.setItem(KEY_SOUND, 'true');
            projects = [];
            soundOn = true;
            saveProjects();
            renderAllPages();
            alert('Reset complete');
        }
    });
}

// Simple stars layer
function createStars() {
    const container = $('#stars');
    if (!container) return;
    container.innerHTML = '';
    const isDark = document.body.classList.contains('dark');
    const count = isDark ? 120 : 40;
    for (let i = 0; i < count; i++) {
        const s = document.createElement('div');
        const size = (Math.random() * 2) + 1;
        s.style.position = 'absolute';
        s.style.left = (Math.random() * 100) + '%';
        s.style.top = (Math.random() * 100) + '%';
        s.style.width = size + 'px';
        s.style.height = size + 'px';
        s.style.background = isDark ? 'rgba(255,255,255,0.9)' : 'rgba(255,255,255,0.7)';
        s.style.borderRadius = '50%';
        s.style.opacity = Math.random() * 0.9;
        s.style.animation = `twinkle ${4 + Math.random()*6}s linear ${Math.random()*2}s infinite`;
        container.appendChild(s);
    }
    addStarKeyframes();
}

function addStarKeyframes() {
    if (document.getElementById('starKeyframes')) return;
    const style = document.createElement('style');
    style.id = 'starKeyframes';
    style.innerHTML = `@keyframes twinkle {0%{opacity:.2;transform:translateY(0) scale(1)}50%{opacity:1;transform:translateY(-6px) scale(1.2)}100%{opacity:.2;transform:translateY(0) scale(1)}}`;
    document.head.appendChild(style);
}