const { USER_ROLES } = require('../config/config');

// Role hierarchy for permission checking
const ROLE_HIERARCHY = {
    [USER_ROLES.ADMIN]: 3,
    [USER_ROLES.MANAGER]: 2,
    [USER_ROLES.USER]: 1
};

// Check if user has specific role
const requireRole = (allowedRoles) => {
    return (req, res, next) => {
        try {
            // Check if user is authenticated
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
            }
            
            const userRole = req.user.role;
            
            // Convert single role to array for consistent handling
            const roles = Array.isArray(allowedRoles) ? allowedRoles : [allowedRoles];
            
            // Check if user has any of the allowed roles
            if (!roles.includes(userRole)) {
                return res.status(403).json({
                    success: false,
                    message: `Access denied. Required role(s): ${roles.join(', ')}`,
                    currentRole: userRole
                });
            }
            
            next();
            
        } catch (error) {
            console.error('Role middleware error:', error);
            return res.status(500).json({
                success: false,
                message: 'Server error during role validation'
            });
        }
    };
};

// Check if user has minimum role level (hierarchical check)
const requireMinRole = (minRole) => {
    return (req, res, next) => {
        try {
            // Check if user is authenticated
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
            }
            
            const userRole = req.user.role;
            const userRoleLevel = ROLE_HIERARCHY[userRole] || 0;
            const requiredRoleLevel = ROLE_HIERARCHY[minRole] || 0;
            
            // Check if user has minimum required role level
            if (userRoleLevel < requiredRoleLevel) {
                return res.status(403).json({
                    success: false,
                    message: `Access denied. Minimum role required: ${minRole}`,
                    currentRole: userRole,
                    requiredRole: minRole
                });
            }
            
            next();
            
        } catch (error) {
            console.error('Role hierarchy middleware error:', error);
            return res.status(500).json({
                success: false,
                message: 'Server error during role hierarchy validation'
            });
        }
    };
};

// Admin only middleware
const requireAdmin = requireRole(USER_ROLES.ADMIN);

// Manager or Admin middleware
const requireManagerOrAdmin = requireRole([USER_ROLES.ADMIN, USER_ROLES.MANAGER]);

// Check resource ownership or admin access
const requireOwnershipOrRole = (resourceUserIdField = 'userId', allowedRoles = [USER_ROLES.ADMIN]) => {
    return (req, res, next) => {
        try {
            // Check if user is authenticated
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
            }
            
            const userRole = req.user.role;
            const userId = req.user.id;
            
            // Check if user has allowed role
            if (allowedRoles.includes(userRole)) {
                return next();
            }
            
            // Check if user owns the resource
            const resourceUserId = req.params[resourceUserIdField] || req.body[resourceUserIdField];
            
            if (userId === resourceUserId) {
                return next();
            }
            
            return res.status(403).json({
                success: false,
                message: 'Access denied. Insufficient permissions'
            });
            
        } catch (error) {
            console.error('Ownership/Role middleware error:', error);
            return res.status(500).json({
                success: false,
                message: 'Server error during ownership/role validation'
            });
        }
    };
};

// Get user's effective permissions
const getUserPermissions = (userRole) => {
    const basePermissions = ['read_own_data'];
    
    switch (userRole) {
        case USER_ROLES.ADMIN:
            return [
                ...basePermissions,
                'read_all_data',
                'write_all_data',
                'delete_all_data',
                'manage_users',
                'manage_products',
                'manage_roles'
            ];
            
        case USER_ROLES.MANAGER:
            return [
                ...basePermissions,
                'read_all_data',
                'write_all_data',
                'manage_products'
            ];
            
        case USER_ROLES.USER:
            return basePermissions;
            
        default:
            return [];
    }
};

// Check specific permission
const requirePermission = (permission) => {
    return (req, res, next) => {
        try {
            if (!req.user) {
                return res.status(401).json({
                    success: false,
                    message: 'Authentication required'
                });
            }
            
            const permissions = getUserPermissions(req.user.role);
            
            if (!permissions.includes(permission)) {
                return res.status(403).json({
                    success: false,
                    message: `Access denied. Required permission: ${permission}`,
                    currentPermissions: permissions
                });
            }
            
            next();
            
        } catch (error) {
            console.error('Permission middleware error:', error);
            return res.status(500).json({
                success: false,
                message: 'Server error during permission validation'
            });
        }
    };
};

module.exports = {
    requireRole,
    requireMinRole,
    requireAdmin,
    requireManagerOrAdmin,
    requireOwnershipOrRole,
    requirePermission,
    getUserPermissions,
    ROLE_HIERARCHY
};