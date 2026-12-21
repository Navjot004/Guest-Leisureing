import React, { useState, useEffect } from 'react';
import type { NotificationHeadRecipient } from '../types';
import { PlusIcon, TrashIcon, RefreshIcon, CheckIcon } from './Icons';

interface NotificationHeadsTabProps {
  token: string | null;
}

export const NotificationHeadsTab: React.FC<NotificationHeadsTabProps> = ({ token }) => {
  const [recipients, setRecipients] = useState<NotificationHeadRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingIndex, setTestingIndex] = useState<number | null>(null);
  const [updatedMeta, setUpdatedMeta] = useState<{ by?: string; at?: string } | null>(null);
  const [feedback, setFeedback] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  // Quick-add input state (just add any email to notify)
  const [quickEmail, setQuickEmail] = useState('');
  const [quickLabel, setQuickLabel] = useState('');
  const [quickPhone, setQuickPhone] = useState('');

  const loadSettings = async () => {
    try {
      setLoading(true);
      setFeedback(null);
      const res = await fetch('/api/admin/notification-heads', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to load notification recipients.');
      }
      setRecipients(data.settings?.recipients || []);
      setUpdatedMeta({
        by: data.settings?.updatedBy,
        at: data.settings?.updatedAt,
      });
    } catch (err: any) {
      setFeedback({ text: err.message, type: 'error' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadSettings();
  }, [token]);

  const updateRow = (idx: number, patch: Partial<NotificationHeadRecipient>) => {
    setRecipients((prev) => prev.map((r, i) => (i === idx ? { ...r, ...patch } : r)));
  };

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const email = quickEmail.trim().toLowerCase();
    const phone = quickPhone.trim();
    const label = quickLabel.trim();

    if (!email && !phone) {
      setFeedback({ text: 'Enter at least an email address (or WhatsApp phone number).', type: 'error' });
      return;
    }

    if (email && recipients.some((r) => r.email.trim().toLowerCase() === email)) {
      setFeedback({ text: `${email} is already in the list.`, type: 'error' });
      return;
    }

    setRecipients((prev) => [
      ...prev,
      {
        label,
        roleKey: label ? label.toLowerCase().replace(/[^a-z0-9_]+/g, '_') : 'recipient',
        email,
        phone,
        enabled: true,
        notifyOnSubmit: true,
        notifyOnDecision: true,
        notifyOnDeparture: true,
        notifyOnFacilityUpdate: true,
      },
    ]);
    setQuickEmail('');
    setQuickLabel('');
    setQuickPhone('');
    setFeedback({ text: 'Added to list. Click "Save Configuration" to persist.', type: 'success' });
  };

  const removeRow = (idx: number) => {
    setRecipients((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      setFeedback(null);
      const res = await fetch('/api/admin/notification-heads', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ recipients }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to save recipients.');
      }
      setRecipients(data.settings?.recipients || []);
      setUpdatedMeta({ by: data.settings?.updatedBy, at: data.settings?.updatedAt });
      setFeedback({ text: 'Notification recipient list saved! Enabled emails will receive alerts automatically.', type: 'success' });
    } catch (err: any) {
      setFeedback({ text: err.message, type: 'error' });
    } finally {
      setSaving(false);
    }
  };

  const handleTest = async (idx: number) => {
    const row = recipients[idx];
    if (!row.email && !row.phone) {
      setFeedback({ text: 'Enter an email or WhatsApp phone number before sending a test.', type: 'error' });
      return;
    }
    try {
      setTestingIndex(idx);
      setFeedback(null);
      const res = await fetch('/api/admin/notification-heads/test', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          email: row.email,
          phone: row.phone,
          label: row.label || row.email || 'Notification Recipient',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Test alert failed.');
      }
      setFeedback({ text: data.message, type: 'success' });
    } catch (err: any) {
      setFeedback({ text: err.message, type: 'error' });
    } finally {
      setTestingIndex(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div className="bento-card" style={{ background: '#EFF6FF', borderColor: '#BFDBFE' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
          <div>
            <div style={{ fontWeight: 700, color: '#1E3A8A', fontSize: '0.95rem' }}>
              Notification Email Recipients
            </div>
            <p style={{ fontSize: '0.8125rem', color: '#1E40AF', margin: '4px 0 0' }}>
              Add any email address (and optional label or WhatsApp number) that should receive visitor alerts. Nothing is pre-seeded or hardcoded.
            </p>
            {updatedMeta?.at && (
              <div style={{ fontSize: '0.72rem', color: '#475569', marginTop: '4px' }}>
                Last updated by <strong>{updatedMeta.by || 'Admin'}</strong> on {new Date(updatedMeta.at).toLocaleString()}
              </div>
            )}
          </div>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm btn-secondary" onClick={loadSettings}>
              <RefreshIcon size={13} />
              <span>Reload</span>
            </button>
            <button type="button" className="btn btn-sm btn-primary" onClick={handleSave} disabled={saving}>
              <CheckIcon size={13} />
              <span>{saving ? 'Saving...' : 'Save Configuration'}</span>
            </button>
          </div>
        </div>

        {/* Quick Add Form */}
        <form
          onSubmit={handleQuickAdd}
          style={{
            display: 'grid',
            gridTemplateColumns: 'minmax(200px, 1.4fr) minmax(150px, 1fr) minmax(150px, 0.9fr) auto',
            gap: '8px',
            marginTop: '14px',
            alignItems: 'center',
          }}
        >
          <input
            type="email"
            className="text-input mono"
            value={quickEmail}
            placeholder="Email address to notify *"
            onChange={(e) => setQuickEmail(e.target.value)}
            style={{ height: '36px', fontSize: '0.82rem', background: '#FFFFFF' }}
          />
          <input
            type="text"
            className="text-input"
            value={quickLabel}
            placeholder="Name / label (optional)"
            onChange={(e) => setQuickLabel(e.target.value)}
            style={{ height: '36px', fontSize: '0.82rem', background: '#FFFFFF' }}
          />
          <input
            type="tel"
            className="text-input mono"
            value={quickPhone}
            placeholder="WhatsApp phone (optional)"
            onChange={(e) => setQuickPhone(e.target.value)}
            style={{ height: '36px', fontSize: '0.82rem', background: '#FFFFFF' }}
          />
          <button type="submit" className="btn btn-sm btn-primary" style={{ height: '36px', whiteSpace: 'nowrap' }}>
            <PlusIcon size={13} />
            <span>Add Email</span>
          </button>
        </form>
      </div>

      {feedback && (
        <div className={`callout callout-${feedback.type}`}>{feedback.text}</div>
      )}

      <div className="bento-card" style={{ padding: 0 }}>
        <div className="data-table-container" style={{ border: 'none', borderRadius: 0 }}>
          <table className="data-table">
            <thead>
              <tr>
                <th>On</th>
                <th>Email Address</th>
                <th>Name / Label (Optional)</th>
                <th>WhatsApp Phone (Optional)</th>
                <th>Events Triggered</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748B' }}>
                    Loading notification recipients...
                  </td>
                </tr>
              ) : recipients.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '2rem', color: '#64748B' }}>
                    No notification emails added yet. Use the form above to add any email address, then click <strong>Save Configuration</strong>.
                  </td>
                </tr>
              ) : (
                recipients.map((row, idx) => (
                  <tr key={row._id || idx}>
                    <td>
                      <input
                        type="checkbox"
                        checked={row.enabled}
                        onChange={(e) => updateRow(idx, { enabled: e.target.checked })}
                        aria-label={`Enable alerts for ${row.email || row.label || 'recipient'}`}
                      />
                    </td>
                    <td>
                      <input
                        type="email"
                        className="text-input mono"
                        value={row.email}
                        placeholder="email@example.com"
                        onChange={(e) => updateRow(idx, { email: e.target.value })}
                        style={{ minWidth: '200px', height: '32px', fontSize: '0.78rem' }}
                      />
                    </td>
                    <td>
                      <input
                        type="text"
                        className="text-input"
                        value={row.label}
                        placeholder="Optional label"
                        onChange={(e) => updateRow(idx, { label: e.target.value })}
                        style={{ minWidth: '160px', height: '32px', fontSize: '0.8rem' }}
                      />
                    </td>
                    <td>
                      <input
                        type="tel"
                        className="text-input mono"
                        value={row.phone}
                        placeholder="+91 98765 43210"
                        onChange={(e) => updateRow(idx, { phone: e.target.value })}
                        style={{ minWidth: '135px', height: '32px', fontSize: '0.78rem' }}
                      />
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', fontSize: '0.72rem' }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <input
                            type="checkbox"
                            checked={row.notifyOnSubmit}
                            onChange={(e) => updateRow(idx, { notifyOnSubmit: e.target.checked })}
                          />
                          <span>New Visit</span>
                        </label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <input
                            type="checkbox"
                            checked={row.notifyOnDecision}
                            onChange={(e) => updateRow(idx, { notifyOnDecision: e.target.checked })}
                          />
                          <span>Approval</span>
                        </label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <input
                            type="checkbox"
                            checked={row.notifyOnDeparture}
                            onChange={(e) => updateRow(idx, { notifyOnDeparture: e.target.checked })}
                          />
                          <span>Departure</span>
                        </label>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                          <input
                            type="checkbox"
                            checked={row.notifyOnFacilityUpdate}
                            onChange={(e) => updateRow(idx, { notifyOnFacilityUpdate: e.target.checked })}
                          />
                          <span>Allotment/Driver</span>
                        </label>
                      </div>
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          type="button"
                          className="btn btn-xs btn-secondary"
                          disabled={testingIndex === idx}
                          onClick={() => handleTest(idx)}
                        >
                          {testingIndex === idx ? 'Sending...' : 'Test'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-xs btn-danger"
                          onClick={() => removeRow(idx)}
                          title="Remove recipient"
                        >
                          <TrashIcon size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
