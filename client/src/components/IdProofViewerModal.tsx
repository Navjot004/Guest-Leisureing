import React, { useEffect, useState } from 'react';
import { CloseIcon, DownloadIcon } from './Icons';

interface IdProofViewerModalProps {
  requestId: string;
  guestName: string;
  idType?: string;
  token: string | null;
  onClose: () => void;
}

export const IdProofViewerModal: React.FC<IdProofViewerModalProps> = ({
  requestId,
  guestName,
  idType,
  token,
  onClose,
}) => {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activeUrl: string | null = null;
    let cancelled = false;

    const loadDoc = async () => {
      try {
        setLoading(true);
        setError(null);
        const authToken = token || localStorage.getItem('token');
        const res = await fetch(`/api/guest-requests/${encodeURIComponent(requestId)}/id-proof`, {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : {},
        });
        if (!res.ok) {
          let msg = `Unable to load ID proof (${res.status})`;
          try {
            const errJson = await res.json();
            if (errJson?.message) msg = errJson.message;
          } catch (_) {}
          throw new Error(msg);
        }
        const blob = await res.blob();
        if (cancelled) return;
        activeUrl = URL.createObjectURL(blob);
        setObjectUrl(activeUrl);
        setMimeType(blob.type || res.headers.get('content-type') || '');
      } catch (err: any) {
        if (!cancelled) setError(err.message || 'Failed to load ID proof.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    loadDoc();

    return () => {
      cancelled = true;
      if (activeUrl) URL.revokeObjectURL(activeUrl);
    };
  }, [requestId, token]);

  const isPdf = mimeType.toLowerCase().includes('pdf');

  return (
    <div className="modal-backdrop" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal-container" style={{ maxWidth: '720px', width: '100%' }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: '#0F172A' }}>
              Guest ID Proof Document
            </h3>
            <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
              {guestName} {idType ? `• ${idType}` : ''}
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
            {objectUrl && (
              <a
                href={objectUrl}
                download={`${guestName.replace(/\s+/g, '_')}_id_proof${isPdf ? '.pdf' : ''}`}
                className="btn btn-sm btn-secondary"
                style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', textDecoration: 'none' }}
              >
                <DownloadIcon size={13} />
                <span>Download</span>
              </a>
            )}
            <button
              type="button"
              className="sidebar-close-btn"
              style={{ display: 'flex' }}
              onClick={onClose}
            >
              <CloseIcon size={18} />
            </button>
          </div>
        </div>
        <div className="modal-body" style={{ textAlign: 'center', minHeight: '260px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {loading ? (
            <div style={{ color: '#64748B', fontSize: '0.875rem' }}>Loading ID proof securely...</div>
          ) : error ? (
            <div style={{ color: '#991B1B', background: '#FEF2F2', border: '1px solid #FECACA', padding: '14px 18px', borderRadius: '8px', fontSize: '0.875rem' }}>
              {error}
            </div>
          ) : objectUrl ? (
            isPdf ? (
              <iframe
                src={objectUrl}
                title="Guest ID Proof PDF"
                style={{ width: '100%', height: '65vh', border: '1px solid #E2E8F0', borderRadius: '6px' }}
              />
            ) : (
              <img
                src={objectUrl}
                alt={`ID Proof for ${guestName}`}
                style={{ maxWidth: '100%', maxHeight: '65vh', borderRadius: '6px', border: '1px solid #E2E8F0', objectFit: 'contain' }}
              />
            )
          ) : null}
        </div>
      </div>
    </div>
  );
};
