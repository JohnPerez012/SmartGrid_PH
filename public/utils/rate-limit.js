/**
 * Rate Limiting Module
 * Prevents brute force attacks by limiting login and PIN attempts
 */

class RateLimiter {
    constructor(maxAttempts = 5, windowMs = 15 * 60 * 1000) {
        this.maxAttempts = maxAttempts;
        this.windowMs = windowMs; // 15 minutes default
        this.attempts = new Map();
    }

    /**
     * Check if identifier is rate limited
     * @param {string} identifier - User identifier (username, phone, or IP)
     * @returns {object} { limited: boolean, remaining: number, resetTime: number }
     */
    isLimited(identifier) {
        const now = Date.now();
        const record = this.attempts.get(identifier);

        if (!record) {
            return { limited: false, remaining: this.maxAttempts, resetTime: null };
        }

        // Check if window has expired
        if (now - record.firstAttempt > this.windowMs) {
            this.attempts.delete(identifier);
            return { limited: false, remaining: this.maxAttempts, resetTime: null };
        }

        const remaining = Math.max(0, this.maxAttempts - record.count);
        const resetTime = record.firstAttempt + this.windowMs;

        return {
            limited: record.count >= this.maxAttempts,
            remaining,
            resetTime
        };
    }

    /**
     * Record an attempt
     * @param {string} identifier - User identifier
     * @returns {object} { count: number, limited: boolean }
     */
    recordAttempt(identifier) {
        const now = Date.now();
        const record = this.attempts.get(identifier);

        if (!record) {
            this.attempts.set(identifier, {
                count: 1,
                firstAttempt: now,
                lastAttempt: now
            });
        } else {
            // Check if window has expired
            if (now - record.firstAttempt > this.windowMs) {
                this.attempts.set(identifier, {
                    count: 1,
                    firstAttempt: now,
                    lastAttempt: now
                });
            } else {
                record.count++;
                record.lastAttempt = now;
            }
        }

        const updatedRecord = this.attempts.get(identifier);
        return {
            count: updatedRecord.count,
            limited: updatedRecord.count >= this.maxAttempts
        };
    }

    /**
     * Reset attempts for identifier
     * @param {string} identifier - User identifier
     */
    reset(identifier) {
        this.attempts.delete(identifier);
    }

    /**
     * Clear all attempts
     */
    clearAll() {
        this.attempts.clear();
    }

    /**
     * Get remaining time until reset (in seconds)
     * @param {string} identifier - User identifier
     * @returns {number} Seconds until reset, or 0 if not limited
     */
    getResetTime(identifier) {
        const record = this.attempts.get(identifier);
        if (!record) return 0;

        const now = Date.now();
        const resetTime = record.firstAttempt + this.windowMs;
        const remaining = Math.max(0, Math.ceil((resetTime - now) / 1000));

        return remaining;
    }
}

// Create rate limiters for different operations
export const loginLimiter = new RateLimiter(5, 15 * 60 * 1000); // 5 attempts per 15 minutes
export const pinLimiter = new RateLimiter(3, 5 * 60 * 1000);    // 3 attempts per 5 minutes
export const passwordLimiter = new RateLimiter(3, 5 * 60 * 1000); // 3 attempts per 5 minutes

/**
 * Check if login is rate limited
 * @param {string} identifier - Username or phone
 * @returns {object} Rate limit status
 */
export function checkLoginLimit(identifier) {
    return loginLimiter.isLimited(identifier);
}

/**
 * Record login attempt
 * @param {string} identifier - Username or phone
 * @returns {object} Updated attempt count and limited status
 */
export function recordLoginAttempt(identifier) {
    return loginLimiter.recordAttempt(identifier);
}

/**
 * Reset login attempts
 * @param {string} identifier - Username or phone
 */
export function resetLoginAttempts(identifier) {
    loginLimiter.reset(identifier);
}

/**
 * Check if PIN entry is rate limited
 * @param {string} identifier - Username or phone
 * @returns {object} Rate limit status
 */
export function checkPinLimit(identifier) {
    return pinLimiter.isLimited(identifier);
}

/**
 * Record PIN attempt
 * @param {string} identifier - Username or phone
 * @returns {object} Updated attempt count and limited status
 */
export function recordPinAttempt(identifier) {
    return pinLimiter.recordAttempt(identifier);
}

/**
 * Reset PIN attempts
 * @param {string} identifier - Username or phone
 */
export function resetPinAttempts(identifier) {
    pinLimiter.reset(identifier);
}

/**
 * Check if password entry is rate limited
 * @param {string} identifier - Username or phone
 * @returns {object} Rate limit status
 */
export function checkPasswordLimit(identifier) {
    return passwordLimiter.isLimited(identifier);
}

/**
 * Record password attempt
 * @param {string} identifier - Username or phone
 * @returns {object} Updated attempt count and limited status
 */
export function recordPasswordAttempt(identifier) {
    return passwordLimiter.recordAttempt(identifier);
}

/**
 * Reset password attempts
 * @param {string} identifier - Username or phone
 */
export function resetPasswordAttempts(identifier) {
    passwordLimiter.reset(identifier);
}

/**
 * Get formatted message for rate limit
 * @param {string} operation - Operation name (login, pin, password)
 * @param {string} identifier - User identifier
 * @returns {string} Formatted message
 */
export function getRateLimitMessage(operation, identifier) {
    let limiter;
    switch (operation) {
        case 'login':
            limiter = loginLimiter;
            break;
        case 'pin':
            limiter = pinLimiter;
            break;
        case 'password':
            limiter = passwordLimiter;
            break;
        default:
            return 'Too many attempts. Please try again later.';
    }

    const resetTime = limiter.getResetTime(identifier);
    const minutes = Math.ceil(resetTime / 60);

    if (minutes > 0) {
        return `Too many attempts. Please try again in ${minutes} minute${minutes > 1 ? 's' : ''}.`;
    }

    return 'Too many attempts. Please try again later.';
}

export default {
    loginLimiter,
    pinLimiter,
    passwordLimiter,
    checkLoginLimit,
    recordLoginAttempt,
    resetLoginAttempts,
    checkPinLimit,
    recordPinAttempt,
    resetPinAttempts,
    checkPasswordLimit,
    recordPasswordAttempt,
    resetPasswordAttempts,
    getRateLimitMessage
};
