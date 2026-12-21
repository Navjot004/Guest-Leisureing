const express = require('express');
const router = express.Router();
const GuestRequest = require('../models/GuestRequest');
const notificationOrchestrator = require('../services/notificationOrchestrator');
const { verifyDeptAdmin, escapeRegex } = require('../middleware/auth');

// All routes here require strictly Department Admin privileges (Role is Role isolation)
router.use(verifyDeptAdmin);

const VALID_DESKS = ['accommodation', 'catering', 'transport'];

function normalizeDept(deptParam) {
  const d = (deptParam || '').toLowerCase().trim();
  if (d === 'food' || d === 'catering' || d === 'dining' || d.includes('cater') || d.includes('food') || d.includes('mess')) {
    return 'catering';
  }
  if (d === 'accommodation' || d === 'rooms' || d === 'housing' || d.includes('accom') || d.includes('hostel') || d.includes('room')) {
    return 'accommodation';
  }
  if (d === 'transport' || d === 'travel' || d === 'logistics' || d.includes('transport') || d.includes('shuttle')) {
    return 'transport';
  }
  return d;
}

function ensureDepartmentScope(req, res, next) {
  if (req.user?.role === 'superadmin' || req.user?.isSuperAdmin === true) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Caretaker Desks are restricted to Department Administrators only.',
    });
  }

  const isDeptAdmin = req.user.role === 'dept_admin' || req.user.isDeptAdmin === true;
  if (!isDeptAdmin) {
    return res.status(403).json({
      success: false,
      message: 'Forbidden. Department Administrator privileges required.',
    });
  }

  const requestedDept = normalizeDept(req.params.department);
  if (!VALID_DESKS.includes(requestedDept)) {
    return res.status(400).json({ success: false, message: 'Invalid department desk.' });
  }

  const rawDept = req.user.adminDepartment || req.user.department || '';
  const userDept = normalizeDept(rawDept);

  if (!VALID_DESKS.includes(userDept) || requestedDept !== userDept) {
    return res.status(403).json({
      success: false,
      message: `Access denied. You are only authorized for the "${rawDept || 'Unassigned'}" department desk.`,
    });
  }
  return next();
}

// @route   GET /api/dept-admin/profile
router.get('/profile', (req, res) => {
  return res.json({ success: true, user: req.user });
});

// @route   GET /api/dept-admin/:department/stats
router.get('/:department/stats', ensureDepartmentScope, async (req, res) => {
  try {
    const dept = normalizeDept(req.params.department);
    let total = 0;
    let pending = 0;
    let inProgress = 0;
    let completed = 0;

    const baseFilter = { clearanceStatus: 'approved' };

    if (dept === 'accommodation') {
      [total, pending, inProgress, completed] = await Promise.all([
        GuestRequest.countDocuments({ ...baseFilter, 'accommodation.selected': true }),
        GuestRequest.countDocuments({ ...baseFilter, 'accommodation.selected': true, 'accommodation.status': 'pending' }),
        GuestRequest.countDocuments({ ...baseFilter, 'accommodation.selected': true, 'accommodation.status': 'allocated' }),
        GuestRequest.countDocuments({ ...baseFilter, 'accommodation.selected': true, 'accommodation.status': 'completed' }),
      ]);
    } else if (dept === 'catering') {
      [total, pending, inProgress, completed] = await Promise.all([
        GuestRequest.countDocuments({ ...baseFilter, 'food.selected': true }),
        GuestRequest.countDocuments({ ...baseFilter, 'food.selected': true, 'food.cateringStatus': 'pending' }),
        GuestRequest.countDocuments({ ...baseFilter, 'food.selected': true, 'food.cateringStatus': 'arranged' }),
        GuestRequest.countDocuments({ ...baseFilter, 'food.selected': true, 'food.cateringStatus': 'completed' }),
      ]);
    } else if (dept === 'transport') {
      const anyTransport = {
        ...baseFilter,
        $or: [{ 'transport.selected': true }, { 'transport.departure.selected': true }],
      };
      [total, pending, inProgress, completed] = await Promise.all([
        GuestRequest.countDocuments(anyTransport),
        GuestRequest.countDocuments({
          ...baseFilter,
          $or: [
            { 'transport.selected': true, 'transport.status': 'pending' },
            { 'transport.departure.selected': true, 'transport.departure.status': 'pending' },
          ],
        }),
        GuestRequest.countDocuments({
          ...baseFilter,
          $or: [
            { 'transport.selected': true, 'transport.status': { $in: ['assigned', 'in_transit'] } },
            { 'transport.departure.selected': true, 'transport.departure.status': { $in: ['assigned', 'in_transit'] } },
          ],
        }),
        GuestRequest.countDocuments({
          ...baseFilter,
          $or: [
            { 'transport.selected': true, 'transport.status': 'completed' },
            { 'transport.departure.selected': true, 'transport.departure.status': 'completed' },
          ],
        }),
      ]);
    }

    return res.json({
      success: true,
      stats: { department: dept, total, pending, inProgress, completed },
    });
  } catch (error) {
    console.error('Error fetching department stats:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   GET /api/dept-admin/:department/requests
router.get('/:department/requests', ensureDepartmentScope, async (req, res) => {
  try {
    const dept = normalizeDept(req.params.department);
    const { status, search } = req.query;

    const filter = { clearanceStatus: 'approved' };

    if (dept === 'accommodation') {
      filter['accommodation.selected'] = true;
      if (status && status !== 'all') {
        filter['accommodation.status'] = status;
      }
    } else if (dept === 'catering') {
      filter['food.selected'] = true;
      if (status && status !== 'all') {
        filter['food.cateringStatus'] = status;
      }
    } else if (dept === 'transport') {
      const transportOr = [{ 'transport.selected': true }, { 'transport.departure.selected': true }];
      if (status && status !== 'all') {
        filter.$or = [
          { 'transport.selected': true, 'transport.status': status },
          { 'transport.departure.selected': true, 'transport.departure.status': status },
        ];
      } else {
        filter.$or = transportOr;
      }
    }

    if (search && search.trim()) {
      const q = escapeRegex(search.trim());
      const searchOr = [
        { guestName: { $regex: q, $options: 'i' } },
        { guestEmail: { $regex: q, $options: 'i' } },
        { guestPhone: { $regex: q, $options: 'i' } },
        { designation: { $regex: q, $options: 'i' } },
        { institution: { $regex: q, $options: 'i' } },
        { referenceCode: { $regex: q, $options: 'i' } },
      ];
      if (filter.$or) {
        const existingOr = filter.$or;
        delete filter.$or;
        filter.$and = [{ $or: existingOr }, { $or: searchOr }];
      } else {
        filter.$or = searchOr;
      }
    }

    const requests = await GuestRequest.find(filter).sort({ createdAt: -1 });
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
      department: dept,
      count: sanitized.length,
      requests: sanitized,
    });
  } catch (error) {
    console.error('Error fetching department requests:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

// @route   PUT /api/dept-admin/:department/requests/:id/assign
// @desc    Assign resources, change driver details (arrival or departure), and update department status
router.put('/:department/requests/:id/assign', ensureDepartmentScope, async (req, res) => {
  try {
    const dept = normalizeDept(req.params.department);
    const request = await GuestRequest.findById(req.params.id);

    if (!request) {
      return res.status(404).json({ success: false, message: 'Guest request not found.' });
    }

    const { assignmentData } = req.body;
    if (!assignmentData) {
      return res.status(400).json({ success: false, message: 'Missing assignment data.' });
    }

    const adminName = req.user?.name || 'Department Administrator';
    let leg = 'arrival';
    let isDriverChange = false;
    let previousDriver = null;

    if (dept === 'accommodation') {
      if (assignmentData.allocatedRoom !== undefined) {
        request.accommodation.allocatedRoom = assignmentData.allocatedRoom.trim();
      }
      if (assignmentData.status !== undefined) {
        request.accommodation.status = assignmentData.status;
      }
      if (assignmentData.adminNotes !== undefined) {
        request.accommodation.adminNotes = assignmentData.adminNotes.trim();
      }
      request.accommodation.assignedBy = adminName;
    } else if (dept === 'catering') {
      if (assignmentData.cateringStatus !== undefined) {
        request.food.cateringStatus = assignmentData.cateringStatus;
      }
      if (assignmentData.adminNotes !== undefined) {
        request.food.adminNotes = assignmentData.adminNotes.trim();
      }
      request.food.assignedBy = adminName;
    } else if (dept === 'transport') {
      leg = assignmentData.leg === 'departure' ? 'departure' : 'arrival';
      if (leg === 'departure' && !request.transport.departure) {
        request.transport.departure = {};
      }
      const target = leg === 'departure' ? request.transport.departure : request.transport;

      const prevVehicle = (target.allocatedVehicle || '').trim();
      const prevDriver = (target.allocatedDriver || '').trim();
      const prevPhone = (target.driverPhone || '').trim();
      const hadPreviousDriver = Boolean(prevVehicle || prevDriver || prevPhone);

      const nextVehicle =
        assignmentData.allocatedVehicle !== undefined ? assignmentData.allocatedVehicle.trim() : prevVehicle;
      const nextDriver =
        assignmentData.allocatedDriver !== undefined ? assignmentData.allocatedDriver.trim() : prevDriver;
      const nextPhone =
        assignmentData.driverPhone !== undefined ? assignmentData.driverPhone.trim() : prevPhone;

      if (
        hadPreviousDriver &&
        (nextVehicle !== prevVehicle || nextDriver !== prevDriver || nextPhone !== prevPhone)
      ) {
        isDriverChange = true;
        previousDriver = {
          vehicle: prevVehicle,
          driver: prevDriver,
          driverPhone: prevPhone,
        };
        if (!Array.isArray(request.transport.driverHistory)) {
          request.transport.driverHistory = [];
        }
        request.transport.driverHistory.push({
          leg,
          vehicle: prevVehicle,
          driver: prevDriver,
          driverPhone: prevPhone,
          changedBy: adminName,
          changedAt: new Date(),
        });
      }

      if (assignmentData.allocatedVehicle !== undefined) target.allocatedVehicle = nextVehicle;
      if (assignmentData.allocatedDriver !== undefined) target.allocatedDriver = nextDriver;
      if (assignmentData.driverPhone !== undefined) target.driverPhone = nextPhone;
      if (assignmentData.status !== undefined) target.status = assignmentData.status;
      if (assignmentData.adminNotes !== undefined) target.adminNotes = assignmentData.adminNotes.trim();
      target.assignedBy = adminName;
    }

    request.updatedAt = new Date();
    await request.save();

    const facilityType = dept === 'catering' ? 'food' : dept;
    const activeStatus =
      dept === 'accommodation'
        ? request.accommodation?.status
        : dept === 'catering'
          ? request.food?.cateringStatus
          : leg === 'departure'
            ? request.transport?.departure?.status
            : request.transport?.status;

    const shouldNotifyAllotment =
      isDriverChange || ['allocated', 'arranged', 'assigned', 'in_transit'].includes(activeStatus);

    if (shouldNotifyAllotment) {
      const targetTransport =
        leg === 'departure' ? request.transport?.departure || {} : request.transport || {};
      notificationOrchestrator.notifyFacilityUpdate(request, facilityType, {
        leg,
        isDriverChange,
        previousDriver,
        roomNumber: request.accommodation?.allocatedRoom,
        assignedBy: adminName,
        vehicle: targetTransport.allocatedVehicle,
        driver: targetTransport.allocatedDriver,
        driverPhone: targetTransport.driverPhone,
      });
    }

    return res.json({
      success: true,
      message: isDriverChange
        ? `Updated ${leg} driver details for ${request.guestName}. Email & WhatsApp notifications sent!`
        : shouldNotifyAllotment
          ? `Updated ${dept} assignment for ${request.guestName}. Email & WhatsApp notifications sent.`
          : `Updated ${dept} status for ${request.guestName}.`,
      request,
    });
  } catch (error) {
    console.error('Error assigning department resources:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
});

module.exports = router;
