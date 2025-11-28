const request = require('supertest');
const app = require('../src/app');
const { UserDB, ProductDB } = require('../src/database/memory');
const { generateTestToken } = require('./setup');

describe('Product Management API Integration Tests', () => {
    let adminToken, managerToken, userToken;
    let adminUser, managerUser, regularUser;
    let testProduct;

    beforeEach(() => {
        // Create test users
        adminUser = UserDB.create('users', {
            username: 'adminuser',
            email: 'admin@test.com',
            password: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewKyNltMW8o2fL2y', // AdminPass123!
            role: 'admin',
            firstName: 'Admin',
            lastName: 'User',
            isActive: true
        });

        managerUser = UserDB.create('users', {
            username: 'manageruser',
            email: 'manager@test.com',
            password: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewKyNltMW8o2fL2y', // ManagerPass123!
            role: 'manager',
            firstName: 'Manager',
            lastName: 'User',
            isActive: true
        });

        regularUser = UserDB.create('users', {
            username: 'regularuser',
            email: 'user@test.com',
            password: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewKyNltMW8o2fL2y', // UserPass123!
            role: 'user',
            firstName: 'Regular',
            lastName: 'User',
            isActive: true
        });

        // Generate tokens
        adminToken = generateTestToken(adminUser.id);
        managerToken = generateTestToken(managerUser.id);
        userToken = generateTestToken(regularUser.id);

        // Create test product
        testProduct = ProductDB.create('products', {
            name: 'Test Product',
            description: 'A test product for API testing',
            price: 99.99,
            category: 'Electronics',
            sku: 'TEST-PROD-001',
            quantity: 50,
            minStockLevel: 10,
            maxStockLevel: 100,
            isActive: true,
            createdBy: adminUser.id
        });
    });

    describe('Health Check', () => {
        test('GET /health should return API health status', async () => {
            const response = await request(app)
                .get('/health')
                .expect(200);

            expect(response.body.status).toBe('success');
            expect(response.body.message).toBe('API is healthy');
            expect(response.body.environment).toBe('test');
        });
    });

    describe('Authentication', () => {
        test('POST /api/v1/users/register should register new user', async () => {
            const userData = {
                username: 'newuser',
                email: 'newuser@test.com',
                password: 'NewUser123!',
                firstName: 'New',
                lastName: 'User'
            };

            const response = await request(app)
                .post('/api/v1/users/register')
                .send(userData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('User registered successfully');
            expect(response.body.data).toHaveProperty('user');
            expect(response.body.data).toHaveProperty('token');
            expect(response.body.data.user).toHaveValidUserStructure();
        });

        test('POST /api/v1/users/login should login user with valid credentials', async () => {
            const loginData = {
                username: 'adminuser',
                password: 'AdminPass123!'
            };

            const response = await request(app)
                .post('/api/v1/users/login')
                .send(loginData)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('Login successful');
            expect(response.body.data).toHaveProperty('user');
            expect(response.body.data).toHaveProperty('token');
        });

        test('POST /api/v1/users/login should fail with invalid credentials', async () => {
            const loginData = {
                username: 'adminuser',
                password: 'WrongPassword!'
            };

            const response = await request(app)
                .post('/api/v1/users/login')
                .send(loginData)
                .expect(401);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('Invalid credentials');
        });
    });

    describe('User Profile Management', () => {
        test('GET /api/v1/users/profile should return user profile with valid token', async () => {
            const response = await request(app)
                .get('/api/v1/users/profile')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveValidUserStructure();
            expect(response.body.data.username).toBe('regularuser');
        });

        test('GET /api/v1/users/profile should fail without token', async () => {
            const response = await request(app)
                .get('/api/v1/users/profile')
                .expect(401);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toBe('No token provided, access denied');
        });

        test('PUT /api/v1/users/profile should update user profile', async () => {
            const updateData = {
                firstName: 'Updated',
                lastName: 'Name'
            };

            const response = await request(app)
                .put('/api/v1/users/profile')
                .set('Authorization', `Bearer ${userToken}`)
                .send(updateData)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('Profile updated successfully');
            expect(response.body.data.firstName).toBe('Updated');
            expect(response.body.data.lastName).toBe('Name');
        });
    });

    describe('User Management (Admin Only)', () => {
        test('GET /api/v1/users should return all users for admin', async () => {
            const response = await request(app)
                .get('/api/v1/users')
                .set('Authorization', `Bearer ${adminToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveValidUserStructure();
            expect(response.body.pagination).toHavePaginationStructure();
        });

        test('GET /api/v1/users should fail for non-admin user', async () => {
            const response = await request(app)
                .get('/api/v1/users')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(403);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('Access denied');
        });

        test('GET /api/v1/users/:id should return specific user for admin', async () => {
            const response = await request(app)
                .get(`/api/v1/users/${regularUser.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveValidUserStructure();
            expect(response.body.data.id).toBe(regularUser.id);
        });

        test('PUT /api/v1/users/:id should update user for admin', async () => {
            const updateData = {
                firstName: 'Updated',
                role: 'manager'
            };

            const response = await request(app)
                .put(`/api/v1/users/${regularUser.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .send(updateData)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.firstName).toBe('Updated');
            expect(response.body.data.role).toBe('manager');
        });

        test('DELETE /api/v1/users/:id should delete user for admin', async () => {
            const response = await request(app)
                .delete(`/api/v1/users/${regularUser.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('User deleted successfully');

            // Verify user is deleted
            const deletedUser = UserDB.findById('users', regularUser.id);
            expect(deletedUser).toBeNull();
        });
    });

    describe('Product Management', () => {
        test('GET /api/v1/products should return all products with pagination', async () => {
            const response = await request(app)
                .get('/api/v1/products')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.pagination).toHavePaginationStructure();
            expect(response.body.data).toBeInstanceOf(Array);
        });

        test('GET /api/v1/products/:id should return specific product', async () => {
            const response = await request(app)
                .get(`/api/v1/products/${testProduct.id}`)
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveValidProductStructure();
            expect(response.body.data.id).toBe(testProduct.id);
        });

        test('POST /api/v1/products should create new product (Manager/Admin)', async () => {
            const productData = {
                name: 'New Product',
                description: 'A new product for testing',
                price: 199.99,
                category: 'Books',
                sku: 'NEW-PROD-001',
                quantity: 25
            };

            const response = await request(app)
                .post('/api/v1/products')
                .set('Authorization', `Bearer ${managerToken}`)
                .send(productData)
                .expect(201);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('Product created successfully');
            expect(response.body.data).toHaveValidProductStructure();
            expect(response.body.data.name).toBe('New Product');
        });

        test('POST /api/v1/products should fail for regular user', async () => {
            const productData = {
                name: 'New Product',
                description: 'A new product for testing',
                price: 199.99,
                category: 'Books',
                sku: 'NEW-PROD-002',
                quantity: 25
            };

            const response = await request(app)
                .post('/api/v1/products')
                .set('Authorization', `Bearer ${userToken}`)
                .send(productData)
                .expect(403);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('Access denied');
        });

        test('PUT /api/v1/products/:id should update product (Manager/Admin)', async () => {
            const updateData = {
                name: 'Updated Product',
                price: 149.99,
                quantity: 75
            };

            const response = await request(app)
                .put(`/api/v1/products/${testProduct.id}`)
                .set('Authorization', `Bearer ${managerToken}`)
                .send(updateData)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.name).toBe('Updated Product');
            expect(response.body.data.price).toBe(149.99);
            expect(response.body.data.quantity).toBe(75);
        });

        test('PATCH /api/v1/products/:id/stock should update product stock', async () => {
            const stockUpdate = {
                quantity: 25,
                operation: 'subtract'
            };

            const response = await request(app)
                .patch(`/api/v1/products/${testProduct.id}/stock`)
                .set('Authorization', `Bearer ${managerToken}`)
                .send(stockUpdate)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.product.quantity).toBe(25); // 50 - 25
        });

        test('GET /api/v1/products/low-stock should return low stock products', async () => {
            // Create low stock product
            ProductDB.create('products', {
                name: 'Low Stock Product',
                description: 'Product with low stock',
                price: 49.99,
                category: 'Electronics',
                sku: 'LOW-STOCK-001',
                quantity: 5,
                minStockLevel: 10,
                maxStockLevel: 50,
                isActive: true,
                createdBy: adminUser.id
            });

            const response = await request(app)
                .get('/api/v1/products/low-stock?threshold=10')
                .set('Authorization', `Bearer ${adminToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data).toBeInstanceOf(Array);
            expect(response.body.count).toBeGreaterThan(0);
        });

        test('GET /api/v1/products/stats should return product statistics (Manager/Admin)', async () => {
            const response = await request(app)
                .get('/api/v1/products/stats')
                .set('Authorization', `Bearer ${managerToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveProperty('totalProducts');
            expect(response.body.data).toHaveProperty('activeProducts');
            expect(response.body.data).toHaveProperty('totalValue');
            expect(response.body.data).toHaveProperty('categoryBreakdown');
        });

        test('DELETE /api/v1/products/:id should delete product (Admin only)', async () => {
            const response = await request(app)
                .delete(`/api/v1/products/${testProduct.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.message).toBe('Product deleted successfully');

            // Verify product is deleted
            const deletedProduct = ProductDB.findById('products', testProduct.id);
            expect(deletedProduct).toBeNull();
        });
    });

    describe('Pagination and Filtering', () => {
        beforeEach(() => {
            // Create multiple test products
            for (let i = 1; i <= 15; i++) {
                ProductDB.create('products', {
                    name: `Product ${i}`,
                    description: `Description for product ${i}`,
                    price: 100 + i,
                    category: i % 2 === 0 ? 'Electronics' : 'Books',
                    sku: `PROD-${i.toString().padStart(3, '0')}`,
                    quantity: 10 + i,
                    minStockLevel: 5,
                    maxStockLevel: 100,
                    isActive: true,
                    createdBy: adminUser.id
                });
            }
        });

        test('GET /api/v1/products should support pagination', async () => {
            const response = await request(app)
                .get('/api/v1/products?page=2&limit=5')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data).toHaveLength(5);
            expect(response.body.pagination.currentPage).toBe(2);
            expect(response.body.pagination.itemsPerPage).toBe(5);
            expect(response.body.pagination.totalItems).toBeGreaterThan(5);
        });

        test('GET /api/v1/products should support filtering by category', async () => {
            const response = await request(app)
                .get('/api/v1/products?category=Electronics')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            response.body.data.forEach(product => {
                expect(product.category).toBe('Electronics');
            });
        });

        test('GET /api/v1/products should support search functionality', async () => {
            const response = await request(app)
                .get('/api/v1/products?search=Product 1')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            expect(response.body.data.length).toBeGreaterThan(0);
        });

        test('GET /api/v1/products should support sorting', async () => {
            const response = await request(app)
                .get('/api/v1/products?sortBy=name&sortOrder=asc')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(response.body.success).toBe(true);
            const names = response.body.data.map(p => p.name);
            const sortedNames = [...names].sort();
            expect(names).toEqual(sortedNames);
        });
    });

    describe('Error Handling', () => {
        test('should return 404 for non-existent endpoints', async () => {
            const response = await request(app)
                .get('/api/v1/nonexistent')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(404);

            expect(response.body.success).toBe(false);
            expect(response.body.error.message).toContain('Not Found');
        });

        test('should return 400 for invalid request data', async () => {
            const invalidUserData = {
                username: 'ab', // Too short
                email: 'invalid-email', // Invalid email
                password: '123' // Too short
            };

            const response = await request(app)
                .post('/api/v1/users/register')
                .send(invalidUserData)
                .expect(400);

            expect(response.body.success).toBe(false);
            expect(response.body.errors).toBeInstanceOf(Array);
        });

        test('should return 409 for duplicate username/email', async () => {
            const duplicateData = {
                username: 'adminuser', // Already exists
                email: 'admin@test.com', // Already exists
                password: 'NewPassword123!',
                firstName: 'Duplicate',
                lastName: 'User'
            };

            const response = await request(app)
                .post('/api/v1/users/register')
                .send(duplicateData)
                .expect(409);

            expect(response.body.success).toBe(false);
            expect(response.body.message).toContain('already exists');
        });
    });

    describe('Role-Based Access Control', () => {
        test('should allow admin to access all endpoints', async () => {
            // Test admin access to user management
            const usersResponse = await request(app)
                .get('/api/v1/users')
                .set('Authorization', `Bearer ${adminToken}`)
                .expect(200);

            expect(usersResponse.body.success).toBe(true);

            // Test admin access to product deletion
            const deleteResponse = await request(app)
                .delete(`/api/v1/products/${testProduct.id}`)
                .set('Authorization', `Bearer ${adminToken}`)
                .expect(200);

            expect(deleteResponse.body.success).toBe(true);
        });

        test('should allow manager to access product management but not user management', async () => {
            // Test manager access to product management
            const productResponse = await request(app)
                .post('/api/v1/products')
                .set('Authorization', `Bearer ${managerToken}`)
                .send({
                    name: 'Manager Created Product',
                    description: 'Created by manager',
                    price: 299.99,
                    category: 'Software',
                    sku: 'MGR-PROD-001',
                    quantity: 100
                })
                .expect(201);

            expect(productResponse.body.success).toBe(true);

            // Test manager access denial to user management
            const usersResponse = await request(app)
                .get('/api/v1/users')
                .set('Authorization', `Bearer ${managerToken}`)
                .expect(403);

            expect(usersResponse.body.success).toBe(false);
        });

        test('should restrict regular user to read-only access', async () => {
            // Test regular user can read products
            const productsResponse = await request(app)
                .get('/api/v1/products')
                .set('Authorization', `Bearer ${userToken}`)
                .expect(200);

            expect(productsResponse.body.success).toBe(true);

            // Test regular user cannot create products
            const createResponse = await request(app)
                .post('/api/v1/products')
                .set('Authorization', `Bearer ${userToken}`)
                .send({
                    name: 'User Created Product',
                    description: 'Created by user',
                    price: 99.99,
                    category: 'Misc',
                    sku: 'USER-PROD-001',
                    quantity: 10
                })
                .expect(403);

            expect(createResponse.body.success).toBe(false);
        });
    });
});