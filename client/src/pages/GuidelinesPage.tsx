import React from 'react';
import { useNavigate } from 'react-router-dom';

export const GuidelinesPage: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="ctu-public-page ctu-about-page">
      <main className="ctu-public-main">
        <header className="ctu-about-intro">
          <span>CT University • Campus Security &amp; Hostel Desk</span>
          <h1>Campus Visitor &amp; Hostel Guidelines</h1>
          <p>
            Official entry protocols, gate curfew timings, hostel mess meal hours,
            and campus decorum rules for visiting examiners, parents, and guests.
          </p>
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="ctu-primary-action"
              onClick={() => navigate('/#visitor-application')}
            >
              Apply for campus visit <span aria-hidden="true">→</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => navigate('/about')}
            >
              View campus services
            </button>
          </div>
        </header>

        <section id="visitor-guidelines" className="uni-card ctu-about-guidelines">
          <div className="uni-card-header">
            <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>
              Mandatory Campus Entry &amp; Stay Protocols
            </h2>
            <p style={{ fontSize: '0.8125rem', color: '#64748B', margin: 0 }}>
              Please review these institutional rules before arriving at the University Main Security Gate.
            </p>
          </div>

          <div className="uni-card-body">
            <div className="responsive-form-grid" style={{ marginBottom: '1.5rem' }}>
              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '1.25rem' }}>🪪</span>
                  <strong style={{ color: '#0F172A', fontSize: '0.95rem' }}>Gate Check-In &amp; Photo ID</strong>
                </div>
                <p style={{ fontSize: '0.8125rem', color: '#475569', lineHeight: '1.5', margin: 0 }}>
                  All external visitors must carry a valid Government-issued Photo ID (Aadhaar / Voter ID / Passport / Institutional Faculty ID) and present their Reference Code at the Main Security Gate.
                </p>
              </div>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '1.25rem' }}>🚪</span>
                  <strong style={{ color: '#0F172A', fontSize: '0.95rem' }}>Gate Curfew &amp; Check-In Timings</strong>
                </div>
                <p style={{ fontSize: '0.8125rem', color: '#475569', lineHeight: '1.5', margin: 0 }}>
                  Standard Check-in is from 12:00 PM onwards, and Check-out is by 11:00 AM. In accordance with university campus security, main hostel gates close at 10:00 PM strictly. Late arrivals must inform the Caretaker Desk in advance.
                </p>
              </div>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '1.25rem' }}>🍽️</span>
                  <strong style={{ color: '#0F172A', fontSize: '0.95rem' }}>Hostel Mess Meal Timings</strong>
                </div>
                <div style={{ fontSize: '0.8125rem', color: '#475569', lineHeight: '1.6' }}>
                  <div>• <strong>Breakfast:</strong> 07:30 AM – 09:15 AM</div>
                  <div>• <strong>Lunch:</strong> 12:15 PM – 02:00 PM</div>
                  <div>• <strong>Dinner:</strong> 07:30 PM – 09:15 PM</div>
                  <div style={{ marginTop: '4px', fontSize: '0.75rem', color: '#64748B' }}>
                    Standard pure vegetarian thali served. For special dietary needs, kindly inform the mess supervisor.
                  </div>
                </div>
              </div>

              <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
                  <span style={{ fontSize: '1.25rem' }}>🚭</span>
                  <strong style={{ color: '#0F172A', fontSize: '0.95rem' }}>Campus Decorum &amp; Prohibitions</strong>
                </div>
                <p style={{ fontSize: '0.8125rem', color: '#475569', lineHeight: '1.5', margin: 0 }}>
                  CT University maintains a strict zero-tolerance policy against smoking, alcohol, and narcotic substances on campus premises. Please maintain academic decorum and respect hostel quiet hours after 10:00 PM.
                </p>
              </div>
            </div>

            <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '1rem 1.25rem', marginBottom: '1.25rem' }}>
              <div style={{ fontWeight: 700, color: '#0F172A', fontSize: '0.9rem', marginBottom: '6px' }}>
                4-Step Visit Clearance &amp; Allotment Process
              </div>
              <div style={{ fontSize: '0.8125rem', color: '#475569', lineHeight: '1.6' }}>
                1. Submit visitor details &amp; required facilities on the arrival portal to generate a <strong>CTU-VIS</strong> reference code.<br />
                2. Dean&apos;s Office reviews and approves your campus entry clearance.<br />
                3. Hostel, Mess, and Shuttle Caretaker Desks allot rooms, meal passes, or drivers.<br />
                4. Track live approval status anytime on <strong>Track Application</strong> and present your pass at the Main Gate.
              </div>
            </div>

            <div style={{ background: '#EFF6FF', border: '1px solid #BFDBFE', borderRadius: '8px', padding: '1rem 1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
              <div>
                <div style={{ fontWeight: 700, color: '#1E3A8A', fontSize: '0.9rem' }}>
                  Hostel Warden &amp; Caretaker Allotment Helpdesk
                </div>
                <div style={{ fontSize: '0.8125rem', color: '#1E40AF', marginTop: '2px' }}>
                  For urgent room verification or night transit inquiries, contact the Facility Control Room.
                </div>
              </div>
              <div style={{ fontSize: '0.875rem', fontWeight: 700, color: '#1E3A8A' }}>
                📞 +91 161 520 2222 / 520 2200
              </div>
            </div>
          </div>
        </section>

        <footer className="ctu-footer">
          <div>
            <strong>CT University</strong>
            <span>Campus Lodging &amp; Hostel Mess Portal</span>
          </div>
          <div>
            <span>Ferozepur Road, Ludhiana, Punjab</span>
            <span>Department of Computer Science &amp; Engineering</span>
          </div>
        </footer>
      </main>
    </div>
  );
};
