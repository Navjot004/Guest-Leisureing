import React, { useState, useEffect } from 'react';
import { useNavigate, useParams, useLocation } from 'react-router-dom';
import type { User, GuestRequestItem } from '../types';
import { IdProofViewerModal } from '../components/IdProofViewerModal';
import { buildGuestWhatsAppShareUrl } from '../utils/whatsappHelper';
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
    subtitle: 'Hostel mess passes & campus dining hall meal coupons',
    icon: <UtensilsIcon size={20} color="#059669" />,
    themeColor: '#059669',
    themeBg: '#ECFDF5',
    badgeLabel: 'CAMPUS MESS DESK',
  },
  transport: {
    key: 'transport',
    title: 'Campus Shuttle & Gate Pickup Desk',
    subtitle: 'Arrival pickups, departure drops, driver assignment & driver change tracking',
    icon: <CarIcon size={20} color="#2563EB" />,
    themeColor: '#2563EB',
    themeBg: '#EFF6FF',
    badgeLabel: 'CAMPUS TRANSPORT DESK',
  },
};

interface InlineState {
  room: string;
  notes: string;
  status: string;
  vehicle: string;
  driver: string;
  driverPhone: string;
  depVehicle: string;
  depDriver: string;
  depDriverPhone: string;
  depNotes: string;
}

export const DepartmentAdminPortal: React.FC<DepartmentAdminPortalProps> = ({
  currentUser,
  token,
  onLogout,
}) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { dept } = useParams<{ dept?: string }>();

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

  const [requests, setRequests] = useState<GuestRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [statusTab, setStatusTab] = useState<'pending' | 'allocated' | 'all'>('pending');
  const [searchTerm, setSearchTerm] = useState('');
  const [inlineAllotments, setInlineAllotments] = useState<Record<string, InlineState>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [viewingIdReq, setViewingIdReq] = useState<GuestRequestItem | null>(null);
  const [historyOpenMap, setHistoryOpenMap] = useState<Record<string, boolean>>({});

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
    if (token) loadDepartmentData();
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
        const initialMap: Record<string, InlineState> = {};
        reqData.requests.forEach((r: GuestRequestItem) => {
          initialMap[r._id] = {
            room: r.accommodation?.allocatedRoom || '',
            notes: r.accommodation?.adminNotes || r.food?.adminNotes || r.transport?.adminNotes || '',
            status: r.accommodation?.status || r.food?.cateringStatus || r.transport?.status || 'pending',
            vehicle: r.transport?.allocatedVehicle || '',
            driver: r.transport?.allocatedDriver || '',
            driverPhone: r.transport?.driverPhone || '',
            depVehicle: r.transport?.departure?.allocatedVehicle || '',
            depDriver: r.transport?.departure?.allocatedDriver || '',
            depDriverPhone: r.transport?.departure?.driverPhone || '',
            depNotes: r.transport?.departure?.adminNotes || '',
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

  const handleUpdateAllocation = async (requestId: string, overrideStatus?: string, leg: 'arrival' | 'departure' = 'arrival') => {
    const busyKey = `${requestId}-${leg}`;
    try {
      setSavingId(busyKey);
      const reqItem = requests.find((r) => r._id === requestId);
      if (!reqItem) return;

      const currentForm = inlineAllotments[requestId];
      if (!currentForm) return;
      const newStatus = overrideStatus || currentForm.status || 'allocated';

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
        const v = leg === 'departure' ? currentForm.depVehicle : currentForm.vehicle;
        const d = leg === 'departure' ? currentForm.depDriver : currentForm.driver;
        const p = leg === 'departure' ? currentForm.depDriverPhone : currentForm.driverPhone;
        const n = leg === 'departure' ? currentForm.depNotes : currentForm.notes;

        if (newStatus === 'allocated' && (!v.trim() || !d.trim() || !p.trim())) {
          throw new Error(`Enter vehicle number, driver name, and driver phone for ${leg} before saving.`);
        }
        assignmentData = {
          leg,
          allocatedVehicle: v,
          allocatedDriver: d,
          driverPhone: p,
          status: newStatus === 'allocated' ? 'assigned' : newStatus,
          adminNotes: n,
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

      setFeedback({ text: data.message, type: 'success' });
      loadDepartmentData();
    } catch (err: any) {
      setFeedback({ text: err.message || 'Error updating status.', type: 'error' });
    } finally {
      setSavingId(null);
    }
  };

  const getTransportOverallStatus = (r: GuestRequestItem): 'pending' | 'allocated' | 'completed' | 'cancelled' => {
    const arrPending = r.transport?.selected && (r.transport.status || 'pending') === 'pending';
    const depPending = r.transport?.departure?.selected && (r.transport.departure.status || 'pending') === 'pending';
    if (arrPending || depPending) return 'pending';

    const arrActive = r.transport?.selected && ['assigned', 'in_transit'].includes(r.transport.status || '');
    const depActive = r.transport?.departure?.selected && ['assigned', 'in_transit'].includes(r.transport.departure.status || '');
    if (arrActive || depActive) return 'allocated';

    const arrDone = r.transport?.selected && r.transport.status === 'completed';
    const depDone = r.transport?.departure?.selected && r.transport.departure.status === 'completed';
    if (arrDone || depDone) return 'completed';

    return 'cancelled';
  };

  const filteredRequests = requests.filter((r) => {
    let currentStatus = 'pending';
    if (activeDeptKey === 'accommodation') {
      currentStatus = r.accommodation?.status || 'pending';
    } else if (activeDeptKey === 'catering') {
      currentStatus = r.food?.cateringStatus === 'arranged' ? 'allocated' : r.food?.cateringStatus || 'pending';
    } else {
      currentStatus = getTransportOverallStatus(r);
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
    return getTransportOverallStatus(r) === 'pending';
  }).length;

  const allocatedCount = requests.filter((r) => {
    if (activeDeptKey === 'accommodation') return r.accommodation?.status === 'allocated' || r.accommodation?.status === 'completed';
    if (activeDeptKey === 'catering') return r.food?.cateringStatus === 'arranged' || r.food?.cateringStatus === 'completed';
    const st = getTransportOverallStatus(r);
    return st === 'allocated' || st === 'completed';
  }).length;

  const csvCell = (val: string | number | undefined) => `"${String(val ?? '').replace(/"/g, '""')}"`;

  const handleExportCSV = () => {
    let headers: string[] = [];
    let rows: string[][] = [];
    const baseHeaders = ['Ref Code', 'Guest Name', 'Email', 'Phone', 'Visitor Category', 'Host Dept / Purpose', 'ID Proof'];

    if (activeDeptKey === 'accommodation') {
      headers = [...baseHeaders, 'Check-In', 'Check-Out', 'Guests', 'Gender', 'Allotted Room', 'Status', 'Notes'];
      rows = filteredRequests.map((r) => [
        csvCell(r.referenceCode),
        csvCell(r.guestName),
        csvCell(r.guestEmail),
        csvCell(r.guestPhone),
        csvCell(r.designation || 'Visitor'),
        csvCell(r.hostDepartment ? `${r.hostDepartment}: ${r.purposeOfVisit || ''}` : r.purposeOfVisit),
        csvCell(r.idProof?.idType ? `${r.idProof.idType}${r.idProof.uploaded ? ' (Uploaded)' : ''}` : 'N/A'),
        csvCell(r.accommodation?.checkInDate),
        csvCell(r.accommodation?.checkOutDate),
        csvCell(r.accommodation?.guestsCount || 1),
        csvCell(r.accommodation?.gender || 'N/A'),
        csvCell(r.accommodation?.allocatedRoom || 'Unassigned'),
        csvCell(r.accommodation?.status || 'pending'),
        csvCell(r.accommodation?.adminNotes),
      ]);
    } else if (activeDeptKey === 'catering') {
      headers = [...baseHeaders, 'Visit Date', 'Meals Required', 'Catering Status', 'Mess Coupon / Notes'];
      rows = filteredRequests.map((r) => [
        csvCell(r.referenceCode),
        csvCell(r.guestName),
        csvCell(r.guestEmail),
        csvCell(r.guestPhone),
        csvCell(r.designation || 'Visitor'),
        csvCell(r.hostDepartment ? `${r.hostDepartment}: ${r.purposeOfVisit || ''}` : r.purposeOfVisit),
        csvCell(r.idProof?.idType || 'N/A'),
        csvCell(r.visitDate || r.accommodation?.checkInDate),
        csvCell((r.food?.mealsRequired || []).join(' | ')),
        csvCell(r.food?.cateringStatus || 'pending'),
        csvCell(r.food?.adminNotes),
      ]);
    } else {
      headers = [
        ...baseHeaders,
        'Arr Mode',
        'Arr Pickup',
        'Arr Time',
        'Arr Vehicle',
        'Arr Driver',
        'Arr Driver Phone',
        'Arr Status',
        'Dep Drop',
        'Dep Time',
        'Dep Vehicle',
        'Dep Driver',
        'Dep Driver Phone',
        'Dep Status',
      ];
      rows = filteredRequests.map((r) => [
        csvCell(r.referenceCode),
        csvCell(r.guestName),
        csvCell(r.guestEmail),
        csvCell(r.guestPhone),
        csvCell(r.designation || 'Visitor'),
        csvCell(r.hostDepartment ? `${r.hostDepartment}: ${r.purposeOfVisit || ''}` : r.purposeOfVisit),
        csvCell(r.idProof?.idType || 'N/A'),
        csvCell(r.transport?.modeOfTransport),
        csvCell(r.transport?.selected ? r.transport.pickupLocation : 'N/A'),
        csvCell(r.transport?.selected ? r.transport.pickupDateTime : 'N/A'),
        csvCell(r.transport?.allocatedVehicle),
        csvCell(r.transport?.allocatedDriver),
        csvCell(r.transport?.driverPhone),
        csvCell(r.transport?.selected ? r.transport.status : 'N/A'),
        csvCell(r.transport?.departure?.selected ? r.transport.departure.dropLocation : 'N/A'),
        csvCell(r.transport?.departure?.selected ? r.transport.departure.departureDateTime : 'N/A'),
        csvCell(r.transport?.departure?.allocatedVehicle),
        csvCell(r.transport?.departure?.allocatedDriver),
        csvCell(r.transport?.departure?.driverPhone),
        csvCell(r.transport?.departure?.selected ? r.transport.departure.status : 'N/A'),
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
        <div className="uni-card" style={{ marginBottom: '1.25rem', padding: '1.25rem 1.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '14px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: activeMeta.themeBg, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${activeMeta.themeColor}33` }}>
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

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate('/gate-verify')}>
                📱 Gate QR Verify
              </button>
              <button type="button" className="btn btn-sm btn-secondary" onClick={loadDepartmentData} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <RefreshIcon size={14} />
                <span>Refresh</span>
              </button>
              <button type="button" className="btn btn-sm btn-secondary" onClick={onLogout}>Sign Out</button>
            </div>
          </div>

          <div style={{ marginTop: '1.25rem', paddingTop: '0.875rem', borderTop: '1px solid #E2E8F0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ fontSize: '0.75rem', color: '#64748B' }}>Assigned Department Desk:</span>
              <strong style={{ fontSize: '0.8125rem', color: '#1E3A8A' }}>{activeMeta.title}</strong>
            </div>
            <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
              Logged in: <strong>{currentUser?.name || 'Staff Member'}</strong> ({currentUser?.email})
            </div>
          </div>
        </div>

        {feedback && (
          <div style={{ padding: '12px 16px', borderRadius: '6px', background: feedback.type === 'error' ? '#FEF2F2' : '#ECFDF5', color: feedback.type === 'error' ? '#991B1B' : '#065F46', border: `1px solid ${feedback.type === 'error' ? '#FECACA' : '#A7F3D0'}`, marginBottom: '1rem', fontSize: '0.875rem' }}>
            {feedback.text}
          </div>
        )}

        <div className="uni-card" style={{ marginBottom: '1.25rem', padding: '10px 16px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
            <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
              <button type="button" className={`uni-tab-btn ${statusTab === 'pending' ? 'active' : ''}`} onClick={() => setStatusTab('pending')} style={{ padding: '6px 14px', fontSize: '0.8125rem' }}>
                <span>🟡 Pending Action ({pendingCount})</span>
              </button>
              <button type="button" className={`uni-tab-btn ${statusTab === 'allocated' ? 'active' : ''}`} onClick={() => setStatusTab('allocated')} style={{ padding: '6px 14px', fontSize: '0.8125rem' }}>
                <span>🟢 Allotted &amp; Active ({allocatedCount})</span>
              </button>
              <button type="button" className={`uni-tab-btn ${statusTab === 'all' ? 'active' : ''}`} onClick={() => setStatusTab('all')} style={{ padding: '6px 14px', fontSize: '0.8125rem' }}>
                <span>All Applications ({requests.length})</span>
              </button>
            </div>

            <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input type="text" className="input-text" placeholder="Search guest, code, department..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} style={{ height: '34px', width: '240px', fontSize: '0.8125rem' }} />
              <button type="button" className="btn btn-sm btn-secondary" onClick={handleExportCSV} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <FileSpreadsheetIcon size={14} />
                <span>Export</span>
              </button>
            </div>
          </div>
        </div>

        {loading ? (
          <div className="uni-card" style={{ padding: '3rem', textAlign: 'center', color: '#64748B' }}>
            <RefreshIcon size={24} />
            <div style={{ marginTop: '8px', fontSize: '0.875rem' }}>Loading campus requests...</div>
          </div>
        ) : filteredRequests.length === 0 ? (
          <div className="uni-card" style={{ padding: '3rem', textAlign: 'center', color: '#64748B' }}>
            <div style={{ fontSize: '1.1rem', fontWeight: 600, color: '#0F172A', marginBottom: '4px' }}>No requests found in this view</div>
            <p style={{ fontSize: '0.8125rem', margin: 0 }}>
              {statusTab === 'pending' ? 'All incoming requests for this desk have been processed!' : 'Try clearing your search query or switching tabs.'}
            </p>
          </div>
        ) : (
          <div>
            {filteredRequests.map((r) => {
              const currentInline = inlineAllotments[r._id] || {
                room: '', notes: '', status: 'pending', vehicle: '', driver: '', driverPhone: '',
                depVehicle: '', depDriver: '', depDriverPhone: '', depNotes: '',
              };
              const departmentStatus =
                activeDeptKey === 'accommodation'
                  ? r.accommodation?.status || 'pending'
                  : activeDeptKey === 'catering'
                    ? r.food?.cateringStatus || 'pending'
                    : getTransportOverallStatus(r);
              const isCompleted = departmentStatus === 'completed';
              const isCancelled = departmentStatus === 'cancelled';
              const isAllocated = departmentStatus === 'allocated' || isCompleted;

              const arrAssigned = Boolean(r.transport?.allocatedDriver || r.transport?.allocatedVehicle);
              const depAssigned = Boolean(r.transport?.departure?.allocatedDriver || r.transport?.departure?.allocatedVehicle);
              const driverHistory = r.transport?.driverHistory || [];

              return (
                <div key={r._id} className="dept-request-card">
                  <div className="dept-request-top">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>{r.guestName}</span>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, padding: '2px 8px', borderRadius: '4px', background: '#EFF6FF', color: '#1E3A8A' }}>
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

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      {r.idProof?.uploaded && (
                        <button type="button" className="btn btn-xs btn-secondary" onClick={() => setViewingIdReq(r)}>
                          🪪 View ID
                        </button>
                      )}
                      <a
                        href={buildGuestWhatsAppShareUrl(r)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-xs btn-secondary"
                        style={{ textDecoration: 'none', color: '#166534', borderColor: '#86EFAC' }}
                      >
                        💬 WhatsApp
                      </a>
                      <span style={{ display: 'inline-block', padding: '4px 10px', borderRadius: '12px', fontSize: '0.75rem', fontWeight: 700, background: isCancelled ? '#FEF2F2' : isAllocated ? '#ECFDF5' : '#FEF3C7', color: isCancelled ? '#991B1B' : isAllocated ? '#065F46' : '#92400E' }}>
                        {isCancelled ? 'Declined' : isCompleted ? 'Completed' : isAllocated ? '✓ Allotted' : '🟡 Pending'}
                      </span>
                    </div>
                  </div>

                  {/* Meta Grid */}
                  <div className="dept-request-meta-grid">
                    <div>
                      <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Host Dept &amp; Purpose</div>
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
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Stay Schedule</div>
                          <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                            {r.accommodation?.checkInDate || 'TBD'} to {r.accommodation?.checkOutDate || 'TBD'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#1E3A8A', fontWeight: 600 }}>
                            {r.accommodation?.guestsCount || 1} Guest(s) • Gender: {r.accommodation?.gender || 'Not specified'}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Lodging Remarks</div>
                          <div style={{ fontSize: '0.8125rem', color: '#0F172A', marginTop: '2px' }}>
                            {r.accommodation?.specialRequests || 'Standard transit accommodation'}
                          </div>
                        </div>
                      </>
                    ) : activeDeptKey === 'catering' ? (
                      <>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Visit Date</div>
                          <div style={{ fontSize: '0.8125rem', fontWeight: 600, color: '#0F172A', marginTop: '2px' }}>
                            {r.visitDate || r.accommodation?.checkInDate || 'TBD'}
                          </div>
                        </div>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Mess Meals Requested</div>
                          <div style={{ fontSize: '0.8125rem', color: '#059669', fontWeight: 600, marginTop: '2px' }}>
                            🍽️ {(r.food?.mealsRequired || []).join(', ') || 'Daily Mess Meals'}
                          </div>
                        </div>
                      </>
                    ) : (
                      <>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Arrival Info</div>
                          {r.transport?.selected ? (
                            <div style={{ fontSize: '0.8rem', color: '#0F172A', marginTop: '2px' }}>
                              <strong>{r.transport.modeOfTransport || 'Mode N/A'}</strong> • {r.transport.pickupLocation || 'Main Gate'}
                              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>Time: {r.transport.pickupDateTime || 'TBD'}</div>
                              {r.transport.specialRequests && (
                                <div style={{ fontSize: '0.74rem', color: '#475569' }}>Details: {r.transport.specialRequests}</div>
                              )}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>Own conveyance</div>
                          )}
                        </div>
                        <div>
                          <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Departure Info</div>
                          {r.transport?.departure?.selected ? (
                            <div style={{ fontSize: '0.8rem', color: '#0F172A', marginTop: '2px' }}>
                              <strong>{r.transport.departure.modeOfTransport || 'Mode N/A'}</strong> → {r.transport.departure.dropLocation}
                              <div style={{ fontSize: '0.74rem', color: '#64748B' }}>
                                From: {r.transport.departure.pickupLocation || 'Campus'} • {r.transport.departure.departureDateTime || 'TBD'}
                              </div>
                              {r.transport.departure.specialRequests && (
                                <div style={{ fontSize: '0.74rem', color: '#475569' }}>Details: {r.transport.departure.specialRequests}</div>
                              )}
                            </div>
                          ) : (
                            <div style={{ fontSize: '0.78rem', color: '#64748B', marginTop: '2px' }}>Not requested</div>
                          )}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Allocation Controls */}
                  {activeDeptKey === 'transport' ? (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '10px' }}>
                      {/* ARRIVAL LEG */}
                      {r.transport?.selected && (
                        <div className="dept-quick-actions" style={{ margin: 0, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: 1 }}>
                            <span style={{ fontSize: '0.78rem', color: '#1E3A8A', fontWeight: 700, minWidth: '82px' }}>
                              🚗 ARRIVAL:
                            </span>
                            <input type="text" className="input-text" placeholder="Vehicle No." value={currentInline.vehicle} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, vehicle: e.target.value } })} style={{ width: '130px', height: '32px', fontSize: '0.8rem' }} />
                            <input type="text" className="input-text" placeholder="Driver Name" value={currentInline.driver} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, driver: e.target.value } })} style={{ width: '140px', height: '32px', fontSize: '0.8rem' }} />
                            <input type="tel" className="input-text" placeholder="Driver Phone" value={currentInline.driverPhone} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, driverPhone: e.target.value } })} style={{ width: '135px', height: '32px', fontSize: '0.8rem' }} />
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            <button type="button" className="btn btn-sm btn-primary" disabled={savingId === `${r._id}-arrival`} onClick={() => handleUpdateAllocation(r._id, 'allocated', 'arrival')}>
                              <CheckIcon size={13} />
                              <span>{savingId === `${r._id}-arrival` ? 'Saving...' : arrAssigned ? 'Change Driver Details' : 'Assign Arrival Driver'}</span>
                            </button>
                            {arrAssigned && r.transport.status !== 'completed' && (
                              <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleUpdateAllocation(r._id, 'completed', 'arrival')}>
                                Complete
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* DEPARTURE LEG */}
                      {r.transport?.departure?.selected && (
                        <div className="dept-quick-actions" style={{ margin: 0, flexWrap: 'wrap', background: '#F0F9FF', borderColor: '#BAE6FD' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', flex: 1 }}>
                            <span style={{ fontSize: '0.78rem', color: '#0369A1', fontWeight: 700, minWidth: '82px' }}>
                              🏁 DEPARTURE:
                            </span>
                            <input type="text" className="input-text" placeholder="Vehicle No." value={currentInline.depVehicle} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, depVehicle: e.target.value } })} style={{ width: '130px', height: '32px', fontSize: '0.8rem' }} />
                            <input type="text" className="input-text" placeholder="Driver Name" value={currentInline.depDriver} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, depDriver: e.target.value } })} style={{ width: '140px', height: '32px', fontSize: '0.8rem' }} />
                            <input type="tel" className="input-text" placeholder="Driver Phone" value={currentInline.depDriverPhone} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, depDriverPhone: e.target.value } })} style={{ width: '135px', height: '32px', fontSize: '0.8rem' }} />
                          </div>
                          <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                            {r.transport?.selected && currentInline.driver && (
                              <button
                                type="button"
                                className="btn btn-xs btn-secondary"
                                onClick={() =>
                                  setInlineAllotments({
                                    ...inlineAllotments,
                                    [r._id]: {
                                      ...currentInline,
                                      depVehicle: currentInline.vehicle,
                                      depDriver: currentInline.driver,
                                      depDriverPhone: currentInline.driverPhone,
                                    },
                                  })
                                }
                              >
                                Copy Arrival Driver
                              </button>
                            )}
                            <button type="button" className="btn btn-sm btn-primary" disabled={savingId === `${r._id}-departure`} onClick={() => handleUpdateAllocation(r._id, 'allocated', 'departure')}>
                              <CheckIcon size={13} />
                              <span>{savingId === `${r._id}-departure` ? 'Saving...' : depAssigned ? 'Change Departure Driver' : 'Assign Departure Driver'}</span>
                            </button>
                            {depAssigned && r.transport.departure.status !== 'completed' && (
                              <button type="button" className="btn btn-sm btn-secondary" onClick={() => handleUpdateAllocation(r._id, 'completed', 'departure')}>
                                Complete
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* Driver Change History */}
                      {driverHistory.length > 0 && (
                        <div style={{ fontSize: '0.75rem', padding: '0 4px' }}>
                          <button
                            type="button"
                            onClick={() => setHistoryOpenMap((m) => ({ ...m, [r._id]: !m[r._id] }))}
                            style={{ background: 'none', border: 'none', color: '#1E3A8A', fontWeight: 600, cursor: 'pointer', padding: 0 }}
                          >
                            {historyOpenMap[r._id] ? '▾ Hide' : '▸ View'} Driver Change History ({driverHistory.length})
                          </button>
                          {historyOpenMap[r._id] && (
                            <div style={{ marginTop: '6px', display: 'flex', flexDirection: 'column', gap: '4px', padding: '8px 10px', background: '#FFFBEB', border: '1px solid #FDE68A', borderRadius: '6px' }}>
                              {driverHistory.map((h, i) => (
                                <div key={i} style={{ color: '#92400E' }}>
                                  <strong>[{h.leg.toUpperCase()}]</strong> Previous: {h.driver || 'N/A'} ({h.driverPhone || 'N/A'}) • {h.vehicle || 'N/A'} — changed by {h.changedBy || 'Officer'} on {h.changedAt ? new Date(h.changedAt).toLocaleString() : 'N/A'}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="dept-quick-actions">
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap', flex: 1 }}>
                        {activeDeptKey === 'accommodation' ? (
                          <>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <label style={{ fontSize: '0.75rem', fontWeight: 600, color: '#0F172A', whiteSpace: 'nowrap' }}>Allot Room:</label>
                              <input type="text" className="input-text" placeholder="e.g. Hostel-3 Room 104" value={currentInline.room} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, room: e.target.value } })} style={{ width: '240px', height: '32px', fontSize: '0.8125rem' }} />
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                              <label style={{ fontSize: '0.75rem', color: '#64748B', whiteSpace: 'nowrap' }}>Caretaker Note:</label>
                              <input type="text" className="input-text" placeholder="Key issued / ground floor" value={currentInline.notes} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, notes: e.target.value } })} style={{ width: '180px', height: '32px', fontSize: '0.8125rem' }} />
                            </div>
                          </>
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ fontSize: '0.8125rem', color: '#059669', fontWeight: 600 }}>
                              Mess Coupon: {(r.food?.mealsRequired || []).join(', ') || 'Meals'}
                            </span>
                            <input type="text" className="input-text" placeholder="Mess Token / Coupon No." value={currentInline.notes} onChange={(e) => setInlineAllotments({ ...inlineAllotments, [r._id]: { ...currentInline, notes: e.target.value } })} style={{ width: '220px', height: '32px', fontSize: '0.8125rem' }} />
                          </div>
                        )}
                      </div>

                      <div style={{ display: 'flex', gap: '8px' }}>
                        <button type="button" className="btn btn-sm btn-primary" disabled={savingId === `${r._id}-arrival`} onClick={() => handleUpdateAllocation(r._id, 'allocated', 'arrival')} style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <CheckIcon size={13} />
                          <span>
                            {savingId === `${r._id}-arrival`
                              ? 'Saving...'
                              : isAllocated
                                ? 'Update Assignment'
                                : activeDeptKey === 'catering'
                                  ? 'Approve & Arrange Meals'
                                  : 'Approve & Allot Room'}
                          </span>
                        </button>

                        {isAllocated && !isCompleted && (
                          <button type="button" className="btn btn-sm btn-secondary" disabled={savingId === `${r._id}-arrival`} onClick={() => handleUpdateAllocation(r._id, 'completed', 'arrival')}>
                            {activeDeptKey === 'accommodation' ? 'Mark Check-Out' : 'Mark Completed'}
                          </button>
                        )}

                        {departmentStatus === 'pending' && (
                          <button type="button" className="btn btn-sm btn-secondary" disabled={savingId === `${r._id}-arrival`} onClick={() => handleUpdateAllocation(r._id, 'cancelled', 'arrival')} style={{ color: '#991B1B' }}>
                            Decline
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {viewingIdReq && (
        <IdProofViewerModal
          requestId={viewingIdReq._id}
          guestName={viewingIdReq.guestName}
          idType={viewingIdReq.idProof?.idType}
          token={token}
          onClose={() => setViewingIdReq(null)}
        />
      )}
    </div>
  );
};
