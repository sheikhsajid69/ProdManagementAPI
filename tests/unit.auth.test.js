const { auth, optionalAuth } = require('../src/middleware/auth');
const { UserDB } = require('../src/database/memory');
const { generateTestToken } = require('./setup');

// Mock JWT
jest.mock('jsonwebtoken');

describe('Auth Middleware Unit Tests', () => {
    let mockReq, mockRes, mockNext;

    beforeEach(() => {
        mockReq = {
            header: jest.fn(),
            user: undefined
        };
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        mockNext = jest.fn();
        
        // Reset all mocks
        jest.clearAllMocks();
    });

    describe('auth middleware', () => {
        test('should call next() when valid token is provided', async () => {
            // Create a test user
            const testUser = UserDB.create('users', {
                username: 'testuser',
                email: 'test@example.com',
                password: 'hashedpassword',
                role: 'user',
                firstName: 'Test',
                lastName: 'User',
                isActive: true
            });

            // Generate token
            const token = generateTestToken(testUser.id);
            
            // Setup request
            mockReq.header.mockReturnValue(`Bearer ${token}`);
            
            // Mock JWT verify to return decoded token
            const jwt = require('jsonwebtoken');
            jwt.verify.mockReturnValue({ userId: testUser.id });

            // Call middleware
            await auth(mockReq, mockRes, mockNext);

            // Assertions
            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockReq.user).toBeDefined();
            expect(mockReq.user.id).toBe(testUser.id);
            expect(mockReq.user.password).toBeUndefined();
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should return 401 when no token is provided', async () => {
            mockReq.header.mockReturnValue(null);

            await auth(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'No token provided, access denied'
            });
        });

        test('should return 401 when token does not start with Bearer', async () => {
            mockReq.header.mockReturnValue('InvalidToken');

            await auth(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'No token provided, access denied'
            });
        });

        test('should return 401 when token is empty', async () => {
            mockReq.header.mockReturnValue('Bearer ');

            await auth(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'No token provided, access denied'
            });
        });

        test('should return 401 when user is not found', async () => {
            const token = generateTestToken('nonexistent-user-id');
            mockReq.header.mockReturnValue(`Bearer ${token}`);
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockReturnValue({ userId: 'nonexistent-user-id' });

            await auth(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'User not found, token invalid'
            });
        });

        test('should return 401 when user account is deactivated', async () => {
            const deactivatedUser = UserDB.create('users', {
                username: 'deactivateduser',
                email: 'deactivated@example.com',
                password: 'hashedpassword',
                role: 'user',
                firstName: 'Deactivated',
                lastName: 'User',
                isActive: false
            });

            const token = generateTestToken(deactivatedUser.id);
            mockReq.header.mockReturnValue(`Bearer ${token}`);
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockReturnValue({ userId: deactivatedUser.id });

            await auth(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'User account is deactivated'
            });
        });

        test('should return 401 when JWT token is invalid', async () => {
            mockReq.header.mockReturnValue('Bearer invalid-token');
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            await auth(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Invalid token'
            });
        });

        test('should return 401 when JWT token is expired', async () => {
            mockReq.header.mockReturnValue('Bearer expired-token');
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockImplementation(() => {
                const error = new Error('Token expired');
                error.name = 'TokenExpiredError';
                throw error;
            });

            await auth(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Token expired'
            });
        });
    });

    describe('optionalAuth middleware', () => {
        test('should call next() when valid token is provided', async () => {
            const testUser = UserDB.create('users', {
                username: 'optionaluser',
                email: 'optional@example.com',
                password: 'hashedpassword',
                role: 'user',
                firstName: 'Optional',
                lastName: 'User',
                isActive: true
            });

            const token = generateTestToken(testUser.id);
            mockReq.header.mockReturnValue(`Bearer ${token}`);
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockReturnValue({ userId: testUser.id });

            await optionalAuth(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockReq.user).toBeDefined();
            expect(mockReq.user.id).toBe(testUser.id);
        });

        test('should call next() when no token is provided', async () => {
            mockReq.header.mockReturnValue(null);

            await optionalAuth(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockReq.user).toBeUndefined();
        });

        test('should call next() when invalid token is provided', async () => {
            mockReq.header.mockReturnValue('Bearer invalid-token');
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockImplementation(() => {
                throw new Error('Invalid token');
            });

            await optionalAuth(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockReq.user).toBeUndefined();
        });

        test('should call next() when user is not found', async () => {
            const token = generateTestToken('nonexistent-user-id');
            mockReq.header.mockReturnValue(`Bearer ${token}`);
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockReturnValue({ userId: 'nonexistent-user-id' });

            await optionalAuth(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockReq.user).toBeUndefined();
        });

        test('should call next() when user account is deactivated', async () => {
            const deactivatedUser = UserDB.create('users', {
                username: 'deactivated2',
                email: 'deactivated2@example.com',
                password: 'hashedpassword',
                role: 'user',
                firstName: 'Deactivated2',
                lastName: 'User',
                isActive: false
            });

            const token = generateTestToken(deactivatedUser.id);
            mockReq.header.mockReturnValue(`Bearer ${token}`);
            
            const jwt = require('jsonwebtoken');
            jwt.verify.mockReturnValue({ userId: deactivatedUser.id });

            await optionalAuth(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockReq.user).toBeUndefined();
        });
    });
});