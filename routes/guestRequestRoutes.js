const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');
const GuestRequest = require('../models/GuestRequest');
const { verifyToken, verifyGuest, escapeRegex, JWT_SECRET } = require('../middleware/auth');

// Optional authentication helper: extracts user if token provided, but doesn't block unauthenticated guests
const optionalAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      req.user = decoded;
    } catch (e) {
      // Token expired or invalid, continue as unauthenticated guest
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
  }
  return null;
}

// @route   POST /api/guest-requests
// @desc    Submit a new visit & facility request (Login-less by default, or attached to logged-in user)
router.post('/', optionalAuth, async (req, res) => {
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
      accommodation,
      food,
      transport,
      leisure,
    } = req.body;

    if (!guestName || !guestEmail) {
      return res.status(400).json({
        success: false,
        message: 'Guest full name and email address are required.',
      });
    }

    const dateError = validateVisitDates({ visitDate, accommodation });
    if (dateError) {
      return res.status(400).json({ success: false, message: dateError });
    }

    // Build the new request
    const validUserId =
      req.user && mongoose.Types.ObjectId.isValid(req.user.id) ? req.user.id : undefined;

    const newRequest = new GuestRequest({
      user: validUserId,
      guestName: guestName.trim(),
      guestEmail: guestEmail.trim().toLowerCase(),
      guestPhone: (guestPhone || '').trim(),
      designation: (designation || '').trim(),
      institution: (institution || '').trim(),
      hostDepartment: (hostDepartment || '').trim(),
      hostFacultyRef: (hostFacultyRef || '').trim(),
      visitDate: (visitDate || '').trim(),
      purposeOfVisit: (purposeOfVisit || '').trim(),
      accommodation: {
        selected: Boolean(accommodation?.selected),
        checkInDate: accommodation?.checkInDate || '',
        checkOutDate: accommodation?.checkOutDate || '',
        roomType: accommodation?.roomType || 'Standard Room',
        guestsCount: Number(accommodation?.guestsCount) || 1,
        specialRequests: accommodation?.specialRequests || '',
        allocatedRoom: '',
        status: 'pending',
      },
      food: {
        selected: Boolean(food?.selected),
        dietaryPreference: food?.dietaryPreference || 'Vegetarian (Mess Thali)',
        mealsRequired: Array.isArray(food?.mealsRequired) ? food.mealsRequired : [],
        specialDietaryNotes: food?.specialDietaryNotes || '',
        cateringStatus: 'pending',
      },
      transport: {
        selected: Boolean(transport?.selected),
        pickupLocation: transport?.pickupLocation || '',
        dropLocation: transport?.dropLocation || '',
        pickupDateTime: transport?.pickupDateTime || '',
        passengers: Number(transport?.passengers) || 1,
        vehiclePreference: transport?.vehiclePreference || 'Campus Shuttle',
        specialRequests: (transport?.specialRequests || '').trim(),
        allocatedVehicle: '',
        allocatedDriver: '',
        driverPhone: '',
        status: 'pending',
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

    // Trigger asynchronous email confirmation to guest (non-blocking)
    const emailService = require('../services/emailService');
    emailService.sendApplicationReceivedEmail(newRequest).catch((err) => {
      console.error('Email dispatch warning (Application Received):', err.message);
    });

    return res.status(201).json({
      success: true,
      message: `Your visit clearance request has been successfully submitted! An email notification has been dispatched.`,
      referenceCode: newRequest.referenceCode,
      request: newRequest,
    });
  } catch (error) {
    console.error('Error submitting guest request:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to record your request. ' + error.message,
    });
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
        message: 'For visitor privacy, email lookup requires signing in to your Guest Dashboard. Please enter your Reference Code (CTU-VIS-...) or sign in.',
      });
    }

    // Safely escape special regex characters to prevent ReDoS / Regex Injection
    const escapedQuery = escapeRegex(rawQuery);

    // Find strictly by referenceCode (case-insensitive) and omit internal notes/phone from unauthenticated response
    const request = await GuestRequest.findOne({
      referenceCode: { $regex: new RegExp(`^${escapedQuery}$`, 'i') },
    }).select(
      '-guestPhone -accommodation.adminNotes -food.adminNotes -transport.adminNotes -leisure.adminNotes'
    );

    if (!request) {
      return res.status(404).json({
        success: false,
        message: `No visit request found for "${rawQuery}". Please check your reference code.`,
      });
    }

    return res.json({
      success: true,
      request,
    });
  } catch (error) {
    console.error('Track error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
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
    const filter = { $or: orConditions };

    const requests = await GuestRequest.find(filter).sort({ createdAt: -1 });

    return res.json({
      success: true,
      count: requests.length,
      requests,
    });
  } catch (error) {
    console.error('My requests error:', error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

// Helper to load and authorize ownership of a guest's own request
async function findOwnedPendingRequest(requestId, user) {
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

  if (request.clearanceStatus !== 'pending') {
    return {
      errorStatus: 400,
      errorMessage: `This request has already been ${request.clearanceStatus} by the Dean Office and can no longer be modified.`,
    };
  }

  return { request };
}

// @route   PUT /api/guest-requests/:id
// @desc    Allow logged-in guest to edit their own pending visit request before Dean review
router.put('/:id', verifyGuest, async (req, res) => {
  try {
    const { request, errorStatus, errorMessage } = await findOwnedPendingRequest(req.params.id, req.user);
    if (errorStatus) {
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
      accommodation,
      food,
      transport,
    } = req.body;

    const dateError = validateVisitDates({
      visitDate: visitDate !== undefined ? visitDate : request.visitDate,
      accommodation: accommodation !== undefined ? accommodation : request.accommodation,
    });
    if (dateError) {
      return res.status(400).json({ success: false, message: dateError });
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
      request.accommodation.specialRequests = (accommodation.specialRequests || '').trim();
    }

    if (food !== undefined) {
      request.food.selected = Boolean(food.selected);
      request.food.dietaryPreference = food.dietaryPreference || 'Vegetarian (Mess Thali)';
      request.food.mealsRequired = Array.isArray(food.mealsRequired) ? food.mealsRequired : [];
      request.food.specialDietaryNotes = (food.specialDietaryNotes || '').trim();
    }

    if (transport !== undefined) {
      request.transport.selected = Boolean(transport.selected);
      request.transport.pickupLocation = (transport.pickupLocation || '').trim();
      request.transport.pickupDateTime = (transport.pickupDateTime || '').trim();
      request.transport.specialRequests = (transport.specialRequests || '').trim();
    }

    await request.save();

    return res.json({
      success: true,
      message: `Visit request #${request.referenceCode} updated successfully.`,
      request,
    });
  } catch (error) {
    console.error('Update guest request error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   DELETE /api/guest-requests/:id
// @desc    Allow logged-in guest to withdraw/cancel their own pending visit request
router.delete('/:id', verifyGuest, async (req, res) => {
  try {
    const { request, errorStatus, errorMessage } = await findOwnedPendingRequest(req.params.id, req.user);
    if (errorStatus) {
      return res.status(errorStatus).json({ success: false, message: errorMessage });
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
