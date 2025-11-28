const {
    requireRole,
    requireMinRole,
    requireAdmin,
    requireManagerOrAdmin,
    requireOwnershipOrRole,
    requirePermission,
    getUserPermissions,
    ROLE_HIERARCHY
} = require('../src/middleware/role');

describe('Role-Based Access Control Middleware Unit Tests', () => {
    let mockReq, mockRes, mockNext;

    beforeEach(() => {
        mockReq = {
            user: {
                id: 'test-user-id',
                role: 'user',
                username: 'testuser'
            },
            params: {},
            body: {}
        };
        mockRes = {
            status: jest.fn().mockReturnThis(),
            json: jest.fn()
        };
        mockNext = jest.fn();
        
        jest.clearAllMocks();
    });

    describe('requireRole middleware', () => {
        test('should call next() when user has required role (single role)', () => {
            mockReq.user.role = 'admin';
            const middleware = requireRole('admin');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should call next() when user has one of required roles (array)', () => {
            mockReq.user.role = 'manager';
            const middleware = requireRole(['admin', 'manager']);

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should return 403 when user does not have required role', () => {
            mockReq.user.role = 'user';
            const middleware = requireRole('admin');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(403);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Access denied. Required role(s): admin',
                currentRole: 'user'
            });
        });

        test('should return 401 when user is not authenticated', () => {
            mockReq.user = undefined;
            const middleware = requireRole('admin');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Authentication required'
            });
        });
    });

    describe('requireMinRole middleware', () => {
        test('should call next() when user has minimum required role', () => {
            mockReq.user.role = 'admin';
            const middleware = requireMinRole('manager');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should call next() when user has higher role than minimum', () => {
            mockReq.user.role = 'admin';
            const middleware = requireMinRole('user');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should return 403 when user does not have minimum required role', () => {
            mockReq.user.role = 'user';
            const middleware = requireMinRole('manager');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(403);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Access denied. Minimum role required: manager',
                currentRole: 'user',
                requiredRole: 'manager'
            });
        });

        test('should return 401 when user is not authenticated', () => {
            mockReq.user = undefined;
            const middleware = requireMinRole('admin');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Authentication required'
            });
        });
    });

    describe('requireAdmin middleware', () => {
        test('should call next() when user is admin', () => {
            mockReq.user.role = 'admin';
            requireAdmin(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should return 403 when user is not admin', () => {
            mockReq.user.role = 'manager';
            requireAdmin(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(403);
        });
    });

    describe('requireManagerOrAdmin middleware', () => {
        test('should call next() when user is manager', () => {
            mockReq.user.role = 'manager';
            requireManagerOrAdmin(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should call next() when user is admin', () => {
            mockReq.user.role = 'admin';
            requireManagerOrAdmin(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
            expect(mockRes.status).not.toHaveBeenCalled();
        });

        test('should return 403 when user is regular user', () => {
            mockReq.user.role = 'user';
            requireManagerOrAdmin(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(403);
        });
    });

    describe('requireOwnershipOrRole middleware', () => {
        test('should call next() when user has allowed role', () => {
            mockReq.user.role = 'admin';
            const middleware = requireOwnershipOrRole('userId', ['admin']);

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
        });

        test('should call next() when user owns the resource', () => {
            mockReq.user.id = 'test-user-id';
            mockReq.params.userId = 'test-user-id';
            const middleware = requireOwnershipOrRole('userId', ['admin']);

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
        });

        test('should call next() when user owns the resource via body', () => {
            mockReq.user.id = 'test-user-id';
            mockReq.body.userId = 'test-user-id';
            const middleware = requireOwnershipOrRole('userId', ['admin']);

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
        });

        test('should return 403 when user does not have permission', () => {
            mockReq.user.id = 'different-user-id';
            mockReq.params.userId = 'test-user-id';
            mockReq.user.role = 'user';
            const middleware = requireOwnershipOrRole('userId', ['admin']);

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(403);
            expect(mockRes.json).toHaveBeenCalledWith({
                success: false,
                message: 'Access denied. Insufficient permissions'
            });
        });

        test('should return 401 when user is not authenticated', () => {
            mockReq.user = undefined;
            const middleware = requireOwnershipOrRole('userId', ['admin']);

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
        });
    });

    describe('requirePermission middleware', () => {
        test('should call next() when user has required permission', () => {
            mockReq.user.role = 'admin';
            const middleware = requirePermission('read_all_data');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).toHaveBeenCalledTimes(1);
        });

        test('should return 403 when user does not have required permission', () => {
            mockReq.user.role = 'user';
            const middleware = requirePermission('manage_users');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(403);
        });

        test('should return 401 when user is not authenticated', () => {
            mockReq.user = undefined;
            const middleware = requirePermission('read_all_data');

            middleware(mockReq, mockRes, mockNext);

            expect(mockNext).not.toHaveBeenCalled();
            expect(mockRes.status).toHaveBeenCalledWith(401);
        });
    });

    describe('getUserPermissions function', () => {
        test('should return admin permissions', () => {
            const permissions = getUserPermissions('admin');
            
            expect(permissions).toContain('read_all_data');
            expect(permissions).toContain('write_all_data');
            expect(permissions).toContain('delete_all_data');
            expect(permissions).toContain('manage_users');
            expect(permissions).toContain('manage_products');
            expect(permissions).toContain('manage_roles');
            expect(permissions).toContain('read_own_data');
        });

        test('should return manager permissions', () => {
            const permissions = getUserPermissions('manager');
            
            expect(permissions).toContain('read_all_data');
            expect(permissions).toContain('write_all_data');
            expect(permissions).toContain('manage_products');
            expect(permissions).toContain('read_own_data');
            expect(permissions).not.toContain('delete_all_data');
            expect(permissions).not.toContain('manage_users');
        });

        test('should return user permissions', () => {
            const permissions = getUserPermissions('user');
            
            expect(permissions).toEqual(['read_own_data']);
        });

        test('should return empty array for unknown role', () => {
            const permissions = getUserPermissions('unknown');
            
            expect(permissions).toEqual([]);
        });
    });

    describe('ROLE_HIERARCHY', () => {
        test('should define correct role hierarchy', () => {
            expect(ROLE_HIERARCHY.admin).toBe(3);
            expect(ROLE_HIERARCHY.manager).toBe(2);
            expect(ROLE_HIERARCHY.user).toBe(1);
        });

        test('should have admin > manager > user hierarchy', () => {
            expect(ROLE_HIERARCHY.admin).toBeGreaterThan(ROLE_HIERARCHY.manager);
            expect(ROLE_HIERARCHY.manager).toBeGreaterThan(ROLE_HIERARCHY.user);
        });
    });
});