import React, { useState, useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { User, GuestRequestItem } from '../types';
import { IdProofViewerModal } from '../components/IdProofViewerModal';
import { SearchIcon, CheckIcon, CloseIcon } from '../components/Icons';

interface GateVerifyPageProps {
  currentUser: User | null;
  token: string | null;
}

export const GateVerifyPage: React.FC<GateVerifyPageProps> = ({ currentUser: _currentUser, token }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const scanTimerRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [manualRef, setManualRef] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [verdict, setVerdict] = useState<'cleared' | 'pending' | 'rejected' | 'invalid_token' | 'not_found' | null>(null);
  const [tokenVerified, setTokenVerified] = useState(false);
  const [canCheckIn, setCanCheckIn] = useState(false);
  const [pass, setPass] = useState<GuestRequestItem | null>(null);
  const [actionMsg, setActionMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [checking, setChecking] = useState(false);
  const [showIdModal, setShowIdModal] = useState(false);

  // Camera scanner state
  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const verifyPass = async (refCode: string, qrToken?: string) => {
    const cleanRef = refCode.trim();
    if (!cleanRef) return;
    try {
      setLoading(true);
      setError(null);
      setActionMsg(null);
      const authToken = token || localStorage.getItem('token');
      const qs = qrToken ? `?token=${encodeURIComponent(qrToken)}` : '';
      const res = await fetch(`/api/guest-requests/gate-verify/${encodeURIComponent(cleanRef)}${qs}`, {
        headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setPass(null);
        setVerdict(data.verdict || 'not_found');
        setTokenVerified(false);
        setCanCheckIn(false);
        setError(data.message || 'Pass could not be verified.');
        return;
      }
      setPass(data.request);
      setVerdict(data.verdict);
      setTokenVerified(Boolean(data.tokenVerified));
      setCanCheckIn(Boolean(data.canCheckIn));
    } catch (err: any) {
      setError(err.message || 'Network error verifying gate pass.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const refParam = params.get('ref');
    const tokParam = params.get('token') || undefined;
    if (refParam) {
      setManualRef(refParam);
      verifyPass(refParam, tokParam);
    }
  }, [location.search, token]);

  const stopCamera = () => {
    if (scanTimerRef.current) {
      window.clearInterval(scanTimerRef.current);
      scanTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setScanning(false);
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const startCameraScan = async () => {
    setScanError(null);
    const BarcodeDetectorCtor = (window as any).BarcodeDetector;
    if (!BarcodeDetectorCtor) {
      setScanError('Live camera QR scanning is not supported on this browser. Please scan using your phone camera app or enter the Reference Code manually.');
      return;
    }
    if (!navigator.mediaDevices?.getUserMedia) {
      setScanError('Camera access is unavailable. Please allow camera permission or enter the Reference Code manually.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setScanning(true);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 50);

      const detector = new BarcodeDetectorCtor({ formats: ['qr_code'] });
      scanTimerRef.current = window.setInterval(async () => {
        if (!videoRef.current || videoRef.current.readyState < 2) return;
        try {
          const barcodes = await detector.detect(videoRef.current);
          if (barcodes && barcodes.length > 0) {
            const rawValue: string = barcodes[0].rawValue || '';
            stopCamera();
            try {
              const parsed = new URL(rawValue);
              const refCode = parsed.searchParams.get('ref') || '';
              const tok = parsed.searchParams.get('token') || '';
              if (refCode) {
                setManualRef(refCode);
                navigate(`/gate-verify?ref=${encodeURIComponent(refCode)}${tok ? `&token=${encodeURIComponent(tok)}` : ''}`, { replace: true });
                verifyPass(refCode, tok);
                return;
              }
            } catch (_) {
              setManualRef(rawValue);
              verifyPass(rawValue);
            }
          }
        } catch (_) {}
      }, 350);
    } catch (err: any) {
      setScanError(err.message || 'Unable to start camera.');
      stopCamera();
    }
  };

  const handleGateAction = async (action: 'check_in' | 'check_out') => {
    if (!pass) return;
    try {
      setChecking(true);
      setActionMsg(null);
      const authToken = token || localStorage.getItem('token');
      const res = await fetch(`/api/guest-requests/gate-verify/${encodeURIComponent(pass.referenceCode)}/check`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to update gate check-in status.');
      }
      setPass(data.request);
      setActionMsg({ text: data.message, type: 'success' });
    } catch (err: any) {
      setActionMsg({ text: err.message, type: 'error' });
    } finally {
      setChecking(false);
    }
  };

  const verdictStyle =
    verdict === 'cleared'
      ? { bg: '#ECFDF5', border: '#10B981', text: '#065F46', icon: '✅', title: 'CLEARED FOR GATE ENTRY' }
      : verdict === 'pending'
        ? { bg: '#FFFBEB', border: '#F59E0B', text: '#92400E', icon: '⏳', title: 'PENDING DEAN CLEARANCE' }
        : verdict === 'rejected'
          ? { bg: '#FEF2F2', border: '#EF4444', text: '#991B1B', icon: '❌', title: 'NOT CLEARED / REJECTED' }
          : { bg: '#FEF2F2', border: '#EF4444', text: '#991B1B', icon: '⚠️', title: 'INVALID / NOT FOUND' };

  return (
    <div style={{ background: 'var(--canvas)', minHeight: '100vh', padding: '1.5rem 1rem' }}>
      <div style={{ maxWidth: '780px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
        <div className="uni-card" style={{ padding: '1.25rem 1.5rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <span className="uni-room-tag">MAIN SECURITY GATE • QR VERIFICATION</span>
              <h1 style={{ fontSize: '1.35rem', fontWeight: 800, color: '#0F172A', margin: '4px 0 0' }}>
                Visitor QR Code Scanner &amp; Gate Check-In
              </h1>
              <p style={{ fontSize: '0.8125rem', color: '#64748B', margin: '2px 0 0' }}>
                Scan the guest&apos;s Digital Gate Entry QR code or enter their Reference Code to verify campus clearance.
              </p>
            </div>
            <button type="button" className="btn btn-sm btn-secondary" onClick={() => navigate(-1)}>
              ← Back
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              verifyPass(manualRef);
            }}
            style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '1rem' }}
          >
            <input
              type="text"
              className="input-text mono"
              placeholder="Enter Reference Code (e.g. CTU-VIS-XXXXXXXX)"
              value={manualRef}
              onChange={(e) => setManualRef(e.target.value)}
              style={{ flex: 1, minWidth: '220px' }}
            />
            <button type="submit" className="btn btn-primary btn-sm" disabled={loading}>
              <SearchIcon size={14} />
              <span>{loading ? 'Verifying...' : 'Verify Pass'}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={scanning ? stopCamera : startCameraScan}
            >
              {scanning ? <CloseIcon size={14} /> : <span>📷</span>}
              <span>{scanning ? 'Stop Camera' : 'Scan QR'}</span>
            </button>
          </form>

          {scanError && (
            <div style={{ marginTop: '10px', fontSize: '0.8rem', color: '#92400E', background: '#FFFBEB', border: '1px solid #FDE68A', padding: '8px 12px', borderRadius: '6px' }}>
              {scanError}
            </div>
          )}

          {scanning && (
            <div style={{ marginTop: '1rem', textAlign: 'center' }}>
              <video
                ref={videoRef}
                playsInline
                muted
                style={{ width: '100%', maxWidth: '420px', borderRadius: '10px', border: '2px solid #1E3A8A' }}
              />
              <div style={{ fontSize: '0.75rem', color: '#64748B', marginTop: '6px' }}>
                Point the camera steadily at the guest&apos;s QR code.
              </div>
            </div>
          )}
        </div>

        {error && !pass && (
          <div
            style={{
              background: verdictStyle.bg,
              border: `2px solid ${verdictStyle.border}`,
              color: verdictStyle.text,
              borderRadius: '10px',
              padding: '1.5rem',
              textAlign: 'center',
            }}
          >
            <div style={{ fontSize: '2rem' }}>{verdictStyle.icon}</div>
            <h2 style={{ fontSize: '1.25rem', fontWeight: 800, margin: '6px 0' }}>{verdictStyle.title}</h2>
            <p style={{ margin: 0, fontSize: '0.875rem' }}>{error}</p>
          </div>
        )}

        {actionMsg && (
          <div className={`callout callout-${actionMsg.type}`}>{actionMsg.text}</div>
        )}

        {pass && (
          <div
            style={{
              background: '#FFFFFF',
              border: `2px solid ${verdictStyle.border}`,
              borderRadius: '12px',
              overflow: 'hidden',
              boxShadow: '0 4px 16px rgba(15, 23, 42, 0.08)',
            }}
          >
            {/* Big Verdict Header */}
            <div
              style={{
                background: verdictStyle.bg,
                borderBottom: `2px solid ${verdictStyle.border}`,
                padding: '1.25rem 1.5rem',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span style={{ fontSize: '2rem' }}>{verdictStyle.icon}</span>
                <div>
                  <div style={{ fontSize: '1.25rem', fontWeight: 800, color: verdictStyle.text }}>
                    {verdictStyle.title}
                  </div>
                  <div style={{ fontSize: '0.78rem', color: verdictStyle.text }}>
                    Ref: <strong>{pass.referenceCode}</strong>{' '}
                    {tokenVerified && <span>• ✓ Cryptographic QR Token Verified</span>}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {pass.gateCheckIn?.checkedIn && (
                  <span style={{ background: '#059669', color: '#FFFFFF', padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                    ✓ Entered Gate {pass.gateCheckIn.checkedInAt ? new Date(pass.gateCheckIn.checkedInAt).toLocaleTimeString() : ''}
                  </span>
                )}
                {pass.gateCheckIn?.checkedOut && (
                  <span style={{ background: '#334155', color: '#FFFFFF', padding: '4px 10px', borderRadius: '6px', fontSize: '0.75rem', fontWeight: 700 }}>
                    Exited {pass.gateCheckIn.checkedOutAt ? new Date(pass.gateCheckIn.checkedOutAt).toLocaleTimeString() : ''}
                  </span>
                )}
              </div>
            </div>

            <div style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div className="responsive-form-grid">
                <div>
                  <div className="label-ui" style={{ color: '#64748B' }}>Visitor Name</div>
                  <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#0F172A' }}>{pass.guestName}</div>
                  <div style={{ fontSize: '0.8rem', color: '#475569' }}>{pass.designation || 'Visitor'}</div>
                </div>
                <div>
                  <div className="label-ui" style={{ color: '#64748B' }}>Organization / Host</div>
                  <div style={{ fontWeight: 700, color: '#0F172A' }}>{pass.institution || 'External Visitor'}</div>
                  <div style={{ fontSize: '0.8rem', color: '#475569' }}>
                    {pass.hostDepartment ? `Host: ${pass.hostDepartment}` : 'CT University'}
                  </div>
                </div>
                <div>
                  <div className="label-ui" style={{ color: '#64748B' }}>Visit Date &amp; Purpose</div>
                  <div style={{ fontWeight: 700, color: '#0F172A' }}>{pass.visitDate || 'TBD'}</div>
                  <div style={{ fontSize: '0.8rem', color: '#475569' }}>{pass.purposeOfVisit || 'Campus Visit'}</div>
                </div>
                <div>
                  <div className="label-ui" style={{ color: '#64748B' }}>ID Proof Verification</div>
                  <div style={{ fontWeight: 700, color: pass.idProof?.uploaded ? '#065F46' : '#92400E' }}>
                    {pass.idProof?.idType
                      ? `${pass.idProof.idType}${pass.idProof.uploaded ? ' (Uploaded ✓)' : ''}`
                      : 'Check Physical Photo ID'}
                  </div>
                  {canCheckIn && pass.idProof?.uploaded && (
                    <button
                      type="button"
                      className="btn btn-xs btn-secondary"
                      style={{ marginTop: '4px' }}
                      onClick={() => setShowIdModal(true)}
                    >
                      View Uploaded ID Proof
                    </button>
                  )}
                </div>
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '10px' }}>
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '10px 12px', borderRadius: '6px', fontSize: '0.8rem' }}>
                  <strong>🛏️ Lodging:</strong>{' '}
                  {pass.accommodation?.selected
                    ? `${pass.accommodation.allocatedRoom || 'Pending Room'} (${pass.accommodation.guestsCount || 1} guest, ${pass.accommodation.gender || 'N/A'})`
                    : 'Day Visit'}
                </div>
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '10px 12px', borderRadius: '6px', fontSize: '0.8rem' }}>
                  <strong>🍽️ Mess:</strong>{' '}
                  {pass.food?.selected
                    ? `${(pass.food.mealsRequired || []).join(', ') || 'Meals'} (${pass.food.cateringStatus || 'pending'})`
                    : 'Not Requested'}
                </div>
                <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '10px 12px', borderRadius: '6px', fontSize: '0.8rem' }}>
                  <strong>🚗 Arrival:</strong>{' '}
                  {pass.transport?.selected
                    ? `${pass.transport.modeOfTransport || 'Shuttle'} • ${pass.transport.allocatedDriver ? `${pass.transport.allocatedDriver} (${pass.transport.allocatedVehicle})` : 'Pending'}`
                    : 'Own Conveyance'}
                </div>
                {pass.transport?.departure?.selected && (
                  <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '10px 12px', borderRadius: '6px', fontSize: '0.8rem' }}>
                    <strong>🏁 Departure:</strong>{' '}
                    {pass.transport.departure.dropLocation} ({pass.transport.departure.departureDateTime || 'TBD'})
                  </div>
                )}
              </div>

              {canCheckIn && (
                <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '1rem', display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' }}>
                  {verdict === 'cleared' && !pass.gateCheckIn?.checkedIn && (
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      style={{ background: '#059669', borderColor: '#059669' }}
                      disabled={checking}
                      onClick={() => handleGateAction('check_in')}
                    >
                      <CheckIcon size={14} />
                      <span>{checking ? 'Recording...' : 'Record Gate Entry (Check-In)'}</span>
                    </button>
                  )}
                  {pass.gateCheckIn?.checkedIn && !pass.gateCheckIn?.checkedOut && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={checking}
                      onClick={() => handleGateAction('check_out')}
                    >
                      <span>{checking ? 'Recording...' : 'Record Gate Exit (Check-Out)'}</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {showIdModal && pass && (
        <IdProofViewerModal
          requestId={pass._id}
          guestName={pass.guestName}
          idType={pass.idProof?.idType}
          token={token}
          onClose={() => setShowIdModal(false)}
        />
      )}
    </div>
  );
};
