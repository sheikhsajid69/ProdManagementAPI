const bcrypt = require('bcrypt');
const userController = require('../src/controllers/userController');
const { UserDB } = require('../src/database/memory');
const { generateTestToken } = require('./setup');

// Mock dependencies
jest.mock('bcrypt');
jest.mock('jsonwebtoken');

describe('User Controller Unit Tests', () => {
    let mockReq, mockRes, mockNext;

    beforeEach(() => {
        mockReq = {
            body: {},
            params: {},
            user: {}
        };
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        mockNext = jest.fn();
        
        jest.clearAllMocks();
    });

    describe('register', () => {
        test('should register new user successfully', async () => {
            const userData = {
                username: 'newuser',
                email: 'newuser@example.com',
                password: 'NewUser123!',
                firstName: 'New',
                lastName: 'User'
            };

            mockReq.body = userData;

            // Mock bcrypt.hash
            bcrypt.hash.mockResolvedValue('hashed_password');

            await userController.register(mockReq, mockRes, mockNext);

            expect(bcrypt.hash).toHaveBeenCalledWith('NewUser123!', 12);
            expect(mockRes.status).toHaveBeenCalledWith(201);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'User registered successfully',
                data: expect.objectContaining({
                    user: expect.objectContaining({
                        username: 'newuser',
                        email: 'newuser@example.com'
                    }),
                    token: expect.any(String)
                })
            });
        });

        test('should return 409 if user already exists', async () => {
            const userData = {
                username: 'existinguser',
                email: 'existing@example.com',
                password: 'Existing123!',
                firstName: 'Existing',
                lastName: 'User'
            };

            mockReq.body = userData;

            // Create existing user
            UserDB.create('users', {
                username: 'existinguser',
                email: 'existing@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Existing',
                lastName: 'User',
                isActive: true
            });

            await userController.register(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(409);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'User with this username or email already exists'
            });
        });
    });

    describe('login', () => {
        test('should login user with valid credentials', async () => {
            const testUser = UserDB.create('users', {
                username: 'testuser',
                email: 'test@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Test',
                lastName: 'User',
                isActive: true
            });

            const loginData = {
                username: 'testuser',
                password: 'password123'
            };

            mockReq.body = loginData;

            // Mock bcrypt.compare
            bcrypt.compare.mockResolvedValue(true);

            // Mock jwt.sign
            const jwt = require('jsonwebtoken');
            jwt.sign.mockReturnValue('mock_jwt_token');

            await userController.login(mockReq, mockRes, mockNext);

            expect(bcrypt.compare).toHaveBeenCalledWith('password123', 'hashed_password');
            expect(jwt.sign).toHaveBeenCalledWith({ userId: testUser.id }, 'your-secret-key-change-in-production', {
                expiresIn: '7d'
            });
            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'Login successful',
                data: expect.objectContaining({
                    user: expect.objectContaining({
                        username: 'testuser'
                    }),
                    token: 'mock_jwt_token'
                })
            });
        });

        test('should return 401 for invalid username', async () => {
            const loginData = {
                username: 'nonexistent',
                password: 'password123'
            };

            mockReq.body = loginData;

            await userController.login(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Invalid credentials'
            });
        });

        test('should return 401 for inactive user', async () => {
            const inactiveUser = UserDB.create('users', {
                username: 'inactiveuser',
                email: 'inactive@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Inactive',
                lastName: 'User',
                isActive: false
            });

            const loginData = {
                username: 'inactiveuser',
                password: 'password123'
            };

            mockReq.body = loginData;

            await userController.login(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Account is deactivated'
            });
        });

        test('should return 401 for invalid password', async () => {
            UserDB.create('users', {
                username: 'testuser2',
                email: 'test2@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Test',
                lastName: 'User',
                isActive: true
            });

            const loginData = {
                username: 'testuser2',
                password: 'wrongpassword'
            };

            mockReq.body = loginData;

            // Mock bcrypt.compare to return false
            bcrypt.compare.mockResolvedValue(false);

            await userController.login(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Invalid credentials'
            });
        });
    });

    describe('getProfile', () => {
        test('should return user profile', async () => {
            const testUser = UserDB.create('users', {
                username: 'profiletest',
                email: 'profile@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Profile',
                lastName: 'Test',
                isActive: true
            });

            mockReq.user.id = testUser.id;

            await userController.getProfile(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'Profile retrieved successfully',
                data: expect.objectContaining({
                    username: 'profiletest',
                    email: 'profile@example.com'
                })
            });
        });

        test('should return 404 if user not found', async () => {
            mockReq.user.id = 'nonexistent-id';

            await userController.getProfile(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(404);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'User not found'
            });
        });
    });

    describe('updateProfile', () => {
        test('should update user profile', async () => {
            const testUser = UserDB.create('users', {
                username: 'updatetest',
                email: 'update@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Update',
                lastName: 'Test',
                isActive: true
            });

            mockReq.user.id = testUser.id;
            mockReq.body = {
                firstName: 'Updated',
                lastName: 'Name'
            };

            await userController.updateProfile(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'Profile updated successfully',
                data: expect.objectContaining({
                    firstName: 'Updated',
                    lastName: 'Name'
                })
            });
        });

        test('should return 404 if user not found', async () => {
            mockReq.user.id = 'nonexistent-id';
            mockReq.body = {
                firstName: 'Updated'
            };

            await userController.updateProfile(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(404);
        });
    });

    describe('changePassword', () => {
        test('should change password successfully', async () => {
            const testUser = UserDB.create('users', {
                username: 'passwordtest',
                email: 'password@example.com',
                password: 'old_hashed_password',
                role: 'user',
                firstName: 'Password',
                lastName: 'Test',
                isActive: true
            });

            mockReq.user.id = testUser.id;
            mockReq.body = {
                currentPassword: 'currentpassword',
                newPassword: 'NewPassword123!'
            };

            // Mock bcrypt.compare to return true
            bcrypt.compare.mockResolvedValue(true);
            // Mock bcrypt.hash for new password
            bcrypt.hash.mockResolvedValue('new_hashed_password');

            await userController.changePassword(mockReq, mockRes, mockNext);

            expect(bcrypt.compare).toHaveBeenCalledWith('currentpassword', 'old_hashed_password');
            expect(bcrypt.hash).toHaveBeenCalledWith('NewPassword123!', 12);
            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'Password changed successfully'
            });
        });

        test('should return 400 if required fields missing', async () => {
            mockReq.user.id = 'test-id';
            mockReq.body = {
                currentPassword: 'currentpassword'
                // Missing newPassword
            };

            await userController.changePassword(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Current password and new password are required'
            });
        });

        test('should return 401 if current password is wrong', async () => {
            const testUser = UserDB.create('users', {
                username: 'passwordtest2',
                email: 'password2@example.com',
                password: 'correct_hashed_password',
                role: 'user',
                firstName: 'Password',
                lastName: 'Test',
                isActive: true
            });

            mockReq.user.id = testUser.id;
            mockReq.body = {
                currentPassword: 'wrongpassword',
                newPassword: 'NewPassword123!'
            };

            // Mock bcrypt.compare to return false
            bcrypt.compare.mockResolvedValue(false);

            await userController.changePassword(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Current password is incorrect'
            });
        });
    });

    describe('getAllUsers', () => {
        test('should return all users with pagination', async () => {
            // Create some test users
            UserDB.create('users', {
                username: 'user1',
                email: 'user1@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'User',
                lastName: 'One',
                isActive: true
            });

            UserDB.create('users', {
                username: 'user2',
                email: 'user2@example.com',
                password: 'hashed_password',
                role: 'manager',
                firstName: 'User',
                lastName: 'Two',
                isActive: true
            });

            mockReq.user.id = 'admin-id';
            mockReq.user.role = 'admin';
            mockReq.query = {};

            await userController.getAllUsers(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'Users retrieved successfully',
                data: expect.any(Array),
                pagination: expect.objectContaining({
                    currentPage: 1,
                    totalItems: expect.any(Number),
                    itemsPerPage: 10
                })
            });
        });
    });

    describe('getUserById', () => {
        test('should return specific user', async () => {
            const testUser = UserDB.create('users', {
                username: 'gettest',
                email: 'get@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Get',
                lastName: 'Test',
                isActive: true
            });

            mockReq.params.id = testUser.id;
            mockReq.user.id = 'admin-id';
            mockReq.user.role = 'admin';

            await userController.getUserById(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'User retrieved successfully',
                data: expect.objectContaining({
                    username: 'gettest'
                })
            });
        });

        test('should return 404 if user not found', async () => {
            mockReq.params.id = 'nonexistent-id';
            mockReq.user.id = 'admin-id';
            mockReq.user.role = 'admin';

            await userController.getUserById(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(404);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'User not found'
            });
        });
    });

    describe('deleteUser', () => {
        test('should delete user successfully', async () => {
            const testUser = UserDB.create('users', {
                username: 'deletetest',
                email: 'delete@example.com',
                password: 'hashed_password',
                role: 'user',
                firstName: 'Delete',
                lastName: 'Test',
                isActive: true
            });

            mockReq.params.id = testUser.id;
            mockReq.user.id = 'admin-id';
            mockReq.user.role = 'admin';

            await userController.deleteUser(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(200);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: true,
                message: 'User deleted successfully'
            });
        });

        test('should prevent self-deletion', async () => {
            mockReq.params.id = 'admin-id';
            mockReq.user.id = 'admin-id';
            mockReq.user.role = 'admin';

            await userController.deleteUser(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(400);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Cannot delete your own account'
            });
        });

        test('should return 404 if user not found', async () => {
            mockReq.params.id = 'nonexistent-id';
            mockReq.user.id = 'admin-id';
            mockReq.user.role = 'admin';

            await userController.deleteUser(mockReq, mockRes, mockNext);

            expect(mockRes.status).toHaveBeenCalledWith(404);
        });
    });
});