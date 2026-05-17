// ============ CONFIGURATION ============
const userId = localStorage.getItem('user_id') || 1;
const userName = localStorage.getItem('user_name') || 'Supervisor';
const userRole = 'supervisor';

// ============ MENU ITEMS FOR SUPERVISOR ============
const menuItems = [
    { id: 'dashboard', icon: 'tachometer-alt', label: 'Dashboard' },
    { id: 'approveBookings', icon: 'check-double', label: 'Approve Bookings' },
    { id: 'ongoingExperiments', icon: 'flask', label: 'Ongoing Experiments' },
    { id: 'equipment', icon: 'microscope', label: 'Equipment Status' },
    { id: 'experimentSchedule', icon: 'calendar-week', label: 'Experiment Schedule' },
    { id: 'uploadSOP', icon: 'upload', label: 'Upload SOP' },
    { id: 'damageReports', icon: 'exclamation-triangle', label: 'Damage Reports' },
    { id: 'verifyExperiments', icon: 'check-circle', label: 'Verify Completion' }
];

// ============ INITIALIZATION ============
document.addEventListener('DOMContentLoaded', () => {
    loadSidebar();
    loadContent('dashboard');
    setupUserInfo();
    connectWebSocket();
});

function setupUserInfo() {
    const userNameElem = document.getElementById('userName');
    const userNameTop = document.getElementById('userNameTop');
    if (userNameElem) userNameElem.innerText = userName;
    if (userNameTop) userNameTop.innerText = userName;
}

function loadSidebar() {
    const sidebar = document.getElementById('sidebarNav');
    if (!sidebar) return;
    sidebar.innerHTML = menuItems.map(item => `
        <div class="nav-item" onclick="loadContent('${item.id}'); document.getElementById('sidebar')?.classList.remove('active');">
            <i class="fas fa-${item.icon}"></i>
            <span>${item.label}</span>
        </div>
    `).join('');
}

// ============ API HELPER ============
async function apiCall(endpoint, method = 'GET', data = null, isFile = false) {
    const url = `../api/${endpoint}`;
    const options = {
        method: method,
        headers: {
            'X-Requested-With': 'XMLHttpRequest'
        }
    };
    
    if (data && !isFile) {
        options.headers['Content-Type'] = 'application/json';
        options.body = JSON.stringify(data);
    } else if (data && isFile) {
        options.body = data;
    }
    
    try {
        const response = await fetch(url, options);
        const result = await response.json();
        return result;
    } catch (error) {
        console.error('API Error:', endpoint, error);
        if (method === 'GET') {
            return [];
        }
        return { success: false, message: 'Network error.' };
    }
}

function showToast(message, type = 'success') {
    const toast = document.createElement('div');
    toast.className = 'toast';
    toast.innerHTML = `<i class="fas ${type === 'success' ? 'fa-check-circle' : 'fa-exclamation-circle'}"></i> ${message}`;
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

// ============ LOAD CONTENT ============
async function loadContent(section) {
    const container = document.getElementById('dynamicContent');
    const titles = {
        dashboard: 'Dashboard', approveBookings: 'Pending Bookings', 
        equipment: 'Equipment Status', uploadSOP: 'Upload SOP',
        damageReports: 'Damage Reports', ongoingExperiments: 'Ongoing Experiments',
        experimentSchedule: 'Experiment Schedule', verifyExperiments: 'Verify Completion'
    };
    const pageTitle = document.getElementById('pageTitle');
    if (pageTitle) {
        pageTitle.innerText = titles[section] || 'Dashboard';
    }
    
    if (container) {
        container.innerHTML = '<div class="loading">Loading...</div>';
    }
    
    try {
        switch(section) {
            case 'dashboard':
                await loadDashboard(container);
                break;
            case 'approveBookings':
                await loadPendingBookings(container);
                break;
            case 'equipment':
                await loadEquipment(container);
                break;
            case 'uploadSOP':
                await loadSOPForm(container);
                break;
            case 'damageReports':
                await loadDamageReports(container);
                break;
            case 'ongoingExperiments':
                await loadOngoingExperiments(container);
                break;
            case 'experimentSchedule':
                await loadExperimentSchedule(container);
                break;
            case 'verifyExperiments':
                await loadVerifyExperiments(container);
                break;
            default:
                if (container) {
                    container.innerHTML = '<div class="dashboard-section"><p>Content coming soon...</p></div>';
                }
        }
    } catch (error) {
        if (container) {
            container.innerHTML = `<div class="dashboard-section error-message">Error: ${error.message}</div>`;
        }
    }
}

// ============ DASHBOARD ============
async function loadDashboard(container) {
    if (!container) return;
    try {
        let pendingBookings = await apiCall('bookings/pending.php');
        let equipment = await apiCall('equipment/get.php');
        let allBookings = await apiCall('bookings/all.php');
        
        const pendingCount = Array.isArray(pendingBookings) ? pendingBookings.length : 0;
        const totalEquipment = Array.isArray(equipment) ? equipment.length : 0;
        const inUseCount = Array.isArray(equipment) ? equipment.filter(e => e.status === 'in_use').length : 0;
        const maintenanceCount = Array.isArray(equipment) ? equipment.filter(e => e.status === 'maintenance').length : 0;
        
        const now = new Date();
        const ongoingExperiments = Array.isArray(allBookings) ? allBookings.filter(b => {
            const startTime = new Date(b.start_time);
            const endTime = new Date(b.end_time);
            return b.status === 'approved' && startTime <= now && endTime >= now;
        }).slice(0, 5) : [];
        
        container.innerHTML = `
            <div class="stats-grid">
                <div class="stat-card" onclick="loadContent('approveBookings')">
                    <div><h3>Pending Approvals</h3><div class="stat-number">${pendingCount}</div></div>
                    <i class="fas fa-clock fa-2x" style="color: #f59e0b;"></i>
                </div>
                <div class="stat-card" onclick="loadContent('equipment')">
                    <div><h3>Total Equipment</h3><div class="stat-number">${totalEquipment}</div></div>
                    <i class="fas fa-microscope fa-2x" style="color: #3b82f6;"></i>
                </div>
                <div class="stat-card" onclick="loadContent('ongoingExperiments')">
                    <div><h3>In Use</h3><div class="stat-number">${inUseCount}</div></div>
                    <i class="fas fa-play-circle fa-2x" style="color: #10b981;"></i>
                </div>
                <div class="stat-card" onclick="loadContent('equipment')">
                    <div><h3>Maintenance</h3><div class="stat-number">${maintenanceCount}</div></div>
                    <i class="fas fa-tools fa-2x" style="color: #ef4444;"></i>
                </div>
            </div>
            
            <div class="dashboard-section">
                <div class="section-header">
                    <h2>🔬 Ongoing Experiments</h2>
                    <button class="btn-primary btn-sm" onclick="loadContent('ongoingExperiments')">View All →</button>
                </div>
                ${ongoingExperiments.length === 0 ? '<p>No ongoing experiments at the moment.</p>' : 
                    ongoingExperiments.map(exp => `
                        <div class="experiment-card">
                            <div class="flex-between">
                                <div>
                                    <strong>${exp.equipment_name}</strong>
                                    <span class="status-badge status-ongoing">ONGOING</span>
                                </div>
                                <small>By: ${exp.user_name || 'User'}</small>
                            </div>
                            <p class="mt-2"><strong>Experiment:</strong> ${exp.experiment_plan?.substring(0, 100) || 'No plan provided'}</p>
                        </div>
                    `).join('')
                }
            </div>
            
            <div class="dashboard-section">
                <div class="section-header">
                    <h2>📋 Recent Booking Requests</h2>
                    <button class="btn-primary btn-sm" onclick="loadContent('approveBookings')">View All →</button>
                </div>
                ${!Array.isArray(pendingBookings) || pendingBookings.length === 0 ? '<p>No pending bookings.</p>' : 
                    pendingBookings.slice(0, 3).map(b => `
                        <div class="booking-card">
                            <div class="flex-between">
                                <div><strong>${b.user_name || 'User'}</strong> requested <strong>${b.equipment_name}</strong></div>
                                <span class="status-badge status-pending">pending</span>
                            </div>
                            <p>📅 ${new Date(b.start_time).toLocaleString()}</p>
                            <div class="mt-2 action-buttons">
                                <button class="approve-btn" onclick="approveBooking(${b.id}, 'approved')">Approve</button>
                                <button class="reject-btn" onclick="approveBooking(${b.id}, 'rejected')">Reject</button>
                            </div>
                        </div>
                    `).join('')
                }
            </div>
            
            <div class="dashboard-section">
                <div class="section-header"><h2>📊 Quick Actions</h2></div>
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 1rem;">
                    <button class="btn-primary" style="background: #8b5cf6;" onclick="loadContent('uploadSOP')">📄 Upload SOP</button>
                    <button class="btn-primary" style="background: #10b981;" onclick="loadContent('verifyExperiments')">✓ Verify Completion</button>
                </div>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error loading dashboard: ${error.message}</div>`;
    }
}

// ============ PENDING BOOKINGS ============
async function loadPendingBookings(container) {
    if (!container) return;
    try {
        const bookings = await apiCall('bookings/pending.php');
        if (!Array.isArray(bookings) || bookings.length === 0) {
            container.innerHTML = '<div class="dashboard-section"><p>No pending bookings.</p></div>';
            return;
        }
        
        container.innerHTML = `
            <div class="dashboard-section">
                <div class="section-header"><h2>Pending Booking Approvals (${bookings.length})</h2></div>
                ${bookings.map(b => `
                    <div class="booking-card">
                        <div class="flex-between">
                            <strong>${b.user_name}</strong> requested <strong>${b.equipment_name}</strong>
                            <span class="status-badge status-pending">pending</span>
                        </div>
                        <p>📅 ${new Date(b.start_time).toLocaleString()} - ${new Date(b.end_time).toLocaleTimeString()}</p>
                        <p><strong>Plan:</strong> ${b.experiment_plan}</p>
                        <div class="mt-2 action-buttons">
                            <button class="approve-btn" onclick="approveBooking(${b.id}, 'approved')">✓ Approve</button>
                            <button class="reject-btn" onclick="approveBooking(${b.id}, 'rejected')">✗ Reject</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error loading bookings: ${error.message}</div>`;
    }
}

// ============ EQUIPMENT STATUS ============
async function loadEquipment(container) {
    if (!container) return;
    try {
        const equipment = await apiCall('equipment/get.php');
        const equipArray = Array.isArray(equipment) ? equipment : [];
        
        container.innerHTML = `
            <div class="dashboard-section">
                <div class="section-header"><h2>Equipment Status</h2></div>
                <div class="stats-grid" style="margin-bottom: 1rem;">
                    <div class="stat-card"><div><h3>Available</h3><div class="stat-number">${equipArray.filter(e => e.status === 'available').length}</div></div><i class="fas fa-check-circle fa-2x" style="color: #10b981;"></i></div>
                    <div class="stat-card"><div><h3>In Use</h3><div class="stat-number">${equipArray.filter(e => e.status === 'in_use').length}</div></div><i class="fas fa-clock fa-2x" style="color: #f59e0b;"></i></div>
                    <div class="stat-card"><div><h3>Maintenance</h3><div class="stat-number">${equipArray.filter(e => e.status === 'maintenance').length}</div></div><i class="fas fa-tools fa-2x" style="color: #ef4444;"></i></div>
                </div>
                ${equipArray.map(eq => `
                    <div class="equipment-card">
                        <div class="flex-between">
                            <strong>${eq.name}</strong>
                            <select onchange="updateEquipmentStatus(${eq.id}, this.value)" style="padding: 0.25rem; border-radius: 0.5rem;">
                                <option value="available" ${eq.status === 'available' ? 'selected' : ''}>Available</option>
                                <option value="in_use" ${eq.status === 'in_use' ? 'selected' : ''}>In Use</option>
                                <option value="maintenance" ${eq.status === 'maintenance' ? 'selected' : ''}>Maintenance</option>
                                <option value="damaged" ${eq.status === 'damaged' ? 'selected' : ''}>Damaged</option>
                            </select>
                        </div>
                        <p class="mt-2">${eq.description || 'No description'}</p>
                        ${eq.sop_file ? `<a href="../uploads/sops/${eq.sop_file}" download>📄 Download SOP</a>` : ''}
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error loading equipment: ${error.message}</div>`;
    }
}

// ============ UPLOAD SOP ============
async function loadSOPForm(container) {
    if (!container) return;
    try {
        const equipment = await apiCall('equipment/get.php');
        const equipArray = Array.isArray(equipment) ? equipment : [];
        
        container.innerHTML = `
            <div class="dashboard-section">
                <div class="section-header"><h2>Upload SOP Document</h2></div>
                <div class="form-group">
                    <label>Equipment</label>
                    <select id="sopEquip" required>
                        ${equipArray.map(e => `<option value="${e.id}">${e.name}</option>`).join('')}
                    </select>
                </div>
                <div class="form-group">
                    <label>SOP File (PDF only)</label>
                    <input type="file" id="sopFile" accept="application/pdf" required>
                </div>
                <button class="btn-primary" onclick="uploadSOP()">Upload SOP</button>
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error loading form: ${error.message}</div>`;
    }
}

// ============ DAMAGE REPORTS ============
async function loadDamageReports(container) {
    if (!container) return;
    try {
        const reports = await apiCall('equipment/damage_reports.php');
        if (!Array.isArray(reports) || reports.length === 0) {
            container.innerHTML = '<div class="dashboard-section"><p>No damage reports submitted.</p></div>';
            return;
        }
        
        container.innerHTML = `
            <div class="dashboard-section">
                <div class="section-header"><h2>Damage Reports (${reports.length})</h2></div>
                ${reports.map(r => `
                    <div class="booking-card">
                        <div class="flex-between">
                            <div>
                                <strong>Equipment:</strong> ${r.equipment_name}<br>
                                <strong>Reported by:</strong> ${r.reporter_name}<br>
                                <strong>Description:</strong> ${r.description}
                            </div>
                            <button class="delete-btn" onclick="deleteDamageReport(${r.id})">Delete Report</button>
                        </div>
                        <p><small>Reported on: ${new Date(r.created_at).toLocaleString()}</small></p>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error loading damage reports: ${error.message}</div>`;
    }
}

// ============ ONGOING EXPERIMENTS ============
async function loadOngoingExperiments(container) {
    if (!container) return;
    try {
        const allBookings = await apiCall('bookings/all.php');
        const now = new Date();
        const ongoingExperiments = Array.isArray(allBookings) ? allBookings.filter(b => {
            const startTime = new Date(b.start_time);
            const endTime = new Date(b.end_time);
            return b.status === 'approved' && startTime <= now && endTime >= now;
        }) : [];
        
        if (ongoingExperiments.length === 0) {
            container.innerHTML = '<div class="dashboard-section"><p>No ongoing experiments at the moment.</p></div>';
            return;
        }
        
        container.innerHTML = `
            <div class="dashboard-section">
                <div class="section-header"><h2>🔬 Ongoing Experiments (${ongoingExperiments.length})</h2></div>
                ${ongoingExperiments.map(exp => `
                    <div class="experiment-card">
                        <div class="flex-between">
                            <div>
                                <strong>${exp.equipment_name}</strong>
                                <span class="status-badge status-ongoing">ONGOING</span>
                            </div>
                            <span><i class="fas fa-user"></i> ${exp.user_name || 'User'}</span>
                        </div>
                        <p class="mt-2"><strong>Experiment Plan:</strong> ${exp.experiment_plan || 'No plan provided'}</p>
                        <p><strong>Started:</strong> ${new Date(exp.start_time).toLocaleString()}</p>
                        <p><strong>Expected End:</strong> ${new Date(exp.end_time).toLocaleString()}</p>
                        <div class="mt-2">
                            <button class="complete-btn" onclick="markExperimentComplete(${exp.id})">✓ Mark as Completed</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error loading ongoing experiments: ${error.message}</div>`;
    }
}

// ============ EXPERIMENT SCHEDULE ============
async function loadExperimentSchedule(container) {
    if (!container) return;
    try {
        const allBookings = await apiCall('bookings/all.php');
        const now = new Date();
        
        const upcomingExperiments = Array.isArray(allBookings) ? allBookings.filter(b => {
            const startTime = new Date(b.start_time);
            return b.status === 'approved' && startTime > now;
        }).sort((a, b) => new Date(a.start_time) - new Date(b.start_time)) : [];
        
        const pastExperiments = Array.isArray(allBookings) ? allBookings.filter(b => {
            const endTime = new Date(b.end_time);
            return (b.status === 'approved' || b.status === 'completed') && endTime < now;
        }).slice(0, 10) : [];
        
        container.innerHTML = `
            <div class="dashboard-section">
                <div class="section-header"><h2>📅 Upcoming Experiments (${upcomingExperiments.length})</h2></div>
                ${upcomingExperiments.length === 0 ? '<p>No upcoming experiments scheduled.</p>' : 
                    `<div class="table-responsive">
                        <table>
                            <thead>
                                <tr><th>User</th><th>Equipment</th><th>Date & Time</th><th>Duration</th><th>Plan</th></tr>
                            </thead>
                            <tbody>
                                ${upcomingExperiments.map(exp => {
                                    const start = new Date(exp.start_time);
                                    const end = new Date(exp.end_time);
                                    const duration = Math.round((end - start) / (1000 * 60 * 60));
                                    return `
                                        <tr>
                                            <td>${exp.user_name || 'User'}</td>
                                            <td><strong>${exp.equipment_name}</strong></td>
                                            <td>${start.toLocaleString()}</td>
                                            <td>${duration} hour(s)</td>
                                            <td><small>${exp.experiment_plan?.substring(0, 50) || '-'}</small></td>
                                        </tr>
                                    `;
                                }).join('')}
                            </tbody>
                        </table>
                    </div>`
                }
            </div>
            
            <div class="dashboard-section">
                <div class="section-header"><h2>📜 Recent Completed Experiments</h2></div>
                ${pastExperiments.length === 0 ? '<p>No completed experiments yet.</p>' : 
                    pastExperiments.map(exp => `
                        <div class="activity-card">
                            <div class="flex-between">
                                <div>
                                    <strong>${exp.equipment_name}</strong> - ${exp.user_name || 'User'}
                                    <span class="badge badge-success mt-2">Completed</span>
                                </div>
                                <small>${new Date(exp.end_time).toLocaleDateString()}</small>
                            </div>
                            <p class="mt-2"><small>${exp.experiment_plan?.substring(0, 100) || 'No plan'}</small></p>
                        </div>
                    `).join('')
                }
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error: ${error.message}</div>`;
    }
}

// ============ VERIFY EXPERIMENTS ============
async function loadVerifyExperiments(container) {
    if (!container) return;
    try {
        const allBookings = await apiCall('bookings/all.php');
        const now = new Date();
        const pendingVerification = Array.isArray(allBookings) ? allBookings.filter(b => {
            const endTime = new Date(b.end_time);
            return b.status === 'approved' && endTime < now;
        }) : [];
        
        if (pendingVerification.length === 0) {
            container.innerHTML = '<div class="dashboard-section"><p>No experiments pending verification.</p></div>';
            return;
        }
        
        container.innerHTML = `
            <div class="dashboard-section">
                <div class="section-header"><h2>✓ Pending Verification (${pendingVerification.length})</h2></div>
                ${pendingVerification.map(exp => `
                    <div class="experiment-card">
                        <div class="flex-between">
                            <div>
                                <strong>${exp.equipment_name}</strong>
                                <span class="badge badge-warning">Pending Verification</span>
                            </div>
                            <span><i class="fas fa-user"></i> ${exp.user_name || 'User'}</span>
                        </div>
                        <p class="mt-2"><strong>Experiment Plan:</strong> ${exp.experiment_plan || 'No plan'}</p>
                        <p><strong>Ended:</strong> ${new Date(exp.end_time).toLocaleString()}</p>
                        <div class="mt-2">
                            <button class="complete-btn" onclick="markExperimentComplete(${exp.id})">✓ Mark as Completed</button>
                        </div>
                    </div>
                `).join('')}
            </div>
        `;
    } catch (error) {
        container.innerHTML = `<div class="dashboard-section error-message">Error: ${error.message}</div>`;
    }
}

// ============ ACTION FUNCTIONS ============

window.markExperimentComplete = async (bookingId) => {
    const result = await apiCall('bookings/complete.php', 'POST', { booking_id: bookingId });
    showToast(result.message, result.success ? 'success' : 'error');
    if (result.success) {
        loadContent('verifyExperiments');
    }
};

window.updateEquipmentStatus = async (id, status) => {
    const result = await apiCall('equipment/update_status.php', 'POST', { equipment_id: id, status });
    showToast(result.message || (result.success ? 'Updated' : 'Failed'), result.success ? 'success' : 'error');
    if (result.success) {
        loadContent('equipment');
    }
};

window.approveBooking = async (bookingId, status) => {
    const result = await apiCall('bookings/approve.php', 'POST', { booking_id: bookingId, status });
    showToast(result.message, result.success ? 'success' : 'error');
    if (result.success) {
        loadContent('approveBookings');
    }
};

window.uploadSOP = async () => {
    const equipSelect = document.getElementById('sopEquip');
    const fileInput = document.getElementById('sopFile');
    
    if (!equipSelect || !fileInput) {
        showToast('Form elements not found', 'error');
        return;
    }
    
    const formData = new FormData();
    formData.append('equipment_id', equipSelect.value);
    const file = fileInput.files[0];
    if (!file) {
        showToast('Please select a file', 'error');
        return;
    }
    formData.append('sop_file', file);
    
    const result = await apiCall('equipment/upload_sop.php', 'POST', formData, true);
    showToast(result.message, result.success ? 'success' : 'error');
    if (result.success) {
        loadContent('equipment');
    }
};

window.deleteDamageReport = async (reportId) => {
    if (confirm('Are you sure you want to delete this damage report?')) {
        const result = await apiCall('equipment/delete_damage_report.php', 'POST', { report_id: reportId });
        showToast(result.message, result.success ? 'success' : 'error');
        if (result.success) {
            loadContent('damageReports');
        }
    }
};

function logout() {
    localStorage.clear();
    window.location.href = '../index.php';
}

function toggleMobileSidebar() {
    const sidebar = document.getElementById('sidebar');
    if (sidebar) {
        sidebar.classList.toggle('active');
    }
}

// ============ CHAT FUNCTIONS ============
let ws = null;

function connectWebSocket() {
    try {
        ws = new WebSocket('ws://localhost:8080/chat');
        ws.onopen = () => { 
            ws.send(JSON.stringify({ type: 'auth', user_id: userId })); 
        };
        ws.onmessage = (event) => {
            try {
                const data = JSON.parse(event.data);
                if (data.type === 'message') {
                    displayMessage(data.sender_name, data.message, data.time, false);
                }
            } catch(e) {}
        };
        ws.onerror = (error) => console.error('WebSocket error:', error);
    } catch (e) { 
        console.log('WebSocket not available'); 
    }
}

function toggleChat() {
    const chatWindow = document.getElementById('chatWindow');
    if (chatWindow) {
        chatWindow.style.display = chatWindow.style.display === 'flex' ? 'none' : 'flex';
        if (chatWindow.style.display === 'flex') {
            loadChatHistory();
        }
    }
}

async function loadChatHistory() {
    const result = await apiCall('chat/get.php');
    if (result && result.messages) {
        const container = document.getElementById('chatMessages');
        if (container) {
            container.innerHTML = '';
            result.messages.forEach(msg => {
                displayMessage(msg.sender_name, msg.message, msg.created_at, msg.sender_id == userId);
            });
        }
    }
}

function displayMessage(sender, message, time, isSent) {
    const container = document.getElementById('chatMessages');
    if (!container) return;
    const div = document.createElement('div');
    div.className = `message ${isSent ? 'sent' : 'received'}`;
    const formattedTime = new Date(time).toLocaleTimeString();
    div.innerHTML = `<div class="message-bubble"><strong>${sender}:</strong> ${message}<br><small>${formattedTime}</small></div>`;
    container.appendChild(div);
    container.scrollTop = container.scrollHeight;
}

async function sendMessage() {
    const input = document.getElementById('chatInput');
    if (!input) return;
    const message = input.value.trim();
    if (!message) return;
    
    const result = await apiCall('chat/send.php', 'POST', { receiver_id: 2, message: message });
    if (result && result.success) {
        displayMessage(userName, message, new Date().toISOString(), true);
        input.value = '';
        if (ws && ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ 
                type: 'message', 
                sender_id: userId, 
                sender_name: userName, 
                receiver_id: 2, 
                message: message 
            }));
        }
    }
}