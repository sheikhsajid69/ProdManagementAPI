const { beforeEach, afterEach, beforeAll, afterAll } = require('@jest/globals');
const { UserDB, ProductDB } = require('../src/database/memory');

// Global test setup
beforeAll(async () => {
    // Set test environment
    process.env.NODE_ENV = 'test';
    
    // Reset database before all tests
    await resetTestDatabase();
});

// Reset database before each test
beforeEach(async () => {
    await resetTestDatabase();
});

// Clean up after each test
afterEach(async () => {
    // Clear any mocks
    jest.clearAllMocks();
});

// Global test teardown
afterAll(async () => {
    // Clean up any remaining data
    await resetTestDatabase();
});

// Helper function to reset database
async function resetTestDatabase() {
    // Reset in-memory database
    UserDB.clear('users');
    ProductDB.clear('products');
    
    // Re-initialize with default data
    const { initializeDefaultData } = require('../src/database/memory');
    initializeDefaultData();
}

// Helper function to create test user
function createTestUser(userData = {}) {
    const defaultUserData = {
        username: `testuser_${Date.now()}`,
        email: `test${Date.now()}@example.com`,
        password: 'TestPassword123!',
        firstName: 'Test',
        lastName: 'User',
        role: 'user',
        isActive: true,
        ...userData
    };
    
    return UserDB.create('users', defaultUserData);
}

// Helper function to create test product
function createTestProduct(productData = {}) {
    const defaultProductData = {
        name: `Test Product ${Date.now()}`,
        description: 'Test product description',
        price: 99.99,
        category: 'Electronics',
        sku: `TEST-${Date.now()}`,
        quantity: 50,
        minStockLevel: 10,
        maxStockLevel: 100,
        isActive: true,
        createdBy: 'test-user-id',
        ...productData
    };
    
    return ProductDB.create('products', defaultProductData);
}

// Helper function to generate JWT token for testing
function generateTestToken(userId, secret = 'test-secret') {
    const jwt = require('jsonwebtoken');
    return jwt.sign({ userId }, secret, { expiresIn: '1h' });
}

// Mock console methods to reduce noise in tests
global.console = {
    ...console,
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn()
};

// Extend Jest matchers
expect.extend({
    toHaveValidUserStructure(received) {
        const user = received;
        const requiredFields = ['id', 'username', 'email', 'firstName', 'lastName', 'role', 'isActive', 'createdAt', 'updatedAt'];
        
        const missingFields = requiredFields.filter(field => !user.hasOwnProperty(field));
        const hasPassword = user.hasOwnProperty('password');
        
        if (missingFields.length > 0) {
            return {
                message: () => `Expected user to have all required fields. Missing: ${missingFields.join(', ')}`,
                pass: false
            };
        }
        
        if (hasPassword) {
            return {
                message: () => 'User should not contain password field in response',
                pass: false
            };
        }
        
        return {
            message: () => 'User structure is valid',
            pass: true
        };
    },
    
    toHaveValidProductStructure(received) {
        const product = received;
        const requiredFields = ['id', 'name', 'price', 'category', 'sku', 'quantity', 'isActive', 'createdAt', 'updatedAt'];
        
        const missingFields = requiredFields.filter(field => !product.hasOwnProperty(field));
        
        if (missingFields.length > 0) {
            return {
                message: () => `Expected product to have all required fields. Missing: ${missingFields.join(', ')}`,
                pass: false
            };
        }
        
        return {
            message: () => 'Product structure is valid',
            pass: true
        };
    },
    
    toHavePaginationStructure(received) {
        const pagination = received;
        const requiredFields = ['currentPage', 'totalPages', 'totalItems', 'itemsPerPage', 'hasNextPage', 'hasPreviousPage'];
        
        const missingFields = requiredFields.filter(field => !pagination.hasOwnProperty(field));
        
        if (missingFields.length > 0) {
            return {
                message: () => `Expected pagination to have all required fields. Missing: ${missingFields.join(', ')}`,
                pass: false
            };
        }
        
        return {
            message: () => 'Pagination structure is valid',
            pass: true
        };
    }
});

module.exports = {
    resetTestDatabase,
    createTestUser,
    createTestProduct,
    generateTestToken
};