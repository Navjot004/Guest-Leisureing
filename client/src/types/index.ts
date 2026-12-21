export interface User {
  _id: string;
  id?: string;
  name: string;
  email: string;
  phone?: string;
  staffId?: string;
  department?: string;
  designation?: string;
  role: 'guest' | 'vip' | 'staff' | 'dept_admin' | 'superadmin';
  status: 'active' | 'suspended';
  isDeptAdmin?: boolean;
  adminDepartment?: string;
  preferences?: string[];
  createdAt?: string;
  lastLogin?: string;
  isSuperAdmin?: boolean;
  mustChangePassword?: boolean;
}

export interface AuthResponse {
  success: boolean;
  message: string;
  token?: string;
  user?: User;
  redirectUrl?: string;
}

export interface AdminStats {
  totalUsers: number;
  activeUsers: number;
  suspendedUsers: number;
  vipUsers: number;
  guestUsers: number;
  totalServices?: number;
  totalBookings?: number;
  totalRevenue?: number;
}

export interface MongoInfo {
  status: string;
  readyState: number;
  database: string;
  host: string;
  uptime: number;
}

export interface VerifiedStaffMember {
  _id: string;
  srNo: number;
  staffId: string;
  name: string;
  department: string;
  designation: string;
  dateOfJoining: string;
  email: string;
  phone: string;
  category: string;
  isRegistered: boolean;
  registeredUserId?: string | null;
  createdAt?: string;
}

export interface VerifiedStaffStats {
  total: number;
  registered: number;
  pending: number;
  categories: {
    name: string;
    count: number;
    registered: number;
  }[];
}

export interface LeisureServiceItem {
  _id: string;
  title: string;
  category: 'Wellness & Spa' | 'Culinary & Dining' | 'Adventure & Water' | 'VIP Entertainment' | 'Sports & Golf' | string;
  price: number;
  duration: string;
  capacity: number;
  description: string;
  perks: string[];
  image: string;
  available: boolean;
  rating: number;
}

export interface DriverHistoryEntry {
  leg: 'arrival' | 'departure';
  vehicle?: string;
  driver?: string;
  driverPhone?: string;
  changedBy?: string;
  changedAt?: string;
}

export interface DepartureTransportInfo {
  selected: boolean;
  modeOfTransport?: string;
  pickupLocation?: string;
  dropLocation?: string;
  departureDateTime?: string;
  passengers?: number;
  vehiclePreference?: string;
  specialRequests?: string;
  allocatedVehicle?: string;
  allocatedDriver?: string;
  driverPhone?: string;
  status?: 'pending' | 'assigned' | 'in_transit' | 'completed' | 'cancelled';
  assignedBy?: string;
  adminNotes?: string;
}

export interface IdProofInfo {
  idType?: string;
  idNumber?: string;
  originalName?: string;
  mimeType?: string;
  size?: number;
  uploaded?: boolean;
  uploadedAt?: string | null;
}

export interface GateCheckInInfo {
  token?: string;
  checkedIn?: boolean;
  checkedInAt?: string | null;
  checkedInBy?: string;
  checkedOut?: boolean;
  checkedOutAt?: string | null;
  checkedOutBy?: string;
}

export interface GuestRequestItem {
  _id: string;
  user?: string;
  guestName: string;
  guestEmail: string;
  guestPhone?: string;
  designation?: string;
  institution?: string;
  hostDepartment?: string;
  hostFacultyRef?: string;
  visitDate?: string;
  purposeOfVisit?: string;
  referenceCode: string;
  idProof?: IdProofInfo;
  gateCheckIn?: GateCheckInInfo;
  clearanceStatus?: 'pending' | 'approved' | 'rejected';
  clearedBy?: string;
  clearanceNotes?: string;
  clearedAt?: string;
  accommodation?: {
    selected: boolean;
    checkInDate?: string;
    checkOutDate?: string;
    roomType?: string;
    guestsCount?: number;
    gender?: '' | 'Male' | 'Female' | 'Other' | 'Mixed / Group';
    specialRequests?: string;
    allocatedRoom?: string;
    assignedBy?: string;
    status?: 'pending' | 'allocated' | 'completed' | 'cancelled';
    adminNotes?: string;
  };
  food?: {
    selected: boolean;
    mealsRequired?: string[];
    cateringStatus?: 'pending' | 'arranged' | 'completed' | 'cancelled';
    assignedBy?: string;
    adminNotes?: string;
  };
  transport?: {
    selected: boolean;
    modeOfTransport?: string;
    pickupLocation?: string;
    dropLocation?: string;
    pickupDateTime?: string;
    passengers?: number;
    vehiclePreference?: string;
    specialRequests?: string;
    allocatedVehicle?: string;
    allocatedDriver?: string;
    driverPhone?: string;
    status?: 'pending' | 'assigned' | 'in_transit' | 'completed' | 'cancelled';
    assignedBy?: string;
    adminNotes?: string;
    driverHistory?: DriverHistoryEntry[];
    departure?: DepartureTransportInfo;
  };
  leisure?: {
    selected: boolean;
    activities?: string[];
    preferredDates?: string;
    specialRequests?: string;
    status?: 'pending' | 'confirmed' | 'completed' | 'cancelled';
    assignedBy?: string;
    adminNotes?: string;
  };
  createdAt?: string;
  updatedAt?: string;
}

export interface NotificationHeadRecipient {
  _id?: string;
  label: string;
  roleKey: string;
  email: string;
  phone: string;
  enabled: boolean;
  notifyOnSubmit: boolean;
  notifyOnDecision: boolean;
  notifyOnDeparture: boolean;
  notifyOnFacilityUpdate: boolean;
}

export const TRANSPORT_MODES = [
  'Flight',
  'Train',
  'Bus',
  'Personal Car',
  'Taxi / Cab',
  'University / Institutional Vehicle',
  'Auto / Local Transit',
  'Other',
] as const;

export const ID_PROOF_TYPES = [
  'Aadhaar Card',
  'PAN Card',
  'Passport',
  'Voter ID',
  'Driving License',
  'Institutional / Faculty ID',
] as const;

export const LODGING_GENDERS = [
  'Male',
  'Female',
  'Other',
  'Mixed / Group',
] as const;
