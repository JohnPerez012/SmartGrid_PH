// ============================================
// LOGIN PAGE AUTH - SmartGrid PH
// ============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { 
    getAuth, onAuthStateChanged
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { 
    getFirestore, doc, getDoc, getDocs, 
    collection, query, where, updateDoc 
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-firestore.js";

// Firebase config
const firebaseConfig = {
    apiKey: "AIzaSyBiaGgtNmcDjycQ4u4zwnT5qGQ-bumaGOE",
    authDomain: "smartgrid-ph.firebaseapp.com",
    projectId: "smartgrid-ph",
    storageBucket: "smartgrid-ph.firebasestorage.app",
    messagingSenderId: "886582403528",
    appId: "1:886582403528:web:85068e95321e256963a0fd"
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

// Provider
// (Social login removed - registration only through admin)

// UI Elements
const loginForm = document.getElementById('loginForm');
const usernameInput = document.getElementById('username');
const pinInputs = document.querySelectorAll('.pin-input');
const rememberCheckbox = document.getElementById('remember');
const authMessage = document.getElementById('authMessage');
const forgotPinLink = document.getElementById('forgotPin');
const loginBtn = document.getElementById('loginBtn');

let pendingAdminData = null; // Store admin data for password verification
let rfidPort = null; // Serial port for RFID reader
let rfidReader = null; // Serial reader

// Simple hash for PIN
function hashPin(pin) {
    let hash = 0;
    for (let i = 0; i < pin.length; i++) {
        hash = ((hash << 5) - hash) + pin.charCodeAt(i);
        hash = hash & hash;
    }
    return hash.toString(16);
}


// Get PIN value from inputs
function getPin() {
    return Array.from(pinInputs).map(input => input.value).join('');
}

// Clear PIN inputs
function clearPin() {
    pinInputs.forEach(input => {
        input.value = '';
        input.classList.remove('filled', 'error');
    });
    pinInputs[0].focus();
}

// Show error on PIN
function showPinError() {
    pinInputs.forEach(input => input.classList.add('error'));
    setTimeout(() => {
        pinInputs.forEach(input => input.classList.remove('error'));
        clearPin();
    }, 500);
}

// PIN input handling
pinInputs.forEach((input, index) => {
    input.addEventListener('input', (e) => {
        const value = e.target.value;
        
        // Only allow digits
        if (!/^\d$/.test(value) && value !== '') {
            e.target.value = '';
            showMessage('Only numbers (0-9) are allowed in PIN', true);
            return;
        }
        
        if (value.length === 1) {
            input.classList.add('filled');
            if (index < pinInputs.length - 1) {
                pinInputs[index + 1].focus();
            }
        }
    });
    
    input.addEventListener('keydown', (e) => {
        if (e.key === 'Backspace' && !input.value && index > 0) {
            pinInputs[index - 1].focus();
            pinInputs[index - 1].classList.remove('filled');
        }
    });
    
    input.addEventListener('paste', (e) => {
        e.preventDefault();
        const paste = e.clipboardData.getData('text').slice(0, 6);
        
        // Validate paste content - only digits
        if (!/^\d+$/.test(paste)) {
            showMessage('Only numbers (0-9) are allowed in PIN', true);
            return;
        }
        
        paste.split('').forEach((char, i) => {
            if (pinInputs[i]) {
                pinInputs[i].value = char;
                pinInputs[i].classList.add('filled');
            }
        });
        if (paste.length === 6) pinInputs[5].focus();
    });
});

// Show message
function showMessage(message, isError = false) {
    authMessage.textContent = message;
    authMessage.className = `auth-message ${isError ? 'error' : 'success'} show`;
    setTimeout(() => authMessage.classList.remove('show'), 5000);
}

// Redirect by role
function redirectByRole(role) {
    switch (role) {
        case 'admin': window.location.href = '/admin/index.html'; break;
        case 'lineman': window.location.href = '/lineman/index.html'; break;
        default: window.location.href = '/default/index.html';
    }
}

// Find user by username or phone
async function findUserByUsernameOrPhone(identifier) {
    // Try username first
    let q = query(collection(db, 'users'), where('username', '==', identifier));
    let snapshot = await getDocs(q);
    
    if (snapshot.empty) {
        // Try phone
        q = query(collection(db, 'users'), where('phone', '==', identifier));
        snapshot = await getDocs(q);
    }
    
    if (!snapshot.empty) {
        const doc = snapshot.docs[0];
        return { id: doc.id, ...doc.data() };
    }
    return null;
}



// Load remembered credentials on page load
function loadRememberedCredentials() {
    const rememberedUsername = localStorage.getItem('smartgrid_remembered_username');
    const rememberedPin = localStorage.getItem('smartgrid_remembered_pin');
    
    if (rememberedUsername && rememberedPin) {
        usernameInput.value = rememberedUsername;
        const pinArray = rememberedPin.split('');
        pinInputs.forEach((input, index) => {
            if (pinArray[index]) {
                input.value = pinArray[index];
                input.classList.add('filled');
            }
        });
        rememberCheckbox.checked = true;
    }
}

// Form submission - Login only (registration is done by admin)
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const identifier = usernameInput.value.trim();
    const pin = getPin();
    const remember = rememberCheckbox.checked;
    
    if (pin.length !== 6) {
        showMessage('Please enter a 6-digit PIN', true);
        return;
    }
    
    loginBtn.disabled = true;
    loginBtn.querySelector('span').textContent = 'Signing in...';
    
    try {
        // Find user and verify PIN
        const userData = await findUserByUsernameOrPhone(identifier);
        
        if (!userData) {
            showMessage('User not found', true);
            showPinError();
        } else if (userData.pin !== hashPin(pin)) {
            showMessage('Invalid PIN', true);
            showPinError();
        } else if (userData.disabled === true) {
            // Account is disabled - show warning and prevent login
            showDisabledAccountModal(userData);
            loginBtn.disabled = false;
            loginBtn.querySelector('span').textContent = 'Sign In';
            return;
        } else {
            // Save or clear remembered credentials
            if (remember) {
                localStorage.setItem('smartgrid_remembered_username', identifier);
                localStorage.setItem('smartgrid_remembered_pin', pin);
            } else {
                localStorage.removeItem('smartgrid_remembered_username');
                localStorage.removeItem('smartgrid_remembered_pin');
            }
            
            // Check if admin - requires additional RFID + password verification
            if (userData.role === 'admin') {
                pendingAdminData = userData;
                showRfidScanModal();
                loginBtn.disabled = false;
                loginBtn.querySelector('span').textContent = 'Sign In';
                return;
            }
            
            // Store user info for session
            localStorage.setItem('smartgrid_user_id', userData.id);
            localStorage.setItem('smartgrid_user_role', userData.role);
            
            // Check if setup is completed
            if (!userData.setupCompleted) {
                showMessage('Signed in! Completing setup...');
                setTimeout(() => window.location.href = '/setup.html', 1500);
            } else {
                showMessage('Signed in successfully!');
                setTimeout(() => redirectByRole(userData.role), 1500);
            }
        }
    } catch (error) {
        console.error(error);
        showMessage('An error occurred. Please try again.', true);
        showPinError();
    } finally {
        loginBtn.disabled = false;
        loginBtn.querySelector('span').textContent = 'Sign In';
    }
});

// Load remembered credentials when page loads
document.addEventListener('DOMContentLoaded', loadRememberedCredentials);


// Forgot PIN
forgotPinLink.addEventListener('click', (e) => {
    e.preventDefault();
    showMessage('Please contact admin to reset your PIN', true);
});

// Check if already logged in
onAuthStateChanged(auth, async (user) => {
    if (user && !user.isAnonymous) {
        const userDoc = await getDoc(doc(db, 'users', user.uid));
        if (userDoc.exists()) {
            redirectByRole(userDoc.data().role);
        }
    }
});

// ============================================
// RFID SCAN MODAL (Step 2 for Admin)
// ============================================

function showRfidScanModal() {
    let modal = document.getElementById('rfidScanModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'rfidScanModal';
        modal.innerHTML = `
            <div class="rfid-modal-overlay">
                <div class="rfid-modal-content">
                    <div class="rfid-modal-icon">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" class="rfid-icon-svg">
                            <rect x="2" y="5" width="20" height="14" rx="2"/>
                            <path d="M12 12m-3 0a3 3 0 1 0 6 0a3 3 0 1 0 -6 0"/>
                            <path d="M8 12a4 4 0 0 1 4-4"/>
                            <path d="M16 12a4 4 0 0 0-4-4"/>
                        </svg>
                    </div>
                    <h2>RFID Verification</h2>
                    <p>PIN verified. Please scan your RFID card to continue.</p>
                    
                    <div class="rfid-status" id="rfidStatus">
                        <div class="rfid-scanning">
                            <div class="rfid-pulse"></div>
                            <span>Waiting for RFID card...</span>
                        </div>
                    </div>
                    
                    <div class="rfid-modal-error" id="rfidModalError"></div>
                    
                    <div class="rfid-connect-section" id="rfidConnectSection">
                        <button type="button" class="rfid-btn-connect" id="rfidConnectBtn" onclick="connectRfidReader()">
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                                <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
                            </svg>
                            Connect RFID Reader
                        </button>
                        <p class="rfid-hint">Click to connect your ESP32 RFID scanner</p>
                    </div>
                    
                    <div class="rfid-modal-buttons">
                        <button type="button" class="rfid-btn-cancel" onclick="closeRfidModal()">Cancel</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Add styles
        const style = document.createElement('style');
        style.textContent = `
            .rfid-modal-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.85);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
                animation: fadeIn 0.3s ease;
            }
            .rfid-modal-content {
                background: linear-gradient(135deg, #0a1628 0%, #1a2a4a 100%);
                padding: 40px;
                border-radius: 24px;
                text-align: center;
                max-width: 440px;
                width: 90%;
                border: 1px solid rgba(79, 172, 254, 0.3);
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5), 0 0 40px rgba(79, 172, 254, 0.1);
            }
            .rfid-modal-icon {
                margin-bottom: 20px;
            }
            .rfid-icon-svg {
                width: 72px;
                height: 72px;
                stroke: #4facfe;
                animation: rfidGlow 2s ease-in-out infinite;
            }
            @keyframes rfidGlow {
                0%, 100% { filter: drop-shadow(0 0 8px rgba(79, 172, 254, 0.5)); }
                50% { filter: drop-shadow(0 0 20px rgba(79, 172, 254, 0.8)); }
            }
            .rfid-modal-content h2 {
                color: #fff;
                margin-bottom: 8px;
                font-size: 26px;
            }
            .rfid-modal-content > p {
                color: #8899aa;
                margin-bottom: 28px;
                font-size: 14px;
            }
            .rfid-status {
                background: rgba(79, 172, 254, 0.1);
                border: 1px solid rgba(79, 172, 254, 0.2);
                border-radius: 16px;
                padding: 24px;
                margin-bottom: 20px;
            }
            .rfid-scanning {
                display: flex;
                align-items: center;
                justify-content: center;
                gap: 16px;
                color: #4facfe;
                font-size: 15px;
            }
            .rfid-pulse {
                width: 16px;
                height: 16px;
                background: #4facfe;
                border-radius: 50%;
                animation: pulse 1.5s ease-in-out infinite;
            }
            @keyframes pulse {
                0%, 100% { transform: scale(1); opacity: 1; }
                50% { transform: scale(1.5); opacity: 0.5; }
            }
            .rfid-modal-error {
                color: #ef4444;
                font-size: 14px;
                min-height: 20px;
                margin-bottom: 16px;
            }
            .rfid-connect-section {
                margin-bottom: 20px;
            }
            .rfid-btn-connect {
                display: inline-flex;
                align-items: center;
                gap: 8px;
                padding: 12px 24px;
                background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
                color: #0a0a1a;
                border: none;
                border-radius: 12px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                transition: all 0.3s ease;
            }
            .rfid-btn-connect:hover {
                transform: translateY(-2px);
                box-shadow: 0 10px 30px rgba(79, 172, 254, 0.3);
            }
            .rfid-btn-connect.connected {
                background: linear-gradient(135deg, #22c55e 0%, #16a34a 100%);
            }
            .rfid-hint {
                color: #666;
                font-size: 12px;
                margin-top: 8px;
            }
            .rfid-modal-buttons {
                display: flex;
                justify-content: center;
                margin-top: 20px;
            }
            .rfid-btn-cancel {
                padding: 14px 40px;
                border-radius: 12px;
                font-size: 14px;
                font-weight: 600;
                cursor: pointer;
                border: none;
                transition: all 0.3s ease;
                background: rgba(255, 255, 255, 0.1);
                color: #888;
            }
            .rfid-btn-cancel:hover {
                background: rgba(255, 255, 255, 0.15);
            }
        `;
        document.head.appendChild(style);
    }
    
    modal.style.display = 'block';
    document.getElementById('rfidModalError').textContent = '';
    document.getElementById('rfidStatus').innerHTML = `
        <div class="rfid-scanning">
            <div class="rfid-pulse"></div>
            <span>Waiting for RFID card...</span>
        </div>
    `;
    
    // Reset connect button state
    const connectBtn = document.getElementById('rfidConnectBtn');
    if (connectBtn) {
        connectBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
            </svg>
            Connect RFID Reader
        `;
        connectBtn.classList.remove('connected');
        connectBtn.disabled = false;
    }
    
    // Reset hint text
    const hintEl = document.querySelector('.rfid-hint');
    if (!hintEl) {
        const connectSection = document.getElementById('rfidConnectSection');
        if (connectSection && !connectSection.querySelector('.rfid-hint')) {
            const hint = document.createElement('p');
            hint.className = 'rfid-hint';
            hint.textContent = 'Click to connect your ESP32 RFID scanner';
            connectSection.appendChild(hint);
        }
    }
    
    // Check if Web Serial API is supported
    if (!('serial' in navigator)) {
        document.getElementById('rfidConnectSection').innerHTML = `
            <p style="color: #f59e0b; font-size: 13px;">
                Web Serial not supported in this browser.<br>
                Use Chrome/Edge or enter RFID manually.
            </p>
        `;
    }
    
    // Auto-connect to CP2102 device when modal opens
    setTimeout(() => {
        connectRfidReader();
    }, 500);
}

window.closeRfidModal = function(keepSession = false) {
    const modal = document.getElementById('rfidScanModal');
    if (modal) modal.style.display = 'none';
    
    // Stop reading but keep port open for next login
    if (rfidReader) {
        try {
            rfidReader.cancel().catch(() => {});
        } catch(e) {}
        rfidReader = null;
    }
    
    // Don't close the port - keep it open for next login attempt
    // This allows continuous connection without needing to reconnect
    
    // Only clear session if not proceeding to password modal
    if (!keepSession) {
        pendingAdminData = null;
        clearPin();
    }
};

window.connectRfidReader = async function() {
    const connectBtn = document.getElementById('rfidConnectBtn');
    const errorEl = document.getElementById('rfidModalError');
    
    // Close any existing connection first
    if (rfidReader) {
        try { await rfidReader.cancel(); } catch(e) {}
        rfidReader = null;
    }
    if (rfidPort) {
        try { await rfidPort.close(); } catch(e) {}
        rfidPort = null;
    }
    
    try {
        errorEl.textContent = '';
        connectBtn.innerHTML = 'Searching for device...';
        connectBtn.disabled = true;
        
        // Auto-detect CP2102 USB device
        const ports = await navigator.serial.getPorts();
        let cp2102Port = null;
        
        // Look for CP2102 device
        for (const port of ports) {
            const info = port.getInfo();
            // CP2102 typically has vendor ID 10c4 and product ID ea60
            if (info.usbVendorId === 0x10c4 && info.usbProductId === 0xea60) {
                cp2102Port = port;
                break;
            }
        }
        
        // If not found in existing ports, request user to connect
        if (!cp2102Port) {
            errorEl.innerHTML = `
                <span style="color: #f59e0b;">Waiting for CP2102 device...</span><br>
                <span style="font-size: 12px; color: #888;">Please connect your ESP32 RFID reader via USB</span>
            `;
            
            let manualConnectShown = false;
            
            // Wait for device to be connected
            const waitForDevice = setInterval(async () => {
                const newPorts = await navigator.serial.getPorts();
                for (const port of newPorts) {
                    const info = port.getInfo();
                    if (info.usbVendorId === 0x10c4 && info.usbProductId === 0xea60) {
                        clearInterval(waitForDevice);
                        cp2102Port = port;
                        connectToPort(cp2102Port, connectBtn, errorEl);
                        return;
                    }
                }
            }, 500); // Check every 500ms
            
            // Show "Manually Connect" option after 3-5 seconds
            setTimeout(() => {
                if (!cp2102Port && !manualConnectShown) {
                    manualConnectShown = true;
                    errorEl.innerHTML = `
                        <span style="color: #f59e0b;">Waiting for CP2102 device...</span><br>
                        <span style="font-size: 12px; color: #888;">Please connect your ESP32 RFID reader via USB</span><br>
                        <span style="font-size: 12px; margin-top: 8px; display: inline-block;">
                            <u style="cursor: pointer; color: #4facfe;" onclick="manuallySelectPort()">Manually Connect</u>
                        </span>
                    `;
                }
            }, 4000); // Show after 4 seconds
            
            // Timeout after 30 seconds
            setTimeout(() => {
                clearInterval(waitForDevice);
                if (!cp2102Port) {
                    connectBtn.innerHTML = `
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                            <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
                        </svg>
                        Connect RFID Reader
                    `;
                    connectBtn.disabled = false;
                    if (!manualConnectShown) {
                        errorEl.textContent = 'Device not found. Please check USB connection.';
                    }
                }
            }, 30000);
        } else {
            // Device already connected
            connectToPort(cp2102Port, connectBtn, errorEl);
        }
        
    } catch (err) {
        console.error('Serial error:', err);
        connectBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
            </svg>
            Connect RFID Reader
        `;
        connectBtn.disabled = false;
        
        if (err.name === 'NotFoundError') {
            // User cancelled - do nothing
        } else {
            errorEl.textContent = 'Error: ' + err.message;
        }
    }
};

// Manual port selection fallback
window.manuallySelectPort = async function() {
    const connectBtn = document.getElementById('rfidConnectBtn');
    const errorEl = document.getElementById('rfidModalError');
    
    try {
        // Request user to select port manually
        const port = await navigator.serial.requestPort();
        if (port) {
            connectToPort(port, connectBtn, errorEl);
        }
    } catch (err) {
        if (err.name !== 'NotFoundError') {
            errorEl.textContent = 'Error: ' + err.message;
        }
    }
};

// Helper function to connect to port
async function connectToPort(port, connectBtn, errorEl) {
    try {
        // Check if port is already open
        if (!port.readable) {
            // Try to open with retry
            let retries = 3;
            while (retries > 0) {
                try {
                    await port.open({ baudRate: 115200 });
                    rfidPort = port;
                    break;
                } catch (openErr) {
                    retries--;
                    if (retries === 0) throw openErr;
                    await new Promise(r => setTimeout(r, 1000));
                }
            }
        } else {
            // Port already open
            rfidPort = port;
        }
        
        connectBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <path d="M20 6L9 17l-5-5"/>
            </svg>
            Connected
        `;
        connectBtn.classList.add('connected');
        document.querySelector('.rfid-hint')?.remove();
        
        // Clear error message
        errorEl.textContent = '';
        
        // Update status
        document.getElementById('rfidStatus').innerHTML = `
            <div class="rfid-scanning">
                <div class="rfid-pulse"></div>
                <span>Reader connected! Scan your card...</span>
            </div>
        `;
        
        // Start continuous reading
        startRfidReading();
        
    } catch (err) {
        console.error('Connection error:', err);
        connectBtn.innerHTML = `
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="18" height="18">
                <path d="M12 2v4m0 12v4M4.93 4.93l2.83 2.83m8.48 8.48l2.83 2.83M2 12h4m12 0h4M4.93 19.07l2.83-2.83m8.48-8.48l2.83-2.83"/>
            </svg>
            Connect RFID Reader
        `;
        connectBtn.disabled = false;
        
        if (err.message.includes('open')) {
            errorEl.innerHTML = `
                <span style="color: #f59e0b;">Port is busy. Please:</span><br>
                <span style="font-size: 12px; color: #888;">
                1. Close Arduino Serial Monitor<br>
                2. Unplug & replug ESP32<br>
                3. Try again
                </span>
            `;
        } else {
            errorEl.textContent = 'Failed to connect: ' + err.message;
        }
    }
}

// Continuous RFID reading function
async function startRfidReading() {
    if (!rfidPort || !rfidPort.readable) return;
    
    try {
        const decoder = new TextDecoderStream();
        rfidPort.readable.pipeTo(decoder.writable);
        rfidReader = decoder.readable.getReader();
        
        let buffer = '';
        let lastProcessedUid = '';
        let lastProcessedTime = 0;
        
        while (true) {
            try {
                const { value, done } = await rfidReader.read();
                if (done) break;
                
                buffer += value;
                
                // Look for JSON output from ESP32
                const jsonMatch = buffer.match(/\[JSON\]\s*(\{[^}]+\})/);
                if (jsonMatch) {
                    try {
                        const data = JSON.parse(jsonMatch[1]);
                        if (data.uid) {
                            // Prevent duplicate processing within 2 seconds
                            const now = Date.now();
                            if (data.uid !== lastProcessedUid || (now - lastProcessedTime) > 2000) {
                                lastProcessedUid = data.uid;
                                lastProcessedTime = now;
                                
                                const result = processRfidScan(data.uid);
                                console.log('RFID scan result:', result, 'UID:', data.uid);
                                
                                // If scan was successful (verified), close modal and stop reading
                                if (result === 'success') {
                                    break;
                                }
                                // Otherwise continue reading for retry
                            }
                        }
                    } catch (e) {
                        console.log('JSON parse error:', e);
                    }
                    buffer = buffer.substring(buffer.indexOf('}') + 1);
                }
                
                // Prevent buffer overflow
                if (buffer.length > 1000) buffer = buffer.slice(-500);
            } catch (readErr) {
                console.log('Read error:', readErr.message);
                // Continue reading even if there's an error
                if (readErr.name === 'AbortError') break;
            }
        }
    } catch (err) {
        console.log('Reading stopped:', err.message);
    } finally {
        // Clean up reader
        if (rfidReader) {
            try { rfidReader.releaseLock(); } catch(e) {}
            rfidReader = null;
        }
    }
}

function processRfidScan(uid) {
    const errorEl = document.getElementById('rfidModalError');
    document.getElementById('rfidStatus').innerHTML = `
        <div class="rfid-scanning" style="color: #22c55e;">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" width="24" height="24">
                <path d="M20 6L9 17l-5-5"/>
            </svg>
            <span>Card detected!</span>
        </div>
    `;
    
    // Verify RFID matches admin's stored RFID
    if (!pendingAdminData) {
        errorEl.textContent = 'Session expired. Please try again.';
        return 'error';
    }
    
    // Check if admin has RFID registered
    if (!pendingAdminData.rfidUid) {
        // No RFID registered - accept any card and proceed (first-time setup)
        errorEl.innerHTML = '<span style="color: #f59e0b;">No RFID registered. This card will be linked to your account.</span>';
        setTimeout(() => {
            closeRfidModal(true); // Keep session alive
            showAdminPasswordModal(uid); // Pass UID to save later
        }, 2000);
        return 'success';
    }
    
    // Verify RFID matches
    if (uid !== pendingAdminData.rfidUid) {
        errorEl.textContent = 'RFID card does not match. Access denied.';
        document.getElementById('rfidStatus').innerHTML = `
            <div class="rfid-scanning" style="color: #ef4444;">
                <span>Invalid card. Retrying in 3s...</span>
            </div>
        `;
        
        // Countdown and reset for rescan
        let countdown = 3;
        const countdownInterval = setInterval(() => {
            countdown--;
            if (countdown > 0) {
                document.getElementById('rfidStatus').innerHTML = `
                    <div class="rfid-scanning" style="color: #ef4444;">
                        <span>Invalid card. Retrying in ${countdown}s...</span>
                    </div>
                `;
            } else {
                clearInterval(countdownInterval);
                // Reset to scanning state
                errorEl.textContent = '';
                document.getElementById('rfidStatus').innerHTML = `
                    <div class="rfid-scanning">
                        <div class="rfid-pulse"></div>
                        <span>Scan your RFID card again...</span>
                    </div>
                `;
            }
        }, 1000);
        return 'retry'; // Continue reading for retry
    }
    
    // RFID verified - proceed to password
    errorEl.innerHTML = '<span style="color: #22c55e;">RFID verified!</span>';
    setTimeout(() => {
        closeRfidModal(true); // Keep session alive
        showAdminPasswordModal();
    }, 1500);
    return 'success';
}

// ============================================
// ADMIN PASSWORD VERIFICATION MODAL
// ============================================

function showAdminPasswordModal(newRfidUid = null) {
    // Store new RFID UID if provided (for first-time registration)
    window.pendingNewRfidUid = newRfidUid;
    
    // Create modal if it doesn't exist
    let modal = document.getElementById('adminPasswordModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'adminPasswordModal';
        modal.innerHTML = `
            <div class="admin-modal-overlay">
                <div class="admin-modal-content">
                    <div class="admin-modal-icon">🔐</div>
                    <h2>Admin Verification</h2>
                    <p>PIN verified. Enter your admin password to continue.</p>
                    <div class="admin-password-group">
                        <input type="password" id="adminPasswordInput" placeholder="Enter admin password" autocomplete="current-password">
                    </div>
                    <div class="admin-modal-error" id="adminModalError"></div>
                    <div class="admin-modal-buttons">
                        <button type="button" class="admin-btn-cancel" onclick="closeAdminModal()">Cancel</button>
                        <button type="button" class="admin-btn-verify" onclick="verifyAdminPassword()">Verify</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Add styles
        const style = document.createElement('style');
        style.textContent = `
            .admin-modal-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.8);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
                animation: fadeIn 0.3s ease;
            }
            @keyframes fadeIn {
                from { opacity: 0; }
                to { opacity: 1; }
            }
            .admin-modal-content {
                background: linear-gradient(135deg, #0f0f23 0%, #1a1a3a 100%);
                padding: 40px;
                border-radius: 20px;
                text-align: center;
                max-width: 400px;
                width: 90%;
                border: 1px solid rgba(79, 172, 254, 0.3);
                box-shadow: 0 20px 60px rgba(0, 0, 0, 0.5);
            }
            .admin-modal-icon {
                font-size: 48px;
                margin-bottom: 16px;
            }
            .admin-modal-content h2 {
                color: #fff;
                margin-bottom: 8px;
                font-size: 24px;
            }
            .admin-modal-content p {
                color: #888;
                margin-bottom: 24px;
                font-size: 14px;
            }
            .admin-password-group input {
                width: 100%;
                padding: 16px;
                background: rgba(255, 255, 255, 0.05);
                border: 1px solid rgba(255, 255, 255, 0.1);
                border-radius: 12px;
                color: #fff;
                font-size: 16px;
                text-align: center;
                letter-spacing: 2px;
            }
            .admin-password-group input:focus {
                outline: none;
                border-color: #4facfe;
                background: rgba(79, 172, 254, 0.1);
            }
            .admin-modal-error {
                color: #ef4444;
                font-size: 14px;
                margin-top: 12px;
                min-height: 20px;
            }
            .admin-modal-buttons {
                display: flex;
                gap: 12px;
                margin-top: 24px;
            }
            .admin-btn-cancel, .admin-btn-verify {
                flex: 1;
                padding: 14px;
                border-radius: 12px;
                font-size: 16px;
                font-weight: 600;
                cursor: pointer;
                border: none;
                transition: all 0.3s ease;
            }
            .admin-btn-cancel {
                background: rgba(255, 255, 255, 0.1);
                color: #888;
            }
            .admin-btn-cancel:hover {
                background: rgba(255, 255, 255, 0.15);
            }
            .admin-btn-verify {
                background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
                color: #0a0a1a;
            }
            .admin-btn-verify:hover {
                transform: translateY(-2px);
                box-shadow: 0 10px 30px rgba(79, 172, 254, 0.3);
            }
        `;
        document.head.appendChild(style);
    }
    
    modal.style.display = 'block';
    document.getElementById('adminPasswordInput').value = '';
    document.getElementById('adminModalError').textContent = '';
    setTimeout(() => document.getElementById('adminPasswordInput').focus(), 100);
    
    // Handle Enter key
    document.getElementById('adminPasswordInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') verifyAdminPassword();
    });
}

window.closeAdminModal = function() {
    const modal = document.getElementById('adminPasswordModal');
    if (modal) modal.style.display = 'none';
    pendingAdminData = null;
    clearPin();
};

window.verifyAdminPassword = async function() {
    const passwordInput = document.getElementById('adminPasswordInput');
    const errorEl = document.getElementById('adminModalError');
    const password = passwordInput.value;
    
    if (!password) {
        errorEl.textContent = 'Please enter your password';
        return;
    }
    
    if (!pendingAdminData) {
        errorEl.textContent = 'Session expired. Please try again.';
        return;
    }
    
    // Verify password
    if (password !== pendingAdminData.password) {
        errorEl.textContent = '❌ Invalid password';
        passwordInput.value = '';
        passwordInput.focus();
        return;
    }
    
    // Password verified - save new RFID if first-time registration
    if (window.pendingNewRfidUid && !pendingAdminData.rfidUid) {
        try {
            await updateDoc(doc(db, 'users', pendingAdminData.id), {
                rfidUid: window.pendingNewRfidUid
            });
            console.log('RFID UID saved:', window.pendingNewRfidUid);
        } catch (err) {
            console.error('Failed to save RFID:', err);
        }
    }
    
    // Proceed to admin dashboard
    localStorage.setItem('smartgrid_user_id', pendingAdminData.id);
    localStorage.setItem('smartgrid_user_role', 'admin');
    
    window.pendingNewRfidUid = null;
    closeAdminModal();
    showMessage('Admin verified! Redirecting...');
    setTimeout(() => window.location.href = '/admin/index.html', 1000);
};

// ============================================
// DISABLED ACCOUNT MODAL
// ============================================

function showDisabledAccountModal(userData) {
    // Create modal if it doesn't exist
    let modal = document.getElementById('disabledAccountModal');
    if (!modal) {
        modal = document.createElement('div');
        modal.id = 'disabledAccountModal';
        modal.innerHTML = `
            <div class="disabled-modal-overlay">
                <div class="disabled-modal-content">
                    <div class="disabled-modal-icon">⛔</div>
                    <h2>Account Disabled</h2>
                    <p class="disabled-user-name"></p>
                    <p class="disabled-message">Your account has been disabled by an administrator. You cannot sign in at this time.</p>
                    <p class="disabled-contact">If you believe this is a mistake, please contact the system administrator for assistance.</p>
                    <div class="disabled-modal-buttons">
                        <button type="button" class="disabled-btn-ok" onclick="closeDisabledModal()">OK</button>
                    </div>
                </div>
            </div>
        `;
        document.body.appendChild(modal);
        
        // Add styles
        const style = document.createElement('style');
        style.textContent = `
            .disabled-modal-overlay {
                position: fixed;
                top: 0;
                left: 0;
                width: 100%;
                height: 100%;
                background: rgba(0, 0, 0, 0.85);
                display: flex;
                align-items: center;
                justify-content: center;
                z-index: 10000;
                animation: fadeIn 0.3s ease;
            }
            .disabled-modal-content {
                background: linear-gradient(135deg, #1a0a0a 0%, #2a1a1a 100%);
                padding: 40px;
                border-radius: 20px;
                text-align: center;
                max-width: 420px;
                width: 90%;
                border: 1px solid rgba(239, 68, 68, 0.4);
                box-shadow: 0 20px 60px rgba(239, 68, 68, 0.2);
            }
            .disabled-modal-icon {
                font-size: 64px;
                margin-bottom: 16px;
            }
            .disabled-modal-content h2 {
                color: #ef4444;
                margin-bottom: 12px;
                font-size: 26px;
            }
            .disabled-user-name {
                color: #fff;
                font-size: 16px;
                font-weight: 600;
                margin-bottom: 16px;
            }
            .disabled-message {
                color: rgba(255, 255, 255, 0.8);
                font-size: 15px;
                line-height: 1.6;
                margin-bottom: 16px;
            }
            .disabled-contact {
                color: rgba(255, 255, 255, 0.5);
                font-size: 13px;
                margin-bottom: 24px;
            }
            .disabled-modal-buttons {
                display: flex;
                justify-content: center;
            }
            .disabled-btn-ok {
                padding: 14px 48px;
                border-radius: 12px;
                font-size: 16px;
                font-weight: 600;
                cursor: pointer;
                border: none;
                transition: all 0.3s ease;
                background: rgba(239, 68, 68, 0.2);
                color: #ef4444;
                border: 1px solid rgba(239, 68, 68, 0.4);
            }
            .disabled-btn-ok:hover {
                background: rgba(239, 68, 68, 0.3);
                transform: translateY(-2px);
            }
        `;
        document.head.appendChild(style);
    }
    
    modal.style.display = 'block';
    modal.querySelector('.disabled-user-name').textContent = userData.displayName || userData.username || 'User';
    clearPin();
}

window.closeDisabledModal = function() {
    const modal = document.getElementById('disabledAccountModal');
    if (modal) modal.style.display = 'none';
};