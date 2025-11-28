const { body, validationResult } = require('express-validator');
const { ProductDB } = require('../database/memory');
const { asyncHandler } = require('../middleware/errorHandler');
const { requireAdmin, requireManagerOrAdmin } = require('../middleware/role');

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
    
    if (req.query.category) {
        filter.category = req.query.category;
    }
    
    if (req.query.isActive !== undefined) {
        filter.isActive = req.query.isActive === 'true';
    }
    
    if (req.query.minPrice) {
        filter.price = { ...filter.price, $gte: parseFloat(req.query.minPrice) };
    }
    
    if (req.query.maxPrice) {
        filter.price = { ...filter.price, $lte: parseFloat(req.query.maxPrice) };
    }
    
    if (req.query.lowStock === 'true') {
        filter.quantity = { $lte: req.query.minStockLevel || 10 };
    }
    
    return filter;
};

// @desc    Get all products with pagination and filtering
// @route   GET /api/v1/products
// @access  Private
const getAllProducts = asyncHandler(async (req, res) => {
    const paginationParams = getPaginationParams(req);
    const filterParams = getFilterParams(req);
    
    // Add search functionality
    let searchOptions = {};
    if (req.query.search) {
        searchOptions.search = req.query.search;
        searchOptions.searchFields = ['name', 'description', 'sku', 'category'];
    }
    
    const result = ProductDB.findAll('products', {
        ...paginationParams,
        filter: filterParams,
        ...searchOptions
    });
    
    res.json({
        success: true,
        message: 'Products retrieved successfully',
        ...result
    });
});

// @desc    Get product by ID
// @route   GET /api/v1/products/:id
// @access  Private
const getProductById = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const product = ProductDB.findById('products', id);
    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Product not found'
        });
    }
    
    res.json({
        success: true,
        message: 'Product retrieved successfully',
        data: product
    });
});

// @desc    Create new product
// @route   POST /api/v1/products
// @access  Private (Manager/Admin)
const createProduct = asyncHandler(async (req, res) => {
    // Validation
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            errors: errors.array()
        });
    }
    
    const { name, description, price, category, sku, quantity, minStockLevel, maxStockLevel } = req.body;
    
    // Check if SKU already exists
    const existingProduct = ProductDB.findBySKU(sku);
    if (existingProduct) {
        return res.status(409).json({
            success: false,
            message: 'Product with this SKU already exists'
        });
    }
    
    // Create product
    const productData = {
        name,
        description,
        price: parseFloat(price),
        category,
        sku,
        quantity: parseInt(quantity),
        minStockLevel: parseInt(minStockLevel) || 10,
        maxStockLevel: parseInt(maxStockLevel) || 100,
        isActive: true,
        createdBy: req.user.id
    };
    
    const product = ProductDB.create('products', productData);
    
    res.status(201).json({
        success: true,
        message: 'Product created successfully',
        data: product
    });
});

// @desc    Update product
// @route   PUT /api/v1/products/:id
// @access  Private (Manager/Admin)
const updateProduct = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { name, description, price, category, sku, quantity, minStockLevel, maxStockLevel, isActive } = req.body;
    
    const product = ProductDB.findById('products', id);
    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Product not found'
        });
    }
    
    // Check if SKU is already taken by another product
    if (sku && sku !== product.sku) {
        const existingProduct = ProductDB.findBySKU(sku);
        if (existingProduct && existingProduct.id !== id) {
            return res.status(409).json({
                success: false,
                message: 'Product with this SKU already exists'
            });
        }
    }
    
    // Prepare update data
    const updateData = {};
    if (name) updateData.name = name;
    if (description) updateData.description = description;
    if (price) updateData.price = parseFloat(price);
    if (category) updateData.category = category;
    if (sku) updateData.sku = sku;
    if (quantity !== undefined) updateData.quantity = parseInt(quantity);
    if (minStockLevel !== undefined) updateData.minStockLevel = parseInt(minStockLevel);
    if (maxStockLevel !== undefined) updateData.maxStockLevel = parseInt(maxStockLevel);
    if (isActive !== undefined) updateData.isActive = isActive;
    
    const updatedProduct = ProductDB.update('products', id, updateData);
    
    res.json({
        success: true,
        message: 'Product updated successfully',
        data: updatedProduct
    });
});

// @desc    Delete product
// @route   DELETE /api/v1/products/:id
// @access  Private (Admin only)
const deleteProduct = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const product = ProductDB.findById('products', id);
    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Product not found'
        });
    }
    
    const deleted = ProductDB.delete('products', id);
    
    if (deleted) {
        res.json({
            success: true,
            message: 'Product deleted successfully'
        });
    } else {
        res.status(500).json({
            success: false,
            message: 'Failed to delete product'
        });
    }
});

// @desc    Deactivate product
// @route   PATCH /api/v1/products/:id/deactivate
// @access  Private (Manager/Admin)
const deactivateProduct = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const product = ProductDB.findById('products', id);
    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Product not found'
        });
    }
    
    const updatedProduct = ProductDB.update('products', id, { isActive: false });
    
    res.json({
        success: true,
        message: 'Product deactivated successfully',
        data: updatedProduct
    });
});

// @desc    Reactivate product
// @route   PATCH /api/v1/products/:id/reactivate
// @access  Private (Manager/Admin)
const reactivateProduct = asyncHandler(async (req, res) => {
    const { id } = req.params;
    
    const product = ProductDB.findById('products', id);
    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Product not found'
        });
    }
    
    const updatedProduct = ProductDB.update('products', id, { isActive: true });
    
    res.json({
        success: true,
        message: 'Product reactivated successfully',
        data: updatedProduct
    });
});

// @desc    Update product stock
// @route   PATCH /api/v1/products/:id/stock
// @access  Private (Manager/Admin)
const updateStock = asyncHandler(async (req, res) => {
    const { id } = req.params;
    const { quantity, operation } = req.body; // operation: 'add', 'subtract', 'set'
    
    const product = ProductDB.findById('products', id);
    if (!product) {
        return res.status(404).json({
            success: false,
            message: 'Product not found'
        });
    }
    
    let newQuantity = product.quantity;
    
    switch (operation) {
        case 'add':
            newQuantity = product.quantity + parseInt(quantity);
            break;
        case 'subtract':
            newQuantity = Math.max(0, product.quantity - parseInt(quantity));
            break;
        case 'set':
            newQuantity = parseInt(quantity);
            break;
        default:
            return res.status(400).json({
                success: false,
                message: 'Invalid operation. Use: add, subtract, or set'
            });
    }
    
    const updatedProduct = ProductDB.update('products', id, { quantity: newQuantity });
    
    // Check if stock is below minimum level
    const stockWarning = newQuantity <= updatedProduct.minStockLevel;
    
    res.json({
        success: true,
        message: 'Stock updated successfully',
        data: {
            product: updatedProduct,
            stockWarning: stockWarning ? `Stock is below minimum level (${updatedProduct.minStockLevel})` : null
        }
    });
});

// @desc    Get low stock products
// @route   GET /api/v1/products/low-stock
// @access  Private (Manager/Admin)
const getLowStockProducts = asyncHandler(async (req, res) => {
    const { threshold } = req.query;
    const minStockLevel = parseInt(threshold) || 10;
    
    const products = ProductDB.findLowStock(minStockLevel);
    
    res.json({
        success: true,
        message: 'Low stock products retrieved successfully',
        data: products,
        count: products.length,
        threshold: minStockLevel
    });
});

// @desc    Get products by category
// @route   GET /api/v1/products/category/:category
// @access  Private
const getProductsByCategory = asyncHandler(async (req, res) => {
    const { category } = req.params;
    const paginationParams = getPaginationParams(req);
    
    const result = ProductDB.findAll('products', {
        ...paginationParams,
        filter: { category },
        search: req.query.search,
        searchFields: ['name', 'description', 'sku']
    });
    
    res.json({
        success: true,
        message: `Products in category "${category}" retrieved successfully`,
        ...result
    });
});

// @desc    Get product statistics
// @route   GET /api/v1/products/stats
// @access  Private (Manager/Admin)
const getProductStats = asyncHandler(async (req, res) => {
    const allProducts = ProductDB.getAll('products');
    
    const stats = {
        totalProducts: allProducts.length,
        activeProducts: allProducts.filter(p => p.isActive).length,
        inactiveProducts: allProducts.filter(p => !p.isActive).length,
        lowStockProducts: allProducts.filter(p => p.quantity <= p.minStockLevel).length,
        categories: [...new Set(allProducts.map(p => p.category))].length,
        totalValue: allProducts.reduce((sum, p) => sum + (p.price * p.quantity), 0),
        averagePrice: allProducts.length > 0 ? 
            allProducts.reduce((sum, p) => sum + p.price, 0) / allProducts.length : 0,
        categoryBreakdown: {}
    };
    
    // Category breakdown
    allProducts.forEach(product => {
        if (!stats.categoryBreakdown[product.category]) {
            stats.categoryBreakdown[product.category] = {
                count: 0,
                totalValue: 0,
                totalStock: 0
            };
        }
        
        stats.categoryBreakdown[product.category].count++;
        stats.categoryBreakdown[product.category].totalValue += product.price * product.quantity;
        stats.categoryBreakdown[product.category].totalStock += product.quantity;
    });
    
    res.json({
        success: true,
        message: 'Product statistics retrieved successfully',
        data: stats
    });
});

module.exports = {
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
};