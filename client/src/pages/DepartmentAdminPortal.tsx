import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import type { User, GuestRequestItem } from '../types';
import {
  BedIcon,
  UtensilsIcon,
  CarIcon,
  RefreshIcon,
  FileSpreadsheetIcon,
  CheckIcon,
} from '../components/Icons';

interface DepartmentAdminPortalProps {
  currentUser: User | null;
  token: string | null;
  onLogout: () => void;
}

export type DepartmentKey = 'accommodation' | 'catering' | 'transport';

interface DepartmentMeta {
  key: DepartmentKey;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  themeColor: string;
  themeBg: string;
  badgeLabel: string;
}

const DEPARTMENTS: Record<DepartmentKey, DepartmentMeta> = {
  accommodation: {
    key: 'accommodation',
    title: 'Hostel & Transit Room Allotment Desk',
    subtitle: 'Faculty transit quarters, hostel guest wing allocations & stay approvals',
    icon: <BedIcon size={20} color="#1E3A8A" />,
    themeColor: '#1E3A8A',
    themeBg: '#EFF6FF',
    badgeLabel: 'HOSTEL & HOUSING DESK',
  },
  catering: {
    key: 'catering',
    title: 'Campus Mess & Canteen Meal Desk',
    subtitle: 'Hostel mess passes, dietary thali arrangements & dining coupons',
    icon: <UtensilsIcon size={20} color="#059669" />,
    themeColor: '#059669',
    themeBg: '#ECFDF5',
    badgeLabel: 'CAMPUS MESS DESK',
  },
  transport: {
    key: 'transport',
    title: 'Campus Shuttle & Gate Pickup Desk',
    subtitle: 'University gate-to-department shuttles & station arrival pool',
    icon: <CarIcon size={20} color="#2563EB" />,
    themeColor: '#2563EB',
    themeBg: '#EFF6FF',
    badgeLabel: 'CAMPUS TRANSPORT DESK',
  },
};

export const DepartmentAdminPortal: React.FC<DepartmentAdminPortalProps> = ({
  currentUser,
  token,
  onLogout,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { dept } = useParams<{ dept?: string }>();

  // Lock strictly to the logged-in Department Admin's assigned department
  const resolveDeptKey = (): DepartmentKey => {
    if (currentUser) {
      const userDept = (currentUser.adminDepartment || currentUser.department || '').toLowerCase();
      if (userDept.includes('cater') || userDept.includes('food') || userDept.includes('dining') || userDept.includes('mess')) return 'catering';
      if (userDept.includes('transport') || userDept.includes('shuttle')) return 'transport';
      return 'accommodation';
    }

    const raw = (dept || location.pathname.split('/').pop() || '').toLowerCase();
    if (raw === 'catering' || raw === 'food' || raw === 'dining') return 'catering';
    if (raw === 'transport' || raw === 'shuttle') return 'transport';
    return 'accommodation';
  };

  const activeDeptKey = resolveDeptKey();
  const activeMeta = DEPARTMENTS[activeDeptKey];

  // Requests state
  const [requests, setRequests] = useState<GuestRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Filters
  const [statusTab, setStatusTab] = useState<'pending' | 'allocated' | 'all'>('pending');
  const [searchTerm, setSearchTerm] = useState('');

  const [inlineAllotments, setInlineAllotments] = useState<
    Record<string, { room: string; notes: string; status: string; vehicle: string; driver: string; driverPhone: string }>
  >({});
  const [savingId, setSavingId] = useState<string | null>(null);

  // Auto redirect department admins if they try to access a desk outside their jurisdiction
  useEffect(() => {
    if (currentUser) {
      const myDept = resolveDeptKey();
      const raw = (dept || location.pathname.split('/').pop() || '').toLowerCase();
      const norm = raw === 'food' || raw === 'dining' ? 'catering' : raw;
      if (norm && norm !== myDept) {
        navigate(`/dept-admin/${myDept}`, { replace: true });
      }
    }
  }, [dept, currentUser]);

  useEffect(() => {
    if (token) {
      loadDepartmentData();
    }
  }, [activeDeptKey, token]);

  const loadDepartmentData = async () => {
    try {
      setLoading(true);
      setFeedback(null);

      const reqRes = await fetch(`/api/dept-admin/${activeDeptKey}/requests`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      const reqData = await reqRes.json();
      if (reqData.success && Array.isArray(reqData.requests)) {
        setRequests(reqData.requests);
        // Initialize inline allotment state for all loaded requests
        const initialMap: Record<string, { room: string; notes: string; status: string; vehicle: string; driver: string; driverPhone: string }> = {};
        reqData.requests.forEach((r: GuestRequestItem) => {
          initialMap[r._id] = {
            room: r.accommodation?.allocatedRoom || '',
            notes: r.accommodation?.adminNotes || r.food?.adminNotes || r.transport?.adminNotes || '',
            status: r.accommodation?.status || r.food?.cateringStatus || r.transport?.status || 'pending',
            vehicle: r.transport?.allocatedVehicle || '',
            driver: r.transport?.allocatedDriver || '',
            driverPhone: r.transport?.driverPhone || '',
          };
        });
        setInlineAllotments(initialMap);
      } else {
        setFeedback({ text: reqData.message || 'Error loading requests', type: 'error' });
      }
    } catch (err: any) {
      setFeedback({ text: 'Error connecting to department service: ' + err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateAllocation = async (requestId: string, overrideStatus?: string) => {
    try {
      setSavingId(requestId);
      const reqItem = requests.find((r) => r._id === requestId);
      if (!reqItem) return;

      const currentForm = inlineAllotments[requestId] || {
        room: '',
        notes: '',
        status: 'allocated',
        vehicle: '',
        driver: '',
        driverPhone: '',
      };
      const newStatus = overrideStatus || currentForm.status || 'allocated';

      if (
        activeDeptKey === 'transport' &&
        newStatus === 'allocated' &&
        (!currentForm.vehicle.trim() || !currentForm.driver.trim() || !currentForm.driverPhone.trim())
      ) {
        throw new Error('Enter the vehicle number, driver name, and driver phone before approving this request.');
      }

      let assignmentData: Record<string, string> = {};
      if (activeDeptKey === 'accommodation') {
        assignmentData = {
          allocatedRoom: currentForm.room || 'Room 101',
          status: newStatus,
          adminNotes: currentForm.notes,
        };
      } else if (activeDeptKey === 'catering') {
        assignmentData = {
          cateringStatus: newStatus === 'allocated' ? 'arranged' : newStatus,
          adminNotes: currentForm.notes,
        };
      } else if (activeDeptKey === 'transport') {
        assignmentData = {
          allocatedVehicle: currentForm.vehicle,
          allocatedDriver: currentForm.driver,
          driverPhone: currentForm.driverPhone,
          status: newStatus === 'allocated' ? 'assigned' : newStatus,
          adminNotes: currentForm.notes,
        };
      }

      const res = await fetch(`/api/dept-admin/${activeDeptKey}/requests/${requestId}/assign`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ assignmentData }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update record.');
      }

      setFeedback({
        text: `Updated stay status for ${reqItem.guestName} (${reqItem.referenceCode}) successfully!`,
        type: 'success',
      });
      loadDepartmentData();
    } catch (err: any) {
      setFeedback({ text: err.message || 'Error updating status.', type: 'error' });
    } finally {
      setSavingId(null);
    }
  };

  // Filter requests based on status tab and search
  const filteredRequests = requests.filter((r) => {
    let currentStatus = 'pending';
    if (activeDeptKey === 'accommodation') {
      currentStatus = r.accommodation?.status || 'pending';
    } else if (activeDeptKey === 'catering') {
      currentStatus = r.food?.cateringStatus === 'arranged' ? 'allocated' : (r.food?.cateringStatus || 'pending');
    } else if (activeDeptKey === 'transport') {
      const tStatus = r.transport?.status || 'pending';
      currentStatus = tStatus === 'assigned' || tStatus === 'in_transit' ? 'allocated' : tStatus;
    }

    if (statusTab === 'pending' && currentStatus !== 'pending') return false;
    if (statusTab === 'allocated' && currentStatus !== 'allocated' && currentStatus !== 'completed') return false;

    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    return (
      r.guestName.toLowerCase().includes(q) ||
      (r.referenceCode || '').toLowerCase().includes(q) ||
      (r.institution || '').toLowerCase().includes(q) ||
      (r.hostDepartment || '').toLowerCase().includes(q) ||
      (r.purposeOfVisit || '').toLowerCase().includes(q) ||
      (r.guestEmail || '').toLowerCase().includes(q)
    );
  });

  const pendingCount = requests.filter((r) => {
    if (activeDeptKey === 'accommodation') return (r.accommodation?.status || 'pending') === 'pending';
    if (activeDeptKey === 'catering') return (r.food?.cateringStatus || 'pending') === 'pending';
    return (r.transport?.status || 'pending') === 'pending';
  }).length;

  const allocatedCount = requests.filter((r) => {
    if (activeDeptKey === 'accommodation') return r.accommodation?.status === 'allocated' || r.accommodation?.status === 'completed';
    if (activeDeptKey === 'catering') return r.food?.cateringStatus === 'arranged' || r.food?.cateringStatus === 'completed';
    return ['assigned', 'in_transit', 'completed'].includes(r.transport?.status || '');
  }).length;

  const csvCell = (val: string | number | undefined) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const handleExportCSV = () => {
    let headers: string[] = [];
    let rows: string[][] = [];

    const baseHeaders = ['Ref Code', 'Guest Name', 'Email', 'Phone', 'Visitor Category', 'Host Dept / Purpose'];

    if (activeDeptKey === 'accommodation') {
      headers = [...baseHeaders, 'Check-In', 'Check-Out', 'Room Type', 'Guests', 'Allotted Room', 'Status', 'Notes'];
      rows = filteredRequests.map((r) => [
        csvCell(r.referenceCode),
        csvCell(r.guestName),
        csvCell(r.guestEmail),
        csvCell(r.guestPhone),
        csvCell(r.designation || 'Visitor'),
        csvCell(r.hostDepartment ? `${r.hostDepartment}: ${r.purposeOfVisit || ''}` : r.purposeOfVisit),
        csvCell(r.accommodation?.checkInDate),
        csvCell(r.accommodation?.checkOutDate),
        csvCell(r.accommodation?.roomType || 'Faculty Transit Room'),
        csvCell(r.accommodation?.guestsCount || 1),
        csvCell(r.accommodation?.allocatedRoom || 'Unassigned'),
        csvCell(r.accommodation?.status || 'pending'),
        csvCell(r.accommodation?.adminNotes),
      ]);
    } else if (activeDeptKey === 'catering') {
      headers = [...baseHeaders, 'Visit Date', 'Dietary Preference', 'Meals Required', 'Dietary Remarks', 'Catering Status', 'Mess Coupon / Notes'];
      rows = filteredRequests.map((r) => [
        csvCell(r.referenceCode),
        csvCell(r.guestName),
        csvCell(r.guestEmail),
        csvCell(r.guestPhone),
        csvCell(r.designation || 'Visitor'),
        csvCell(r.hostDepartment ? `${r.hostDepartment}: ${r.purposeOfVisit || ''}` : r.purposeOfVisit),
        csvCell(r.visitDate || r.accommodation?.checkInDate),
        csvCell(r.food?.dietaryPreference || 'Vegetarian (Mess Thali)'),
        csvCell((r.food?.mealsRequired || []).join(' | ')),
        csvCell(r.food?.specialDietaryNotes),
        csvCell(r.food?.cateringStatus || 'pending'),
        csvCell(r.food?.adminNotes),
      ]);
    } else {
      headers = [...baseHeaders, 'Pickup Location', 'Pickup Date/Time', 'Travel Details', 'Vehicle No.', 'Driver Name', 'Driver Phone', 'Status'];
      rows = filteredRequests.map((r) => [
        csvCell(r.referenceCode),
        csvCell(r.guestName),
        csvCell(r.guestEmail),
        csvCell(r.guestPhone),
        csvCell(r.designation || 'Visitor'),
        csvCell(r.hostDepartment ? `${r.hostDepartment}: ${r.purposeOfVisit || ''}` : r.purposeOfVisit),
        csvCell(r.transport?.pickupLocation || 'University Main Gate'),
        csvCell(r.transport?.pickupDateTime),
        csvCell(r.transport?.specialRequests),
        csvCell(r.transport?.allocatedVehicle || 'Unassigned'),
        csvCell(r.transport?.allocatedDriver),
        csvCell(r.transport?.driverPhone),
        csvCell(r.transport?.status || 'pending'),
      ]);
    }

    const csvContent = [headers.join(','), ...rows.map((row) => row.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${activeDeptKey}_applications_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div style={{ background: 'var(--canvas)', minHeight: '100vh', padding: '1.5rem 1rem' }}>
      <div style={{ maxWidth: '1180px', margin: '0 auto' }}>
        {/* Top Header Card */}
        <div className="uni-card" style={{ marginBottom: '1.25rem', padding: '1.25rem 1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '44px',
                  height: '44px',
                  borderRadius: '8px',
                  background: activeMeta.themeBg,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: `1px solid ${activeMeta.themeColor}33`,
                }}
              >
                {activeMeta.icon}
              </div>
              <div>
                <span className="uni-room-tag" style={{ background: activeMeta.themeBg, color: activeMeta.themeColor }}>
                  {activeMeta.badgeLabel}
                </span>
                <h1 style={{ fontSize: '1.35rem', fontWeight: 700, color: '#0F172A', margin: '2px 0 0' }}>
                  {activeMeta.title}
                </h1>
                <p style={{ fontSize: '0.8125rem', color: '#64748B', margin: 0 }}>
                  {activeMeta.subtitle}
                </p>
              </div>
            </div>

            {/* Operator Actions */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={loadDepartmentData}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <RefreshIcon size={14} />
                <span>Refresh</span>
              </button>

              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={onLogout}
              >
                Sign Out
              </button>
            </div>
          </div>

          {/* Assigned Department Desk Indicator (Role is Role isolation) */}
          <div
            style={{
              marginTop: '1.25rem',
              paddingTop: '0.875rem',
              borderTop: '1px solid #E2E8F0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '12px',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Assigned Department Desk:</span>
              <strong style={{ fontSize: '0.8125rem', color: '#1E3A8A' }}>{activeMeta.title}</strong>
            </div>

            <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
              Logged in: <strong>{currentUser?.name || 'Staff Member'}</strong> ({currentUser?.email})
            </div>
          </div>
        </div>

        {/* Feedback message */}
        {feedback && (
          <div
            style={{
              padding: '12px 16px',
              borderRadius: '6px',
              background: feedback.type === 'error' ? '#FEF2F2' : '#ECFDF5',
              color: feedback.type === 'error' ? '#991B1B' : '#065F46',
              border: `1px solid ${feedback.type === 'error' ? '#FECACA' : '#A7F3D0'}`,
              marginBottom: '1rem',
              fontSize: '0.875rem',
            }}
          >
            {feedback.text}
          </div>
        )}

        {/* Control Bar: Status Tabs & Search */}
        <div className="uni-card" style={{ marginBottom: '1.25rem', padding: '10px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`uni-tab-btn ${statusTab === 'pending' ? 'active' : ''}`}
                onClick={() => setStatusTab('pending')}
                style={{ padding: '6px 14px', fontSize: '0.8125rem' }}
              >
                <span>🟡 Pending Action ({pendingCount})</span>
              </button>

              <button
                type="button"
                className={`uni-tab-btn ${statusTab === 'allocated' ? 'active' : ''}`}
                onClick={() => setStatusTab('allocated')}
                style={{ padding: '6px 14px', fontSize: '0.8125rem' }}
              >
                <span>🟢 Allotted & Active ({allocatedCount})</span>
              </button>

              <button
                type="button"
                className={`uni-tab-btn ${statusTab === 'all' ? 'active' : ''}`}
                onClick={() => setStatusTab('all')}
                style={{ padding: '6px 14px', fontSize: '0.8125rem' }}
              >
                <span>All Applications ({requests.length})</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                className="input-text"
                placeholder="Search guest, code, department..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                style={{ height: '34px', width: '240px', fontSize: '0.8125rem' }}
              />

              <button
                type="button"
                className="btn btn-sm btn-secondary"
                onClick={handleExportCSV}
                title="Export applications as CSV"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <FileSpreadsheetIcon size={14} />
                <span>Export</span>
              </button>
            </div>
          </div>
        </div>

        {/* Request List */}
        {loading ? (
          <div className="uni-card" style={{ padding: '3rem', textAlign: 'center', color: '#64748B' }}>
            <RefreshIcon size={24} />
            <div style={{ marginTop: '8px', fontSize: '0.875rem' }}>Loading campus requests...</div>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="uni-card" style={{ padding: '3rem', textAlign: 'center', color: '#64748B' }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#0F172A', marginBottom: '4px' }}>
              No requests found in this view
            </div>
            <p style={{ fontSize: '0.8125rem', margin: 0 }}>
              {statusTab === 'pending'
                ? 'All incoming requests for this desk have been processed! Great job.'
                : 'Try clearing your search query or switching tabs.'}
            </p>
          </div>
        ) : (
          <div>
            {filteredRequests.map((r) => {
              const currentInline = inlineAllotments[r._id] || {
                room: '',
                notes: '',
                status: 'pending',
                vehicle: '',
                driver: '',
                driverPhone: '',
              };
              const departmentStatus =
                activeDeptKey === 'accommodation'
                  ? r.accommodation?.status || 'pending'
                  : activeDeptKey === 'catering'
                    ? r.food?.cateringStatus || 'pending'
                    : r.transport?.status || 'pending';
              const isCompleted = departmentStatus === 'completed';
              const isCancelled = departmentStatus === 'cancelled';
              const isAllocated =
                activeDeptKey === 'accommodation'
                  ? r.accommodation?.status === 'allocated' || r.accommodation?.status === 'completed'
                  : activeDeptKey === 'catering'
                  ? r.food?.cateringStatus === 'arranged' || r.food?.cateringStatus === 'completed'
                  : r.transport?.status === 'assigned' ||
                    r.transport?.status === 'in_transit' ||
                    r.transport?.status === 'completed';

              return (
                <div key={r._id} className="dept-request-card">
                  {/* Top Bar of Request */}
                  <div className="dept-request-top">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
                          {r.guestName}
                        </span>
                        <span
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 600,
                            padding: '2px 8px',
                            borderRadius: '4px',
                            background: '#EFF6FF',
                            color: '#1E3A8A',
                          }}
                        >
                          {r.designation || 'Academic Visitor'}
                        </span>
                        <span style={{ fontSize: '0.75rem', color: '#64748B' }}>
                          • Ref: <strong style={{ color: '#1E3A8A' }}>{r.referenceCode}</strong>
                        </span>
                      </div>
                      <div style={{ fontSize: '0.8125rem', color: '#475569', marginTop: '2px' }}>
                        {r.institution ? `${r.institution} • ` : ''}
                        Email: {r.guestEmail} • Phone: {r.guestPhone || 'N/A'}
                      </div>
                    </div>

                    <div>
                      <span
                        style={{
                          display: 'inline-block',
                          padding: '4px 10px',
                          borderRadius: '12px',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          background: isCancelled ? '#FEF2F2' : isAllocated ? '#ECFDF5' : '#FEF3C7',
                          color: isCancelled ? '#991B1B' : isAllocated ? '#065F46' : '#92400E',
                        }}
                      >
                        {isCancelled
                          ? 'Declined'
                          : isCompleted
                            ? 'Completed'
                            : isAllocated
                              ? '✓ Allotted & Approved'
                              : '🟡 Awaiting Allocation'}
                      </span>
                    </div>
                  </div>

                  {/* Purpose & Schedule Meta */}
                  <div className="dept-request-meta-grid">
                    <div>
                      <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                        Host Dept & Purpose
                      </div>
                      {r.hostDepartment && (
                        <div style={{ fontSize: '0.75rem', color: '#1E3A8A', fontWeight: 600, marginTop: '2px' }}>
                          {r.hostDepartment}{r.hostFacultyRef ? ` • Ref: ${r.hostFacultyRef}` : ''}
                        </div>
                      )}
                      <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                        {r.purposeOfVisit || 'Academic Consultation'}
                      </div>
                    </div>

                    {activeDeptKey === 'accommodation' ? (
                      <>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                            Stay Schedule
                          </div>
                          <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                            {r.accommodation?.checkInDate || 'TBD'} to {r.accommodation?.checkOutDate || 'TBD'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                            {r.accommodation?.guestsCount || 1} Guest(s)
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                            Requested Lodging
                          </div>
                          <div style={{ fontSize: '0.8125rem', color: '#0F172A', marginTop: '2px' }}>
                            🛏️ {r.accommodation?.roomType || 'On-Campus Lodging'}
                          </div>
                          {r.accommodation?.specialRequests && (
                            <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                              Note: {r.accommodation.specialRequests}
                            </div>
                          )}
                        </div>
                      </>
                    ) : activeDeptKey === 'catering' ? (
                      <>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                            Visit Date & Dietary Preference
                          </div>
                          <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                            {r.visitDate || r.accommodation?.checkInDate || 'TBD'} • {r.food?.dietaryPreference || 'Vegetarian (Mess Thali)'}
                          </div>
                          {r.food?.specialDietaryNotes && (
                            <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '2px' }}>
                              Remarks: {r.food.specialDietaryNotes}
                            </div>
                          )}
                        </div>

                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                            Mess Meals Requested
                          </div>
                          <div style={{ fontSize: '0.8125rem', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
                            🍽️ {(r.food?.mealsRequired || []).join(', ') || 'Daily Mess Meals'}
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                            Pickup & Arrival Schedule
                          </div>
                          <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                            {r.transport?.pickupLocation || 'University Main Gate'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                            Time: {r.transport?.pickupDateTime || r.visitDate || 'TBD'} • Drop: {r.transport?.dropLocation || 'Campus'}
                          </div>
                        </div>

                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                            Shuttle & Travel Info
                          </div>
                          <div style={{ fontSize: '0.8125rem', color: '#1E3A8A', fontWeight: 600, marginTop: '2px' }}>
                            🚗 {r.transport?.vehiclePreference || 'Campus Shuttle'} ({r.transport?.passengers || 1} pax)
                          </div>
                          {r.transport?.specialRequests && (
                            <div style={{ fontSize: '0.75rem', color: '#475569', marginTop: '2px' }}>
                              Train/Flight/Bus: {r.transport.specialRequests}
                            </div>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Inline Caretaker Allocation Controls */}
                  <div className="dept-quick-actions">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
                      {activeDeptKey === 'accommodation' ? (
                        <>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap' }}>
                              Allot Room:
                            </label>
                            <input
                              type="text"
                              className="input-text"
                              placeholder="e.g. Hostel-3 Room 104 / Transit Block A Room 2"
                              value={currentInline.room}
                              onChange={(e) =>
                                setInlineAllotments({
                                  ...inlineAllotments,
                                  [r._id]: { ...currentInline, room: e.target.value },
                                })
                              }
                              style={{ width: '260px', height: '32px', fontSize: '0.8125rem' }}
                            />
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                            <label style={{ fontSize: '0.75rem', color: '#64748B', whiteSpace: 'nowrap' }}>
                              Caretaker Note:
                            </label>
                            <input
                              type="text"
                              className="input-text"
                              placeholder="Key issued / ground floor"
                              value={currentInline.notes}
                              onChange={(e) =>
                                setInlineAllotments({
                                  ...inlineAllotments,
                                  [r._id]: { ...currentInline, notes: e.target.value },
                                })
                              }
                              style={{ width: '180px', height: '32px', fontSize: '0.8125rem' }}
                            />
                          </div>
                        </>
                      ) : activeDeptKey === 'catering' ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ fontSize: '0.8125rem', color: '#059669', fontWeight: 600 }}>
                            Mess Slip: {r.food?.dietaryPreference || 'Hostel Mess Thali'}
                          </span>
                          <input
                            type="text"
                            className="input-text"
                            placeholder="Mess Token / Coupon No."
                            value={currentInline.notes}
                            onChange={(e) =>
                              setInlineAllotments({
                                ...inlineAllotments,
                                [r._id]: { ...currentInline, notes: e.target.value },
                              })
                            }
                            style={{ width: '220px', height: '32px', fontSize: '0.8125rem' }}
                          />
                        </div>
                      ) : (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.8125rem', color: '#1E3A8A', fontWeight: 600 }}>
                            Pickup: {r.transport?.pickupLocation || 'University Main Gate'} ({r.transport?.pickupDateTime || 'TBD'})
                          </span>
                          <input
                            type="text"
                            className="input-text"
                            aria-label="Vehicle number"
                            placeholder="Vehicle No."
                            value={currentInline.vehicle}
                            onChange={(e) =>
                              setInlineAllotments({
                                ...inlineAllotments,
                                [r._id]: { ...currentInline, vehicle: e.target.value },
                              })
                            }
                            style={{ width: '120px', height: '32px', fontSize: '0.8125rem' }}
                          />
                          <input
                            type="text"
                            className="input-text"
                            aria-label="Driver name"
                            placeholder="Driver Name"
                            value={currentInline.driver}
                            onChange={(e) =>
                              setInlineAllotments({
                                ...inlineAllotments,
                                [r._id]: { ...currentInline, driver: e.target.value },
                              })
                            }
                            style={{ width: '140px', height: '32px', fontSize: '0.8125rem' }}
                          />
                          <input
                            type="tel"
                            className="input-text"
                            aria-label="Driver phone"
                            placeholder="Driver Phone"
                            value={currentInline.driverPhone}
                            onChange={(e) =>
                              setInlineAllotments({
                                ...inlineAllotments,
                                [r._id]: { ...currentInline, driverPhone: e.target.value },
                              })
                            }
                            style={{ width: '140px', height: '32px', fontSize: '0.8125rem' }}
                          />
                        </div>
                      )}
                    </div>

                    {/* Action Buttons */}
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button
                        type="button"
                        className="btn btn-sm btn-primary"
                        disabled={savingId === r._id}
                        onClick={() => handleUpdateAllocation(r._id, 'allocated')}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <CheckIcon size={13} />
                        <span>
                          {savingId === r._id
                            ? 'Saving...'
                            : isAllocated
                              ? 'Update Assignment'
                              : activeDeptKey === 'catering'
                                ? 'Approve & Arrange Meals'
                                : activeDeptKey === 'transport'
                                  ? 'Approve & Assign Vehicle'
                                  : 'Approve & Allot Room'}
                        </span>
                      </button>

                      {isAllocated && !isCompleted && (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          disabled={savingId === r._id}
                          onClick={() => handleUpdateAllocation(r._id, 'completed')}
                        >
                          {activeDeptKey === 'accommodation' ? 'Mark Check-Out' : 'Mark Completed'}
                        </button>
                      )}

                      {departmentStatus === 'pending' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          disabled={savingId === r._id}
                          onClick={() => handleUpdateAllocation(r._id, 'cancelled')}
                          style={{ color: '#991B1B' }}
                        >
                          Decline
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
