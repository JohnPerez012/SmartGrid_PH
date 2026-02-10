/**
 * Input Validation Module
 * Provides comprehensive validation for user inputs
 */

/**
 * Validates username format
 * @param {string} username - Username to validate
 * @returns {object} { valid: boolean, error: string|null }
 */
export function validateUsername(username) {
    if (!username || typeof username !== 'string') {
        return { valid: false, error: 'Username is required' };
    }
    
    const trimmed = username.trim();
    if (trimmed.length < 3) {
        return { valid: false, error: 'Username must be at least 3 characters' };
    }
    
    if (trimmed.length > 50) {
        return { valid: false, error: 'Username must not exceed 50 characters' };
    }
    
    // Allow alphanumeric, underscore, hyphen
    if (!/^[a-zA-Z0-9_-]+$/.test(trimmed)) {
        return { valid: false, error: 'Username can only contain letters, numbers, underscore, and hyphen' };
    }
    
    return { valid: true, error: null };
}

/**
 * Validates phone number format
 * @param {string} phone - Phone number to validate
 * @returns {object} { valid: boolean, error: string|null }
 */
export function validatePhone(phone) {
    if (!phone || typeof phone !== 'string') {
        return { valid: false, error: 'Phone number is required' };
    }
    
    const trimmed = phone.trim();
    // Philippine phone format: +63 or 0, followed by 10 digits
    const phoneRegex = /^(\+63|0)[0-9]{10}$/;
    
    if (!phoneRegex.test(trimmed.replace(/\s/g, ''))) {
        return { valid: false, error: 'Invalid phone number format' };
    }
    
    return { valid: true, error: null };
}

/**
 * Validates PIN format
 * @param {string} pin - PIN to validate
 * @returns {object} { valid: boolean, error: string|null }
 */
export function validatePin(pin) {
    if (!pin || typeof pin !== 'string') {
        return { valid: false, error: 'PIN is required' };
    }
    
    if (pin.length !== 6) {
        return { valid: false, error: 'PIN must be exactly 6 digits' };
    }
    
    if (!/^\d{6}$/.test(pin)) {
        return { valid: false, error: 'PIN must contain only digits' };
    }
    
    return { valid: true, error: null };
}

/**
 * Validates password strength
 * @param {string} password - Password to validate
 * @returns {object} { valid: boolean, error: string|null, strength: string }
 */
export function validatePassword(password) {
    if (!password || typeof password !== 'string') {
        return { valid: false, error: 'Password is required', strength: 'none' };
    }
    
    if (password.length < 8) {
        return { valid: false, error: 'Password must be at least 8 characters', strength: 'weak' };
    }
    
    if (password.length > 128) {
        return { valid: false, error: 'Password must not exceed 128 characters', strength: 'weak' };
    }
    
    // Check for complexity
    const hasUppercase = /[A-Z]/.test(password);
    const hasLowercase = /[a-z]/.test(password);
    const hasNumbers = /\d/.test(password);
    const hasSpecialChar = /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password);
    
    const complexityScore = [hasUppercase, hasLowercase, hasNumbers, hasSpecialChar].filter(Boolean).length;
    
    if (complexityScore < 3) {
        return { 
            valid: false, 
            error: 'Password must contain uppercase, lowercase, numbers, and special characters',
            strength: 'weak'
        };
    }
    
    return { valid: true, error: null, strength: 'strong' };
}

/**
 * Validates email format
 * @param {string} email - Email to validate
 * @returns {object} { valid: boolean, error: string|null }
 */
export function validateEmail(email) {
    if (!email || typeof email !== 'string') {
        return { valid: false, error: 'Email is required' };
    }
    
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    
    if (!emailRegex.test(email.trim())) {
        return { valid: false, error: 'Invalid email format' };
    }
    
    return { valid: true, error: null };
}

/**
 * Sanitizes user input to prevent XSS
 * @param {string} input - Input to sanitize
 * @returns {string} Sanitized input
 */
export function sanitizeInput(input) {
    if (typeof input !== 'string') return '';
    
    const div = document.createElement('div');
    div.textContent = input;
    return div.innerHTML;
}

/**
 * Validates identifier (username or phone)
 * @param {string} identifier - Identifier to validate
 * @returns {object} { valid: boolean, error: string|null, type: string }
 */
export function validateIdentifier(identifier) {
    if (!identifier || typeof identifier !== 'string') {
        return { valid: false, error: 'Username or phone is required', type: null };
    }
    
    const trimmed = identifier.trim();
    
    // Check if it's a phone number
    const phoneRegex = /^(\+63|0)[0-9]{10}$/;
    if (phoneRegex.test(trimmed.replace(/\s/g, ''))) {
        return { valid: true, error: null, type: 'phone' };
    }
    
    // Check if it's a username
    const usernameValidation = validateUsername(trimmed);
    if (usernameValidation.valid) {
        return { valid: true, error: null, type: 'username' };
    }
    
    return { valid: false, error: 'Invalid username or phone number', type: null };
}

/**
 * Validates all required fields for user registration
 * @param {object} userData - User data object
 * @returns {object} { valid: boolean, errors: object }
 */
export function validateUserRegistration(userData) {
    const errors = {};
    
    // Validate username
    const usernameValidation = validateUsername(userData.username);
    if (!usernameValidation.valid) errors.username = usernameValidation.error;
    
    // Validate phone
    const phoneValidation = validatePhone(userData.phone);
    if (!phoneValidation.valid) errors.phone = phoneValidation.error;
    
    // Validate PIN
    const pinValidation = validatePin(userData.pin);
    if (!pinValidation.valid) errors.pin = pinValidation.error;
    
    // Validate password if provided
    if (userData.password) {
        const passwordValidation = validatePassword(userData.password);
        if (!passwordValidation.valid) errors.password = passwordValidation.error;
    }
    
    return {
        valid: Object.keys(errors).length === 0,
        errors
    };
}
