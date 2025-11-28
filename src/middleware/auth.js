const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/config');
const { UserDB } = require('../database/memory');

const auth = async (req, res, next) => {
    try {
        const authHeader = req.header('Authorization');
        
        // Check if token exists
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                message: 'No token provided, access denied'
            });
        }
        
        // Extract token from Bearer header
        const token = authHeader.substring(7); // Remove 'Bearer ' prefix
        
        if (!token) {
            return res.status(401).json({
                success: false,
                message: 'No token provided, access denied'
            });
        }
        
        // Verify token
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // Find user by ID
        const user = UserDB.findById('users', decoded.userId);
        
        if (!user) {
            return res.status(401).json({
                success: false,
                message: 'User not found, token invalid'
            });
        }
        
        // Check if user is active
        if (!user.isActive) {
            return res.status(401).json({
                success: false,
                message: 'User account is deactivated'
            });
        }
        
        // Add user to request object (without password)
        const { password, ...userWithoutPassword } = user;
        req.user = userWithoutPassword;
        
        next();
        
    } catch (error) {
        if (error.name === 'JsonWebTokenError') {
            return res.status(401).json({
                success: false,
                message: 'Invalid token'
            });
        }
        
        if (error.name === 'TokenExpiredError') {
            return res.status(401).json({
                success: false,
                message: 'Token expired'
            });
        }
        
        console.error('Auth middleware error:', error);
        return res.status(500).json({
            success: false,
            message: 'Server error during authentication'
        });
    }
};

// Optional auth - doesn't fail if no token provided
const optionalAuth = async (req, res, next) => {
    try {
        const authHeader = req.header('Authorization');
        
        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            // No token provided, but continue without authentication
            return next();
        }
        
        // Extract and verify token
        const token = authHeader.substring(7);
        const decoded = jwt.verify(token, JWT_SECRET);
        
        // Find user
        const user = UserDB.findById('users', decoded.userId);
        
        if (user && user.isActive) {
            const { password, ...userWithoutPassword } = user;
            req.user = userWithoutPassword;
        }
        
        next();
        
    } catch (error) {
        // Token is invalid, but continue without authentication
        next();
    }
};

module.exports = {
    auth,
    optionalAuth
};