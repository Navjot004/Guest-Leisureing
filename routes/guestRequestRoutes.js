const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const multer = require('multer');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const GuestRequest = require('../models/GuestRequest');
const notificationOrchestrator = require('../services/notificationOrchestrator');
const { buildGateVerifyUrl, generateGateQrBuffer, generateGateQrDataUrl } = require('../services/qrService');
const { verifyToken, verifyGuest, isSuperAdminPayload, escapeRegex, JWT_SECRET } = require('../middleware/auth');

// Ensure secure ID proof directory exists (outside any static folder)
const ID_PROOF_DIR = path.join(__dirname, '..', 'uploads', 'id-proofs');
fs.mkdirSync(ID_PROOF_DIR, { recursive: true });

const ALLOWED_ID_TYPES = [
  'Aadhaar Card',
  'PAN Card',
  'Passport',
  'Voter ID',
  'Driving License',
  'Institutional / Faculty ID',
];

const ALLOWED_GENDERS = ['Male', 'Female', 'Other', 'Mixed / Group'];

const MIME_TO_EXT = {
  'image/jpeg': '.jpg',
  'image/jpg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, ID_PROOF_DIR),
  filename: (req, file, cb) => {
    const ext = MIME_TO_EXT[file.mimetype] || '.bin';
    cb(null, `${crypto.randomUUID()}${ext}`);
  },
});

const uploadIdProof = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max
  fileFilter: (req, file, cb) => {
    if (!MIME_TO_EXT[file.mimetype]) {
      return cb(new Error('Only JPG, PNG, WebP images or PDF files are allowed for ID proof upload.'));
    }
    cb(null, true);
  },
});

function handleOptionalIdUpload(req, res, next) {
  const ct = (req.headers['content-type'] || '').toLowerCase();
  if (!ct.includes('multipart/form-data')) {
    return next();
  }
  uploadIdProof.single('idProof')(req, res, (err) => {
    if (err) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ success: false, message: 'ID proof file must be 5 MB or smaller.' });
      }
      return res.status(400).json({ success: false, message: err.message || 'Invalid ID proof upload.' });
    }
    // Parse JSON string field "payload" if provided alongside file
    if (typeof req.body?.payload === 'string') {
      try {
        const parsed = JSON.parse(req.body.payload);
        req.body = { ...parsed };
      } catch (e) {
        safeDeleteFile(req.file?.path);
        return res.status(400).json({ success: false, message: 'Invalid request payload JSON.' });
      }
    }
    return next();
  });
}

function safeDeleteFile(filePath) {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  } catch (_) {}
}

function verifyUploadedFileMagicBytes(filePath, mimeType) {
  try {
    const fd = fs.openSync(filePath, 'r');
    const buf = Buffer.alloc(12);
    fs.readSync(fd, buf, 0, 12, 0);
    fs.closeSync(fd);

    if (mimeType === 'image/jpeg' || mimeType === 'image/jpg') {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (mimeType === 'image/png') {
      return buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    }
    if (mimeType === 'image/webp') {
      return buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP';
    }
    if (mimeType === 'application/pdf') {
      return buf.toString('ascii', 0, 5) === '%PDF-';
    }
    return false;
  } catch (_) {
    return false;
  }
}

// Optional authentication helper
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      req.user = jwt.verify(token, JWT_SECRET);
    } catch (_) {
      req.user = null;
    }
  }
  next();
};

function getLocalTodayString() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().split('T')[0];
}

function validateVisitDates({ visitDate, accommodation }) {
  const todayStr = getLocalTodayString();
  if (visitDate && /^\d{4}-\d{2}-\d{2}$/.test(visitDate) && visitDate < todayStr) {
    return 'Planned visit date cannot be in the past.';
  }
  if (accommodation?.selected) {
    const checkIn = (accommodation.checkInDate || '').trim();
    const checkOut = (accommodation.checkOutDate || '').trim();
    if (!checkIn || !checkOut) {
      return 'Check-In and Check-Out dates are required when requesting accommodation.';
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(checkIn) && checkIn < todayStr) {
      return 'Check-In date cannot be in the past.';
    }
    if (/^\d{4}-\d{2}-\d{2}$/.test(checkIn) && /^\d{4}-\d{2}-\d{2}$/.test(checkOut) && checkOut < checkIn) {
      return 'Check-Out date cannot be earlier than Check-In date.';
    }
    if (!ALLOWED_GENDERS.includes((accommodation.gender || '').trim())) {
      return 'Please select Guest Gender when requesting on-campus lodging rooms.';
    }
  }
  return null;
}

function sanitizeDepartureInput(dep = {}) {
  return {
    selected: Boolean(dep?.selected),
    modeOfTransport: (dep?.modeOfTransport || '').trim(),
    pickupLocation: (dep?.pickupLocation || 'CT University Campus').trim(),
    dropLocation: (dep?.dropLocation || '').trim(),
    departureDateTime: (dep?.departureDateTime || '').trim(),
    passengers: Number(dep?.passengers) || 1,
    vehiclePreference: (dep?.vehiclePreference || 'Campus Shuttle').trim(),
    specialRequests: (dep?.specialRequests || '').trim(),
  };
}

function maskIdNumber(num = '') {
  const clean = String(num || '').trim();
  if (!clean) return '';
  if (clean.length <= 4) return '•'.repeat(clean.length);
  return `${'•'.repeat(Math.max(clean.length - 4, 4))}${clean.slice(-4)}`;
}

async function ensureGateToken(request) {
  if (!request.gateCheckIn) {
    request.gateCheckIn = {};
  }
  if (!request.gateCheckIn.token) {
    request.gateCheckIn.token = crypto.randomBytes(16).toString('hex');
    await request.save();
  }
  return request.gateCheckIn.token;
}

function sanitizePublicRequest(requestObj) {
  const plain = requestObj.toObject ? requestObj.toObject() : { ...requestObj };
  delete plain.guestPhone;
  if (plain.accommodation) delete plain.accommodation.adminNotes;
  if (plain.food) delete plain.food.adminNotes;
  if (plain.transport) {
    delete plain.transport.adminNotes;
    if (plain.transport.departure) delete plain.transport.departure.adminNotes;
  }
  if (plain.leisure) delete plain.leisure.adminNotes;
  if (plain.idProof) {
    plain.idProof = {
      idType: plain.idProof.idType || '',
      idNumber: maskIdNumber(plain.idProof.idNumber),
      uploaded: Boolean(plain.idProof.fileName),
      originalName: plain.idProof.originalName || '',
      uploadedAt: plain.idProof.uploadedAt || null,
    };
  }
  return plain;
}

// @route   POST /api/guest-requests
// @desc    Submit a new visit & facility request (supports multipart ID proof upload or JSON)
router.post('/', optionalAuth, handleOptionalIdUpload, async (req, res) => {
  try {
    const {
      guestName,
      guestEmail,
      guestPhone,
      designation,
      institution,
      hostDepartment,
      hostFacultyRef,
      visitDate,
      purposeOfVisit,
      idType,
      idNumber,
      accommodation,
      food,
      transport,
      leisure,
    } = req.body;

    if (!guestName || !guestEmail) {
      safeDeleteFile(req.file?.path);
      return res.status(400).json({
        success: false,
        message: 'Guest full name and email address are required.',
      });
    }

    const dateError = validateVisitDates({ visitDate, accommodation });
    if (dateError) {
      safeDeleteFile(req.file?.path);
      return res.status(400).json({ success: false, message: dateError });
    }

    // Validate ID proof file magic bytes if uploaded
    if (req.file) {
      if (!verifyUploadedFileMagicBytes(req.file.path, req.file.mimetype)) {
        safeDeleteFile(req.file.path);
        return res.status(400).json({
          success: false,
          message: 'Uploaded ID proof file contents do not match its file type. Please upload a valid JPG, PNG, WebP, or PDF.',
        });
      }
      if (!ALLOWED_ID_TYPES.includes((idType || '').trim())) {
        safeDeleteFile(req.file.path);
        return res.status(400).json({
          success: false,
          message: 'Please select the ID proof document type.',
        });
      }
    }

    // Validate departure transport if selected
    const departureData = sanitizeDepartureInput(transport?.departure);
    if (departureData.selected && !departureData.dropLocation) {
      safeDeleteFile(req.file?.path);
      return res.status(400).json({
        success: false,
        message: 'Please enter a Drop Location for departure transport.',
      });
    }

    const validUserId =
      req.user && mongoose.Types.ObjectId.isValid(req.user.id) ? req.user.id : undefined;

    const newRequest = new GuestRequest({
      user: validUserId,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim().toLowerCase(),
      guestPhone: (guestPhone || '').trim(),
      designation: (designation || '').trim(),
      institution: (institution || '').trim(), // optional
      hostDepartment: (hostDepartment || '').trim(), // optional
      hostFacultyRef: (hostFacultyRef || '').trim(),
      visitDate: (visitDate || '').trim(),
      purposeOfVisit: (purposeOfVisit || '').trim(),
      idProof: req.file
        ? {
            idType: (idType || '').trim(),
            idNumber: (idNumber || '').trim(),
            originalName: req.file.originalname || 'id-proof',
            fileName: req.file.filename,
            mimeType: req.file.mimetype,
            size: req.file.size,
            uploadedAt: new Date(),
          }
        : {
            idType: ALLOWED_ID_TYPES.includes((idType || '').trim()) ? idType.trim() : '',
            idNumber: (idNumber || '').trim(),
            originalName: '',
            fileName: '',
            mimeType: '',
            size: 0,
            uploadedAt: null,
          },
      accommodation: {
        selected: Boolean(accommodation?.selected),
        checkInDate: accommodation?.checkInDate || '',
        checkOutDate: accommodation?.checkOutDate || '',
        roomType: accommodation?.roomType || 'Standard Room',
        guestsCount: Number(accommodation?.guestsCount) || 1,
        gender: accommodation?.selected ? (accommodation.gender || '').trim() : '',
        specialRequests: (accommodation?.specialRequests || '').trim(),
        allocatedRoom: '',
        status: 'pending',
      },
      food: {
        selected: Boolean(food?.selected),
        mealsRequired: Array.isArray(food?.mealsRequired) ? food.mealsRequired : [],
        cateringStatus: 'pending',
      },
      transport: {
        selected: Boolean(transport?.selected),
        modeOfTransport: (transport?.modeOfTransport || '').trim(),
        pickupLocation: (transport?.pickupLocation || '').trim(),
        dropLocation: (transport?.dropLocation || '').trim(),
        pickupDateTime: (transport?.pickupDateTime || '').trim(),
        passengers: Number(transport?.passengers) || 1,
        vehiclePreference: (transport?.vehiclePreference || 'Campus Shuttle').trim(),
        specialRequests: (transport?.specialRequests || '').trim(),
        allocatedVehicle: '',
        allocatedDriver: '',
        driverPhone: '',
        status: 'pending',
        departure: {
          ...departureData,
          allocatedVehicle: '',
          allocatedDriver: '',
          driverPhone: '',
          status: 'pending',
          assignedBy: '',
          adminNotes: '',
        },
      },
      leisure: {
        selected: Boolean(leisure?.selected),
        activities: Array.isArray(leisure?.activities) ? leisure.activities : [],
        preferredDates: leisure?.preferredDates || '',
        specialRequests: leisure?.specialRequests || '',
        status: 'pending',
      },
    });

    await newRequest.save();

    // Generate QR data URL & Gate Verification link
    const gateVerifyUrl = buildGateVerifyUrl(newRequest.referenceCode, newRequest.gateCheckIn.token);
    const qrDataUrl = await generateGateQrDataUrl(newRequest.referenceCode, newRequest.gateCheckIn.token);

    // Non-blocking dispatch: Email + WhatsApp to guest AND alerts to all enabled institutional heads
    notificationOrchestrator.notifyApplicationReceived(newRequest);

    const responseObj = newRequest.toObject();
    if (responseObj.idProof) {
      responseObj.idProof.uploaded = Boolean(responseObj.idProof.fileName);
      delete responseObj.idProof.fileName;
    }

    return res.status(201).json({
      success: true,
      message: `Your visit clearance request has been successfully submitted! Confirmation has been dispatched via Email & WhatsApp.`,
      referenceCode: newRequest.referenceCode,
      gateVerifyUrl,
      qrDataUrl,
      request: responseObj,
    });
  } catch (error) {
    safeDeleteFile(req.file?.path);
    console.error('Error submitting guest request:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record your request. ' + error.message,
    });
  }
});

// @route   GET /api/guest-requests/qr/:referenceCode
// @desc    Serve downloadable Gate Entry QR Code PNG image
router.get('/qr/:referenceCode', async (req, res) => {
  try {
    const rawRef = (req.params.referenceCode || '').trim();
    if (!rawRef) {
      return res.status(400).json({ success: false, message: 'Reference code required.' });
    }
    const request = await GuestRequest.findOne({
      referenceCode: { $regex: new RegExp(`^${escapeRegex(rawRef)}$`, 'i') },
    });
    if (!request) {
      return res.status(404).json({ success: false, message: 'Pass not found.' });
    }
    const token = await ensureGateToken(request);
    const pngBuffer = await generateGateQrBuffer(request.referenceCode, token);

    res.setHeader('Content-Type', 'image/png');
    res.setHeader('Cache-Control', 'no-store');
    if (req.query.download === '1') {
      res.setHeader('Content-Disposition', `attachment; filename="${request.referenceCode}-gate-qr.png"`);
    }
    return res.send(pngBuffer);
  } catch (error) {
    console.error('QR generation error:', error);
    return res.status(500).json({ success: false, message: 'Failed to generate QR code.' });
  }
});

// @route   GET /api/guest-requests/gate-verify/:referenceCode
// @desc    Verify a guest QR code at the campus gate (public with token OR authenticated staff/admin)
router.get('/gate-verify/:referenceCode', optionalAuth, async (req, res) => {
  try {
    const rawRef = (req.params.referenceCode || '').trim();
    const providedToken = (req.query.token || '').trim();

    if (!rawRef) {
      return res.status(400).json({ success: false, message: 'Reference code is required.' });
    }

    const request = await GuestRequest.findOne({
      referenceCode: { $regex: new RegExp(`^${escapeRegex(rawRef)}$`, 'i') },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        verdict: 'not_found',
        message: `No visit pass found for reference code "${rawRef}".`,
      });
    }

    const savedToken = await ensureGateToken(request);
    const isStaffOrAdmin = Boolean(
      req.user &&
        (isSuperAdminPayload(req.user) ||
          req.user.role === 'dept_admin' ||
          req.user.isDeptAdmin === true ||
          req.user.role === 'staff')
    );

    const tokenMatches = Boolean(providedToken && providedToken === savedToken);

    if (providedToken && !tokenMatches && !isStaffOrAdmin) {
      return res.status(403).json({
        success: false,
        verdict: 'invalid_token',
        message: 'Invalid or tampered QR security token. Please verify directly with the Dean Office.',
      });
    }

    const sanitized = isStaffOrAdmin ? request.toObject() : sanitizePublicRequest(request);
    if (sanitized.idProof) {
      sanitized.idProof.uploaded = Boolean(request.idProof?.fileName);
      delete sanitized.idProof.fileName;
    }

    return res.json({
      success: true,
      verdict:
        request.clearanceStatus === 'approved'
          ? 'cleared'
          : request.clearanceStatus === 'rejected'
            ? 'rejected'
            : 'pending',
      tokenVerified: tokenMatches,
      canCheckIn: isStaffOrAdmin,
      request: sanitized,
    });
  } catch (error) {
    console.error('Gate verify error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   POST /api/guest-requests/gate-verify/:referenceCode/check
// @desc    Record physical gate check-in or check-out (authenticated staff / dept_admin / superadmin only)
router.post('/gate-verify/:referenceCode/check', verifyToken, async (req, res) => {
  try {
    const isAuthorized = Boolean(
      isSuperAdminPayload(req.user) ||
        req.user.role === 'dept_admin' ||
        req.user.isDeptAdmin === true ||
        req.user.role === 'staff'
    );
    if (!isAuthorized) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. Only authorized Security Staff, Department Admins, or Super Admin can record gate entry/exit.',
      });
    }

    const action = req.body.action === 'check_out' ? 'check_out' : 'check_in';
    const rawRef = (req.params.referenceCode || '').trim();
    const request = await GuestRequest.findOne({
      referenceCode: { $regex: new RegExp(`^${escapeRegex(rawRef)}$`, 'i') },
    });

    if (!request) {
      return res.status(404).json({ success: false, message: 'Visit pass not found.' });
    }

    if (action === 'check_in' && request.clearanceStatus !== 'approved') {
      return res.status(400).json({
        success: false,
        message: `Cannot check in visitor: Clearance status is "${request.clearanceStatus.toUpperCase()}".`,
      });
    }

    await ensureGateToken(request);
    const operatorName = req.user.name || req.user.email || 'Gate Officer';

    if (action === 'check_in') {
      request.gateCheckIn.checkedIn = true;
      request.gateCheckIn.checkedInAt = new Date();
      request.gateCheckIn.checkedInBy = operatorName;
    } else {
      request.gateCheckIn.checkedOut = true;
      request.gateCheckIn.checkedOutAt = new Date();
      request.gateCheckIn.checkedOutBy = operatorName;
    }

    await request.save();

    const responseObj = request.toObject();
    if (responseObj.idProof) {
      responseObj.idProof.uploaded = Boolean(responseObj.idProof.fileName);
      delete responseObj.idProof.fileName;
    }

    return res.json({
      success: true,
      message:
        action === 'check_in'
          ? `Gate ENTRY recorded for ${request.guestName} (#${request.referenceCode}).`
          : `Gate EXIT recorded for ${request.guestName} (#${request.referenceCode}).`,
      request: responseObj,
    });
  } catch (error) {
    console.error('Gate check error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   GET /api/guest-requests/track/:referenceCode
// @desc    Public lookup: Track a visit request strictly by Reference Code (No email PII enumeration)
router.get('/track/:referenceCode', async (req, res) => {
  try {
    const rawQuery = req.params.referenceCode.trim();

    if (!rawQuery) {
      return res.status(400).json({
        success: false,
        message: 'Please provide a valid reference code (e.g. CTU-VIS-XXXXXXXX).',
      });
    }

    if (rawQuery.includes('@')) {
      return res.status(403).json({
        success: false,
        message:
          'For visitor privacy, email lookup requires signing in to your Guest Dashboard. Please enter your Reference Code (CTU-VIS-...) or sign in.',
      });
    }

    const escapedQuery = escapeRegex(rawQuery);
    const request = await GuestRequest.findOne({
      referenceCode: { $regex: new RegExp(`^${escapedQuery}$`, 'i') },
    });

    if (!request) {
      return res.status(404).json({
        success: false,
        message: `No visit request found for "${rawQuery}". Please check your reference code.`,
      });
    }

    const token = await ensureGateToken(request);
    const gateVerifyUrl = buildGateVerifyUrl(request.referenceCode, token);
    const qrDataUrl = await generateGateQrDataUrl(request.referenceCode, token);

    return res.json({
      success: true,
      gateVerifyUrl,
      qrDataUrl,
      request: sanitizePublicRequest(request),
    });
  } catch (error) {
    console.error('Track error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// @route   POST /api/guest-requests/track/:referenceCode/departure-transport
// @desc    Allow login-less guest to request or update departure transport later by verifying registered email
router.post('/track/:referenceCode/departure-transport', async (req, res) => {
  try {
    const rawRef = (req.params.referenceCode || '').trim();
    const confirmEmail = (req.body.guestEmail || '').trim().toLowerCase();

    if (!confirmEmail) {
      return res.status(400).json({
        success: false,
        message: 'Please enter your registered email address to verify ownership.',
      });
    }

    const request = await GuestRequest.findOne({
      referenceCode: { $regex: new RegExp(`^${escapeRegex(rawRef)}$`, 'i') },
    });

    if (!request) {
      return res.status(404).json({ success: false, message: 'Visit request not found.' });
    }

    if (request.guestEmail.toLowerCase() !== confirmEmail) {
      return res.status(403).json({
        success: false,
        message: 'Email address does not match this visit pass reference code.',
      });
    }

    if (request.clearanceStatus === 'rejected') {
      return res.status(400).json({
        success: false,
        message: 'Departure transport cannot be requested for a rejected visit application.',
      });
    }

    const dep = sanitizeDepartureInput({ ...req.body.departure, selected: true });
    if (!dep.dropLocation || !dep.departureDateTime) {
      return res.status(400).json({
        success: false,
        message: 'Drop location and departure date/time are required.',
      });
    }

    request.transport.departure = {
      ...dep,
      allocatedVehicle: '',
      allocatedDriver: '',
      driverPhone: '',
      status: 'pending',
      assignedBy: '',
      adminNotes: '',
    };
    await request.save();

    notificationOrchestrator.notifyDepartureRequested(request);

    return res.json({
      success: true,
      message: `Departure transport request recorded for #${request.referenceCode}. Email & WhatsApp confirmation dispatched.`,
      request: sanitizePublicRequest(request),
    });
  } catch (error) {
    console.error('Public departure transport error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   GET /api/guest-requests/my
// @desc    Get all requests submitted by the currently logged-in guest/VIP user
router.get('/my', verifyGuest, async (req, res) => {
  try {
    const orConditions = [{ guestEmail: req.user.email.toLowerCase() }];
    if (mongoose.Types.ObjectId.isValid(req.user.id)) {
      orConditions.unshift({ user: req.user.id });
    }

    const requests = await GuestRequest.find({ $or: orConditions }).sort({ createdAt: -1 });
    const sanitized = requests.map((r) => {
      const obj = r.toObject();
      if (obj.idProof) {
        obj.idProof.uploaded = Boolean(obj.idProof.fileName);
        delete obj.idProof.fileName;
      }
      return obj;
    });

    return res.json({
      success: true,
      count: sanitized.length,
      requests: sanitized,
    });
  } catch (error) {
    console.error('My requests error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// @route   GET /api/guest-requests/:id/id-proof
// @desc    Stream uploaded guest ID proof securely (owning guest, superadmin, or dept_admin only)
router.get('/:id/id-proof', verifyToken, async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ success: false, message: 'Invalid request ID.' });
    }

    const request = await GuestRequest.findById(req.params.id);
    if (!request) {
      return res.status(404).json({ success: false, message: 'Visit request not found.' });
    }

    const isAdminOrDept = Boolean(
      isSuperAdminPayload(req.user) ||
        req.user.role === 'dept_admin' ||
        req.user.isDeptAdmin === true
    );
    const isOwner = Boolean(
      (request.user && request.user.toString() === String(req.user.id)) ||
        (request.guestEmail && req.user.email && request.guestEmail === req.user.email.toLowerCase())
    );

    if (!isAdminOrDept && !isOwner) {
      return res.status(403).json({
        success: false,
        message: 'Forbidden. You are not authorized to view this ID proof document.',
      });
    }

    if (!request.idProof?.fileName) {
      return res.status(404).json({ success: false, message: 'No ID proof document uploaded for this request.' });
    }

    const resolvedPath = path.resolve(ID_PROOF_DIR, path.basename(request.idProof.fileName));
    if (!resolvedPath.startsWith(path.resolve(ID_PROOF_DIR)) || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ success: false, message: 'ID proof file is missing from storage.' });
    }

    res.setHeader('Content-Type', request.idProof.mimeType || 'application/octet-stream');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    const safeOrig = (request.idProof.originalName || 'id-proof').replace(/[^a-zA-Z0-9._-]/g, '_');
    const disposition = req.query.download === '1' ? 'attachment' : 'inline';
    res.setHeader('Content-Disposition', `${disposition}; filename="${safeOrig}"`);
    return res.sendFile(resolvedPath);
  } catch (error) {
    console.error('View ID proof error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// Helper to load and authorize ownership of a guest's own request
async function findOwnedRequest(requestId, user, requirePending = true) {
  if (!mongoose.Types.ObjectId.isValid(requestId)) {
    return { errorStatus: 400, errorMessage: 'Invalid request ID.' };
  }

  const request = await GuestRequest.findById(requestId);
  if (!request) {
    return { errorStatus: 404, errorMessage: 'Visit request not found.' };
  }

  const userIdMatches = request.user && request.user.toString() === String(user.id);
  const emailMatches = request.guestEmail && user.email && request.guestEmail === user.email.toLowerCase();
  if (!userIdMatches && !emailMatches) {
    return { errorStatus: 403, errorMessage: 'Forbidden. You can only manage your own visit requests.' };
  }

  if (requirePending && request.clearanceStatus !== 'pending') {
    return {
      errorStatus: 400,
      errorMessage: `This request has already been ${request.clearanceStatus} by the Dean Office and can no longer be modified.`,
    };
  }

  return { request };
}

// @route   POST /api/guest-requests/:id/departure-transport
// @desc    Allow logged-in guest to request or update departure transport later (pending or approved requests)
router.post('/:id/departure-transport', verifyGuest, async (req, res) => {
  try {
    const { request, errorStatus, errorMessage } = await findOwnedRequest(req.params.id, req.user, false);
    if (errorStatus) {
      return res.status(errorStatus).json({ success: false, message: errorMessage });
    }

    if (request.clearanceStatus === 'rejected') {
      return res.status(400).json({
        success: false,
        message: 'Departure transport cannot be requested for a rejected visit application.',
      });
    }

    const dep = sanitizeDepartureInput({ ...req.body.departure, selected: true });
    if (!dep.dropLocation || !dep.departureDateTime) {
      return res.status(400).json({
        success: false,
        message: 'Drop location and departure date/time are required.',
      });
    }

    request.transport.departure = {
      ...dep,
      allocatedVehicle: '',
      allocatedDriver: '',
      driverPhone: '',
      status: 'pending',
      assignedBy: '',
      adminNotes: '',
    };
    await request.save();

    notificationOrchestrator.notifyDepartureRequested(request);

    return res.json({
      success: true,
      message: `Departure transport request saved for #${request.referenceCode}. Email & WhatsApp confirmation sent.`,
      request,
    });
  } catch (error) {
    console.error('Departure transport update error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   PUT /api/guest-requests/:id
// @desc    Allow logged-in guest to edit their own pending visit request (supports multipart ID proof replace)
router.put('/:id', verifyGuest, handleOptionalIdUpload, async (req, res) => {
  try {
    const { request, errorStatus, errorMessage } = await findOwnedRequest(req.params.id, req.user, true);
    if (errorStatus) {
      safeDeleteFile(req.file?.path);
      return res.status(errorStatus).json({ success: false, message: errorMessage });
    }

    const {
      guestPhone,
      designation,
      institution,
      hostDepartment,
      hostFacultyRef,
      visitDate,
      purposeOfVisit,
      idType,
      idNumber,
      accommodation,
      food,
      transport,
    } = req.body;

    const dateError = validateVisitDates({
      visitDate: visitDate !== undefined ? visitDate : request.visitDate,
      accommodation: accommodation !== undefined ? accommodation : request.accommodation,
    });
    if (dateError) {
      safeDeleteFile(req.file?.path);
      return res.status(400).json({ success: false, message: dateError });
    }

    if (req.file) {
      if (!verifyUploadedFileMagicBytes(req.file.path, req.file.mimetype)) {
        safeDeleteFile(req.file.path);
        return res.status(400).json({
          success: false,
          message: 'Uploaded ID proof contents do not match its file type.',
        });
      }
      if (request.idProof?.fileName) {
        safeDeleteFile(path.join(ID_PROOF_DIR, path.basename(request.idProof.fileName)));
      }
      request.idProof = {
        idType: ALLOWED_ID_TYPES.includes((idType || '').trim())
          ? idType.trim()
          : request.idProof?.idType || 'Aadhaar Card',
        idNumber: idNumber !== undefined ? String(idNumber).trim() : request.idProof?.idNumber || '',
        originalName: req.file.originalname || 'id-proof',
        fileName: req.file.filename,
        mimeType: req.file.mimetype,
        size: req.file.size,
        uploadedAt: new Date(),
      };
    } else if (idType !== undefined || idNumber !== undefined) {
      if (!request.idProof) request.idProof = {};
      if (idType !== undefined && ALLOWED_ID_TYPES.includes(String(idType).trim())) {
        request.idProof.idType = String(idType).trim();
      }
      if (idNumber !== undefined) {
        request.idProof.idNumber = String(idNumber).trim();
      }
    }

    if (guestPhone !== undefined) request.guestPhone = guestPhone.trim();
    if (designation !== undefined) request.designation = designation.trim();
    if (institution !== undefined) request.institution = institution.trim();
    if (hostDepartment !== undefined) request.hostDepartment = hostDepartment.trim();
    if (hostFacultyRef !== undefined) request.hostFacultyRef = hostFacultyRef.trim();
    if (visitDate !== undefined) request.visitDate = visitDate.trim();
    if (purposeOfVisit !== undefined) request.purposeOfVisit = purposeOfVisit.trim();

    if (accommodation !== undefined) {
      request.accommodation.selected = Boolean(accommodation.selected);
      request.accommodation.checkInDate = accommodation.checkInDate || '';
      request.accommodation.checkOutDate = accommodation.checkOutDate || '';
      request.accommodation.roomType = accommodation.roomType || request.accommodation.roomType;
      request.accommodation.guestsCount = Number(accommodation.guestsCount) || 1;
      request.accommodation.gender = accommodation.selected ? (accommodation.gender || '').trim() : '';
      request.accommodation.specialRequests = (accommodation.specialRequests || '').trim();
    }

    if (food !== undefined) {
      request.food.selected = Boolean(food.selected);
      request.food.mealsRequired = Array.isArray(food.mealsRequired) ? food.mealsRequired : [];
    }

    if (transport !== undefined) {
      request.transport.selected = Boolean(transport.selected);
      request.transport.modeOfTransport = (transport.modeOfTransport || '').trim();
      request.transport.pickupLocation = (transport.pickupLocation || '').trim();
      request.transport.pickupDateTime = (transport.pickupDateTime || '').trim();
      request.transport.specialRequests = (transport.specialRequests || '').trim();
      if (transport.departure !== undefined) {
        const dep = sanitizeDepartureInput(transport.departure);
        request.transport.departure = {
          ...request.transport.departure?.toObject?.(),
          ...dep,
        };
      }
    }

    await request.save();

    return res.json({
      success: true,
      message: `Visit request #${request.referenceCode} updated successfully.`,
      request,
    });
  } catch (error) {
    safeDeleteFile(req.file?.path);
    console.error('Update guest request error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   DELETE /api/guest-requests/:id
// @desc    Allow logged-in guest to withdraw/cancel their own pending visit request
router.delete('/:id', verifyGuest, async (req, res) => {
  try {
    const { request, errorStatus, errorMessage } = await findOwnedRequest(req.params.id, req.user, true);
    if (errorStatus) {
      return res.status(errorStatus).json({ success: false, message: errorMessage });
    }

    if (request.idProof?.fileName) {
      safeDeleteFile(path.join(ID_PROOF_DIR, path.basename(request.idProof.fileName)));
    }
    await GuestRequest.findByIdAndDelete(request._id);

    return res.json({
      success: true,
      message: `Pending visit request #${request.referenceCode} has been withdrawn.`,
    });
  } catch (error) {
    console.error('Withdraw guest request error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
