const jwt = require('jsonwebtoken');
const User = require('../models/User');

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
  console.error('❌ FATAL: JWT_SECRET is not set in environment or .env file.');
  process.exit(1);
}

const SUPER_ADMIN_ID = process.env.SUPER_ADMIN_ID || '';

function escapeRegex(str) {
  return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isSuperAdminPayload(user) {
  return Boolean(
    user &&
      SUPER_ADMIN_ID &&
      user.role === 'superadmin' &&
      user.isSuperAdmin === true &&
      String(user.id) === String(SUPER_ADMIN_ID)
  );
}

// Middleware to verify any authenticated token and enforce live DB user status/role
async function verifyToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET);

    if (isSuperAdminPayload(decoded)) {
      req.user = decoded;
      return next();
    }

    const user = await User.findById(decoded.id).select('-password');
    if (!user) {
      return res.status(401).json({ success: false, message: 'Session invalid. Account no longer exists.' });
    }

    if (user.status === 'suspended') {
      return res.status(403).json({
        success: false,
        message: 'Your account has been suspended by the administrator.',
      });
    }

    req.user = {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role,
      phone: user.phone,
      staffId: user.staffId,
      department: user.department,
      designation: user.designation,
      isDeptAdmin: Boolean(user.isDeptAdmin || user.role === 'dept_admin'),
      adminDepartment: user.adminDepartment || user.department || '',
      preferences: user.preferences,
      mustChangePassword: Boolean(user.mustChangePassword),
      isSuperAdmin: false,
    };

    return next();
  } catch (err) {
    return res.status(403).json({ success: false, message: 'Invalid or expired token.' });
  }
}

// Middleware to ensure requester is Super Admin
function verifySuperAdmin(req, res, next) {
  verifyToken(req, res, () => {
    if (isSuperAdminPayload(req.user)) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Super Admin privileges required.',
    });
  });
}

// Middleware to ensure requester is Department Admin or Super Admin (NOT plain unpromoted staff)
function verifyDeptAdminOrSuperAdmin(req, res, next) {
  verifyToken(req, res, () => {
    if (!req.user) {
      return res.status(401).json({ success: false, message: 'Access denied. No token provided.' });
    }
    const isSuperAdmin = isSuperAdminPayload(req.user);
    const isDeptAdmin = req.user.role === 'dept_admin' || req.user.isDeptAdmin === true;

    if (isSuperAdmin || isDeptAdmin) {
      return next();
    }
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Department Administrator or Super Admin privileges required.',
    });
  });
}

module.exports = {
  verifyToken,
  verifySuperAdmin,
  verifyDeptAdminOrSuperAdmin,
  isSuperAdminPayload,
  escapeRegex,
  JWT_SECRET,
  SUPER_ADMIN_ID,
};
