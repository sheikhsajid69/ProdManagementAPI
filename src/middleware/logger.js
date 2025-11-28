const logger = (req, res, next) => {
    const timestamp = new Date().toISOString();
    const { method, url, ip } = req;
    const userAgent = req.get('User-Agent') || 'Unknown';
    
    // Log request
    console.log(`[${timestamp}] ${method} ${url} - IP: ${ip} - User-Agent: ${userAgent}`);
    
    // Capture response time
    const startTime = Date.now();
    
    res.on('finish', () => {
        const duration = Date.now() - startTime;
        const { statusCode } = res;
        const statusText = getStatusText(statusCode);
        
        // Log response
        console.log(`[${timestamp}] ${method} ${url} - ${statusCode} ${statusText} - ${duration}ms`);
        
        // Log errors
        if (statusCode >= 400) {
            console.error(`[ERROR] ${method} ${url} - ${statusCode} ${statusText} - Duration: ${duration}ms`);
        }
    });
    
    next();
};

const getStatusText = (statusCode) => {
    const statusTexts = {
        200: 'OK',
        201: 'Created',
        400: 'Bad Request',
        401: 'Unauthorized',
        403: 'Forbidden',
        404: 'Not Found',
        409: 'Conflict',
        422: 'Unprocessable Entity',
        500: 'Internal Server Error'
    };
    
    return statusTexts[statusCode] || 'Unknown Status';
};

module.exports = logger;