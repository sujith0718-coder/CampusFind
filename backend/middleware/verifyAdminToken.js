const jwt = require('jsonwebtoken');

/**
 * Admin Authentication Middleware
 * Verifies HS256 JWT token supplied in Authorization: Bearer <token> header.
 */
function verifyAdminToken(req, res, next) {
  const authHeader = req.headers.authorization || req.headers.Authorization;

  if (!authHeader || typeof authHeader !== 'string' || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      status: 'fail',
      message: 'Unauthorized: Missing or malformed Authorization header',
    });
  }

  const token = authHeader.slice(7).trim();
  if (!token) {
    return res.status(401).json({
      status: 'fail',
      message: 'Unauthorized: Token missing',
    });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res.status(500).json({
      status: 'error',
      message: 'Authentication error: Server configuration unavailable',
    });
  }

  jwt.verify(token, secret, { algorithms: ['HS256'] }, (err, decoded) => {
    if (err || !decoded || decoded.role !== 'admin') {
      return res.status(401).json({
        status: 'fail',
        message: 'Unauthorized: Invalid or expired token',
      });
    }

    req.admin = decoded;
    return next();
  });
}

module.exports = verifyAdminToken;
