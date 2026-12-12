const chat = document.getElementById('chat');
const form = document.getElementById('chatForm');
const question = document.getElementById('question');
const trace = document.getElementById('trace');
const sourceUsed = document.getElementById('sourceUsed');

function toText(value = '') {
    if (typeof value === 'string') return value;
    if (Array.isArray(value)) return value.map(toText).join('');
    if (value && typeof value === 'object') {
        if (typeof value.text === 'string') return value.text;
        return JSON.stringify(value);
    }
    return value == null ? '' : String(value);
}

function escapeHtml(s = '') {
    return toText(s).replace(/[&<>'"]/g, c => ({
        '&': '&amp;',
        '<': '&lt;',
        '>': '&gt;',
        "'": '&#39;',
        '"': '&quot;'
    }[c]));
}

function formatText(s = '') {
    return escapeHtml(s).replace(/\n/g, '<br>');
}

async function readResponseData(response, fallbackMessage) {
    const body = await response.text();
    let data = null;
    try {
        data = body ? JSON.parse(body) : null;
    } catch {
        data = null;
    }
    if (!response.ok) throw new Error(data?.detail || `${fallbackMessage} (HTTP ${response.status})`);
    if (!data || typeof data !== 'object') throw new Error('The server returned an empty or invalid response.');
    return data;
}

function addMessage(role, text, source = '', citations = []) {
    const wrap = document.createElement('div');
    wrap.className = `message ${role}`;
    const citeHtml = citations.length ? `<div class="citations"><strong>Sources</strong><br>${citations.map(c => c.url ? `<a href="${escapeHtml(c.url)}" target="_blank" rel="noopener">${escapeHtml(c.title)}</a>` : escapeHtml(c.title)).join('<br>')}</div>` : '';
    const avatar = role === 'user' ? 'ME' : 'HR';
    wrap.innerHTML = `<div class="avatar">${avatar}</div><div class="bubble">${formatText(text)}${source ? `<div class="answer-source">Source: ${escapeHtml(source)}</div>` : ''}${citeHtml}</div>`;
    chat.appendChild(wrap);
    chat.scrollTop = chat.scrollHeight;
}

function renderTrace(items = []) {
    trace.innerHTML = items.length ? items.map(x => `<div class="trace-item">${escapeHtml(x)}</div>`).join('') : '<div class="empty">Workflow details will appear here.</div>';
}

async function askAgent(q) {
    addMessage('user', q);
    question.value = '';
    renderTrace(['Finding trusted policy information...']);
    sourceUsed.textContent = 'Preparing answer';
    const btn = form.querySelector('button');
    btn.disabled = true;
    try {
        const res = await fetch('/api/chat', {
            method: 'POST',
            headers: {'Content-Type': 'application/json'},
            body: JSON.stringify({question: q})
        });
        const data = await readResponseData(res, 'Request failed');
        addMessage('assistant', data.answer, data.source_used, data.citations || []);
        renderTrace(data.trace || []);
        sourceUsed.textContent = data.source_used;
    } catch (e) {
        addMessage('assistant', `I couldn’t complete that request: ${e.message}`);
        renderTrace(['Unable to retrieve an answer']);
        sourceUsed.textContent = 'Unavailable';
    } finally {
        btn.disabled = false;
    }
}

form.addEventListener('submit', e => {
    e.preventDefault();
    const q = question.value.trim();
    if (q) askAgent(q);
});
document.querySelectorAll('.example').forEach(b => b.addEventListener('click', () => askAgent(b.textContent.trim())));
const modal = document.getElementById('uploadModal');
document.getElementById('openUpload').onclick = () => modal.classList.remove('hidden');
document.getElementById('closeUpload').onclick = () => modal.classList.add('hidden');
document.getElementById('uploadBtn').onclick = async () => {
    const file = document.getElementById('fileInput').files[0];
    const key = document.getElementById('adminKey').value;
    const status = document.getElementById('uploadStatus');
    if (!file) {
        status.textContent = 'Please choose a document to continue.';
        return;
    }
    status.textContent = 'Adding document to the policy knowledge base...';
    const fd = new FormData();
    fd.append('file', file);
    try {
        const r = await fetch('/api/ingest', {method: 'POST', headers: {'X-Admin-Key': key}, body: fd});
        const d = await readResponseData(r, 'The document could not be added.');
        status.textContent = `Added ${d.file} to the knowledge base (${d.chunks} sections).`;
    } catch (e) {
        status.textContent = `Error: ${e.message}`;
    }
};
