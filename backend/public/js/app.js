// API Base URL
const API_URL = window.location.origin + '/api';
let TOKEN = localStorage.getItem('token');
let ws = null;
let streamRefreshInterval = null;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    if (TOKEN) {
        showDashboard();
    } else {
        showLogin();
    }

    // Login Form
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;

        showLoading();

        try {
            const res = await fetch(`${API_URL}/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email, password })
            });

            const data = await res.json();

            if (data.success) {
                TOKEN = data.data.token;
                localStorage.setItem('token', TOKEN);
                localStorage.setItem('user', JSON.stringify(data.data.user));
                showDashboard();
            } else {
                alert('❌ ' + data.message);
            }
        } catch (err) {
            alert('❌ Login error: ' + err.message);
        } finally {
            hideLoading();
        }
    });

    // New Stream Form
    document.getElementById('newStreamForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(e.target);

        showLoading();

        try {
            const res = await fetch(`${API_URL}/streams`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${TOKEN}` },
                body: formData
            });

            const data = await res.json();

            if (data.success) {
                alert('✅ Stream berhasil dijadwalkan!');
                e.target.reset();
                showPage('dashboard');
                loadStreams();
            } else {
                alert('❌ ' + data.message);
            }
        } catch (err) {
            alert('❌ Error: ' + err.message);
        } finally {
            hideLoading();
        }
    });

    // Channel Form
    document.getElementById('channelForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const formData = new FormData(e.target);
        const data = {
            name: formData.get('name'),
            description: formData.get('description')
        };

        showLoading();

        try {
            const res = await fetch(`${API_URL}/channels`, {
                method: 'POST',
                headers: {
                    'Authorization': `Bearer ${TOKEN}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(data)
            });

            const result = await res.json();

            if (result.success) {
                alert('✅ Channel berhasil dibuat!');
                e.target.reset();
                hideAddChannelForm();
                loadChannels();
            } else {
                alert('❌ ' + result.message);
            }
        } catch (err) {
            alert('❌ Error: ' + err.message);
        } finally {
            hideLoading();
        }
    });
});

function showLogin() {
    document.getElementById('loginPage').classList.add('active');
    document.getElementById('dashboardPage').classList.remove('active');
}

function showDashboard() {
    document.getElementById('loginPage').classList.remove('active');
    document.getElementById('dashboardPage').classList.add('active');

    const user = JSON.parse(localStorage.getItem('user') || '{}');
    document.getElementById('userInfo').textContent = `👤 ${user.username || 'User'}`;

    loadStreams();
    loadStats();
    connectWebSocket();

    // Auto refresh every 30 seconds
    if (streamRefreshInterval) clearInterval(streamRefreshInterval);
    streamRefreshInterval = setInterval(() => {
        loadStreams();
        loadStats();
    }, 30000);
}

function logout() {
    if (confirm('Yakin ingin logout?')) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        TOKEN = null;
        if (ws) ws.close();
        if (streamRefreshInterval) clearInterval(streamRefreshInterval);
        showLogin();
    }
}

async function loadStreams() {
    try {
        const res = await fetch(`${API_URL}/streams`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const data = await res.json();

        if (data.success) {
            displayStreams(data.data);
        }
    } catch (err) {
        console.error('Load streams error:', err);
    }
}

function displayStreams(streams) {
    const tbody = document.getElementById('streamTableBody');

    if (streams.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="loading">Belum ada stream terjadwal</td></tr>';
        return;
    }

    tbody.innerHTML = streams.map((stream, index) => `
        <tr>
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(stream.title)}</strong></td>
            <td>${escapeHtml(stream.fileName)}</td>
            <td><code>${hideStreamKey(stream.streamKey)}</code></td>
            <td>${formatDuration(stream.duration)}</td>
            <td>${formatDate(stream.startTime)}</td>
            <td><span class="status-badge status-${stream.status}">${stream.status.toUpperCase()}</span></td>
            <td>${getCountdown(stream)}</td>
            <td>
                ${stream.status === 'scheduled' ? `<button class="btn btn-start" onclick="startStream('${stream._id}')">▶ Start</button>` : ''}
                ${stream.status === 'running' ? `<button class="btn btn-stop" onclick="stopStream('${stream._id}')">⏹ Stop</button>` : ''}
                <button class="btn btn-delete" onclick="deleteStream('${stream._id}')">🗑 Delete</button>
            </td>
        </tr>
    `).join('');
}

async function loadStats() {
    try {
        const res = await fetch(`${API_URL}/streams/stats`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const data = await res.json();

        if (data.success) {
            document.getElementById('runningCount').textContent = data.data.running;
            document.getElementById('scheduledCount').textContent = data.data.scheduled;
            document.getElementById('completedCount').textContent = data.data.completed;
        }
    } catch (err) {
        console.error('Load stats error:', err);
    }
}

async function loadChannels() {
    try {
        const res = await fetch(`${API_URL}/channels`, {
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const data = await res.json();

        if (data.success) {
            displayChannels(data.data);
        }
    } catch (err) {
        console.error('Load channels error:', err);
    }
}

function displayChannels(channels) {
    const container = document.getElementById('channelList');

    if (channels.length === 0) {
        container.innerHTML = '<p style="color: #888;">Belum ada channel.</p>';
        return;
    }

    container.innerHTML = channels.map(channel => `
        <div class="channel-card">
            <h4>📺 ${escapeHtml(channel.name)}</h4>
            <p>${escapeHtml(channel.description || 'Tidak ada deskripsi')}</p>
            <button class="btn btn-delete" onclick="deleteChannel('${channel._id}')">🗑 Delete</button>
        </div>
    `).join('');
}

async function startStream(id) {
    if (!confirm('🚀 Mulai streaming sekarang?')) return;

    showLoading();

    try {
        const res = await fetch(`${API_URL}/streams/${id}/start`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const data = await res.json();
        alert(data.success ? '✅ ' + data.message : '❌ ' + data.message);
        loadStreams();
        loadStats();
    } catch (err) {
        alert('❌ Error: ' + err.message);
    } finally {
        hideLoading();
    }
}

async function stopStream(id) {
    if (!confirm('⏹ Stop streaming?')) return;

    showLoading();

    try {
        const res = await fetch(`${API_URL}/streams/${id}/stop`, {
            method: 'POST',
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const data = await res.json();
        alert(data.success ? '✅ ' + data.message : '❌ ' + data.message);
        loadStreams();
        loadStats();
    } catch (err) {
        alert('❌ Error: ' + err.message);
    } finally {
        hideLoading();
    }
}

async function deleteStream(id) {
    if (!confirm('🗑 Hapus stream ini? Video akan dihapus permanent!')) return;

    showLoading();

    try {
        const res = await fetch(`${API_URL}/streams/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const data = await res.json();
        alert(data.success ? '✅ ' + data.message : '❌ ' + data.message);
        loadStreams();
        loadStats();
    } catch (err) {
        alert('❌ Error: ' + err.message);
    } finally {
        hideLoading();
    }
}

async function deleteChannel(id) {
    if (!confirm('🗑 Hapus channel ini?')) return;

    showLoading();

    try {
        const res = await fetch(`${API_URL}/channels/${id}`, {
            method: 'DELETE',
            headers: { 'Authorization': `Bearer ${TOKEN}` }
        });

        const data = await res.json();
        alert(data.success ? '✅ ' + data.message : '❌ ' + data.message);
        loadChannels();
    } catch (err) {
        alert('❌ Error: ' + err.message);
    } finally {
        hideLoading();
    }
}

function showPage(page) {
    document.querySelectorAll('.content-page').forEach(p => p.classList.remove('active'));
    document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));

    document.getElementById(page).classList.add('active');
    event.target.closest('.menu-item').classList.add('active');

    if (page === 'channels') {
        loadChannels();
    }
}

function showAddChannelForm() {
    document.getElementById('addChannelForm').style.display = 'block';
}

function hideAddChannelForm() {
    document.getElementById('addChannelForm').style.display = 'none';
    document.getElementById('channelForm').reset();
}

function connectWebSocket() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}`;

    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
        console.log('✅ WebSocket connected');
    };

    ws.onmessage = (event) => {
        try {
            const data = JSON.parse(event.data);

            if (data.type === 'stream:started' || data.type === 'stream:stopped' || data.type === 'stream:ended' || data.type === 'stream:error') {
                console.log('📡 WebSocket event:', data.type);
                loadStreams();
                loadStats();
            }
        } catch (err) {
            console.error('WebSocket parse error:', err);
        }
    };

    ws.onclose = () => {
        console.log('❌ WebSocket disconnected');
        setTimeout(connectWebSocket, 5000);
    };

    ws.onerror = (err) => {
        console.error('WebSocket error:', err);
    };
}

// Helper functions
function hideStreamKey(key) {
    if (!key) return '---';
    return key.substring(0, 6) + '***' + key.substring(key.length - 4);
}

function formatDuration(seconds) {
    if (!seconds) return '0m';
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

function formatDate(date) {
    if (!date) return '---';
    return new Date(date).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
    });
}

function getCountdown(stream) {
    if (stream.status === 'running') {
        const now = new Date();
        const end = new Date(stream.endTime);
        const diff = Math.floor((end - now) / 1000);

        if (diff > 0) {
            const h = Math.floor(diff / 3600);
            const m = Math.floor((diff % 3600) / 60);
            const s = diff % 60;
            return `⏱ ${h}:${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return '⏱ Ending...';
    }

    if (stream.status === 'scheduled') {
        const now = new Date();
        const start = new Date(stream.startTime);
        const diff = Math.floor((start - now) / 1000);

        if (diff > 0) {
            const h = Math.floor(diff / 3600);
            const m = Math.floor((diff % 3600) / 60);
            return `🕐 Start in ${h}h ${m}m`;
        }
        return '🕐 Starting...';
    }

    return '---';
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function showLoading() {
    document.getElementById('loadingOverlay').style.display = 'flex';
}

function hideLoading() {
    document.getElementById('loadingOverlay').style.display = 'none';
}
