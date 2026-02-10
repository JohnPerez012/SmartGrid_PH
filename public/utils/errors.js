/**
 * Error Handling Module
 * Standardized error messages and error handling utilities
 */

// Error message constants
export const ERROR_MESSAGES = {
    // Authentication errors
    AUTH_USER_NOT_FOUND: 'User not found. Please check your username or phone number.',
    AUTH_INVALID_PIN: 'Invalid PIN. Please try again.',
    AUTH_INVALID_PASSWORD: 'Invalid password. Please try again.',
    AUTH_ACCOUNT_DISABLED: 'Your account has been disabled. Please contact an administrator.',
    AUTH_SESSION_EXPIRED: 'Your session has expired. Please log in again.',
    AUTH_RFID_MISMATCH: 'RFID card does not match. Access denied.',
    AUTH_RFID_NOT_REGISTERED: 'No RFID card registered for this account.',
    AUTH_BRUTE_FORCE: 'Too many login attempts. Please try again later.',
    
    // Validation errors
    VALIDATION_REQUIRED_FIELD: 'This field is required.',
    VALIDATION_INVALID_FORMAT: 'Invalid format.',
    VALIDATION_TOO_SHORT: 'Input is too short.',
    VALIDATION_TOO_LONG: 'Input is too long.',
    
    // Network errors
    NETWORK_ERROR: 'Network error. Please check your connection.',
    NETWORK_TIMEOUT: 'Request timed out. Please try again.',
    
    // Database errors
    DB_ERROR: 'Database error. Please try again later.',
    DB_PERMISSION_DENIED: 'You do not have permission to perform this action.',
    DB_NOT_FOUND: 'Record not found.',
    
    // RFID errors
    RFID_CONNECTION_FAILED: 'Failed to connect to RFID reader.',
    RFID_PORT_BUSY: 'RFID port is busy. Please close other applications using the port.',
    RFID_NOT_SUPPORTED: 'Web Serial API not supported in this browser.',
    RFID_SCAN_TIMEOUT: 'RFID scan timed out. Please try again.',
    
    // General errors
    UNKNOWN_ERROR: 'An unexpected error occurred. Please try again.',
    OPERATION_FAILED: 'Operation failed. Please try again.',
    PERMISSION_DENIED: 'Permission denied.',
};

// Success message constants
export const SUCCESS_MESSAGES = {
    LOGIN_SUCCESS: 'Signed in successfully!',
    LOGOUT_SUCCESS: 'Signed out successfully.',
    REGISTRATION_SUCCESS: 'Account created successfully.',
    UPDATE_SUCCESS: 'Changes saved successfully.',
    DELETE_SUCCESS: 'Item deleted successfully.',
    RFID_VERIFIED: 'RFID verified successfully!',
    PASSWORD_VERIFIED: 'Password verified successfully!',
};

/**
 * Maps Firebase error codes to user-friendly messages
 * @param {string} errorCode - Firebase error code
 * @returns {string} User-friendly error message
 */
export function getFirebaseErrorMessage(errorCode) {
    const errorMap = {
        'auth/user-not-found': ERROR_MESSAGES.AUTH_USER_NOT_FOUND,
        'auth/wrong-password': ERROR_MESSAGES.AUTH_INVALID_PASSWORD,
        'auth/invalid-email': 'Invalid email address.',
        'auth/user-disabled': ERROR_MESSAGES.AUTH_ACCOUNT_DISABLED,
        'auth/too-many-requests': ERROR_MESSAGES.AUTH_BRUTE_FORCE,
        'permission-denied': ERROR_MESSAGES.DB_PERMISSION_DENIED,
        'not-found': ERROR_MESSAGES.DB_NOT_FOUND,
        'unavailable': 'Service temporarily unavailable. Please try again later.',
        'unauthenticated': 'Please log in to continue.',
    };
    
    return errorMap[errorCode] || ERROR_MESSAGES.UNKNOWN_ERROR;
}

/**
 * Logs error with context
 * @param {string} context - Where the error occurred
 * @param {Error} error - Error object
 * @param {object} additionalData - Additional context data
 */
export function logError(context, error, additionalData = {}) {
    const errorLog = {
        timestamp: new Date().toISOString(),
        context,
        message: error?.message || 'Unknown error',
        code: error?.code || 'UNKNOWN',
        stack: error?.stack,
        ...additionalData
    };
    
    console.error(`[${context}]`, errorLog);
    
    // TODO: Send to error tracking service (Sentry, LogRocket, etc.)
    // sendToErrorTracking(errorLog);
}

/**
 * Handles async operation with error handling
 * @param {Function} asyncFn - Async function to execute
 * @param {string} context - Context for error logging
 * @returns {Promise} Result or null on error
 */
export async function handleAsync(asyncFn, context) {
    try {
        return await asyncFn();
    } catch (error) {
        logError(context, error);
        throw error;
    }
}

/**
 * Shows error message to user
 * @param {string} message - Error message
 * @param {HTMLElement} container - Container element for message
 * @param {number} duration - Duration to show message (ms)
 */
export function showErrorMessage(message, container, duration = 5000) {
    if (!container) return;
    
    container.textContent = message;
    container.className = 'error-message show';
    
    setTimeout(() => {
        container.classList.remove('show');
    }, duration);
}

/**
 * Shows success message to user
 * @param {string} message - Success message
 * @param {HTMLElement} container - Container element for message
 * @param {number} duration - Duration to show message (ms)
 */
export function showSuccessMessage(message, container, duration = 3000) {
    if (!container) return;
    
    container.textContent = message;
    container.className = 'success-message show';
    
    setTimeout(() => {
        container.classList.remove('show');
    }, duration);
}

/**
 * Validates error response and extracts message
 * @param {Error|object} error - Error object
 * @returns {string} Error message
 */
export function extractErrorMessage(error) {
    if (typeof error === 'string') return error;
    if (error?.message) return error.message;
    if (error?.code) return getFirebaseErrorMessage(error.code);
    return ERROR_MESSAGES.UNKNOWN_ERROR;
}

/**
 * Creates a standardized error response
 * @param {string} code - Error code
 * @param {string} message - Error message
 * @param {object} details - Additional details
 * @returns {object} Standardized error object
 */
export function createErrorResponse(code, message, details = {}) {
    return {
        success: false,
        error: {
            code,
            message,
            details,
            timestamp: new Date().toISOString()
        }
    };
}

/**
 * Creates a standardized success response
 * @param {any} data - Response data
 * @param {string} message - Success message
 * @returns {object} Standardized success object
 */
export function createSuccessResponse(data, message = null) {
    return {
        success: true,
        data,
        message,
        timestamp: new Date().toISOString()
    };
}
