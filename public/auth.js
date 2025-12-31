// ============================================
// LOGIN PAGE AUTH - SmartGrid PH
// ============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { 
    getAuth, onAuthStateChanged,
    setPersistence, browserLocalPersistence, browserSessionPersistence
} from "https://www.gstatic.com/firebasejs/11.0.0/firebase-auth.js";
import { 
    getFirestore, doc, getDoc, getDocs, 
    collection, query, where 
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
        await setPersistence(auth, remember ? browserLocalPersistence : browserSessionPersistence);
        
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
            // Check if admin - requires additional password verification
            if (userData.role === 'admin') {
                pendingAdminData = userData;
                showAdminPasswordModal();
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
// ADMIN PASSWORD VERIFICATION MODAL
// ============================================

function showAdminPasswordModal() {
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
    
    // Password verified - proceed to admin dashboard
    localStorage.setItem('smartgrid_user_id', pendingAdminData.id);
    localStorage.setItem('smartgrid_user_role', 'admin');
    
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