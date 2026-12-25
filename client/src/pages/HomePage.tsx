import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import type { User, GuestRequestItem } from '../types';
import { TRANSPORT_MODES, ID_PROOF_TYPES, LODGING_GENDERS } from '../types';
import { FieldHelp } from '../components/FieldHelp';
import {
  SearchIcon,
  CheckCircleIcon,
  CopyIcon,
  CheckIcon,
  RefreshIcon,
  DownloadIcon,
} from '../components/Icons';

interface HomePageProps {
  currentUser: User | null;
  onLogout: () => void;
  view?: 'application' | 'tracking';
}

const MODE_PLACEHOLDER: Record<string, string> = {
  Flight: 'e.g. IndiGo 6E-204 from Delhi (IXC)',
  Train: 'e.g. Vande Bharat Exp (22477) - Coach C4',
  Bus: 'e.g. Volvo AC Bus from ISBT Delhi',
  'Personal Car': 'e.g. Vehicle No. PB-10-XX-1234',
  'Taxi / Cab': 'e.g. Ola/Uber or private cab number',
  'University / Institutional Vehicle': 'e.g. Visiting university staff vehicle',
  'Auto / Local Transit': 'e.g. Arriving locally from Ludhiana',
  Other: 'Enter arrival travel details',
};

export const HomePage: React.FC<HomePageProps> = ({
  currentUser,
  onLogout: _onLogout,
  view = 'application',
}) => {
  const navigate = useNavigate();
  const location = useLocation();

  // Step 1: Visitor Profile & Campus Visit Clearance
  const [guestName, setGuestName] = useState(currentUser?.name || '');
  const [guestEmail, setGuestEmail] = useState(currentUser?.email || '');
  const [guestPhone, setGuestPhone] = useState(currentUser?.phone || '');
  const [visitorCategory, setVisitorCategory] = useState('External Examiner (PhD/Viva)');
  const [institution, setInstitution] = useState('');
  const [hostDepartment, setHostDepartment] = useState('');
  const [hostFacultyRef, setHostFacultyRef] = useState('');
  const [visitDate, setVisitDate] = useState('');
  const [purposeOfVisit, setPurposeOfVisit] = useState('');

  // Guest ID Proof Upload
  const [idType, setIdType] = useState<string>('Aadhaar Card');
  const [idNumber, setIdNumber] = useState('');
  const [idFile, setIdFile] = useState<File | null>(null);
  const [idFileError, setIdFileError] = useState<string | null>(null);

  // Step 2: Optional Facilities
  // Facility A: Accommodation
  const [reqAccommodation, setReqAccommodation] = useState(false);
  const [checkInDate, setCheckInDate] = useState('');
  const [checkOutDate, setCheckOutDate] = useState('');
  const [guestsCount, setGuestsCount] = useState(1);
  const [guestGender, setGuestGender] = useState('');
  const [stayNotes, setStayNotes] = useState('');

  // Facility B: Food & Hostel Mess (Diet preference & dietary remarks removed)
  const [reqFood, setReqFood] = useState(false);
  const [meals, setMeals] = useState<string[]>(['Lunch']);

  // Facility C: Arrival Transport
  const [reqTransport, setReqTransport] = useState(false);
  const [modeOfTransport, setModeOfTransport] = useState('Train');
  const [pickupLoc, setPickupLoc] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [transportNotes, setTransportNotes] = useState('');

  // Optional Departure / Return Transport (can be chosen alongside arrival OR alone)
  const [reqDeparture, setReqDeparture] = useState(false);
  const [depModeOfTransport, setDepModeOfTransport] = useState('Train');
  const [depPickupLoc, setDepPickupLoc] = useState('CT University Campus');
  const [depDropLoc, setDepDropLoc] = useState('');
  const [depDateTime, setDepDateTime] = useState('');
  const [depNotes, setDepNotes] = useState('');

  // Form Submission State
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState<{
    referenceCode: string;
    gateVerifyUrl?: string;
    qrDataUrl?: string;
    request: GuestRequestItem;
  } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);

  // Tracking state
  const [trackQuery, setTrackQuery] = useState('');
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackedRequest, setTrackedRequest] = useState<GuestRequestItem | null>(null);
  const [trackedQrUrl, setTrackedQrUrl] = useState<string>('');
  const [trackedGateUrl, setTrackedGateUrl] = useState<string>('');
  const [trackError, setTrackError] = useState<string | null>(null);
  const isTrackingPage = view === 'tracking';

  // Late Departure Transport Request state (on /track page)
  const [showLateDeparture, setShowLateDeparture] = useState(false);
  const [lateDepEmail, setLateDepEmail] = useState('');
  const [lateDepMode, setLateDepMode] = useState('Train');
  const [lateDepPickup, setLateDepPickup] = useState('CT University Campus');
  const [lateDepDrop, setLateDepDrop] = useState('');
  const [lateDepTime, setLateDepTime] = useState('');
  const [lateDepNotes, setLateDepNotes] = useState('');
  const [lateDepSubmitting, setLateDepSubmitting] = useState(false);
  const [lateDepMsg, setLateDepMsg] = useState<{ text: string; type: 'success' | 'error' } | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tabParam = params.get('tab');
    const refParam = params.get('ref');

    if (location.pathname === '/' && tabParam === 'guidelines') {
      navigate('/guidelines', { replace: true });
      return;
    }

    if (location.pathname === '/' && (tabParam === 'track' || refParam)) {
      const search = refParam ? `?ref=${encodeURIComponent(refParam.trim())}` : '';
      navigate(`/track${search}`, { replace: true });
      return;
    }

    if (location.pathname === '/track' && refParam) {
      const cleanRef = refParam.trim();
      setTrackQuery(cleanRef);
      setTrackingLoading(true);
      fetch(`/api/guest-requests/track/${encodeURIComponent(cleanRef)}`)
        .then((res) => res.json())
        .then((data) => {
          if (data.success && data.request) {
            setTrackedRequest(data.request);
            setTrackedQrUrl(data.qrDataUrl || '');
            setTrackedGateUrl(data.gateVerifyUrl || '');
            setTrackError(null);
          } else {
            setTrackError(data.message || 'No record found with this reference code.');
          }
        })
        .catch((err) => {
          setTrackError(err.message || 'Network error looking up pass.');
        })
        .finally(() => {
          setTrackingLoading(false);
        });
    }
  }, [location.pathname, location.search, navigate]);

  useEffect(() => {
    if (currentUser) {
      if (!guestName && currentUser.name) setGuestName(currentUser.name);
      if (!guestEmail && currentUser.email) setGuestEmail(currentUser.email);
      if (!guestPhone && currentUser.phone) setGuestPhone(currentUser.phone);
    }
  }, [currentUser]);

  const toggleMeal = (meal: string) => {
    if (meals.includes(meal)) {
      setMeals(meals.filter((m) => m !== meal));
    } else {
      setMeals([...meals, meal]);
    }
  };

  const getLocalToday = () => {
    const now = new Date();
    const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
    return local.toISOString().split('T')[0];
  };
  const todayStr = getLocalToday();

  const handleIdFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setIdFileError(null);
    const file = e.target.files?.[0] || null;
    if (!file) {
      setIdFile(null);
      return;
    }
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      setIdFileError('Only JPG, PNG, WebP images or PDF files are accepted.');
      setIdFile(null);
      e.target.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setIdFileError('ID proof file must be 5 MB or smaller.');
      setIdFile(null);
      e.target.value = '';
      return;
    }
    setIdFile(file);
  };

  const step1Complete = Boolean(
    guestName.trim() &&
      guestEmail.trim() &&
      /^\d{10}$/.test(guestPhone) &&
      (idType !== 'Aadhaar Card' || !idNumber || /^\d{12}$/.test(idNumber)) &&
      visitDate &&
      purposeOfVisit.trim() &&
      idFile
  );
  const step2Complete =
    !reqAccommodation || Boolean(checkInDate && checkOutDate && checkOutDate >= checkInDate && guestGender);
  const step3Complete =
    (!reqFood || meals.length > 0) &&
    (!reqTransport || Boolean(pickupLoc.trim() && modeOfTransport)) &&
    (!reqDeparture || Boolean(depDropLoc.trim()));

  const jumpToStep = (step: 1 | 2 | 3 | 4, elementId: string) => {
    setActiveStep(step);
    const el = document.getElementById(elementId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleApplyStay = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!guestName.trim() || !guestEmail.trim()) {
      setFormError('Please enter your full name and official email address.');
      return;
    }

    if (!/^\d{10}$/.test(guestPhone)) {
      setFormError('Please enter a valid 10-digit mobile number.');
      return;
    }

    if (idType === 'Aadhaar Card' && idNumber && !/^\d{12}$/.test(idNumber)) {
      setFormError('Aadhaar number must contain exactly 12 digits.');
      return;
    }

    if (!visitDate) {
      setFormError('Please select your Planned Date of Campus Visit.');
      return;
    }

    if (visitDate < todayStr) {
      setFormError('Planned Date of Campus Visit cannot be in the past.');
      return;
    }

    if (!purposeOfVisit.trim()) {
      setFormError('Please provide the official purpose of your campus visit.');
      return;
    }

    if (!idFile) {
      setFormError('Please upload a valid Government or Institutional ID proof (JPG, PNG, WebP, or PDF, max 5 MB).');
      return;
    }

    if (reqAccommodation && (!checkInDate || !checkOutDate)) {
      setFormError('Since you requested On-Campus Lodging, please choose your Check-In and Check-Out dates.');
      return;
    }

    if (reqAccommodation && checkInDate < todayStr) {
      setFormError('Accommodation Check-In date cannot be in the past.');
      return;
    }

    if (reqAccommodation && checkOutDate < checkInDate) {
      setFormError('Check-Out date cannot be earlier than Check-In date.');
      return;
    }

    if (reqAccommodation && !guestGender) {
      setFormError('Please select Guest Gender for on-campus lodging room allotment.');
      return;
    }

    if (reqFood && meals.length === 0) {
      setFormError('Since you requested Hostel Mess Dining, please select at least one meal (Breakfast, Lunch, or Dinner).');
      return;
    }

    if (reqTransport && !pickupLoc.trim()) {
      setFormError('Since you requested Arrival Gate Shuttle / Transit, please enter your Pickup Point or Address.');
      return;
    }

    if (reqDeparture && !depDropLoc.trim()) {
      setFormError('Since you requested Departure Transport, please enter your Drop Location.');
      return;
    }

    try {
      setSubmitting(true);
      const token = localStorage.getItem('token');
      const headers: Record<string, string> = {};
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }

      const effectiveCheckIn = reqAccommodation ? checkInDate : visitDate || todayStr;
      const effectiveCheckOut = reqAccommodation ? checkOutDate : visitDate || todayStr;

      const payload = {
        guestName: guestName.trim(),
        guestEmail: guestEmail.trim(),
        guestPhone: guestPhone.trim(),
        designation: visitorCategory,
        institution: institution.trim(),
        hostDepartment: hostDepartment.trim(),
        hostFacultyRef: hostFacultyRef.trim(),
        visitDate: visitDate || effectiveCheckIn,
        purposeOfVisit: purposeOfVisit.trim(),
        idType,
        idNumber: idNumber.trim(),
        accommodation: {
          selected: reqAccommodation,
          checkInDate: effectiveCheckIn,
          checkOutDate: effectiveCheckOut,
          roomType: reqAccommodation ? 'On-Campus Lodging' : 'Day Visit (No Room)',
          guestsCount: reqAccommodation ? guestsCount : 1,
          gender: reqAccommodation ? guestGender : '',
          specialRequests: stayNotes.trim(),
        },
        food: {
          selected: reqFood,
          mealsRequired: reqFood ? meals : [],
        },
        transport: {
          selected: reqTransport,
          modeOfTransport: reqTransport ? modeOfTransport : '',
          pickupLocation: reqTransport ? pickupLoc.trim() : '',
          dropLocation: 'Hostel / Transit Quarters',
          pickupDateTime: reqTransport ? pickupTime : '',
          vehiclePreference: 'Campus Shuttle',
          specialRequests: reqTransport ? transportNotes.trim() : '',
          departure: {
            selected: reqDeparture,
            modeOfTransport: reqDeparture ? depModeOfTransport : '',
            pickupLocation: reqDeparture ? depPickupLoc.trim() || 'CT University Campus' : '',
            dropLocation: reqDeparture ? depDropLoc.trim() : '',
            departureDateTime: reqDeparture ? depDateTime : '',
            specialRequests: reqDeparture ? depNotes.trim() : '',
          },
        },
        leisure: {
          selected: false,
          activities: [],
          specialRequests: '',
        },
      };

      const formData = new FormData();
      formData.append('payload', JSON.stringify(payload));
      formData.append('idProof', idFile);

      const res = await fetch('/api/guest-requests', {
        method: 'POST',
        headers,
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Failed to submit campus visit request.');
      }

      setSubmitSuccess({
        referenceCode: data.referenceCode,
        gateVerifyUrl: data.gateVerifyUrl,
        qrDataUrl: data.qrDataUrl,
        request: data.request,
      });
    } catch (err: any) {
      setFormError(err.message || 'Server connection error.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = trackQuery.trim();
    if (!cleaned) {
      setTrackError('Please enter your Reference Code (e.g. CTU-VIS-XXXXXXXX).');
      return;
    }

    if (cleaned.includes('@')) {
      setTrackError('For visitor privacy, please enter your Reference Code (CTU-VIS-...) or sign in to view applications by email.');
      return;
    }

    try {
      setTrackingLoading(true);
      setTrackError(null);
      setTrackedRequest(null);
      setLateDepMsg(null);
      setShowLateDeparture(false);

      const res = await fetch(`/api/guest-requests/track/${encodeURIComponent(cleaned)}`);
      const data = await res.json();

      if (!res.ok || !data.success) {
        throw new Error(data.message || 'No record found with this reference code.');
      }

      setTrackedRequest(data.request);
      setTrackedQrUrl(data.qrDataUrl || '');
      setTrackedGateUrl(data.gateVerifyUrl || '');
    } catch (err: any) {
      setTrackError(err.message || 'Application not found. Please verify your reference code.');
    } finally {
      setTrackingLoading(false);
    }
  };

  const handleLateDepartureSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trackedRequest) return;
    setLateDepMsg(null);
    if (!lateDepEmail.trim() || !lateDepDrop.trim() || !lateDepTime) {
      setLateDepMsg({ text: 'Please fill registered email, drop location, and departure date/time.', type: 'error' });
      return;
    }

    try {
      setLateDepSubmitting(true);
      const res = await fetch(
        `/api/guest-requests/track/${encodeURIComponent(trackedRequest.referenceCode)}/departure-transport`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            guestEmail: lateDepEmail.trim(),
            departure: {
              selected: true,
              modeOfTransport: lateDepMode,
              pickupLocation: lateDepPickup.trim() || 'CT University Campus',
              dropLocation: lateDepDrop.trim(),
              departureDateTime: lateDepTime,
              specialRequests: lateDepNotes.trim(),
            },
          }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.message || 'Could not submit departure request.');
      }
      setTrackedRequest(data.request);
      setLateDepMsg({ text: data.message, type: 'success' });
      setShowLateDeparture(false);
    } catch (err: any) {
      setLateDepMsg({ text: err.message, type: 'error' });
    } finally {
      setLateDepSubmitting(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const resetForm = () => {
    setPurposeOfVisit('');
    setIdNumber('');
    setIdFile(null);
    setReqAccommodation(false);
    setGuestGender('');
    setReqFood(false);
    setReqTransport(false);
    setReqDeparture(false);
    setDepDropLoc('');
    setDepDateTime('');
    setDepNotes('');
    setFormError(null);
  };

  return (
    <div className={`ctu-public-page ${isTrackingPage ? 'ctu-tracking-page' : 'ctu-home-page'}`}>
      <main className="ctu-public-main">
        {!isTrackingPage && (
          <>
            <section className="ctu-hero ctu-compact-hero" aria-labelledby="ctu-hero-heading">
              <div className="ctu-hero-copy">
                <div className="ctu-hero-eyebrow">CT University • Ferozepur Road, Ludhiana</div>
                <h1 id="ctu-hero-heading">Your Campus Visit Starts Here</h1>
                <p>Request visit clearance and campus facilities in one place — updates sent via Email &amp; WhatsApp.</p>
              </div>
            </section>

            <div id="visitor-application" className="uni-card ctu-reservation-experience">
              <ol className="ctu-reservation-progress" aria-label="Application progress">
                <li
                  className={`${activeStep === 1 ? 'active' : ''} ${step1Complete ? 'completed' : ''}`.trim()}
                  onClick={() => jumpToStep(1, 'step-visitor')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') jumpToStep(1, 'step-visitor'); }}
                >
                  <span>{step1Complete ? '✓' : '01'}</span>Visitor details &amp; ID
                </li>
                <li
                  className={`${activeStep === 2 ? 'active' : ''} ${reqAccommodation && step2Complete ? 'completed' : ''}`.trim()}
                  onClick={() => jumpToStep(2, 'step-accommodation')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') jumpToStep(2, 'step-accommodation'); }}
                >
                  <span>{reqAccommodation && step2Complete ? '✓' : '02'}</span>Accommodation
                </li>
                <li
                  className={`${activeStep === 3 ? 'active' : ''} ${(reqFood || reqTransport || reqDeparture) && step3Complete ? 'completed' : ''}`.trim()}
                  onClick={() => jumpToStep(3, 'step-dining-transport')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') jumpToStep(3, 'step-dining-transport'); }}
                >
                  <span>{(reqFood || reqTransport || reqDeparture) && step3Complete ? '✓' : '03'}</span>Dining &amp; transport
                </li>
                <li
                  className={`${activeStep === 4 ? 'active' : ''} ${step1Complete && step2Complete && step3Complete ? 'completed' : ''}`.trim()}
                  onClick={() => jumpToStep(4, 'step-review')}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') jumpToStep(4, 'step-review'); }}
                >
                  <span>04</span>Review &amp; submit
                </li>
              </ol>

              {submitSuccess ? (
                <div style={{ textAlign: 'center', padding: '2.5rem 1.5rem' }}>
                  <div
                    style={{
                      width: '64px',
                      height: '64px',
                      borderRadius: '50%',
                      background: '#ECFDF5',
                      color: '#059669',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      margin: '0 auto 1.25rem',
                    }}
                  >
                    <CheckCircleIcon size={36} />
                  </div>

                  <div style={{ display: 'inline-block', background: '#DCFCE7', color: '#166534', padding: '4px 12px', borderRadius: '4px', fontSize: '0.75rem', fontWeight: 700, marginBottom: '8px' }}>
                    CAMPUS VISIT CLEARANCE REGISTERED
                  </div>

                  <h2 style={{ fontSize: '1.5rem', fontWeight: 700, color: '#0F172A', marginBottom: '8px' }}>
                    Official Visit Permit &amp; Gate QR Generated!
                  </h2>
                  <p style={{ color: '#475569', maxWidth: '620px', margin: '0 auto 1.5rem', lineHeight: '1.5', fontSize: '0.9rem' }}>
                    All visit details have been dispatched via <strong>Email &amp; WhatsApp</strong> (and forwarded to the Dean / Admin Office). Present the QR code or Reference Code below at the University Main Security Gate.
                  </p>

                  <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap', marginBottom: '1.75rem' }}>
                    <div
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '16px',
                        background: '#F1F5F9',
                        border: '1px solid #CBD5E1',
                        padding: '12px 24px',
                        borderRadius: '8px',
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.6875rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>
                          Gate Entry Reference Code
                        </div>
                        <div style={{ fontSize: '1.5rem', color: '#1E3A8A', fontWeight: 800, letterSpacing: '0.04em' }}>
                          {submitSuccess.referenceCode}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => copyToClipboard(submitSuccess.referenceCode)}
                      >
                        {copiedCode ? <CheckIcon size={14} color="#059669" /> : <CopyIcon size={14} />}
                        <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                      </button>
                    </div>

                    <div className="qr-pass-box">
                      <img
                        src={submitSuccess.qrDataUrl || `/api/guest-requests/qr/${encodeURIComponent(submitSuccess.referenceCode)}`}
                        alt="Gate Entry QR Code"
                        width={132}
                        height={132}
                      />
                      <span className="qr-pass-caption">Scan at Main Security Gate</span>
                      <a
                        href={`/api/guest-requests/qr/${encodeURIComponent(submitSuccess.referenceCode)}?download=1`}
                        className="btn btn-xs btn-secondary"
                        style={{ marginTop: '6px', textDecoration: 'none' }}
                      >
                        <DownloadIcon size={12} />
                        <span>Download QR</span>
                      </a>
                    </div>
                  </div>

                  {/* Facility Summary Badges */}
                  <div style={{ display: 'flex', justifyContent: 'center', gap: '10px', flexWrap: 'wrap', marginBottom: '2rem' }}>
                    <span style={{ background: '#EEF2FF', color: '#1E3A8A', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600 }}>
                      🪪 ID Proof: {submitSuccess.request.idProof?.idType || 'Uploaded'} ✓
                    </span>
                    <span style={{ background: submitSuccess.request.accommodation?.selected ? '#FEF3C7' : '#F1F5F9', color: submitSuccess.request.accommodation?.selected ? '#92400E' : '#64748B', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600 }}>
                      🛏️ Lodging: {submitSuccess.request.accommodation?.selected ? `${submitSuccess.request.accommodation.guestsCount || 1} Guest(s) • ${submitSuccess.request.accommodation.gender || ''}` : 'Not Requested'}
                    </span>
                    <span style={{ background: submitSuccess.request.food?.selected ? '#ECFDF5' : '#F1F5F9', color: submitSuccess.request.food?.selected ? '#065F46' : '#64748B', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600 }}>
                      🍽️ Mess: {submitSuccess.request.food?.selected ? (submitSuccess.request.food.mealsRequired?.join(', ') || 'Requested') : 'Not Requested'}
                    </span>
                    <span style={{ background: submitSuccess.request.transport?.selected || submitSuccess.request.transport?.departure?.selected ? '#E0F2FE' : '#F1F5F9', color: submitSuccess.request.transport?.selected || submitSuccess.request.transport?.departure?.selected ? '#0369A1' : '#64748B', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 600 }}>
                      🚗 Transit: {submitSuccess.request.transport?.selected ? 'Arrival' : ''}{submitSuccess.request.transport?.selected && submitSuccess.request.transport?.departure?.selected ? ' + ' : ''}{submitSuccess.request.transport?.departure?.selected ? 'Departure' : ''}{!submitSuccess.request.transport?.selected && !submitSuccess.request.transport?.departure?.selected ? 'Own Conveyance' : ''}
                    </span>
                  </div>

                  <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={() => navigate(`/track?ref=${encodeURIComponent(submitSuccess.referenceCode)}`)}
                    >
                      <SearchIcon size={14} />
                      <span>View Digital Entry Pass</span>
                    </button>
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setSubmitSuccess(null);
                        resetForm();
                      }}
                    >
                      Submit Another Visitor Clearance
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleApplyStay}>
                  <div className="uni-card-header ctu-form-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '6px', flexWrap: 'wrap' }}>
                      <span className="ctu-form-kicker">VISITOR CLEARANCE &amp; GATE PASS</span>
                      <span className="ctu-form-audience">Examiners • Guest Faculty • Parents • Conference Attendees</span>
                    </div>
                    <h2 className="ctu-form-title">Application for Campus Visit Clearance &amp; Guest Facilities</h2>
                    <p className="ctu-form-description">
                      Click any <strong>?</strong> icon next to a field for instructions. Complete your profile and upload an ID proof; lodging, mess meals, arrival shuttle, and departure drop are optional.
                    </p>
                  </div>

                  <div className="uni-card-body ctu-application-body">
                    {formError && (
                      <div
                        className="ctu-form-error"
                        style={{
                          padding: '12px 16px',
                          background: '#FEF2F2',
                          border: '1px solid #FECACA',
                          color: '#991B1B',
                          borderRadius: '6px',
                          marginBottom: '1.5rem',
                          fontSize: '0.875rem',
                        }}
                      >
                        ⚠️ {formError}
                      </div>
                    )}

                    {/* PART 1: VISITOR PROFILE & ID PROOF */}
                    <div
                      id="step-visitor"
                      className="ctu-form-step ctu-form-step-visitor"
                      style={{ marginBottom: '2rem' }}
                      onFocusCapture={() => setActiveStep(1)}
                    >
                      <div className="ctu-form-step-heading">
                        <span className="ctu-form-step-number">1</span>
                        <h3>Official Visitor Profile, Purpose &amp; ID Proof</h3>
                      </div>

                      <div className="responsive-form-grid">
                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Visitor Full Name *</span>
                            <FieldHelp text="Enter your full legal name exactly as printed on your Government or Institutional Photo ID." />
                          </label>
                          <input
                            type="text"
                            className="input-text"
                            placeholder="e.g. Prof. R. K. Sharma / Dr. Ananya Sen"
                            value={guestName}
                            onChange={(e) => setGuestName(e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Official Email *</span>
                            <FieldHelp text="All clearance updates, room/mess allotments, driver contact details, and your Gate QR pass will be emailed here." />
                          </label>
                          <input
                            type="email"
                            className="input-text"
                            placeholder="e.g. examiner@university.ac.in"
                            value={guestEmail}
                            onChange={(e) => setGuestEmail(e.target.value)}
                            required
                          />
                        </div>

                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Mobile / WhatsApp Number *</span>
                            <FieldHelp text="Provide an active 10-digit WhatsApp-enabled mobile number to receive instant pass updates & driver details." />
                          </label>
                          <input
                            type="tel"
                            className="input-text"
                            inputMode="numeric"
                            pattern="[0-9]{10}"
                            maxLength={10}
                            title="Enter exactly 10 digits."
                            placeholder="9876543210"
                            value={guestPhone}
                            onChange={(e) => setGuestPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                            required
                          />
                        </div>

                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Visitor Category</span>
                            <FieldHelp text="Select the category that best describes the purpose of your visit to CT University." />
                          </label>
                          <select
                            className="input-text"
                            value={visitorCategory}
                            onChange={(e) => setVisitorCategory(e.target.value)}
                          >
                            <option value="External Examiner (PhD/Viva)">External Examiner (PhD/Viva Voce)</option>
                            <option value="Visiting Professor / Guest Speaker">Visiting Professor / Keynote Speaker</option>
                            <option value="Parent / Guardian of Student">Parent / Guardian of Student</option>
                            <option value="Research Scholar / Visiting Student">Research Scholar / Visiting Student</option>
                            <option value="Conference / Seminar Delegate">Conference / Seminar Delegate</option>
                            <option value="Sports / University Team Member">Sports / University Team Member</option>
                            <option value="Official Academic / Regulatory Guest">Official Academic / Regulatory Guest</option>
                            <option value="Other">Other</option>
                          </select>
                        </div>

                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Home University / Organization (Optional)</span>
                            <FieldHelp text="Optional: Enter your home university, company, or organization name. Leave blank if visiting individually (e.g. parent)." />
                          </label>
                          <input
                            type="text"
                            className="input-text"
                            placeholder="e.g. IIT Delhi / Panjab University (Optional)"
                            value={institution}
                            onChange={(e) => setInstitution(e.target.value)}
                          />
                        </div>

                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Host Department / Organization (Optional)</span>
                            <FieldHelp text="Optional: Enter the CT University school or department hosting your visit, if known (e.g. CSE Department, Dean Research Office)." />
                          </label>
                          <input
                            type="text"
                            className="input-text"
                            placeholder="e.g. Dept. of CSE (Optional)"
                            value={hostDepartment}
                            onChange={(e) => setHostDepartment(e.target.value)}
                          />
                        </div>

                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Inviting Faculty / Host Reference (Optional)</span>
                            <FieldHelp text="Optional: Name of the inviting faculty member, Dean office contact, or student roll number you are visiting." />
                          </label>
                          <input
                            type="text"
                            className="input-text"
                            placeholder="e.g. Dr. H. S. Bawa / Student Roll No"
                            value={hostFacultyRef}
                            onChange={(e) => setHostFacultyRef(e.target.value)}
                          />
                        </div>

                        <div>
                          <label className="label-ui form-label-with-help">
                            <span>Planned Date of Campus Visit *</span>
                            <FieldHelp text="Select the date you plan to enter the campus. Past dates cannot be selected." />
                          </label>
                          <input
                            type="date"
                            className="input-text"
                            min={todayStr}
                            value={visitDate}
                            onChange={(e) => setVisitDate(e.target.value)}
                            required
                          />
                        </div>
                      </div>

                      <div style={{ marginTop: '0.875rem' }}>
                        <label className="label-ui form-label-with-help">
                          <span>Purpose of Campus Visit *</span>
                          <FieldHelp text="Briefly describe why you are visiting (e.g. PhD Viva Voce, guest lecture, conference keynote, meeting ward)." />
                        </label>
                        <input
                          type="text"
                          className="input-text"
                          placeholder="e.g. Conduct M.Tech Thesis Viva Voce Examination in CSE Department"
                          value={purposeOfVisit}
                          onChange={(e) => setPurposeOfVisit(e.target.value)}
                          required
                        />
                      </div>

                      {/* ID PROOF UPLOAD */}
                      <div className="id-proof-upload-card">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '10px' }}>
                          <span style={{ fontSize: '1.1rem' }}>🪪</span>
                          <strong style={{ fontSize: '0.9rem', color: '#0F172A' }}>
                            Upload Photo ID Proof *
                          </strong>
                          <FieldHelp text="Upload a clear photo or scan of your valid Government or Institutional Photo ID (JPG, PNG, WebP, or PDF, max 5 MB). Stored securely and only visible to authorized staff & gate security." />
                        </div>

                        <div className="responsive-form-grid">
                          <div>
                            <label className="label-ui form-label-with-help">
                              <span>ID Document Type *</span>
                              <FieldHelp text="Choose which official Photo ID document you are uploading." />
                            </label>
                            <select
                              className="input-text"
                              value={idType}
                              onChange={(e) => setIdType(e.target.value)}
                            >
                              {ID_PROOF_TYPES.map((t) => (
                                <option key={t} value={t}>{t}</option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label className="label-ui form-label-with-help">
                              <span>ID Number (Optional)</span>
                              <FieldHelp text="Optional: Enter the ID reference number (only last 4 digits are shown on public pass verification)." />
                            </label>
                            <input
                              type={idType === 'Aadhaar Card' ? 'tel' : 'text'}
                              className="input-text"
                              inputMode={idType === 'Aadhaar Card' ? 'numeric' : undefined}
                              pattern={idType === 'Aadhaar Card' ? '[0-9]{12}' : undefined}
                              maxLength={idType === 'Aadhaar Card' ? 12 : undefined}
                              title={idType === 'Aadhaar Card' ? 'Enter exactly 12 digits.' : undefined}
                              placeholder={idType === 'Aadhaar Card' ? '12-digit Aadhaar number (Optional)' : 'ID reference number (Optional)'}
                              value={idNumber}
                              onChange={(e) => setIdNumber(
                                idType === 'Aadhaar Card'
                                  ? e.target.value.replace(/\D/g, '').slice(0, 12)
                                  : e.target.value
                              )}
                            />
                          </div>

                          <div>
                            <label className="label-ui form-label-with-help">
                              <span>Upload File (JPG/PNG/WebP/PDF, max 5 MB) *</span>
                              <FieldHelp text="Ensure your name and photograph are clearly readable. Max file size: 5 MB." />
                            </label>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp,application/pdf"
                              className="input-text"
                              onChange={handleIdFileChange}
                              required
                              style={{ paddingTop: '6px' }}
                            />
                          </div>
                        </div>

                        {idFileError && (
                          <div style={{ color: '#991B1B', fontSize: '0.8rem', marginTop: '6px' }}>
                            ⚠️ {idFileError}
                          </div>
                        )}
                        {idFile && (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '8px', background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '6px 12px', borderRadius: '6px', fontSize: '0.8rem', color: '#065F46' }}>
                            <span>✓ Selected: <strong>{idFile.name}</strong> ({(idFile.size / 1024).toFixed(0)} KB)</span>
                            <button
                              type="button"
                              className="btn btn-xs btn-secondary"
                              onClick={() => setIdFile(null)}
                            >
                              Remove
                            </button>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* PART 2: OPTIONAL CAMPUS FACILITIES */}
                    <div className="ctu-form-step ctu-form-step-facilities" style={{ marginBottom: '2rem' }}>
                      <div className="ctu-form-step-heading ctu-form-step-heading-facilities">
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          <span className="ctu-form-step-number">2</span>
                          <h3>Campus Hospitality &amp; Facilities (Optional Add-ons)</h3>
                        </div>
                        <span className="ctu-form-step-helper">
                          Tick checkboxes below only if you require lodging, mess meals, or shuttle transport.
                        </span>
                      </div>

                      {/* FACILITY A: ON-CAMPUS LODGING */}
                      <div
                        id="step-accommodation"
                        className={`ctu-facility-card ${reqAccommodation ? 'selected' : ''}`}
                        onFocusCapture={() => setActiveStep(2)}
                        onClick={() => setActiveStep(2)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span className="ctu-facility-icon">🛏️</span>
                            <div>
                              <div className="ctu-facility-title">On-Campus Transit Accommodation</div>
                              <div className="ctu-facility-description">
                                Faculty Transit Quarters &amp; Hostel Guest Rooms for overnight academic duty.
                              </div>
                            </div>
                          </div>

                          <label className={`ctu-facility-toggle ${reqAccommodation ? 'selected' : ''}`}>
                            <input
                              type="checkbox"
                              checked={reqAccommodation}
                              onChange={(e) => setReqAccommodation(e.target.checked)}
                            />
                            <span>{reqAccommodation ? '✓ Lodging Requested' : '+ Require Room Stay'}</span>
                          </label>
                        </div>

                        {reqAccommodation ? (
                          <div className="ctu-facility-details">
                            <div className="responsive-form-grid">
                              <div>
                                <label className="label-ui form-label-with-help">
                                  <span>Check-In Date *</span>
                                  <FieldHelp text="Standard check-in starts at 12:00 PM. Choose your arrival date." />
                                </label>
                                <input
                                  type="date"
                                  className="input-text"
                                  min={todayStr}
                                  value={checkInDate}
                                  onChange={(e) => {
                                    const nextIn = e.target.value;
                                    setCheckInDate(nextIn);
                                    if (checkOutDate && nextIn && checkOutDate < nextIn) {
                                      setCheckOutDate(nextIn);
                                    }
                                  }}
                                  required={reqAccommodation}
                                />
                              </div>

                              <div>
                                <label className="label-ui form-label-with-help">
                                  <span>Check-Out Date *</span>
                                  <FieldHelp text="Standard check-out is by 11:00 AM. Must be on or after Check-In date." />
                                </label>
                                <input
                                  type="date"
                                  className="input-text"
                                  min={checkInDate || todayStr}
                                  value={checkOutDate}
                                  onChange={(e) => setCheckOutDate(e.target.value)}
                                  required={reqAccommodation}
                                />
                              </div>

                              <div>
                                <label className="label-ui form-label-with-help">
                                  <span>Number of Guests</span>
                                  <FieldHelp text="Total number of people requiring overnight lodging." />
                                </label>
                                <select
                                  className="input-text"
                                  value={guestsCount}
                                  onChange={(e) => setGuestsCount(parseInt(e.target.value, 10))}
                                >
                                  <option value={1}>1 Person</option>
                                  <option value={2}>2 Persons</option>
                                  <option value={3}>3 Persons</option>
                                  <option value={4}>4+ (Group / Contingent)</option>
                                </select>
                              </div>

                              <div>
                                <label className="label-ui form-label-with-help">
                                  <span>Guest Gender *</span>
                                  <FieldHelp text="Required so the Hostel Warden can allot an appropriate wing/room (Boys Hostel, Girls Hostel, or Family/Transit Quarters)." />
                                </label>
                                <select
                                  className="input-text"
                                  value={guestGender}
                                  onChange={(e) => setGuestGender(e.target.value)}
                                  required={reqAccommodation}
                                >
                                  <option value="">Select gender...</option>
                                  {LODGING_GENDERS.map((g) => (
                                    <option key={g} value={g}>{g}</option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div style={{ marginTop: '0.75rem' }}>
                              <label className="label-ui form-label-with-help">
                                <span>Special Lodging Remarks (Optional)</span>
                                <FieldHelp text="Mention accessibility needs, ground-floor preference, or late check-in timing." />
                              </label>
                              <input
                                type="text"
                                className="input-text"
                                placeholder="e.g. Ground floor preference for senior professor, late check-in"
                                value={stayNotes}
                                onChange={(e) => setStayNotes(e.target.value)}
                              />
                            </div>
                          </div>
                        ) : (
                          <div style={{ marginTop: '8px', fontSize: '0.8125rem', color: '#64748B' }}>
                            ✓ Day visit clearance only — No on-campus lodging required.
                          </div>
                        )}
                      </div>

                      {/* FACILITY B & C WRAPPER */}
                      <div
                        id="step-dining-transport"
                        style={{ display: 'flex', flexDirection: 'column', gap: 'inherit' }}
                        onFocusCapture={() => setActiveStep(3)}
                        onClick={() => setActiveStep(3)}
                      >
                        {/* FACILITY B: HOSTEL MESS DINING (No Diet Preference / No Diet Remarks) */}
                        <div className={`ctu-facility-card ${reqFood ? 'selected' : ''}`}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <span className="ctu-facility-icon">🍽️</span>
                              <div>
                                <div className="ctu-facility-title">Hostel Mess Dining Meal Passes</div>
                                <div className="ctu-facility-description">
                                  Standard hostel mess meal passes in the Campus Dining Hall.
                                </div>
                              </div>
                            </div>

                            <label className={`ctu-facility-toggle ${reqFood ? 'selected' : ''}`}>
                              <input
                                type="checkbox"
                                checked={reqFood}
                                onChange={(e) => setReqFood(e.target.checked)}
                              />
                              <span>{reqFood ? '✓ Mess Dining Requested' : '+ Require Mess Meals'}</span>
                            </label>
                          </div>

                          {reqFood ? (
                            <div className="ctu-facility-details">
                              <div className="form-label-with-help" style={{ fontSize: '0.8125rem', color: '#475569', marginBottom: '8px' }}>
                                <span>Choose required daily mess meals:</span>
                                <FieldHelp text="Tick all meal slots needed during your visit. Timings — Breakfast: 7:30–9:15 AM, Lunch: 12:15–2:00 PM, Dinner: 7:30–9:15 PM." />
                              </div>

                              <div style={{ display: 'flex', gap: '16px', flexWrap: 'wrap' }}>
                                {['Breakfast', 'Lunch', 'Dinner'].map((meal) => (
                                  <label key={meal} className="uni-check-label">
                                    <input
                                      type="checkbox"
                                      checked={meals.includes(meal)}
                                      onChange={() => toggleMeal(meal)}
                                    />
                                    <span>{meal}</span>
                                  </label>
                                ))}
                              </div>
                            </div>
                          ) : (
                            <div style={{ marginTop: '8px', fontSize: '0.8125rem', color: '#64748B' }}>
                              ✓ No mess meals requested — Self-arranged / Tea-coffee only.
                            </div>
                          )}
                        </div>

                        {/* FACILITY C: TRANSPORT (Arrival + Optional Departure) */}
                        <div className={`ctu-facility-card ${reqTransport || reqDeparture ? 'selected' : ''}`}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              <span className="ctu-facility-icon">🚗</span>
                              <div>
                                <div className="ctu-facility-title">Campus Gate Shuttle / Local Transit Assistance</div>
                                <div className="ctu-facility-description">
                                  Arrival pickup and optional departure drop. Departure can also be requested later from your Pass / Dashboard.
                                </div>
                              </div>
                            </div>

                            <label className={`ctu-facility-toggle ${reqTransport ? 'selected' : ''}`}>
                              <input
                                type="checkbox"
                                checked={reqTransport}
                                onChange={(e) => setReqTransport(e.target.checked)}
                              />
                              <span>{reqTransport ? '✓ Arrival Requested' : '+ Require Arrival Pickup'}</span>
                            </label>
                          </div>

                          {reqTransport ? (
                            <div className="ctu-facility-details">
                              <div className="responsive-form-grid">
                                <div>
                                  <label className="label-ui form-label-with-help">
                                    <span>Mode of Transport *</span>
                                    <FieldHelp text="Select how you are travelling to Ludhiana / CT University so the Transport Officer can plan pickup accurately." />
                                  </label>
                                  <select
                                    className="input-text"
                                    value={modeOfTransport}
                                    onChange={(e) => setModeOfTransport(e.target.value)}
                                  >
                                    {TRANSPORT_MODES.map((m) => (
                                      <option key={m} value={m}>{m}</option>
                                    ))}
                                  </select>
                                </div>

                                <div>
                                  <label className="label-ui form-label-with-help">
                                    <span>Pickup Point / Address *</span>
                                    <FieldHelp text="Choose from suggestions or type any custom pickup location (e.g. hotel, railway platform, airport terminal, Main Gate)." />
                                  </label>
                                  <input
                                    type="text"
                                    className="input-text"
                                    list="pickup-location-suggestions"
                                    placeholder="Enter pickup point or select..."
                                    value={pickupLoc}
                                    onChange={(e) => setPickupLoc(e.target.value)}
                                    required={reqTransport}
                                  />
                                  <datalist id="pickup-location-suggestions">
                                    <option value="University Main Security Gate" />
                                    <option value="Campus Bus Terminal" />
                                    <option value="Ludhiana City Railway Station" />
                                    <option value="Inter-State Bus Terminal (ISBT)" />
                                    <option value="Chandigarh Airport (IXC)" />
                                    <option value="Department Front Porch" />
                                  </datalist>
                                </div>

                                <div>
                                  <label className="label-ui form-label-with-help">
                                    <span>Arrival Date &amp; Time</span>
                                    <FieldHelp text="Provide your expected arrival date and time for timely driver dispatch." />
                                  </label>
                                  <input
                                    type="datetime-local"
                                    className="input-text"
                                    value={pickupTime}
                                    onChange={(e) => setPickupTime(e.target.value)}
                                  />
                                </div>

                                <div>
                                  <label className="label-ui form-label-with-help">
                                    <span>{modeOfTransport} Details (Optional)</span>
                                    <FieldHelp text="Add flight number, train name/number, bus operator, or vehicle plate number to help the driver locate you." />
                                  </label>
                                  <input
                                    type="text"
                                    className="input-text"
                                    placeholder={MODE_PLACEHOLDER[modeOfTransport] || 'Enter travel details'}
                                    value={transportNotes}
                                    onChange={(e) => setTransportNotes(e.target.value)}
                                  />
                                </div>
                              </div>
                            </div>
                          ) : (
                            <div style={{ marginTop: '8px', fontSize: '0.8125rem', color: '#64748B' }}>
                              ✓ Own conveyance for arrival — Direct arrival at Department.
                            </div>
                          )}

                          {/* Optional Departure / Return Transport Sub-panel */}
                          <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px dashed #CBD5E1' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                              <div className="form-label-with-help" style={{ fontSize: '0.85rem', fontWeight: 600, color: '#0F172A' }}>
                                <span>🏁 Departure / Return Transport (Optional)</span>
                                <FieldHelp text="Add your return drop details now, OR leave blank and request departure transport later anytime from your Track Pass page or Guest Dashboard." />
                              </div>

                              <label className={`ctu-facility-toggle ${reqDeparture ? 'selected' : ''}`}>
                                <input
                                  type="checkbox"
                                  checked={reqDeparture}
                                  onChange={(e) => setReqDeparture(e.target.checked)}
                                />
                                <span>{reqDeparture ? '✓ Departure Requested' : '+ Add Departure Drop'}</span>
                              </label>
                            </div>

                            {reqDeparture && (
                              <div className="ctu-facility-details" style={{ marginTop: '10px' }}>
                                <div className="responsive-form-grid">
                                  <div>
                                    <label className="label-ui form-label-with-help">
                                      <span>Departure Mode of Transport</span>
                                      <FieldHelp text="How you will depart after leaving campus (e.g. Train, Flight, Bus)." />
                                    </label>
                                    <select
                                      className="input-text"
                                      value={depModeOfTransport}
                                      onChange={(e) => setDepModeOfTransport(e.target.value)}
                                    >
                                      {TRANSPORT_MODES.map((m) => (
                                        <option key={m} value={m}>{m}</option>
                                      ))}
                                    </select>
                                  </div>

                                  <div>
                                    <label className="label-ui form-label-with-help">
                                      <span>Departure Pickup Point</span>
                                      <FieldHelp text="Where the driver should pick you up on campus (defaults to CT University Campus)." />
                                    </label>
                                    <input
                                      type="text"
                                      className="input-text"
                                      placeholder="CT University Campus"
                                      value={depPickupLoc}
                                      onChange={(e) => setDepPickupLoc(e.target.value)}
                                    />
                                  </div>

                                  <div>
                                    <label className="label-ui form-label-with-help">
                                      <span>Drop Location *</span>
                                      <FieldHelp text="Enter where you need to be dropped (e.g. Ludhiana Railway Station, Chandigarh Airport, ISBT)." />
                                    </label>
                                    <input
                                      type="text"
                                      className="input-text"
                                      list="pickup-location-suggestions"
                                      placeholder="e.g. Ludhiana Railway Station"
                                      value={depDropLoc}
                                      onChange={(e) => setDepDropLoc(e.target.value)}
                                      required={reqDeparture}
                                    />
                                  </div>

                                  <div>
                                    <label className="label-ui form-label-with-help">
                                      <span>Departure Date &amp; Time</span>
                                      <FieldHelp text="Select when you want to leave campus for your return journey." />
                                    </label>
                                    <input
                                      type="datetime-local"
                                      className="input-text"
                                      value={depDateTime}
                                      onChange={(e) => setDepDateTime(e.target.value)}
                                    />
                                  </div>
                                </div>

                                <div style={{ marginTop: '0.75rem' }}>
                                  <label className="label-ui form-label-with-help">
                                    <span>Departure Travel Details (Optional)</span>
                                    <FieldHelp text="Return train/flight/bus number or remarks for the driver." />
                                  </label>
                                  <input
                                    type="text"
                                    className="input-text"
                                    placeholder={MODE_PLACEHOLDER[depModeOfTransport] || 'Return travel details'}
                                    value={depNotes}
                                    onChange={(e) => setDepNotes(e.target.value)}
                                  />
                                </div>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* PART 3: SUMMARY & SUBMIT */}
                    <div
                      id="step-review"
                      className="ctu-form-summary"
                      onFocusCapture={() => setActiveStep(4)}
                      onClick={() => setActiveStep(4)}
                    >
                      <div className="ctu-form-summary-title">Application Summary:</div>
                      <div className="ctu-form-summary-items">
                        <span className="ctu-summary-chip ctu-summary-clearance">🏛️ Visit Clearance: Mandatory</span>
                        <span className={`ctu-summary-chip ${idFile ? 'selected' : ''}`}>
                          🪪 ID Proof: {idFile ? `${idType} ✓` : 'Pending Upload'}
                        </span>
                        <span className={`ctu-summary-chip ${reqAccommodation ? 'selected' : ''}`}>
                          🛏️ Lodging: {reqAccommodation ? `${guestsCount} ${guestsCount === 1 ? 'Person' : 'Persons'}${guestGender ? ` • ${guestGender}` : ''}` : 'Not Requested'}
                        </span>
                        <span className={`ctu-summary-chip ${reqFood ? 'selected' : ''}`}>
                          🍽️ Mess Meals: {reqFood ? meals.join(', ') : 'Not Requested'}
                        </span>
                        <span className={`ctu-summary-chip ${reqTransport ? 'selected' : ''}`}>
                          🚗 Arrival: {reqTransport ? `${modeOfTransport} • ${pickupLoc || 'TBD'}` : 'Own Conveyance'}
                        </span>
                        <span className={`ctu-summary-chip ${reqDeparture ? 'selected' : ''}`}>
                          🏁 Departure: {reqDeparture ? `${depModeOfTransport} → ${depDropLoc || 'TBD'}` : 'Not Requested'}
                        </span>
                      </div>
                    </div>

                    <div className="ctu-form-actions" style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', flexWrap: 'wrap' }}>
                      <button type="button" className="btn btn-secondary" onClick={resetForm}>
                        Reset Form
                      </button>
                      <button
                        type="submit"
                        className="btn btn-primary"
                        disabled={submitting}
                        style={{ padding: '0.75rem 1.75rem', fontSize: '0.95rem', fontWeight: 700 }}
                      >
                        {submitting ? 'Submitting & Generating QR...' : '✓ Submit Visit Request & Generate Gate QR ➔'}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          </>
        )}

        {/* TRACK APPLICATION / CHECK-IN PASS */}
        {isTrackingPage && (
          <div className="uni-card ctu-tracking-experience">
            <header className="ctu-tracking-header">
              <span>Visitor Services / Track</span>
              <h2>Follow your campus visit.</h2>
              <button type="button" className="ctu-tracking-back" onClick={() => navigate('/#visitor-application')}>
                Back to application form
              </button>
            </header>
            <div className="uni-card-header">
              <h2 style={{ fontSize: '1.25rem', fontWeight: 700, color: '#0F172A', marginBottom: '4px' }}>
                Track Campus Entry Pass &amp; Allotment Status
              </h2>
              <p style={{ fontSize: '0.8125rem', color: '#64748B', margin: 0 }}>
                Enter your alphanumeric reference code (e.g. <code>CTU-VIS-XXXXXXXX</code>). You can also download your Gate QR or request departure transport later.
              </p>
            </div>

            <div className="uni-card-body">
              <form onSubmit={handleTrackSubmit} style={{ maxWidth: '640px', marginBottom: '2rem' }}>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <input
                    type="text"
                    className="input-text"
                    placeholder="Enter Reference Code (e.g. CTU-VIS-XXXXXXXX)"
                    value={trackQuery}
                    onChange={(e) => setTrackQuery(e.target.value)}
                    style={{ flex: 1 }}
                  />
                  <button type="submit" className="btn btn-primary" disabled={trackingLoading}>
                    <SearchIcon size={14} />
                    <span>{trackingLoading ? 'Searching...' : 'Track Pass'}</span>
                  </button>
                </div>
                {trackError && (
                  <div style={{ color: '#DC2626', fontSize: '0.8125rem', marginTop: '8px' }}>{trackError}</div>
                )}
              </form>

              {trackedRequest && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
                  {/* LIVE MULTI-STAGE PROGRESS TRACKER */}
                  <div style={{ border: '1.5px solid #CBD5E1', borderRadius: '8px', padding: '1.5rem', background: '#FFFFFF', boxShadow: '0 2px 10px rgba(0,0,0,0.04)' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', marginBottom: '1.25rem', borderBottom: '1px solid #E2E8F0', paddingBottom: '0.875rem' }}>
                      <div>
                        <div style={{ fontSize: '0.75rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 700 }}>
                          Multi-Stage Clearance &amp; Allotment Status
                        </div>
                        <h3 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0F172A', margin: '2px 0 0 0' }}>
                          Visitor Application Tracker: #{trackedRequest.referenceCode}
                        </h3>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                        <span
                          style={{
                            padding: '4px 12px',
                            borderRadius: '4px',
                            fontSize: '0.8125rem',
                            fontWeight: 700,
                            background: trackedRequest.clearanceStatus === 'approved' ? '#DCFCE7' : trackedRequest.clearanceStatus === 'rejected' ? '#FEE2E2' : '#FEF3C7',
                            color: trackedRequest.clearanceStatus === 'approved' ? '#166534' : trackedRequest.clearanceStatus === 'rejected' ? '#991B1B' : '#92400E',
                          }}
                        >
                          {trackedRequest.clearanceStatus === 'approved' ? '✓ DEAN CLEARED' : trackedRequest.clearanceStatus === 'rejected' ? '✕ REJECTED' : '⏳ UNDER DEAN REVIEW'}
                        </span>

                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => {
                            setTrackingLoading(true);
                            fetch(`/api/guest-requests/track/${encodeURIComponent(trackedRequest.referenceCode)}`)
                              .then((r) => r.json())
                              .then((d) => {
                                if (d.success && d.request) {
                                  setTrackedRequest(d.request);
                                  setTrackedQrUrl(d.qrDataUrl || '');
                                  setTrackedGateUrl(d.gateVerifyUrl || '');
                                }
                              })
                              .finally(() => setTrackingLoading(false));
                          }}
                        >
                          <RefreshIcon size={12} />
                          <span>Live Refresh</span>
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px' }}>
                      {/* Step 1 */}
                      <div style={{ background: trackedRequest.clearanceStatus === 'approved' ? '#F0FDF4' : trackedRequest.clearanceStatus === 'rejected' ? '#FEF2F2' : '#FFFBEB', border: `1.5px solid ${trackedRequest.clearanceStatus === 'approved' ? '#10B981' : trackedRequest.clearanceStatus === 'rejected' ? '#EF4444' : '#F59E0B'}`, borderRadius: '8px', padding: '1rem' }}>
                        <strong style={{ fontSize: '0.875rem', color: '#0F172A' }}>1. Dean Office Clearance</strong>
                        <div style={{ fontSize: '0.8rem', marginTop: '6px' }}>
                          {trackedRequest.clearanceStatus === 'approved' ? '✓ Campus Entry Approved' : trackedRequest.clearanceStatus === 'rejected' ? `✕ Denied: ${trackedRequest.clearanceNotes || 'Contact Dean Office'}` : '⏳ Under Dean Review'}
                        </div>
                      </div>

                      {/* Step 2 */}
                      <div style={{ background: !trackedRequest.accommodation?.selected ? '#F8FAFC' : trackedRequest.accommodation?.allocatedRoom ? '#F0FDF4' : '#FFFBEB', border: `1px ${trackedRequest.accommodation?.selected ? 'solid #10B981' : 'dashed #CBD5E1'}`, borderRadius: '8px', padding: '1rem' }}>
                        <strong style={{ fontSize: '0.875rem', color: '#0F172A' }}>2. Hostel Room Allotment</strong>
                        <div style={{ fontSize: '0.8rem', marginTop: '6px' }}>
                          {!trackedRequest.accommodation?.selected
                            ? 'Day Visit (No Lodging)'
                            : trackedRequest.accommodation?.allocatedRoom
                              ? `✓ Room: ${trackedRequest.accommodation.allocatedRoom}`
                              : `⏳ Pending (${trackedRequest.accommodation.guestsCount || 1} guest, ${trackedRequest.accommodation.gender || 'N/A'})`}
                        </div>
                      </div>

                      {/* Step 3 */}
                      <div style={{ background: !trackedRequest.food?.selected ? '#F8FAFC' : trackedRequest.food?.cateringStatus === 'arranged' || trackedRequest.food?.cateringStatus === 'completed' ? '#F0FDF4' : '#FFFBEB', border: `1px ${trackedRequest.food?.selected ? 'solid #10B981' : 'dashed #CBD5E1'}`, borderRadius: '8px', padding: '1rem' }}>
                        <strong style={{ fontSize: '0.875rem', color: '#0F172A' }}>3. Mess Dining Slip</strong>
                        <div style={{ fontSize: '0.8rem', marginTop: '6px' }}>
                          {!trackedRequest.food?.selected
                            ? 'Not Requested'
                            : trackedRequest.food?.cateringStatus === 'arranged' || trackedRequest.food?.cateringStatus === 'completed'
                              ? `✓ Issued (${trackedRequest.food.mealsRequired?.join(', ') || 'Meals'})`
                              : `⏳ Pending (${trackedRequest.food.mealsRequired?.join(', ') || 'Meals'})`}
                        </div>
                      </div>

                      {/* Step 4 */}
                      <div style={{ background: !trackedRequest.transport?.selected && !trackedRequest.transport?.departure?.selected ? '#F8FAFC' : trackedRequest.transport?.allocatedDriver ? '#F0FDF4' : '#FFFBEB', border: `1px ${trackedRequest.transport?.selected || trackedRequest.transport?.departure?.selected ? 'solid #0284C7' : 'dashed #CBD5E1'}`, borderRadius: '8px', padding: '1rem' }}>
                        <strong style={{ fontSize: '0.875rem', color: '#0F172A' }}>4. Transport (Arrival / Departure)</strong>
                        <div style={{ fontSize: '0.8rem', marginTop: '6px', lineHeight: 1.45 }}>
                          <div>
                            <strong>Arr:</strong>{' '}
                            {trackedRequest.transport?.selected
                              ? trackedRequest.transport.allocatedDriver
                                ? `${trackedRequest.transport.allocatedDriver} (${trackedRequest.transport.allocatedVehicle || 'Shuttle'})`
                                : `${trackedRequest.transport.modeOfTransport || 'Pending'} • ${trackedRequest.transport.pickupLocation || 'Main Gate'}`
                              : 'Own Conveyance'}
                          </div>
                          <div>
                            <strong>Dep:</strong>{' '}
                            {trackedRequest.transport?.departure?.selected
                              ? trackedRequest.transport.departure.allocatedDriver
                                ? `${trackedRequest.transport.departure.allocatedDriver} (${trackedRequest.transport.departure.allocatedVehicle || 'Shuttle'})`
                                : `${trackedRequest.transport.departure.dropLocation || 'Pending'}`
                              : 'Not Requested'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* LATE DEPARTURE TRANSPORT REQUEST PANEL */}
                  {trackedRequest.clearanceStatus !== 'rejected' && (
                    <div style={{ border: '1px solid #BFDBFE', background: '#EFF6FF', borderRadius: '8px', padding: '1rem 1.25rem' }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
                        <div>
                          <div style={{ fontWeight: 700, color: '#1E3A8A', fontSize: '0.9rem' }}>
                            🏁 Need Departure / Return Transport?
                          </div>
                          <div style={{ fontSize: '0.78rem', color: '#1E40AF' }}>
                            {trackedRequest.transport?.departure?.selected
                              ? `Currently scheduled: ${trackedRequest.transport.departure.pickupLocation || 'Campus'} → ${trackedRequest.transport.departure.dropLocation} (${trackedRequest.transport.departure.departureDateTime || 'TBD'})`
                              : 'You can request return drop transport anytime — even after initial submission or arrival.'}
                          </div>
                        </div>
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => {
                            setShowLateDeparture((v) => !v);
                            setLateDepMsg(null);
                            if (trackedRequest.transport?.departure?.selected) {
                              setLateDepMode(trackedRequest.transport.departure.modeOfTransport || 'Train');
                              setLateDepPickup(trackedRequest.transport.departure.pickupLocation || 'CT University Campus');
                              setLateDepDrop(trackedRequest.transport.departure.dropLocation || '');
                              setLateDepTime(trackedRequest.transport.departure.departureDateTime || '');
                              setLateDepNotes(trackedRequest.transport.departure.specialRequests || '');
                            }
                          }}
                        >
                          {showLateDeparture ? 'Close' : trackedRequest.transport?.departure?.selected ? 'Update Departure Drop' : '+ Request Departure Drop'}
                        </button>
                      </div>

                      {lateDepMsg && (
                        <div className={`callout callout-${lateDepMsg.type}`} style={{ marginTop: '10px' }}>
                          {lateDepMsg.text}
                        </div>
                      )}

                      {showLateDeparture && (
                        <form onSubmit={handleLateDepartureSubmit} style={{ marginTop: '1rem', background: '#FFFFFF', border: '1px solid #CBD5E1', borderRadius: '8px', padding: '1rem' }}>
                          <div className="responsive-form-grid">
                            <div>
                              <label className="label-ui form-label-with-help">
                                <span>Registered Email (Verification) *</span>
                                <FieldHelp text="Enter the exact email used when submitting this request to confirm ownership." />
                              </label>
                              <input
                                type="email"
                                className="input-text"
                                placeholder="you@university.ac.in"
                                value={lateDepEmail}
                                onChange={(e) => setLateDepEmail(e.target.value)}
                                required
                              />
                            </div>
                            <div>
                              <label className="label-ui">Mode of Transport</label>
                              <select
                                className="input-text"
                                value={lateDepMode}
                                onChange={(e) => setLateDepMode(e.target.value)}
                              >
                                {TRANSPORT_MODES.map((m) => (
                                  <option key={m} value={m}>{m}</option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="label-ui">Pickup Point</label>
                              <input
                                type="text"
                                className="input-text"
                                value={lateDepPickup}
                                onChange={(e) => setLateDepPickup(e.target.value)}
                              />
                            </div>
                            <div>
                              <label className="label-ui">Drop Location *</label>
                              <input
                                type="text"
                                className="input-text"
                                placeholder="e.g. Ludhiana Railway Station"
                                value={lateDepDrop}
                                onChange={(e) => setLateDepDrop(e.target.value)}
                                required
                              />
                            </div>
                            <div>
                              <label className="label-ui">Departure Date &amp; Time *</label>
                              <input
                                type="datetime-local"
                                className="input-text"
                                value={lateDepTime}
                                onChange={(e) => setLateDepTime(e.target.value)}
                                required
                              />
                            </div>
                            <div>
                              <label className="label-ui">Travel Details (Optional)</label>
                              <input
                                type="text"
                                className="input-text"
                                placeholder="Train / Flight / Bus details"
                                value={lateDepNotes}
                                onChange={(e) => setLateDepNotes(e.target.value)}
                              />
                            </div>
                          </div>
                          <div style={{ marginTop: '12px', textAlign: 'right' }}>
                            <button type="submit" className="btn btn-sm btn-primary" disabled={lateDepSubmitting}>
                              {lateDepSubmitting ? 'Submitting...' : 'Submit Departure Transport Request'}
                            </button>
                          </div>
                        </form>
                      )}
                    </div>
                  )}

                  {/* OFFICIAL DIGITAL GATE PASS (PRINTABLE WITH QR) */}
                  <div id="printable-gate-pass" style={{ border: '2px solid #1E3A8A', borderRadius: '10px', background: '#FFFFFF', overflow: 'hidden', boxShadow: '0 4px 18px rgba(30, 58, 138, 0.08)' }}>
                    <div style={{ background: 'linear-gradient(135deg, #1E3A8A 0%, #0F172A 100%)', color: '#FFFFFF', padding: '1.25rem 1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                        <div style={{ fontSize: '2rem' }}>🏛️</div>
                        <div>
                          <div style={{ fontSize: '1.2rem', fontWeight: 800, letterSpacing: '0.04em' }}>
                            CT UNIVERSITY • OFFICIAL DIGITAL ENTRY PASS
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#93C5FD' }}>
                            Campus Visitor Clearance &amp; Hospitality Facility Permit • {trackedRequest.hostDepartment || 'CT University Campus'}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <div style={{ fontSize: '0.6875rem', color: '#CBD5E1', textTransform: 'uppercase' }}>Official Reference Code</div>
                        <div style={{ fontSize: '1.35rem', fontWeight: 800, color: '#FCD34D', letterSpacing: '0.05em' }}>
                          {trackedRequest.referenceCode}
                        </div>
                      </div>
                    </div>

                    <div style={{ padding: '1.5rem' }}>
                      <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap', alignItems: 'flex-start', marginBottom: '1.25rem' }}>
                        <div style={{ flex: 1, minWidth: '260px' }}>
                          <div className="responsive-form-grid">
                            <div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Visitor Full Name</div>
                              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#0F172A' }}>{trackedRequest.guestName}</div>
                              <div style={{ fontSize: '0.8rem', color: '#475569' }}>{trackedRequest.designation || 'Visitor'}</div>
                            </div>

                            <div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Organization &amp; Email</div>
                              <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#0F172A' }}>{trackedRequest.institution || 'External Visitor'}</div>
                              <div style={{ fontSize: '0.8rem', color: '#475569' }}>✉️ {trackedRequest.guestEmail}</div>
                            </div>

                            <div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>Clearance Status</div>
                              <div style={{ fontSize: '0.95rem', fontWeight: 800, color: trackedRequest.clearanceStatus === 'approved' ? '#059669' : trackedRequest.clearanceStatus === 'rejected' ? '#DC2626' : '#D97706' }}>
                                {trackedRequest.clearanceStatus === 'approved' ? '✓ CLEARED FOR GATE ENTRY' : trackedRequest.clearanceStatus === 'rejected' ? '✕ REJECTED' : '⏳ PENDING CLEARANCE'}
                              </div>
                            </div>

                            <div>
                              <div style={{ fontSize: '0.72rem', color: '#64748B', textTransform: 'uppercase', fontWeight: 600 }}>ID Proof</div>
                              <div style={{ fontSize: '0.9rem', fontWeight: 700, color: trackedRequest.idProof?.uploaded ? '#065F46' : '#92400E' }}>
                                {trackedRequest.idProof?.idType ? `${trackedRequest.idProof.idType}${trackedRequest.idProof.uploaded ? ' (Uploaded ✓)' : ''}` : 'Carry Physical Photo ID'}
                              </div>
                              {trackedRequest.idProof?.idNumber && (
                                <div style={{ fontSize: '0.75rem', color: '#64748B' }}>{trackedRequest.idProof.idNumber}</div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Live Scannable Gate QR Code */}
                        <div className="qr-pass-box">
                          <img
                            src={trackedQrUrl || `/api/guest-requests/qr/${encodeURIComponent(trackedRequest.referenceCode)}`}
                            alt="Gate Verification QR Code"
                            width={140}
                            height={140}
                          />
                          <span className="qr-pass-caption">Main Gate QR Pass</span>
                          <div style={{ display: 'flex', gap: '6px', marginTop: '6px' }}>
                            <a
                              href={`/api/guest-requests/qr/${encodeURIComponent(trackedRequest.referenceCode)}?download=1`}
                              className="btn btn-xs btn-secondary"
                              style={{ textDecoration: 'none' }}
                            >
                              <DownloadIcon size={11} />
                              <span>Save</span>
                            </a>
                            {trackedGateUrl && (
                              <a
                                href={trackedGateUrl}
                                className="btn btn-xs btn-secondary"
                                style={{ textDecoration: 'none' }}
                              >
                                Verify
                              </a>
                            )}
                          </div>
                        </div>
                      </div>

                      <div style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', padding: '10px 14px', borderRadius: '6px', fontSize: '0.8125rem', color: '#334155', marginBottom: '1rem' }}>
                        {trackedRequest.hostDepartment && (
                          <div style={{ marginBottom: '4px' }}>
                            <strong>Host Department:</strong> {trackedRequest.hostDepartment}
                            {trackedRequest.hostFacultyRef ? ` • Host Ref: ${trackedRequest.hostFacultyRef}` : ''}
                          </div>
                        )}
                        <div>
                          <strong>Visit Date:</strong> {trackedRequest.visitDate || 'TBD'} • <strong>Official Purpose:</strong> {trackedRequest.purposeOfVisit || 'Campus Visit'}
                        </div>
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '8px', padding: '12px', background: '#EFF6FF', borderRadius: '6px', border: '1px solid #BFDBFE', fontSize: '0.8rem' }}>
                        <div>
                          <span style={{ color: '#1E40AF', fontWeight: 600 }}>Hostel Lodging:</span><br />
                          <strong>
                            {trackedRequest.accommodation?.selected
                              ? `${trackedRequest.accommodation.allocatedRoom || 'Under Allotment'} (${trackedRequest.accommodation.guestsCount || 1} guest, ${trackedRequest.accommodation.gender || 'N/A'})`
                              : 'Day Visit (No Room)'}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: '#1E40AF', fontWeight: 600 }}>Mess Dining Pass:</span><br />
                          <strong>
                            {trackedRequest.food?.selected
                              ? `${trackedRequest.food.mealsRequired?.join(', ') || 'Meals'} (${trackedRequest.food.cateringStatus || 'pending'})`
                              : 'Not Requested'}
                          </strong>
                        </div>
                        <div>
                          <span style={{ color: '#1E40AF', fontWeight: 600 }}>Arrival Transport:</span><br />
                          <strong>
                            {trackedRequest.transport?.selected
                              ? `${trackedRequest.transport.modeOfTransport || 'Shuttle'} • ${trackedRequest.transport.allocatedDriver ? `${trackedRequest.transport.allocatedDriver} (${trackedRequest.transport.driverPhone || 'N/A'})` : 'Pending'}`
                              : 'Own Conveyance'}
                          </strong>
                        </div>
                        {trackedRequest.transport?.departure?.selected && (
                          <div>
                            <span style={{ color: '#1E40AF', fontWeight: 600 }}>Departure Transport:</span><br />
                            <strong>
                              {trackedRequest.transport.departure.dropLocation} • {trackedRequest.transport.departure.allocatedDriver ? `${trackedRequest.transport.departure.allocatedDriver} (${trackedRequest.transport.departure.driverPhone || 'N/A'})` : 'Pending'}
                            </strong>
                          </div>
                        )}
                      </div>

                      <div className="no-print" style={{ marginTop: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px', borderTop: '1px solid #E2E8F0', paddingTop: '1rem' }}>
                        <div style={{ fontSize: '0.75rem', color: '#64748B' }}>
                          Present this QR code or reference number at the University Main Security Gate.
                        </div>
                        <div style={{ display: 'flex', gap: '8px' }}>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => copyToClipboard(trackedRequest.referenceCode)}>
                            {copiedCode ? <CheckIcon size={12} color="#059669" /> : <CopyIcon size={12} />}
                            <span>{copiedCode ? 'Copied' : 'Copy Reference Code'}</span>
                          </button>
                          <button type="button" className="btn btn-primary btn-sm" style={{ background: '#1E3A8A' }} onClick={() => window.print()}>
                            <span>🖨️ Print Digital Entry Pass</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
