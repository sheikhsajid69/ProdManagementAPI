const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { UserDB } = require('../database/memory');
const { JWT_SECRET, JWT_EXPIRES_IN, BCRYPT_ROUNDS, USER_ROLES } = require('../config/config');
const { asyncHandler } = require('../middleware/errorHandler');

// Generate JWT token
const generateToken = (userId) => {
    return jwt.sign({ userId }, JWT_SECRET, {
        expiresIn: JWT_EXPIRES_IN
    });
};

// Get pagination parameters
const getPaginationParams = (req) => {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const sortBy = req.query.sortBy || 'createdAt';
    const sortOrder = req.query.sortOrder || 'desc';
    
    return {
        page: Math.max(1, page),
        limit: Math.min(Math.max(1, limit), 100), // Max 100 items per page
        sortBy,
        sortOrder
    };
};

// Get filter parameters
const getFilterParams = (req) => {
    const filter = {};
    
    if (req.query.role) {
        filter.role = req.query.role;
    }
    
    if (req.query.isActive !== undefined) {
        filter.isActive = req.query.isActive === 'true';
    }
    
    return filter;
};

// @desc    Register new user
// @route   POST /api/v1/users/register
// @access  Public
const register = asyncHandler(async (req, res) => {
    // Validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array()
        });
    }
    
    const { username, email, password, firstName, lastName, role } = req.body;
    
    // Check if user already exists
    const existingUser = UserDB.findByUsername(username) || UserDB.findByEmail(email);
    if (existingUser) {
        return res.status(409).json({
            success: false,
            message: 'User with this username or email already exists'
        });
    }
    
    // Hash password
    const hashedPassword = await bcrypt.hash(password, BCRYPT_ROUNDS);
    
    // Create user
    const userData = {
        username,
        email,
        password: hashedPassword,
        firstName,
        lastName,
        role: role || USER_ROLES.USER,
        isActive: true
    };
    
    const user = UserDB.create('users', userData);
    
    // Generate token
    const token = generateToken(user.id);
    
    // Remove password from response
    const { password: _, ...userResponse } = user;
    
    res.status(201).json({
        success: true,
        message: 'User registered successfully',
        data: {
            user: userResponse,
            token
        }
    });
});

// @desc    Login user
// @route   POST /api/v1/users/login
// @access  Public
const login = asyncHandler(async (req, res) => {
    // Validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array()
        });
    }
    
    const { username, password } = req.body;
    
    // Find user by username
    const user = UserDB.findByUsername(username);
    if (!user) {
        return res.status(401).json({
            success: false,
            message: 'Invalid credentials'
        });
    }
    
    // Check if user is active
    if (!user.isActive) {
        return res.status(401).json({
            success: false,
            message: 'Account is deactivated'
        });
    }
    
    // Verify password
    const isValidPassword = await bcrypt.compare(password, user.password);
    if (!isValidPassword) {
        return res.status(401).json({
            success: false,
            message: 'Invalid credentials'
        });
    }
    
    // Generate token
    const token = generateToken(user.id);
    
    // Remove password from response
    const { password: _, ...userResponse } = user;
    
    res.json({
        success: true,
        message: 'Login successful',
        data: {
            user: userResponse,
            token
        }
    });
});

// @desc    Get current user profile
// @route   GET /api/v1/users/profile
// @access  Private
const getProfile = asyncHandler(async (req, res) => {
    const user = UserDB.findById('users', req.user.id);
    
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    // Remove password from response
    const { password, ...userResponse } = user;
    
    res.json({
        success: true,
        message: 'Profile retrieved successfully',
        data: userResponse
    });
});

// @desc    Update current user profile
// @route   PUT /api/v1/users/profile
// @access  Private
const updateProfile = asyncHandler(async (req, res) => {
    const { firstName, lastName, email } = req.body;
    
    const user = UserDB.findById('users', req.user.id);
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    // Check if email is already taken by another user
    if (email && email !== user.email) {
        const existingUser = UserDB.findByEmail(email);
        if (existingUser && existingUser.id !== user.id) {
            return res.status(409).json({
                success: false,
                message: 'Email is already taken'
            });
        }
    }
    
    // Update user
    const updateData = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (email) updateData.email = email;
    
    const updatedUser = UserDB.update('users', req.user.id, updateData);
    
    // Remove password from response
    const { password, ...userResponse } = updatedUser;
    
    res.json({
        success: true,
        message: 'Profile updated successfully',
        data: userResponse
    });
});

// @desc    Change password
// @route   PUT /api/v1/users/change-password
// @access  Private
const changePassword = asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    
    if (!currentPassword || !newPassword) {
        return res.status(400).json({
            success: false,
            message: 'Current password and new password are required'
        });
    }
    
    const user = UserDB.findById('users', req.user.id);
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    // Verify current password
    const isValidPassword = await bcrypt.compare(currentPassword, user.password);
    if (!isValidPassword) {
        return res.status(401).json({
            success: false,
            message: 'Current password is incorrect'
        });
    }
    
    // Hash new password
    const hashedPassword = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
    
    // Update password
    UserDB.update('users', req.user.id, { password: hashedPassword });
    
    res.json({
        success: true,
        message: 'Password changed successfully'
    });
});

// @desc    Get all users with pagination and filtering
// @route   GET /api/v1/users
// @access  Private (Admin only)
const getAllUsers = asyncHandler(async (req, res) => {
    const paginationParams = getPaginationParams(req);
    const filterParams = getFilterParams(req);
    
    // Add search functionality
    let searchOptions = {};
    if (req.query.search) {
        searchOptions.search = req.query.search;
        searchOptions.searchFields = ['username', 'email', 'firstName', 'lastName'];
    }
    
    const result = UserDB.findAll('users', {
        ...paginationParams,
        filter: filterParams,
        ...searchOptions
    });
    
    res.json({
        success: true,
        message: 'Users retrieved successfully',
        ...result
    });
});

// @desc    Get user by ID
// @route   GET /api/v1/users/:id
// @access  Private (Admin or own profile)
const getUserById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const user = UserDB.findById('users', id);
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    // Remove password from response
    const { password, ...userResponse } = user;
    
    res.json({
        success: true,
        message: 'User retrieved successfully',
        data: userResponse
    });
});

// @desc    Update user by ID
// @route   PUT /api/v1/users/:id
// @access  Private (Admin or own profile)
const updateUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { firstName, lastName, email, role, isActive } = req.body;
    
    const user = UserDB.findById('users', id);
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    // Check if email is already taken by another user
    if (email && email !== user.email) {
        const existingUser = UserDB.findByEmail(email);
        if (existingUser && existingUser.id !== id) {
            return res.status(409).json({
                success: false,
                message: 'Email is already taken'
            });
        }
    }
    
    // Prepare update data
    const updateData = {};
    if (firstName) updateData.firstName = firstName;
    if (lastName) updateData.lastName = lastName;
    if (email) updateData.email = email;
    if (role) updateData.role = role;
    if (isActive !== undefined) updateData.isActive = isActive;
    
    const updatedUser = UserDB.update('users', id, updateData);
    
    // Remove password from response
    const { password, ...userResponse } = updatedUser;
    
    res.json({
        success: true,
        message: 'User updated successfully',
        data: userResponse
    });
});

// @desc    Delete user
// @route   DELETE /api/v1/users/:id
// @access  Private (Admin only)
const deleteUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const user = UserDB.findById('users', id);
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    // Prevent self-deletion
    if (id === req.user.id) {
        return res.status(400).json({
            success: false,
            message: 'Cannot delete your own account'
        });
    }
    
    const deleted = UserDB.delete('users', id);
    
    if (deleted) {
        res.json({
            success: true,
            message: 'User deleted successfully'
        });
    } else {
        res.status(500).json({
            success: false,
            message: 'Failed to delete user'
        });
    }
});

// @desc    Deactivate user
// @route   PATCH /api/v1/users/:id/deactivate
// @access  Private (Admin only)
const deactivateUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const user = UserDB.findById('users', id);
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    // Prevent self-deactivation
    if (id === req.user.id) {
        return res.status(400).json({
            success: false,
            message: 'Cannot deactivate your own account'
        });
    }
    
    const updatedUser = UserDB.update('users', id, { isActive: false });
    
    // Remove password from response
    const { password, ...userResponse } = updatedUser;
    
    res.json({
        success: true,
        message: 'User deactivated successfully',
        data: userResponse
    });
});

// @desc    Reactivate user
// @route   PATCH /api/v1/users/:id/reactivate
// @access  Private (Admin only)
const reactivateUser = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const user = UserDB.findById('users', id);
    if (!user) {
        return res.status(404).json({
            success: false,
            message: 'User not found'
        });
    }
    
    const updatedUser = UserDB.update('users', id, { isActive: true });
    
    // Remove password from response
    const { password, ...userResponse } = updatedUser;
    
    res.json({
        success: true,
        message: 'User reactivated successfully',
        data: userResponse
    });
});

module.exports = {
    register,
    login,
    getProfile,
    updateProfile,
    changePassword,
    getAllUsers,
    getUserById,
    updateUser,
    deleteUser,
    deactivateUser,
    reactivateUser
};