const mongoose = require('mongoose');
const crypto = require('crypto');

const driverHistoryEntrySchema = new mongoose.Schema(
  {
    leg: { type: String, enum: ['arrival', 'departure'], default: 'arrival' },
    vehicle: { type: String, default: '' },
    driver: { type: String, default: '' },
    driverPhone: { type: String, default: '' },
    changedBy: { type: String, default: '' },
    changedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const guestRequestSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: false,
  },
  guestName: {
    type: String,
    required: [true, 'Guest name is required'],
    trim: true,
  },
  guestEmail: {
    type: String,
    required: [true, 'Guest email is required'],
    trim: true,
    lowercase: true,
  },
  guestPhone: {
    type: String,
    trim: true,
    default: '',
  },
  designation: {
    type: String,
    trim: true,
    default: '',
  },
  institution: {
    type: String,
    trim: true,
    default: '',
  },
  hostDepartment: {
    type: String,
    trim: true,
    default: '',
  },
  hostFacultyRef: {
    type: String,
    trim: true,
    default: '',
  },
  visitDate: {
    type: String,
    default: '',
  },
  purposeOfVisit: {
    type: String,
    trim: true,
    default: '',
  },
  referenceCode: {
    type: String,
    unique: true,
  },

  // Guest ID Proof Upload Metadata (stored securely outside public static path)
  idProof: {
    idType: {
      type: String,
      enum: [
        '',
        'Aadhaar Card',
        'PAN Card',
        'Passport',
        'Voter ID',
        'Driving License',
        'Institutional / Faculty ID',
      ],
      default: '',
    },
    idNumber: { type: String, default: '', trim: true },
    originalName: { type: String, default: '' },
    fileName: { type: String, default: '' },
    mimeType: { type: String, default: '' },
    size: { type: Number, default: 0 },
    uploadedAt: { type: Date, default: null },
  },

  // Gate QR Code Check-In / Check-Out Tracking
  gateCheckIn: {
    token: { type: String, default: '' },
    checkedIn: { type: Boolean, default: false },
    checkedInAt: { type: Date, default: null },
    checkedInBy: { type: String, default: '' },
    checkedOut: { type: Boolean, default: false },
    checkedOutAt: { type: Date, default: null },
    checkedOutBy: { type: String, default: '' },
  },

  // 0. Super Admin University Clearance Gatekeeper
  clearanceStatus: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending',
    index: true,
  },
  clearedBy: {
    type: String,
    default: '',
  },
  clearanceNotes: {
    type: String,
    default: '',
  },
  clearedAt: {
    type: Date,
    default: null,
  },

  // 1. Accommodation Requirement
  accommodation: {
    selected: { type: Boolean, default: false },
    checkInDate: { type: String, default: '' },
    checkOutDate: { type: String, default: '' },
    roomType: { type: String, default: 'Standard Room' },
    guestsCount: { type: Number, default: 1 },
    gender: {
      type: String,
      enum: ['', 'Male', 'Female', 'Other', 'Mixed / Group'],
      default: '',
    },
    specialRequests: { type: String, default: '' },
    allocatedRoom: { type: String, default: '' },
    assignedBy: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'allocated', 'completed', 'cancelled'],
      default: 'pending',
    },
    adminNotes: { type: String, default: '' },
  },

  // 2. Food & Dining Requirement (Dietary preference & dietary remarks removed)
  food: {
    selected: {
      type: Boolean,
      default: false,
    },
    mealsRequired: {
      type: [String],
      default: [],
    },
    cateringStatus: {
      type: String,
      enum: ['pending', 'arranged', 'completed', 'cancelled'],
      default: 'pending',
    },
    assignedBy: {
      type: String,
      default: '',
    },
    adminNotes: {
      type: String,
      default: '',
    },
  },

  // 3. Transport Requirement (Arrival + Optional Departure)
  transport: {
    selected: { type: Boolean, default: false },
    modeOfTransport: { type: String, default: '' },
    pickupLocation: { type: String, default: '' },
    dropLocation: { type: String, default: '' },
    pickupDateTime: { type: String, default: '' },
    passengers: { type: Number, default: 1 },
    vehiclePreference: { type: String, default: 'Campus Shuttle' },
    specialRequests: { type: String, default: '' },
    allocatedVehicle: { type: String, default: '' },
    allocatedDriver: { type: String, default: '' },
    driverPhone: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'assigned', 'in_transit', 'completed', 'cancelled'],
      default: 'pending',
    },
    assignedBy: { type: String, default: '' },
    adminNotes: { type: String, default: '' },

    // Audit trail whenever transport officer changes driver/vehicle details
    driverHistory: {
      type: [driverHistoryEntrySchema],
      default: [],
    },

    // Optional departure / return transport (can be filled initially or requested later)
    departure: {
      selected: { type: Boolean, default: false },
      modeOfTransport: { type: String, default: '' },
      pickupLocation: { type: String, default: '' },
      dropLocation: { type: String, default: '' },
      departureDateTime: { type: String, default: '' },
      passengers: { type: Number, default: 1 },
      vehiclePreference: { type: String, default: 'Campus Shuttle' },
      specialRequests: { type: String, default: '' },
      allocatedVehicle: { type: String, default: '' },
      allocatedDriver: { type: String, default: '' },
      driverPhone: { type: String, default: '' },
      status: {
        type: String,
        enum: ['pending', 'assigned', 'in_transit', 'completed', 'cancelled'],
        default: 'pending',
      },
      assignedBy: { type: String, default: '' },
      adminNotes: { type: String, default: '' },
    },
  },

  // 4. Leisure & Recreation Requirement
  leisure: {
    selected: { type: Boolean, default: false },
    activities: { type: [String], default: [] },
    preferredDates: { type: String, default: '' },
    specialRequests: { type: String, default: '' },
    status: {
      type: String,
      enum: ['pending', 'confirmed', 'completed', 'cancelled'],
      default: 'pending',
    },
    assignedBy: { type: String, default: '' },
    adminNotes: { type: String, default: '' },
  },

  createdAt: {
    type: Date,
    default: Date.now,
  },
  updatedAt: {
    type: Date,
    default: Date.now,
  },
});

guestRequestSchema.pre('save', function (next) {
  if (!this.referenceCode) {
    const randomSuffix = crypto.randomBytes(4).toString('hex').toUpperCase();
    this.referenceCode = 'CTU-VIS-' + randomSuffix;
  }
  if (!this.gateCheckIn) {
    this.gateCheckIn = {};
  }
  if (!this.gateCheckIn.token) {
    this.gateCheckIn.token = crypto.randomBytes(16).toString('hex');
  }
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('GuestRequest', guestRequestSchema);
