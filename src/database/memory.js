const { v4: uuidv4 } = require('uuid');

// In-memory storage
const db = {
    users: [],
    products: []
};

// Initialize with default data
const initializeDefaultData = () => {
    // Create default admin user
    const adminUser = {
        id: uuidv4(),
        username: 'admin',
        email: 'admin@example.com',
        password: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewKyNltMW8o2fL2y', // password: admin123
        role: 'admin',
        firstName: 'Admin',
        lastName: 'User',
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    // Create default manager user
    const managerUser = {
        id: uuidv4(),
        username: 'manager',
        email: 'manager@example.com',
        password: '$2b$12$LQv3c1yqBWVHxkd0LHAkCOYz6TtxMQJqhN8/LewKyNltMW8o2fL2y', // password: manager123
        role: 'manager',
        firstName: 'Manager',
        lastName: 'User',
        isActive: true,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
    };
    
    // Create sample products
    const sampleProducts = [
        {
            id: uuidv4(),
            name: 'Laptop',
            description: 'High-performance laptop for professional use',
            price: 1299.99,
            category: 'Electronics',
            sku: 'LAP-001',
            quantity: 50,
            minStockLevel: 10,
            maxStockLevel: 100,
            isActive: true,
            createdBy: adminUser.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        },
        {
            id: uuidv4(),
            name: 'Office Chair',
            description: 'Ergonomic office chair with lumbar support',
            price: 299.99,
            category: 'Furniture',
            sku: 'CHR-001',
            quantity: 25,
            minStockLevel: 5,
            maxStockLevel: 50,
            isActive: true,
            createdBy: adminUser.id,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        }
    ];
    
    db.users.push(adminUser, managerUser);
    db.products.push(...sampleProducts);
};

// Initialize data
initializeDefaultData();

// Generic CRUD operations with pagination and filtering
class MemoryDB {
    // Generic create operation
    static create(collection, data) {
        const newRecord = {
            id: uuidv4(),
            ...data,
            createdAt: new Date().toISOString(),
            updatedAt: new Date().toISOString()
        };
        
        db[collection].push(newRecord);
        return newRecord;
    }
    
    // Generic find by ID
    static findById(collection, id) {
        return db[collection].find(item => item.id === id);
    }
    
    // Generic find one by criteria
    static findOne(collection, criteria) {
        return db[collection].find(item => {
            return Object.keys(criteria).every(key => {
                if (typeof criteria[key] === 'string' && typeof item[key] === 'string') {
                    return item[key].toLowerCase().includes(criteria[key].toLowerCase());
                }
                return item[key] === criteria[key];
            });
        });
    }
    
    // Generic find all with pagination and filtering
    static findAll(collection, options = {}) {
        let results = [...db[collection]];
        
        // Apply filtering
        if (options.filter && Object.keys(options.filter).length > 0) {
            results = results.filter(item => {
                return Object.keys(options.filter).every(key => {
                    const filterValue = options.filter[key];
                    const itemValue = item[key];
                    
                    if (typeof filterValue === 'string' && typeof itemValue === 'string') {
                        // Case-insensitive search for string fields
                        return itemValue.toLowerCase().includes(filterValue.toLowerCase());
                    }
                    
                    if (Array.isArray(filterValue)) {
                        // Array filtering (e.g., roles: ['admin', 'manager'])
                        return filterValue.includes(itemValue);
                    }
                    
                    // Exact match for other types
                    return itemValue === filterValue;
                });
            });
        }
        
        // Apply search on multiple fields
        if (options.search && options.searchFields) {
            const searchTerm = options.search.toLowerCase();
            results = results.filter(item => {
                return options.searchFields.some(field => {
                    const fieldValue = item[field];
                    return fieldValue && String(fieldValue).toLowerCase().includes(searchTerm);
                });
            });
        }
        
        // Apply sorting
        if (options.sortBy) {
            const sortDirection = options.sortOrder === 'desc' ? -1 : 1;
            results.sort((a, b) => {
                const aValue = a[options.sortBy];
                const bValue = b[options.sortBy];
                
                if (aValue < bValue) return -1 * sortDirection;
                if (aValue > bValue) return 1 * sortDirection;
                return 0;
            });
        }
        
        // Calculate pagination
        const page = parseInt(options.page) || 1;
        const limit = parseInt(options.limit) || 10;
        const totalItems = results.length;
        const totalPages = Math.ceil(totalItems / limit);
        const skip = (page - 1) * limit;
        
        // Apply pagination
        const paginatedResults = results.slice(skip, skip + limit);
        
        return {
            data: paginatedResults,
            pagination: {
                currentPage: page,
                totalPages,
                totalItems,
                itemsPerPage: limit,
                hasNextPage: page < totalPages,
                hasPreviousPage: page > 1
            }
        };
    }
    
    // Generic update operation
    static update(collection, id, updateData) {
        const index = db[collection].findIndex(item => item.id === id);
        
        if (index === -1) {
            return null;
        }
        
        db[collection][index] = {
            ...db[collection][index],
            ...updateData,
            updatedAt: new Date().toISOString()
        };
        
        return db[collection][index];
    }
    
    // Generic delete operation
    static delete(collection, id) {
        const index = db[collection].findIndex(item => item.id === id);
        
        if (index === -1) {
            return false;
        }
        
        db[collection].splice(index, 1);
        return true;
    }
    
    // Generic count operation
    static count(collection, criteria = {}) {
        let results = [...db[collection]];
        
        if (Object.keys(criteria).length > 0) {
            results = results.filter(item => {
                return Object.keys(criteria).every(key => item[key] === criteria[key]);
            });
        }
        
        return results.length;
    }
    
    // Get all records from a collection
    static getAll(collection) {
        return db[collection];
    }
    
    // Clear all data
    static clear(collection) {
        db[collection] = [];
        return true;
    }
    
    // Reset database with default data
    static reset() {
        db.users = [];
        db.products = [];
        initializeDefaultData();
        return true;
    }
}

// User-specific operations
class UserDB extends MemoryDB {
    static findByUsername(username) {
        return db.users.find(user => user.username === username);
    }
    
    static findByEmail(email) {
        return db.users.find(user => user.email === email);
    }
    
    static findByRole(role) {
        return db.users.filter(user => user.role === role);
    }
}

// Product-specific operations
class ProductDB extends MemoryDB {
    static findByCategory(category) {
        return db.products.filter(product => product.category === category);
    }
    
    static findBySKU(sku) {
        return db.products.find(product => product.sku === sku);
    }
    
    static findLowStock(minStockLevel) {
        return db.products.filter(product => product.quantity <= minStockLevel);
    }
    
    static findByPriceRange(minPrice, maxPrice) {
        return db.products.filter(product => 
            product.price >= minPrice && product.price <= maxPrice
        );
    }
}

module.exports = {
    MemoryDB,
    UserDB,
    ProductDB,
    db
};