/**
 * Cryptography Module
 * Provides secure hashing and encryption utilities
 * 
 * NOTE: For production, use bcryptjs library or backend hashing
 * This is a temporary solution using Web Crypto API
 */

/**
 * Generate a secure hash using SHA-256
 * @param {string} input - Input to hash
 * @returns {Promise<string>} Hex-encoded hash
 */
export async function hashSHA256(input) {
    const encoder = new TextEncoder();
    const data = encoder.encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    
    // Convert to hex string
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return hashHex;
}

/**
 * Generate a secure PIN hash with salt
 * @param {string} pin - 6-digit PIN
 * @returns {Promise<object>} { hash: string, salt: string }
 */
export async function hashPin(pin) {
    // Generate random salt
    const saltArray = crypto.getRandomValues(new Uint8Array(16));
    const salt = Array.from(saltArray).map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Hash PIN with salt
    const combined = pin + salt;
    const hash = await hashSHA256(combined);
    
    return { hash, salt };
}

/**
 * Verify PIN against stored hash
 * @param {string} pin - PIN to verify
 * @param {string} storedHash - Stored hash
 * @param {string} salt - Salt used for hashing
 * @returns {Promise<boolean>} True if PIN matches
 */
export async function verifyPin(pin, storedHash, salt) {
    const combined = pin + salt;
    const hash = await hashSHA256(combined);
    
    // Constant-time comparison to prevent timing attacks
    return constantTimeCompare(hash, storedHash);
}

/**
 * Generate a secure password hash with salt
 * @param {string} password - Password to hash
 * @returns {Promise<object>} { hash: string, salt: string }
 */
export async function hashPassword(password) {
    // Generate random salt
    const saltArray = crypto.getRandomValues(new Uint8Array(32));
    const salt = Array.from(saltArray).map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Hash password with salt using PBKDF2 for better security
    const encoder = new TextEncoder();
    const data = encoder.encode(password + salt);
    
    const keyBuffer = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
    );
    
    const derivedBits = await crypto.subtle.deriveBits(
        {
            name: 'PBKDF2',
            hash: 'SHA-256',
            salt: encoder.encode(salt),
            iterations: 100000
        },
        keyBuffer,
        256
    );
    
    const hashArray = Array.from(new Uint8Array(derivedBits));
    const hash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    return { hash, salt };
}

/**
 * Verify password against stored hash
 * @param {string} password - Password to verify
 * @param {string} storedHash - Stored hash
 * @param {string} salt - Salt used for hashing
 * @returns {Promise<boolean>} True if password matches
 */
export async function verifyPassword(password, storedHash, salt) {
    const encoder = new TextEncoder();
    
    const keyBuffer = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
    );
    
    const derivedBits = await crypto.subtle.deriveBits(
        {
            name: 'PBKDF2',
            hash: 'SHA-256',
            salt: encoder.encode(salt),
            iterations: 100000
        },
        keyBuffer,
        256
    );
    
    const hashArray = Array.from(new Uint8Array(derivedBits));
    const hash = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    
    // Constant-time comparison to prevent timing attacks
    return constantTimeCompare(hash, storedHash);
}

/**
 * Constant-time string comparison to prevent timing attacks
 * @param {string} a - First string
 * @param {string} b - Second string
 * @returns {boolean} True if strings match
 */
function constantTimeCompare(a, b) {
    if (a.length !== b.length) return false;
    
    let result = 0;
    for (let i = 0; i < a.length; i++) {
        result |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    
    return result === 0;
}

/**
 * Generate a random token
 * @param {number} length - Token length in bytes
 * @returns {string} Hex-encoded random token
 */
export function generateRandomToken(length = 32) {
    const array = crypto.getRandomValues(new Uint8Array(length));
    return Array.from(array).map(b => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Generate a random code (numeric)
 * @param {number} length - Code length
 * @returns {string} Random numeric code
 */
export function generateRandomCode(length = 6) {
    let code = '';
    for (let i = 0; i < length; i++) {
        code += Math.floor(Math.random() * 10);
    }
    return code;
}

/**
 * Encrypt data using AES-GCM
 * @param {string} data - Data to encrypt
 * @param {string} password - Encryption password
 * @returns {Promise<object>} { encrypted: string, iv: string, salt: string }
 */
export async function encryptData(data, password) {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    
    // Generate random salt and IV
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    
    // Derive key from password
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
    );
    
    const keyBits = await crypto.subtle.deriveBits(
        {
            name: 'PBKDF2',
            hash: 'SHA-256',
            salt: salt,
            iterations: 100000
        },
        keyMaterial,
        256
    );
    
    const key = await crypto.subtle.importKey(
        'raw',
        keyBits,
        { name: 'AES-GCM' },
        false,
        ['encrypt']
    );
    
    // Encrypt data
    const encrypted = await crypto.subtle.encrypt(
        { name: 'AES-GCM', iv: iv },
        key,
        encoder.encode(data)
    );
    
    // Convert to hex strings
    const encryptedHex = Array.from(new Uint8Array(encrypted))
        .map(b => b.toString(16).padStart(2, '0')).join('');
    const ivHex = Array.from(iv).map(b => b.toString(16).padStart(2, '0')).join('');
    const saltHex = Array.from(salt).map(b => b.toString(16).padStart(2, '0')).join('');
    
    return { encrypted: encryptedHex, iv: ivHex, salt: saltHex };
}

/**
 * Decrypt data using AES-GCM
 * @param {string} encryptedHex - Encrypted data (hex)
 * @param {string} password - Decryption password
 * @param {string} ivHex - IV (hex)
 * @param {string} saltHex - Salt (hex)
 * @returns {Promise<string>} Decrypted data
 */
export async function decryptData(encryptedHex, password, ivHex, saltHex) {
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();
    
    // Convert hex strings back to arrays
    const encrypted = new Uint8Array(encryptedHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
    const iv = new Uint8Array(ivHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
    const salt = new Uint8Array(saltHex.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
    
    // Derive key from password
    const keyMaterial = await crypto.subtle.importKey(
        'raw',
        encoder.encode(password),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
    );
    
    const keyBits = await crypto.subtle.deriveBits(
        {
            name: 'PBKDF2',
            hash: 'SHA-256',
            salt: salt,
            iterations: 100000
        },
        keyMaterial,
        256
    );
    
    const key = await crypto.subtle.importKey(
        'raw',
        keyBits,
        { name: 'AES-GCM' },
        false,
        ['decrypt']
    );
    
    // Decrypt data
    const decrypted = await crypto.subtle.decrypt(
        { name: 'AES-GCM', iv: iv },
        key,
        encrypted
    );
    
    return decoder.decode(decrypted);
}

export default {
    hashSHA256,
    hashPin,
    verifyPin,
    hashPassword,
    verifyPassword,
    generateRandomToken,
    generateRandomCode,
    encryptData,
    decryptData
};
