// ============================================
// SETUP PAGE - SmartGrid PH (3-Step Flow)
// ============================================

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.0.0/firebase-app.js";
import { 
    getFirestore, doc, getDoc, updateDoc 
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
const db = getFirestore(app);

// ============================================
// STATE
// ============================================
let currentStep = 1;
let map = null;
let marker = null;
let selectedLocation = null;
let userId = null;
let userData = null;

// ============================================
// DOM ELEMENTS
// ============================================
const stepCards = {
    1: document.getElementById('step1'),
    2: document.getElementById('step2'),
    3: document.getElementById('step3')
};

const progressSteps = document.querySelectorAll('.progress-step');
const progressLines = {
    1: document.getElementById('progress1'),
    2: document.getElementById('progress2')
};

// Step 1 elements
const fullNameInput = document.getElementById('fullName');
const contactNumberInput = document.getElementById('contactNumber');
const emailAddressInput = document.getElementById('emailAddress');
const nextStep1Btn = document.getElementById('nextStep1');

// Step 2 elements
const locationDisplay = document.getElementById('locationDisplay');
const locationText = document.getElementById('locationText');
const nextStep2Btn = document.getElementById('nextStep2');
const backStep2Btn = document.getElementById('backStep2');

// Step 3 elements
const agreeTermsCheckbox = document.getElementById('agreeTerms');
const completeSetupBtn = document.getElementById('completeSetup');
const backStep3Btn = document.getElementById('backStep3');

// Toast
const toast = document.getElementById('toast');

// ============================================
// INITIALIZATION
// ============================================
async function init() {
    // Check if user is logged in
    userId = localStorage.getItem('smartgrid_user_id');
    
    if (!userId) {
        showToast('Please login first', 'error');
        setTimeout(() => window.location.href = '/index.html', 1500);
        return;
    }
    
    // Get user data
    try {
        const userDoc = await getDoc(doc(db, 'users', userId));
        if (!userDoc.exists()) {
            showToast('User not found', 'error');
            setTimeout(() => window.location.href = '/index.html', 1500);
            return;
        }
        
        userData = userDoc.data();
        
        // If setup already completed, redirect to dashboard
        if (userData.setupCompleted) {
            redirectToDashboard();
            return;
        }
        
        // Pre-fill any existing data
        if (userData.displayName) fullNameInput.value = userData.displayName;
        if (userData.phone) contactNumberInput.value = userData.phone;
        if (userData.email) emailAddressInput.value = userData.email;
        
    } catch (error) {
        console.error('Error loading user:', error);
        showToast('Error loading user data', 'error');
    }
    
    // Setup event listeners
    setupEventListeners();
}

// ============================================
// EVENT LISTENERS
// ============================================
function setupEventListeners() {
    // Step 1: Next button
    nextStep1Btn.addEventListener('click', validateAndGoToStep2);
    
    // Step 2: Navigation
    backStep2Btn.addEventListener('click', () => goToStep(1));
    nextStep2Btn.addEventListener('click', () => goToStep(3));
    
    // Step 3: Navigation and completion
    backStep3Btn.addEventListener('click', () => goToStep(2));
    agreeTermsCheckbox.addEventListener('change', () => {
        completeSetupBtn.disabled = !agreeTermsCheckbox.checked;
    });
    completeSetupBtn.addEventListener('click', completeSetup);
    
    // Input validation on change
    fullNameInput.addEventListener('input', () => clearError('nameGroup'));
    contactNumberInput.addEventListener('input', () => {
        // Only allow numbers
        contactNumberInput.value = contactNumberInput.value.replace(/[^0-9]/g, '');
        clearError('phoneGroup');
    });
    emailAddressInput.addEventListener('input', () => clearError('emailGroup'));
    
    // Clickable step circles for completed steps
    progressSteps.forEach((stepEl) => {
        const stepCircle = stepEl.querySelector('.step-circle');
        stepCircle.addEventListener('click', () => {
            const stepNum = parseInt(stepEl.dataset.step);
            // Only allow clicking on completed steps (to go back)
            if (stepEl.classList.contains('completed') && stepNum < currentStep) {
                goToStep(stepNum);
            }
        });
    });
}

// ============================================
// STEP NAVIGATION
// ============================================
function goToStep(step) {
    // Hide current step
    stepCards[currentStep].classList.remove('active');
    
    // Update progress indicators
    progressSteps.forEach((el, index) => {
        const stepNum = index + 1;
        el.classList.remove('active', 'completed');
        
        if (stepNum < step) {
            el.classList.add('completed');
        } else if (stepNum === step) {
            el.classList.add('active');
        }
    });
    
    // Update progress lines
    if (progressLines[1]) {
        progressLines[1].style.width = step > 1 ? '100%' : '0%';
    }
    if (progressLines[2]) {
        progressLines[2].style.width = step > 2 ? '100%' : '0%';
    }
    
    // Show new step
    currentStep = step;
    stepCards[currentStep].classList.add('active');
    
    // Initialize map when going to step 2
    if (step === 2 && !map) {
        setTimeout(initMap, 100);
    }
}

// ============================================
// STEP 1: PROFILE VALIDATION
// ============================================
function validateAndGoToStep2() {
    let isValid = true;
    
    // Validate full name
    const fullName = fullNameInput.value.trim();
    if (!fullName || fullName.length < 2) {
        showError('nameGroup', 'Please enter your full name');
        isValid = false;
    }
    
    // Validate contact number
    const contactNumber = contactNumberInput.value.trim();
    if (!contactNumber || contactNumber.length < 10) {
        showError('phoneGroup', 'Please enter a valid contact number (at least 10 digits)');
        isValid = false;
    }
    
    // Validate email (optional, but if provided must be valid)
    const email = emailAddressInput.value.trim();
    if (email && !isValidEmail(email)) {
        showError('emailGroup', 'Please enter a valid email address');
        isValid = false;
    }
    
    if (isValid) {
        goToStep(2);
    }
}

function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function showError(groupId, message) {
    const group = document.getElementById(groupId);
    if (group) {
        group.classList.add('error');
        const errorEl = group.querySelector('.form-error');
        if (errorEl) errorEl.textContent = message;
    }
}

function clearError(groupId) {
    const group = document.getElementById(groupId);
    if (group) {
        group.classList.remove('error');
    }
}

// ============================================
// STEP 2: MAP & LOCATION
// ============================================
function initMap() {
    // Default center: Philippines
    const defaultCenter = [12.8797, 121.7740];
    const defaultZoom = 6;
    
    map = L.map('map').setView(defaultCenter, defaultZoom);
    
    // Add tile layer
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '© OpenStreetMap contributors'
    }).addTo(map);
    
    // Add locate control button
    const locateBtn = L.control({ position: 'topright' });
    locateBtn.onAdd = function() {
        const div = L.DomUtil.create('div', 'leaflet-bar leaflet-control');
        div.innerHTML = `
            <a href="#" title="Use my location" style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;background:#fff;font-size:18px;">
                📍
            </a>
        `;
        div.onclick = function(e) {
            e.preventDefault();
            e.stopPropagation();
            getCurrentLocation(true); // Show error if user clicks
        };
        return div;
    };
    locateBtn.addTo(map);
    
    // Click handler to place marker
    map.on('click', function(e) {
        placeMarker(e.latlng.lat, e.latlng.lng);
    });
    
    // Try to get current location on init (silently - no error toast)
    getCurrentLocation(false);
}

function getCurrentLocation(showError = false) {
    if (!navigator.geolocation) {
        if (showError) showToast('Geolocation not supported', 'error');
        return;
    }
    
    if (showError) showToast('Getting your location...', 'info');
    
    navigator.geolocation.getCurrentPosition(
        (position) => {
            const { latitude, longitude } = position.coords;
            map.setView([latitude, longitude], 16);
            placeMarker(latitude, longitude);
        },
        (error) => {
            // Only show error if user explicitly clicked the locate button
            if (showError) {
                console.warn('Geolocation error:', error.message);
                showToast('Could not get location. Please tap on the map.', 'error');
            }
        },
        { enableHighAccuracy: true, timeout: 10000 }
    );
}

function placeMarker(lat, lng) {
    // Remove existing marker
    if (marker) {
        map.removeLayer(marker);
    }
    
    // Create custom icon
    const customIcon = L.divIcon({
        className: 'custom-marker',
        html: `<div style="background:linear-gradient(135deg,#4facfe,#00f2fe);width:24px;height:24px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 10px rgba(0,0,0,0.3);"></div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12]
    });
    
    // Add marker
    marker = L.marker([lat, lng], { icon: customIcon }).addTo(map);
    
    // Store location
    selectedLocation = { lat, lng };
    
    // Get address via reverse geocoding
    reverseGeocode(lat, lng);
    
    // Enable next button
    nextStep2Btn.disabled = false;
}

async function reverseGeocode(lat, lng) {
    try {
        const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`,
            { headers: { 'Accept-Language': 'en' } }
        );
        const data = await response.json();
        
        if (data && data.display_name) {
            selectedLocation.address = data.display_name;
            locationText.textContent = data.display_name;
            locationDisplay.classList.add('show');
        } else {
            selectedLocation.address = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
            locationText.textContent = selectedLocation.address;
            locationDisplay.classList.add('show');
        }
    } catch (error) {
        console.error('Reverse geocoding error:', error);
        selectedLocation.address = `${lat.toFixed(6)}, ${lng.toFixed(6)}`;
        locationText.textContent = selectedLocation.address;
        locationDisplay.classList.add('show');
    }
}

// ============================================
// STEP 3: COMPLETE SETUP
// ============================================
async function completeSetup() {
    if (!agreeTermsCheckbox.checked) {
        showToast('Please accept the terms and conditions', 'error');
        return;
    }
    
    // Disable button and show loading
    completeSetupBtn.disabled = true;
    completeSetupBtn.innerHTML = '<div class="loading-spinner"></div> Completing...';
    
    try {
        // Prepare update data
        const updateData = {
            displayName: fullNameInput.value.trim(),
            phone: contactNumberInput.value.trim(),
            email: emailAddressInput.value.trim() || null,
            location: selectedLocation ? {
                lat: selectedLocation.lat,
                lng: selectedLocation.lng,
                address: selectedLocation.address || ''
            } : null,
            termsAcceptedAt: new Date().toISOString(),
            setupCompleted: true,
            setupCompletedAt: new Date().toISOString()
        };
        
        // Update Firestore
        await updateDoc(doc(db, 'users', userId), updateData);
        
        showToast('Setup completed successfully!', 'success');
        
        // Redirect to dashboard after short delay
        setTimeout(() => {
            redirectToDashboard();
        }, 1500);
        
    } catch (error) {
        console.error('Error completing setup:', error);
        showToast('Error completing setup. Please try again.', 'error');
        completeSetupBtn.disabled = false;
        completeSetupBtn.innerHTML = '<span class="material-icons">check</span> Complete Setup';
    }
}

function redirectToDashboard() {
    const role = localStorage.getItem('smartgrid_user_role') || 'default';
    
    switch (role) {
        case 'admin':
            window.location.href = '/admin/index.html';
            break;
        case 'lineman':
            window.location.href = '/lineman/index.html';
            break;
        default:
            window.location.href = '/default/index.html';
    }
}

// ============================================
// TOAST NOTIFICATIONS
// ============================================
function showToast(message, type = 'info') {
    toast.textContent = message;
    toast.className = `toast ${type} show`;
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

// ============================================
// INITIALIZE
// ============================================
init();
