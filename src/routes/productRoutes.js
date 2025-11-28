const express = require('express');
const { body } = require('express-validator');
const {
    getAllProducts,
    getProductById,
    createProduct,
    updateProduct,
    deleteProduct,
    deactivateProduct,
    reactivateProduct,
    updateStock,
    getLowStockProducts,
    getProductsByCategory,
    getProductStats
} = require('../controllers/productController');

const { auth } = require('../middleware/auth');
const { requireAdmin, requireManagerOrAdmin } = require('../middleware/role');
const { asyncHandler } = require('../middleware/errorHandler');

const router = express.Router();

// Validation rules
const productCreateValidation = [
    body('name')
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Product name is required and must be less than 100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Description must be less than 500 characters'),
    body('price')
        .isFloat({ min: 0 })
        .withMessage('Price must be a positive number'),
    body('category')
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('Category is required and must be less than 50 characters'),
    body('sku')
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('SKU is required and must be less than 50 characters')
        .matches(/^[A-Z0-9_-]+$/)
        .withMessage('SKU can only contain uppercase letters, numbers, underscores, and hyphens'),
    body('quantity')
        .isInt({ min: 0 })
        .withMessage('Quantity must be a non-negative integer'),
    body('minStockLevel')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Minimum stock level must be a non-negative integer'),
    body('maxStockLevel')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Maximum stock level must be a positive integer')
        .custom((value, { req }) => {
            if (value && req.body.quantity && value < req.body.quantity) {
                throw new Error('Maximum stock level cannot be less than current quantity');
            }
            return true;
        })
];

const productUpdateValidation = [
    body('name')
        .optional()
        .trim()
        .isLength({ min: 1, max: 100 })
        .withMessage('Product name must be less than 100 characters'),
    body('description')
        .optional()
        .trim()
        .isLength({ max: 500 })
        .withMessage('Description must be less than 500 characters'),
    body('price')
        .optional()
        .isFloat({ min: 0 })
        .withMessage('Price must be a positive number'),
    body('category')
        .optional()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('Category must be less than 50 characters'),
    body('sku')
        .optional()
        .trim()
        .isLength({ min: 1, max: 50 })
        .withMessage('SKU must be less than 50 characters')
        .matches(/^[A-Z0-9_-]+$/)
        .withMessage('SKU can only contain uppercase letters, numbers, underscores, and hyphens'),
    body('quantity')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Quantity must be a non-negative integer'),
    body('minStockLevel')
        .optional()
        .isInt({ min: 0 })
        .withMessage('Minimum stock level must be a non-negative integer'),
    body('maxStockLevel')
        .optional()
        .isInt({ min: 1 })
        .withMessage('Maximum stock level must be a positive integer'),
    body('isActive')
        .optional()
        .isBoolean()
        .withMessage('isActive must be a boolean value')
];

const stockUpdateValidation = [
    body('quantity')
        .isInt({ min: 0 })
        .withMessage('Quantity must be a non-negative integer'),
    body('operation')
        .isIn(['add', 'subtract', 'set'])
        .withMessage('Operation must be one of: add, subtract, set')
];

// Public and authenticated routes (with optional auth for viewing products)
/**
 * @route   GET /api/v1/products
 * @desc    Get all products with pagination and filtering
 * @access  Private
 */
router.get('/', auth, asyncHandler(getAllProducts));

/**
 * @route   GET /api/v1/products/low-stock
 * @desc    Get low stock products
 * @access  Private (Manager/Admin)
 */
router.get('/low-stock', auth, requireManagerOrAdmin, asyncHandler(getLowStockProducts));

/**
 * @route   GET /api/v1/products/stats
 * @desc    Get product statistics
 * @access  Private (Manager/Admin)
 */
router.get('/stats', auth, requireManagerOrAdmin, asyncHandler(getProductStats));

/**
 * @route   GET /api/v1/products/category/:category
 * @desc    Get products by category
 * @access  Private
 */
router.get('/category/:category', auth, asyncHandler(getProductsByCategory));

/**
 * @route   GET /api/v1/products/:id
 * @desc    Get product by ID
 * @access  Private
 */
router.get('/:id', auth, asyncHandler(getProductById));

// Manager/Admin only routes
/**
 * @route   POST /api/v1/products
 * @desc    Create new product
 * @access  Private (Manager/Admin)
 */
router.post('/', auth, requireManagerOrAdmin, productCreateValidation, asyncHandler(createProduct));

/**
 * @route   PUT /api/v1/products/:id
 * @desc    Update product
 * @access  Private (Manager/Admin)
 */
router.put('/:id', auth, requireManagerOrAdmin, productUpdateValidation, asyncHandler(updateProduct));

/**
 * @route   PATCH /api/v1/products/:id/deactivate
 * @desc    Deactivate product
 * @access  Private (Manager/Admin)
 */
router.patch('/:id/deactivate', auth, requireManagerOrAdmin, asyncHandler(deactivateProduct));

/**
 * @route   PATCH /api/v1/products/:id/reactivate
 * @desc    Reactivate product
 * @access  Private (Manager/Admin)
 */
router.patch('/:id/reactivate', auth, requireManagerOrAdmin, asyncHandler(reactivateProduct));

/**
 * @route   PATCH /api/v1/products/:id/stock
 * @desc    Update product stock
 * @access  Private (Manager/Admin)
 */
router.patch('/:id/stock', auth, requireManagerOrAdmin, stockUpdateValidation, asyncHandler(updateStock));

// Admin only routes
/**
 * @route   DELETE /api/v1/products/:id
 * @desc    Delete product
 * @access  Private (Admin only)
 */
router.delete('/:id', auth, requireAdmin, asyncHandler(deleteProduct));

module.exports = router;