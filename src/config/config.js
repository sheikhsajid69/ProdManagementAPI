module.exports = {
    PORT: process.env.PORT || 3000,
    JWT_SECRET: process.env.JWT_SECRET || 'your-secret-key-change-in-production',
    JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || '7d',
    BCRYPT_ROUNDS: parseInt(process.env.BCRYPT_ROUNDS) || 12,
    
    // Pagination defaults
    DEFAULT_PAGE_SIZE: parseInt(process.env.DEFAULT_PAGE_SIZE) || 10,
    MAX_PAGE_SIZE: parseInt(process.env.MAX_PAGE_SIZE) || 100,
    
    // API versions
    API_VERSION: process.env.API_VERSION || 'v1',
    
    // Environment
    NODE_ENV: process.env.NODE_ENV || 'development',
    
    // CORS settings
    CORS_ORIGIN: process.env.CORS_ORIGIN || '*',
    
    // User roles
    USER_ROLES: {
        ADMIN: 'admin',
        MANAGER: 'manager',
        USER: 'user'
    },
    
    // Rate limiting
    RATE_LIMIT_WINDOW_MS: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 15 * 60 * 1000, // 15 minutes
    RATE_LIMIT_MAX_REQUESTS: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100 // limit each IP to 100 requests per windowMs
};