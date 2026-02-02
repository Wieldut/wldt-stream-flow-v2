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

    // New Stream Form - Advanced Upload with Progress
    let uploadedVideoData = null;
    let uploadXHR = null;

    // Google Drive state
    let googleDriveUrlValid = false;


    // Video source toggles
    const sourceUpload = document.getElementById('sourceUpload');
    const sourceGdrive = document.getElementById('sourceGdrive');
    const uploadSection = document.getElementById('uploadSection');
    const gdriveSection = document.getElementById('gdriveSection');

    if (sourceUpload && uploadSection && gdriveSection) {
        sourceUpload.addEventListener('change', function () {
            if (this.checked) {
                uploadSection.style.display = 'block';
                gdriveSection.style.display = 'none';
                googleDriveUrlValid = false;
                if (typeof validateForm === 'function') validateForm();
            }
        });
    }

    if (sourceGdrive && uploadSection && gdriveSection) {
        sourceGdrive.addEventListener('change', function () {
            if (this.checked) {
                uploadSection.style.display = 'none';
                gdriveSection.style.display = 'block';
                uploadedVideoData = null;
                if (typeof validateForm === 'function') validateForm();
            }
        });
    }

    // Google Drive URL validation
    const googleDriveUrlInput = document.getElementById('googleDriveUrl');
    const gdrivePreview = document.getElementById('gdrivePreview');
    const gdriveUrlDisplay = document.getElementById('gdriveUrlDisplay');

    if (googleDriveUrlInput && gdrivePreview && gdriveUrlDisplay) {
        googleDriveUrlInput.addEventListener('input', function () {
            const url = this.value.trim();

            if (url.length > 0) {
                const isValid = url.includes('drive.google.com') &&
                    (url.includes('/file/d/') || url.includes('id='));

                if (isValid) {
                    googleDriveUrlValid = true;
                    gdrivePreview.style.display = 'block';
                    gdriveUrlDisplay.textContent = url;
                } else {
                    googleDriveUrlValid = false;
                    gdrivePreview.style.display = 'none';
                }
            } else {
                googleDriveUrlValid = false;
                gdrivePreview.style.display = 'none';
            }

            if (typeof validateForm === 'function') validateForm();
        });
    }

    // Change Google Drive URL
    const changeGdriveBtn = document.getElementById('changeGdriveBtn');
    if (changeGdriveBtn && googleDriveUrlInput && gdrivePreview) {
        changeGdriveBtn.addEventListener('click', function () {
            googleDriveUrlInput.value = '';
            gdrivePreview.style.display = 'none';
            googleDriveUrlValid = false;
            if (typeof validateForm === 'function') validateForm();
            googleDriveUrlInput.focus();
        });
    }

    // Video select box click handler
    document.getElementById('videoSelectBox').addEventListener('click', () => {
        document.getElementById('videoInput').click();
    });

    // Change video button
    document.getElementById('changeVideoBtn').addEventListener('click', () => {
        document.getElementById('videoInput').click();
    });

    // Video input change handler
    document.getElementById('videoInput').addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        const videoPreview = document.getElementById('videoPreview');
        const videoSelectBox = document.getElementById('videoSelectBox');
        const uploadProgressBox = document.getElementById('uploadProgressBox');
        const uploadComplete = document.getElementById('uploadComplete');

        // Show preview
        videoSelectBox.style.display = 'none';
        videoPreview.style.display = 'block';
        uploadProgressBox.style.display = 'block';
        uploadComplete.style.display = 'none';

        // Display file info
        document.getElementById('videoFileName').textContent = file.name;
        const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
        document.getElementById('videoFileSize').textContent = `Ukuran: ${sizeMB} MB`;

        // Start upload immediately
        uploadVideoFile(file);
    });

    // Upload video function
    function uploadVideoFile(file) {
        const formData = new FormData();
        formData.append('video', file);

        uploadXHR = new XMLHttpRequest();

        const progressBar = document.getElementById('uploadProgressBar');
        const progressText = document.getElementById('uploadProgressText');
        const uploadStatus = document.getElementById('uploadStatus');
        const uploadSizeText = document.getElementById('uploadSize');

        // Progress tracking
        uploadXHR.upload.addEventListener('progress', (e) => {
            if (e.lengthComputable) {
                const percent = Math.round((e.loaded / e.total) * 100);
                progressBar.style.width = percent + '%';
                progressText.textContent = percent + '%';

                const uploadedMB = (e.loaded / (1024 * 1024)).toFixed(2);
                const totalMB = (e.total / (1024 * 1024)).toFixed(2);
                uploadSizeText.textContent = `${uploadedMB} MB / ${totalMB} MB`;

                if (percent === 100) {
                    uploadStatus.textContent = '⏳ Processing...';
                }
            }
        });

        // Upload complete
        uploadXHR.addEventListener('load', () => {
            if (uploadXHR.status === 200) {
                const response = JSON.parse(uploadXHR.responseText);
                uploadedVideoData = response.data;

                document.getElementById('uploadProgressBox').style.display = 'none';
                document.getElementById('uploadComplete').style.display = 'block';

                // Enable submit button validation
                validateForm();
            } else {
                alert('❌ Upload gagal! Coba lagi.');
                resetVideoUpload();
            }
        });

        uploadXHR.addEventListener('error', () => {
            alert('❌ Network error! Periksa koneksi internet.');
            resetVideoUpload();
        });

        // Cancel button
        document.getElementById('cancelUploadBtn').onclick = () => {
            if (confirm('Batalkan upload video?')) {
                uploadXHR.abort();
                resetVideoUpload();
            }
        };

        // Send upload request
        uploadXHR.open('POST', `${API_URL}/upload-video`);
        uploadXHR.setRequestHeader('Authorization', `Bearer ${TOKEN}`);
        uploadXHR.send(formData);
    }

    // Reset video upload
    function resetVideoUpload() {
        document.getElementById('videoSelectBox').style.display = 'block';
        document.getElementById('videoPreview').style.display = 'none';
        document.getElementById('videoInput').value = '';
        uploadedVideoData = null;
        validateForm();
    }


    //Form Validation
    function validateForm() {
        const title = document.getElementById('streamTitle').value.trim();
        const streamKey = document.getElementById('streamKey').value.trim();
        const startTime = document.getElementById('startTime').value;
        const endTime = document.getElementById('endTime').value;

        // Check video source
        const sourceUploadElement = document.getElementById('sourceUpload');
        const sourceGdriveElement = document.getElementById('sourceGdrive');

        const isUploadMode = sourceUploadElement ? sourceUploadElement.checked : true;
        const isGdriveMode = sourceGdriveElement ? sourceGdriveElement.checked : false;


        const videoReady = (isUploadMode && uploadedVideoData !== null) ||
            (isGdriveMode && googleDriveUrlValid);

        const submitBtn = document.getElementById('submitBtn');
        const formWarning = document.getElementById('formWarning');

        const isValid = title && streamKey && startTime && endTime && videoReady;


        if (isValid) {
            submitBtn.disabled = false;
            submitBtn.style.opacity = '1';
            submitBtn.style.cursor = 'pointer';
            formWarning.style.display = 'none';
        } else {
            submitBtn.disabled = true;
            submitBtn.style.opacity = '0.5';
            submitBtn.style.cursor = 'not-allowed';
            formWarning.style.display = 'block';
        }
    }

    // Listen to all form inputs for validation
    document.getElementById('streamTitle').addEventListener('input', validateForm);
    document.getElementById('streamKey').addEventListener('input', validateForm);
    document.getElementById('startTime').addEventListener('change', validateForm);
    document.getElementById('endTime').addEventListener('change', validateForm);

    // New Stream Form Submit Handler
    const newStreamFormEl = document.getElementById('newStreamForm');

    if (newStreamFormEl) {
        newStreamFormEl.addEventListener('submit', async (e) => {
            e.preventDefault();

            const formData = new FormData(e.target);

            // Check video source with null safety
            const sourceGdriveElement = document.getElementById('sourceGdrive');
            const isGdriveMode = sourceGdriveElement ? sourceGdriveElement.checked : false;

            if (isGdriveMode) {
                // Google Drive mode
                const googleDriveUrlElement = document.getElementById('googleDriveUrl');

                if (!googleDriveUrlElement) {
                    alert('❌ Element Google Drive URL tidak ditemukan!');
                    console.error('googleDriveUrl element is null');
                    return;
                }

                const googleDriveUrl = googleDriveUrlElement.value.trim();

                if (!googleDriveUrl) {
                    alert('❌ Google Drive URL belum diisi!');
                    return;
                }

                formData.append('googleDriveUrl', googleDriveUrl);
            } else {
                // Upload mode
                if (!uploadedVideoData) {
                    alert('❌ Video belum diupload!');
                    return;
                }

                formData.append('videoPath', uploadedVideoData.path);
                formData.append('fileName', uploadedVideoData.fileName);
                formData.append('fileSize', uploadedVideoData.fileSize);
            }

            showLoading();

            try {
                const response = await fetch(`${API_URL}/streams`, {
                    method: 'POST',
                    headers: { 'Authorization': `Bearer ${TOKEN}` },
                    body: formData
                });

                const data = await response.json();
                hideLoading();

                if (data.success) {
                    alert('✅ Stream berhasil dijadwalkan!');
                    e.target.reset();

                    // Reset upload state
                    if (typeof resetVideoUpload === 'function') {
                        resetVideoUpload();
                    }

                    // Reset Google Drive state
                    const googleDriveUrlElement = document.getElementById('googleDriveUrl');
                    const gdrivePreviewElement = document.getElementById('gdrivePreview');
                    if (googleDriveUrlElement) googleDriveUrlElement.value = '';
                    if (gdrivePreviewElement) gdrivePreviewElement.style.display = 'none';
                    googleDriveUrlValid = false;

                    showPage('dashboard');
                    loadStreams();
                } else {
                    alert('❌ Error: ' + data.message);
                }
            } catch (error) {
                hideLoading();
                alert('❌ Network error: ' + error.message);
                console.error('Form submit error:', error);
            }
        });
    }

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

function showPage(page, event) {
    console.log('Navigating to page:', page);

    // Hide all pages
    document.querySelectorAll('.content-page').forEach(p => p.classList.remove('active'));

    // Remove active from all menu items
    document.querySelectorAll('.menu-item').forEach(m => m.classList.remove('active'));

    // Show target page
    const targetPageElement = document.getElementById(page);
    if (targetPageElement) {
        targetPageElement.classList.add('active');
    }

    // Add active to menu item (only if event is provided)
    if (event && event.target) {
        const menuItem = event.target.closest('.menu-item');
        if (menuItem) {
            menuItem.classList.add('active');
        }
    }

    // Load data
    if (page === 'dashboard' && typeof loadStreams === 'function') {
        loadStreams();
    }

    if (page === 'channels' && typeof loadChannels === 'function') {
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
