const express = require('express');
const { body } = require('express-validator');
const {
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
} = require('../controllers/userController');

const { auth, optionalAuth } = require('../middleware/auth');
const { 
    requireAdmin, 
    requireManagerOrAdmin, 
    requireOwnershipOrRole 
} = require('../middleware/role');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// Validation rules
const registerValidation = [
    body('username')
        .trim()
        .isLength({ min: 3, max: 30 })
        .withMessage('Username must be between 3 and 30 characters')
        .matches(/^[a-zA-Z0-9_]+$/)
        .withMessage('Username can only contain letters, numbers, and underscores'),
    body('email')
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('password')
        .isLength({ min: 6 })
        .withMessage('Password must be at least 6 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('Password must contain at least one lowercase letter, one uppercase letter, and one number'),
    body('firstName')
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('First name is required and must be less than 50 characters'),
    body('lastName')
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('Last name is required and must be less than 50 characters'),
    body('role')
        .optional()
        .isIn(['admin', 'manager', 'user'])
        .withMessage('Role must be one of: admin, manager, user')
];

const loginValidation = [
    body('username')
        .trim()
        .notEmpty()
        .withMessage('Username is required'),
    body('password')
        .notEmpty()
        .withMessage('Password is required')
];

const profileUpdateValidation = [
    body('firstName')
        .optional()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('First name must be between 1 and 50 characters'),
    body('lastName')
        .optional()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('Last name must be between 1 and 50 characters'),
    body('email')
        .optional()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email')
];

const passwordChangeValidation = [
    body('currentPassword')
        .notEmpty()
        .withMessage('Current password is required'),
    body('newPassword')
        .isLength({ min: 6 })
        .withMessage('New password must be at least 6 characters long')
        .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
        .withMessage('New password must contain at least one lowercase letter, one uppercase letter, and one number')
];

const userUpdateValidation = [
    body('firstName')
        .optional()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('First name must be between 1 and 50 characters'),
    body('lastName')
        .optional()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('Last name must be between 1 and 50 characters'),
    body('email')
        .optional()
        .isEmail()
        .normalizeEmail()
        .withMessage('Please provide a valid email'),
    body('role')
        .optional()
        .isIn(['admin', 'manager', 'user'])
        .withMessage('Role must be one of: admin, manager, user'),
    body('isActive')
        .optional()
        .isBoolean()
        .withMessage('isActive must be a boolean value')
];

// Public routes
/**
 * @route   POST /api/v1/users/register
 * @desc    Register new user
 * @access  Public
 */
router.post('/register', registerValidation, asyncHandler(register));

/**
 * @route   POST /api/v1/users/login
 * @desc    Login user
 * @access  Public
 */
router.post('/login', loginValidation, asyncHandler(login));

// Authenticated routes
/**
 * @route   GET /api/v1/users/profile
 * @desc    Get current user profile
 * @access  Private
 */
router.get('/profile', auth, asyncHandler(getProfile));

/**
 * @route   PUT /api/v1/users/profile
 * @desc    Update current user profile
 * @access  Private
 */
router.put('/profile', auth, profileUpdateValidation, asyncHandler(updateProfile));

/**
 * @route   PUT /api/v1/users/change-password
 * @desc    Change password
 * @access  Private
 */
router.put('/change-password', auth, passwordChangeValidation, asyncHandler(changePassword));

// Admin only routes
/**
 * @route   GET /api/v1/users
 * @desc    Get all users with pagination and filtering
 * @access  Private (Admin only)
 */
router.get('/', auth, requireAdmin, asyncHandler(getAllUsers));

/**
 * @route   GET /api/v1/users/:id
 * @desc    Get user by ID
 * @access  Private (Admin or own profile)
 */
router.get('/:id', auth, requireOwnershipOrRole('id', ['admin']), asyncHandler(getUserById));

/**
 * @route   PUT /api/v1/users/:id
 * @desc    Update user by ID
 * @access  Private (Admin or own profile)
 */
router.put('/:id', auth, requireOwnershipOrRole('id', ['admin']), userUpdateValidation, asyncHandler(updateUser));

/**
 * @route   DELETE /api/v1/users/:id
 * @desc    Delete user
 * @access  Private (Admin only)
 */
router.delete('/:id', auth, requireAdmin, asyncHandler(deleteUser));

/**
 * @route   PATCH /api/v1/users/:id/deactivate
 * @desc    Deactivate user
 * @access  Private (Admin only)
 */
router.patch('/:id/deactivate', auth, requireAdmin, asyncHandler(deactivateUser));

/**
 * @route   PATCH /api/v1/users/:id/reactivate
 * @desc    Reactivate user
 * @access  Private (Admin only)
 */
router.patch('/:id/reactivate', auth, requireAdmin, asyncHandler(reactivateUser));

module.exports = router;