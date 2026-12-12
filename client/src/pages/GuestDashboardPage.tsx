import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import type { User, GuestRequestItem } from '../types';
import {
  UsersIcon,
  BedIcon,
  CarIcon,
  UtensilsIcon,
  RefreshIcon,
  CopyIcon,
  CheckIcon,
  EditIcon,
  TrashIcon,
  CloseIcon,
  SearchIcon,
} from '../components/Icons';

interface GuestDashboardPageProps {
  currentUser: User | null;
  token: string | null;
  onLogout: () => void;
}

export const GuestDashboardPage: React.FC<GuestDashboardPageProps> = ({
  currentUser,
  token,
  onLogout: _onLogout,
}) => {
  const navigate = useNavigate();
  const [requests, setRequests] = useState<GuestRequestItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Edit Pending Request Modal State
  const [editingReq, setEditingReq] = useState<GuestRequestItem | null>(null);
  const [editForm, setEditForm] = useState({
    guestPhone: '',
    institution: '',
    hostDepartment: '',
    visitDate: '',
    purposeOfVisit: '',
    reqAccommodation: false,
    checkInDate: '',
    checkOutDate: '',
    guestsCount: 1,
    stayNotes: '',
    reqFood: false,
    dietaryPreference: 'Vegetarian (Mess Thali)',
    mealsRequired: ['Lunch'] as string[],
    foodNotes: '',
    reqTransport: false,
    pickupLocation: '',
    pickupDateTime: '',
    transportNotes: '',
  });
  const [savingEdit, setSavingEdit] = useState(false);

  // Withdraw Pending Request Modal State
  const [withdrawingReq, setWithdrawingReq] = useState<GuestRequestItem | null>(null);
  const [withdrawing, setWithdrawing] = useState(false);

  const getLocalToday = () => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().split('T')[0];
  };
  const todayStr = getLocalToday();

  const openEditModal = (reqItem: GuestRequestItem) => {
    setEditingReq(reqItem);
    setActionMsg(null);
    setEditForm({
      guestPhone: reqItem.guestPhone || '',
      institution: reqItem.institution || '',
      hostDepartment: reqItem.hostDepartment || '',
      visitDate: reqItem.visitDate || reqItem.accommodation?.checkInDate || '',
      purposeOfVisit: reqItem.purposeOfVisit || '',
      reqAccommodation: Boolean(reqItem.accommodation?.selected),
      checkInDate: reqItem.accommodation?.checkInDate || '',
      checkOutDate: reqItem.accommodation?.checkOutDate || '',
      guestsCount: reqItem.accommodation?.guestsCount || 1,
      stayNotes: reqItem.accommodation?.specialRequests || '',
      reqFood: Boolean(reqItem.food?.selected),
      dietaryPreference: reqItem.food?.dietaryPreference || 'Vegetarian (Mess Thali)',
      mealsRequired: reqItem.food?.mealsRequired?.length ? reqItem.food.mealsRequired : ['Lunch'],
      foodNotes: reqItem.food?.specialDietaryNotes || '',
      reqTransport: Boolean(reqItem.transport?.selected),
      pickupLocation: reqItem.transport?.pickupLocation || '',
      pickupDateTime: reqItem.transport?.pickupDateTime || '',
      transportNotes: reqItem.transport?.specialRequests || '',
    });
  };

  const toggleEditMeal = (meal: string) => {
    setEditForm((prev) => ({
      ...prev,
      mealsRequired: prev.mealsRequired.includes(meal)
        ? prev.mealsRequired.filter((m) => m !== meal)
        : [...prev.mealsRequired, meal],
    }));
  };

  const handleSaveEditRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReq) return;

    if (editForm.visitDate && editForm.visitDate < todayStr) {
      setActionMsg({ text: 'Visit date cannot be in the past.', type: 'error' });
      return;
    }
    if (editForm.reqAccommodation) {
      if (!editForm.checkInDate || !editForm.checkOutDate) {
        setActionMsg({ text: 'Check-In and Check-Out dates are required for lodging.', type: 'error' });
        return;
      }
      if (editForm.checkInDate < todayStr || editForm.checkOutDate < editForm.checkInDate) {
        setActionMsg({ text: 'Check-Out date must be on or after Check-In date (not in the past).', type: 'error' });
        return;
      }
    }
    if (editForm.reqFood && editForm.mealsRequired.length === 0) {
      setActionMsg({ text: 'Please select at least one mess meal.', type: 'error' });
      return;
    }

    try {
      setSavingEdit(true);
      setActionMsg(null);
      const authToken = token || localStorage.getItem('token');
      const res = await fetch(`/api/guest-requests/${editingReq._id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          guestPhone: editForm.guestPhone,
          institution: editForm.institution,
          hostDepartment: editForm.hostDepartment,
          visitDate: editForm.visitDate,
          purposeOfVisit: editForm.purposeOfVisit,
          accommodation: {
            selected: editForm.reqAccommodation,
            checkInDate: editForm.reqAccommodation ? editForm.checkInDate : editForm.visitDate,
            checkOutDate: editForm.reqAccommodation ? editForm.checkOutDate : editForm.visitDate,
            roomType: editForm.reqAccommodation
              ? (editingReq?.accommodation?.roomType && editingReq.accommodation.roomType !== 'Day Visit (No Room)'
                  ? editingReq.accommodation.roomType
                  : 'On-Campus Lodging')
              : 'Day Visit (No Room)',
            guestsCount: editForm.guestsCount,
            specialRequests: editForm.stayNotes,
          },
          food: {
            selected: editForm.reqFood,
            dietaryPreference: editForm.dietaryPreference,
            mealsRequired: editForm.reqFood ? editForm.mealsRequired : [],
            specialDietaryNotes: editForm.foodNotes,
          },
          transport: {
            selected: editForm.reqTransport,
            pickupLocation: editForm.reqTransport ? editForm.pickupLocation : '',
            pickupDateTime: editForm.reqTransport ? editForm.pickupDateTime : '',
            specialRequests: editForm.transportNotes,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update request.');
      }
      setActionMsg({ text: data.message, type: 'success' });
      setEditingReq(null);
      fetchMyRequests();
    } catch (err: any) {
      setActionMsg({ text: err.message || 'Update failed.', type: 'error' });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmWithdraw = async () => {
    if (!withdrawingReq) return;
    try {
      setWithdrawing(true);
      const authToken = token || localStorage.getItem('token');
      const res = await fetch(`/api/guest-requests/${withdrawingReq._id}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to withdraw request.');
      }
      setActionMsg({ text: data.message, type: 'success' });
      setWithdrawingReq(null);
      fetchMyRequests();
    } catch (err: any) {
      setActionMsg({ text: err.message || 'Withdraw failed.', type: 'error' });
    } finally {
      setWithdrawing(false);
    }
  };

  const fetchMyRequests = async () => {
    try {
      setLoading(true);
      setError(null);
      const authToken = token || localStorage.getItem('token');
      const res = await fetch('/api/guest-requests/my', {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load your visit requests.');
      }

      setRequests(data.requests || []);
    } catch (err: any) {
      setError(err.message || 'Error communicating with server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMyRequests();
  }, [token]);

  const copyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  return (
    <div style={{ padding: '1.5rem 1rem' }}>
      {/* Main Content Area */}
      <main style={{ maxWidth: '1100px', margin: '0 auto', width: '100%' }}>
        {/* Welcome Banner */}
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--border-structural)',
          borderRadius: 'var(--radius-xl)',
          padding: '2rem',
          marginBottom: '2rem',
          boxShadow: 'var(--shadow-micro)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1.5rem',
        }}>
          <div>
            <div className="gateway-badge" style={{ marginBottom: '8px' }}>
              <UsersIcon size={12} />
              <span>Campus Visitor Account</span>
            </div>
            <h1 className="headline-lg" style={{ marginBottom: '4px' }}>
              Welcome, {currentUser?.name || 'Visitor'}
            </h1>
            <p style={{ fontSize: '0.875rem', color: 'var(--text-muted)' }}>
              View your on-campus stay requests, allocated hostel/transit rooms, and mess meal passes.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '10px' }}>
            <button
              type="button"
              className="btn-gateway-secondary"
              onClick={fetchMyRequests}
              disabled={loading}
            >
              <RefreshIcon size={14} />
              <span>Refresh</span>
            </button>
            <button
              type="button"
              className="btn-gateway-primary"
              onClick={() => navigate('/')}
            >
              <span>+ New Visit Request</span>
            </button>
          </div>
        </div>

        {/* Stats Strip */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem' }}>
          <div className="card" style={{ padding: '1.25rem', background: 'var(--surface)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
              Total Requests
            </div>
            <div className="headline-md" style={{ color: 'var(--primary)', fontWeight: 700 }}>
              {requests.length}
            </div>
          </div>

          <div className="card" style={{ padding: '1.25rem', background: 'var(--surface)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
              Allocated Stays
            </div>
            <div className="headline-md" style={{ color: '#059669', fontWeight: 700 }}>
              {requests.filter((r) => r.accommodation?.status === 'allocated' || r.accommodation?.status === 'completed').length}
            </div>
          </div>

          <div className="card" style={{ padding: '1.25rem', background: 'var(--surface)' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', marginBottom: '4px' }}>
              Dispatched Transport
            </div>
            <div className="headline-md" style={{ color: '#3730A3', fontWeight: 700 }}>
              {requests.filter((r) => ['assigned', 'in_transit', 'completed'].includes(r.transport?.status || '')).length}
            </div>
          </div>
        </div>

        {actionMsg && (
          <div className={`callout callout-${actionMsg.type}`} style={{ marginBottom: '1.25rem' }}>
            {actionMsg.text}
          </div>
        )}

        {/* Request List */}
        <div>
          <h2 className="headline-sm" style={{ marginBottom: '1rem' }}>
            My Hospitality & Visit Requests
          </h2>

          {loading ? (
            <div className="card" style={{ padding: '3rem', textAlign: 'center', background: 'var(--surface)' }}>
              <RefreshIcon size={24} />
              <div style={{ marginTop: '8px', color: 'var(--text-muted)' }}>Retrieving your guest records...</div>
            </div>
          ) : error ? (
            <div className="card" style={{ padding: '1.5rem', background: 'var(--error-bg)', color: 'var(--error-text)' }}>
              {error}
            </div>
          ) : requests.length === 0 ? (
            <div className="card" style={{ padding: '3.5rem 2rem', textAlign: 'center', background: 'var(--surface)' }}>
              <BedIcon size={36} color="var(--text-dim)" />
              <h3 style={{ marginTop: '1rem', marginBottom: '6px', fontSize: '1.125rem' }}>No Visit Requests Found</h3>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.875rem', maxWidth: '420px', margin: '0 auto 1.5rem' }}>
                You have not submitted any visit or facility requests with this account yet.
              </p>
              <button
                type="button"
                className="btn-gateway-primary"
                onClick={() => navigate('/')}
              >
                <span>Request University Facilities Now</span>
              </button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {requests.map((req) => (
                <div
                  key={req._id}
                  className="card"
                  style={{
                    padding: '1.5rem',
                    background: 'var(--surface)',
                    boxShadow: 'var(--shadow-micro)',
                  }}
                >
                  {/* Card Header */}
                  <div style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    flexWrap: 'wrap',
                    gap: '12px',
                    paddingBottom: '1rem',
                    borderBottom: '1px solid var(--border-structural)',
                    marginBottom: '1rem',
                  }}>
                    <div>
                      <div style={{ fontSize: '0.6875rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                        Reference Code
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '2px' }}>
                        <span className="track-ref-code">{req.referenceCode}</span>
                        <button
                          type="button"
                          onClick={() => copyCode(req.referenceCode)}
                          className="btn-gateway-secondary"
                          style={{ padding: '4px 8px', fontSize: '0.75rem' }}
                        >
                          {copiedCode === req.referenceCode ? <CheckIcon size={12} color="#059669" /> : <CopyIcon size={12} />}
                          <span>{copiedCode === req.referenceCode ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                    </div>

                    <div style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: '8px', flexWrap: 'wrap', marginBottom: '6px' }}>
                        <span
                          className={`badge-pill ${
                            req.clearanceStatus === 'approved'
                              ? 'badge-emerald'
                              : req.clearanceStatus === 'rejected'
                                ? 'badge-error'
                                : 'badge-amber'
                          }`}
                          style={{ fontSize: '0.6875rem', fontWeight: 700 }}
                        >
                          {req.clearanceStatus === 'approved'
                            ? '✓ DEAN CLEARED'
                            : req.clearanceStatus === 'rejected'
                              ? '✕ REJECTED BY DEAN'
                              : '⏳ UNDER DEAN REVIEW'}
                        </span>
                        <button
                          type="button"
                          className="btn-gateway-secondary"
                          style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                          onClick={() => navigate(`/track?ref=${encodeURIComponent(req.referenceCode)}`)}
                        >
                          <SearchIcon size={12} />
                          <span>Digital Pass</span>
                        </button>
                        {req.clearanceStatus === 'pending' && (
                          <>
                            <button
                              type="button"
                              className="btn-gateway-secondary"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                              onClick={() => openEditModal(req)}
                            >
                              <EditIcon size={12} />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              className="btn btn-xs btn-danger"
                              style={{ padding: '4px 10px', fontSize: '0.75rem' }}
                              onClick={() => setWithdrawingReq(req)}
                            >
                              <TrashIcon size={12} />
                              <span>Withdraw</span>
                            </button>
                          </>
                        )}
                      </div>
                      <div style={{ fontSize: '0.875rem', fontWeight: 600 }}>
                        {req.hostDepartment ? `${req.hostDepartment} — ` : ''}
                        {req.purposeOfVisit || 'Campus Visit'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                        {req.visitDate ? `Visit: ${req.visitDate} • ` : ''}
                        Submitted: {new Date(req.createdAt || Date.now()).toLocaleDateString()}
                      </div>
                    </div>
                  </div>

                  {req.clearanceStatus === 'rejected' && (
                    <div
                      style={{
                        background: '#FEF2F2',
                        border: '1px solid #FECACA',
                        color: '#991B1B',
                        padding: '10px 14px',
                        borderRadius: 'var(--radius-base)',
                        fontSize: '0.8125rem',
                        marginBottom: '1rem',
                      }}
                    >
                      <strong>Clearance Rejected:</strong>{' '}
                      {req.clearanceNotes || 'Please contact the inviting department or Dean Office for details.'}
                    </div>
                  )}

                  {req.clearanceStatus === 'approved' && req.clearanceNotes && (
                    <div
                      style={{
                        background: '#ECFDF5',
                        border: '1px solid #A7F3D0',
                        color: '#065F46',
                        padding: '8px 14px',
                        borderRadius: 'var(--radius-base)',
                        fontSize: '0.8125rem',
                        marginBottom: '1rem',
                      }}
                    >
                      <strong>Dean Office Note:</strong> {req.clearanceNotes}
                    </div>
                  )}

                  {/* 3 Facility Status Blocks */}
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1rem' }}>
                    {/* Accommodation */}
                    <div style={{
                      padding: '12px',
                      background: 'var(--canvas)',
                      borderRadius: 'var(--radius-base)',
                      border: '1px solid var(--border-structural)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <BedIcon size={14} color="var(--primary)" />
                          Accommodation
                        </span>
                        <span
                          className={`badge-pill ${
                            req.accommodation?.status === 'allocated' || req.accommodation?.status === 'completed'
                              ? 'badge-emerald'
                              : req.accommodation?.status === 'cancelled'
                                ? 'badge-error'
                                : 'badge-amber'
                          }`}
                          style={{ fontSize: '0.625rem' }}
                        >
                          {req.accommodation?.selected ? req.accommodation.status?.toUpperCase() : 'NONE'}
                        </span>
                      </div>
                      {req.accommodation?.selected ? (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-primary)' }}>
                          <div>
                            {req.accommodation.guestsCount || 1} {(req.accommodation.guestsCount || 1) === 1 ? 'Guest' : 'Guests'} • {req.accommodation.checkInDate || 'TBD'}{req.accommodation.checkOutDate ? ` → ${req.accommodation.checkOutDate}` : ''}
                          </div>
                          {req.accommodation.allocatedRoom && (
                            <div style={{ color: '#065F46', fontWeight: 600, marginTop: '4px' }}>
                              Allocated Room: {req.accommodation.allocatedRoom}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Not requested</div>
                      )}
                    </div>

                    {/* Dining */}
                    <div style={{
                      padding: '12px',
                      background: 'var(--canvas)',
                      borderRadius: 'var(--radius-base)',
                      border: '1px solid var(--border-structural)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <UtensilsIcon size={14} color="var(--primary)" />
                          Dining Plan
                        </span>
                        <span
                          className={`badge-pill ${
                            req.food?.cateringStatus === 'arranged' || req.food?.cateringStatus === 'completed'
                              ? 'badge-emerald'
                              : req.food?.cateringStatus === 'cancelled'
                                ? 'badge-error'
                                : 'badge-amber'
                          }`}
                          style={{ fontSize: '0.625rem' }}
                        >
                          {req.food?.selected ? req.food.cateringStatus?.toUpperCase() : 'NONE'}
                        </span>
                      </div>
                      {req.food?.selected ? (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-primary)' }}>
                          <div>{req.food.dietaryPreference} • {req.food.mealsRequired?.join(', ') || 'Meals'}</div>
                          {req.food.adminNotes && (
                            <div style={{ color: '#065F46', fontWeight: 600, marginTop: '4px' }}>
                              Mess Note: {req.food.adminNotes}
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Not requested</div>
                      )}
                    </div>

                    {/* Transport */}
                    <div style={{
                      padding: '12px',
                      background: 'var(--canvas)',
                      borderRadius: 'var(--radius-base)',
                      border: '1px solid var(--border-structural)',
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                        <span style={{ fontSize: '0.8125rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <CarIcon size={14} color="var(--primary)" />
                          Transport
                        </span>
                        <span
                          className={`badge-pill ${
                            ['assigned', 'in_transit', 'completed'].includes(req.transport?.status || '')
                              ? 'badge-emerald'
                              : req.transport?.status === 'cancelled'
                                ? 'badge-error'
                                : 'badge-amber'
                          }`}
                          style={{ fontSize: '0.625rem' }}
                        >
                          {req.transport?.selected ? req.transport.status?.toUpperCase() : 'NONE'}
                        </span>
                      </div>
                      {req.transport?.selected ? (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-primary)' }}>
                          <div>{req.transport.vehiclePreference} • {req.transport.pickupLocation || 'Campus Gate'}</div>
                          {req.transport.specialRequests && (
                            <div style={{ color: 'var(--text-muted)', marginTop: '2px' }}>
                              Travel Info: {req.transport.specialRequests}
                            </div>
                          )}
                          {(req.transport.allocatedDriver || req.transport.allocatedVehicle) && (
                            <div style={{ color: '#3730A3', fontWeight: 600, marginTop: '4px' }}>
                              {req.transport.allocatedVehicle ? `${req.transport.allocatedVehicle} • ` : ''}
                              Driver: {req.transport.allocatedDriver || 'Assigned'} ({req.transport.driverPhone || 'N/A'})
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>Not requested</div>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>

      {/* Edit Pending Request Modal */}
      {editingReq && (
        <div className="modal-backdrop">
          <div className="modal-container" style={{ maxWidth: '640px', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="modal-header">
              <div>
                <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700 }}>
                  Edit Pending Visit Request #{editingReq.referenceCode}
                </h3>
                <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                  Editable while waiting for Dean Office clearance
                </div>
              </div>
              <button
                type="button"
                className="sidebar-close-btn"
                style={{ display: 'block' }}
                onClick={() => setEditingReq(null)}
                disabled={savingEdit}
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEditRequest}>
              <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <div>
                    <label className="label-ui">Phone</label>
                    <input
                      type="text"
                      className="text-input"
                      value={editForm.guestPhone}
                      onChange={(e) => setEditForm({ ...editForm, guestPhone: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-ui">Planned Visit Date *</label>
                    <input
                      type="date"
                      className="text-input"
                      min={todayStr}
                      value={editForm.visitDate}
                      onChange={(e) => setEditForm({ ...editForm, visitDate: e.target.value })}
                      required
                    />
                  </div>
                  <div>
                    <label className="label-ui">Host Department</label>
                    <input
                      type="text"
                      className="text-input"
                      value={editForm.hostDepartment}
                      onChange={(e) => setEditForm({ ...editForm, hostDepartment: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className="label-ui">Institution</label>
                    <input
                      type="text"
                      className="text-input"
                      value={editForm.institution}
                      onChange={(e) => setEditForm({ ...editForm, institution: e.target.value })}
                    />
                  </div>
                </div>
                <div>
                  <label className="label-ui">Purpose of Visit *</label>
                  <input
                    type="text"
                    className="text-input"
                    value={editForm.purposeOfVisit}
                    onChange={(e) => setEditForm({ ...editForm, purposeOfVisit: e.target.value })}
                    required
                  />
                </div>

                {/* Accommodation */}
                <div style={{ border: '1px solid var(--border-structural)', padding: '10px', borderRadius: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editForm.reqAccommodation}
                      onChange={(e) => setEditForm({ ...editForm, reqAccommodation: e.target.checked })}
                    />
                    <span>Request On-Campus Accommodation</span>
                  </label>
                  {editForm.reqAccommodation && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                      <div>
                        <label className="label-ui">Check-In *</label>
                        <input
                          type="date"
                          className="text-input"
                          min={todayStr}
                          value={editForm.checkInDate}
                          onChange={(e) => setEditForm({ ...editForm, checkInDate: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="label-ui">Check-Out *</label>
                        <input
                          type="date"
                          className="text-input"
                          min={editForm.checkInDate || todayStr}
                          value={editForm.checkOutDate}
                          onChange={(e) => setEditForm({ ...editForm, checkOutDate: e.target.value })}
                        />
                      </div>
                      <div>
                        <label className="label-ui">Number of Guests</label>
                        <select
                          className="text-input"
                          value={editForm.guestsCount}
                          onChange={(e) => setEditForm({ ...editForm, guestsCount: parseInt(e.target.value, 10) })}
                        >
                          <option value={1}>1 Person</option>
                          <option value={2}>2 Persons</option>
                          <option value={3}>3 Persons</option>
                          <option value={4}>4+ (Group / Contingent)</option>
                        </select>
                      </div>
                      <div>
                        <label className="label-ui">Stay Remarks</label>
                        <input
                          type="text"
                          className="text-input"
                          value={editForm.stayNotes}
                          onChange={(e) => setEditForm({ ...editForm, stayNotes: e.target.value })}
                        />
                      </div>
                    </div>
                  )}
                </div>

                {/* Dining */}
                <div style={{ border: '1px solid var(--border-structural)', padding: '10px', borderRadius: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editForm.reqFood}
                      onChange={(e) => setEditForm({ ...editForm, reqFood: e.target.checked })}
                    />
                    <span>Request Hostel Mess Dining</span>
                  </label>
                  {editForm.reqFood && (
                    <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                        {['Breakfast', 'Lunch', 'Dinner'].map((meal) => (
                          <label key={meal} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8125rem' }}>
                            <input
                              type="checkbox"
                              checked={editForm.mealsRequired.includes(meal)}
                              onChange={() => toggleEditMeal(meal)}
                            />
                            <span>{meal}</span>
                          </label>
                        ))}
                      </div>
                      <select
                        className="text-input"
                        value={editForm.dietaryPreference}
                        onChange={(e) => setEditForm({ ...editForm, dietaryPreference: e.target.value })}
                      >
                        <option value="Vegetarian (Mess Thali)">Vegetarian (Mess Thali)</option>
                        <option value="Non-Vegetarian">Non-Vegetarian</option>
                        <option value="Jain Meal (No Onion/Garlic)">Jain Meal (No Onion/Garlic)</option>
                        <option value="Faculty Special Thali">Faculty Special Thali</option>
                        <option value="Simple Canteen Snacks">Simple Canteen Snacks</option>
                      </select>
                    </div>
                  )}
                </div>

                {/* Transport */}
                <div style={{ border: '1px solid var(--border-structural)', padding: '10px', borderRadius: '8px' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600 }}>
                    <input
                      type="checkbox"
                      checked={editForm.reqTransport}
                      onChange={(e) => setEditForm({ ...editForm, reqTransport: e.target.checked })}
                    />
                    <span>Request Campus Shuttle</span>
                  </label>
                  {editForm.reqTransport && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '10px' }}>
                      <input
                        type="text"
                        className="text-input"
                        placeholder="Pickup Location"
                        value={editForm.pickupLocation}
                        onChange={(e) => setEditForm({ ...editForm, pickupLocation: e.target.value })}
                      />
                      <input
                        type="text"
                        className="text-input"
                        placeholder="Train / Flight / Bus Details"
                        value={editForm.transportNotes}
                        onChange={(e) => setEditForm({ ...editForm, transportNotes: e.target.value })}
                      />
                    </div>
                  )}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setEditingReq(null)} disabled={savingEdit}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-sm btn-primary" disabled={savingEdit}>
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Withdraw Modal */}
      {withdrawingReq && (
        <div className="modal-backdrop">
          <div className="modal-container" style={{ maxWidth: '460px' }}>
            <div className="modal-header">
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#991B1B' }}>
                Withdraw Visit Request?
              </h3>
              <button
                type="button"
                className="sidebar-close-btn"
                style={{ display: 'block' }}
                onClick={() => setWithdrawingReq(null)}
                disabled={withdrawing}
              >
                <CloseIcon size={18} />
              </button>
            </div>
            <div className="modal-body">
              <p className="body-sm">
                Are you sure you want to withdraw request <strong>#{withdrawingReq.referenceCode}</strong>? This pending application will be permanently removed.
              </p>
            </div>
            <div className="modal-footer">
              <button type="button" className="btn btn-sm btn-secondary" onClick={() => setWithdrawingReq(null)} disabled={withdrawing}>
                Keep Request
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={handleConfirmWithdraw} disabled={withdrawing}>
                {withdrawing ? 'Withdrawing...' : 'Yes, Withdraw'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
