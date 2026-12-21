const nodemailer = require('nodemailer');
const { buildGateVerifyUrl, generateGateQrBuffer, getClientUrl } = require('./qrService');

// In-memory audit log for email history (accessible via API for testing & verification)
const emailAuditLogs = [];

// Initialize transporter
let transporter = null;

if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  console.log('📧 SMTP Email Transporter configured with host:', process.env.SMTP_HOST);
} else {
  console.log('ℹ️ Live SMTP not configured in .env. Email Service running in simulated/preview mode.');
}

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Standard CT University Letterhead HTML Wrapper
 */
function createEmailTemplate({ title, subtitle, bodyHtml, actionButtonText, actionButtonUrl, referenceCode, qrIncluded = false, gateVerifyUrl = '' }) {
  const portalUrl = getClientUrl();
  const trackUrl = actionButtonUrl || `${portalUrl}/track?ref=${encodeURIComponent(referenceCode || '')}`;

  const qrBlock = qrIncluded
    ? `
      <div style="margin: 20px 0; padding: 16px; background: #F8FAFC; border: 1.5px dashed #1E3A8A; border-radius: 8px; text-align: center;">
        <div style="font-size: 11px; font-weight: 700; color: #1E3A8A; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px;">
          Gate Entry Verification QR Code
        </div>
        <img src="cid:ctu-gate-qr" alt="CT University Gate Pass QR Code" width="160" height="160" style="display: block; margin: 0 auto; border-radius: 6px; border: 1px solid #CBD5E1; background: #FFFFFF; padding: 4px;" />
        <div style="font-size: 11px; color: #64748B; margin-top: 8px;">
          Show this QR code at the University Main Security Gate for quick check-in.
        </div>
        ${gateVerifyUrl ? `<div style="margin-top: 6px; font-size: 11px;"><a href="${esc(gateVerifyUrl)}" style="color: #1E3A8A;">Open Gate Verification Link</a></div>` : ''}
      </div>
    `
    : '';

  return `
  <!DOCTYPE html>
  <html>
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${esc(title)}</title>
    <style>
      body { margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #F8FAFC; color: #1E293B; }
      .container { max-width: 620px; margin: 30px auto; background: #FFFFFF; border-radius: 8px; border: 1px solid #E2E8F0; overflow: hidden; box-shadow: 0 4px 12px rgba(15, 23, 42, 0.05); }
      .header { background: #1E3A8A; color: #FFFFFF; padding: 24px; text-align: left; }
      .brand-title { font-size: 18px; font-weight: 800; letter-spacing: 0.5px; margin: 0; }
      .brand-sub { font-size: 12px; color: #93C5FD; margin-top: 4px; }
      .content { padding: 28px 24px; }
      .ref-badge { display: inline-block; background: #EFF6FF; border: 1px solid #BFDBFE; color: #1E3A8A; font-weight: 700; padding: 6px 14px; border-radius: 6px; font-size: 14px; margin: 14px 0; }
      .btn { display: inline-block; background: #1E3A8A; color: #FFFFFF !important; text-decoration: none; font-weight: 600; font-size: 14px; padding: 12px 24px; border-radius: 6px; margin: 16px 0 8px; text-align: center; }
      .footer { background: #F1F5F9; border-top: 1px solid #E2E8F0; padding: 16px 24px; font-size: 12px; color: #64748B; text-align: center; }
      .table-box { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 13px; }
      .table-box td { padding: 7px 10px; border-bottom: 1px solid #F1F5F9; vertical-align: top; }
      .table-box td.label { font-weight: 600; color: #475569; width: 34%; }
      .section-title { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; color: #1E3A8A; margin: 18px 0 6px; padding-bottom: 4px; border-bottom: 1px solid #E2E8F0; }
    </style>
  </head>
  <body>
    <div class="container">
      <div class="header">
        <div style="font-size: 24px; margin-bottom: 6px;">🏛️</div>
        <h1 class="brand-title">CT UNIVERSITY</h1>
        <div class="brand-sub">Campus Visitor &amp; Hospitality Clearance Portal • Ludhiana</div>
      </div>

      <div class="content">
        <h2 style="font-size: 18px; color: #0F172A; margin-top: 0;">${esc(title)}</h2>
        ${subtitle ? `<p style="font-size: 14px; color: #475569; margin-top: -6px;">${esc(subtitle)}</p>` : ''}

        ${referenceCode ? `
          <div style="margin: 12px 0;">
            <span style="font-size: 11px; color: #64748B; text-transform: uppercase;">Tracking Reference Code:</span><br/>
            <span class="ref-badge">${esc(referenceCode)}</span>
          </div>
        ` : ''}

        ${bodyHtml}
        ${qrBlock}

        ${actionButtonText ? `
          <div style="text-align: center;">
            <a href="${esc(trackUrl)}" class="btn" target="_blank">${esc(actionButtonText)}</a>
          </div>
        ` : ''}
      </div>

      <div class="footer">
        <strong>CT University • Ferozepur Road, Ludhiana, Punjab - 142024</strong><br/>
        This is an official automated notification from the Campus Visitor Management Desk.<br/>
        For campus inquiries: 📞 +91 161 520 2222 | ✉️ security@ctuniversity.in
      </div>
    </div>
  </body>
  </html>
  `;
}

/**
 * Build full HTML details block containing ALL info of a GuestRequest
 */
function buildFullDetailsTableHtml(request) {
  const rows = [];

  rows.push(['Visitor Name', `<strong>${esc(request.guestName)}</strong>${request.designation ? ` (${esc(request.designation)})` : ''}`]);
  rows.push(['Email / Mobile', `${esc(request.guestEmail)}${request.guestPhone ? ` • ${esc(request.guestPhone)}` : ''}`]);
  if (request.institution) rows.push(['Home Organization', esc(request.institution)]);
  if (request.hostDepartment) rows.push(['Host Department', esc(request.hostDepartment)]);
  if (request.hostFacultyRef) rows.push(['Inviting Host Ref', esc(request.hostFacultyRef)]);
  if (request.visitDate) rows.push(['Planned Visit Date', esc(request.visitDate)]);
  rows.push(['Purpose of Visit', esc(request.purposeOfVisit || 'Campus Visit')]);
  rows.push([
    'ID Proof',
    request.idProof?.idType
      ? `${esc(request.idProof.idType)} (${request.idProof.fileName ? 'Uploaded ✓' : 'Recorded'})`
      : 'Carry valid Government/Institutional Photo ID',
  ]);
  rows.push([
    'Clearance Status',
    `<strong>${esc((request.clearanceStatus || 'pending').toUpperCase())}</strong>${request.clearedBy ? ` (by ${esc(request.clearedBy)})` : ''}`,
  ]);

  let html = `
    <div class="section-title">Visitor &amp; Visit Information</div>
    <table class="table-box">
      ${rows.map(([l, v]) => `<tr><td class="label">${l}:</td><td>${v}</td></tr>`).join('')}
    </table>
  `;

  // Accommodation
  html += `<div class="section-title">Accommodation (On-Campus Lodging)</div><table class="table-box">`;
  if (request.accommodation?.selected) {
    html += `<tr><td class="label">Status:</td><td><strong>${esc((request.accommodation.status || 'pending').toUpperCase())}</strong></td></tr>`;
    html += `<tr><td class="label">Dates:</td><td>${esc(request.accommodation.checkInDate || 'TBD')} to ${esc(request.accommodation.checkOutDate || 'TBD')}</td></tr>`;
    html += `<tr><td class="label">Guests &amp; Gender:</td><td>${esc(request.accommodation.guestsCount || 1)} Guest(s)${request.accommodation.gender ? ` • Gender: <strong>${esc(request.accommodation.gender)}</strong>` : ''}</td></tr>`;
    if (request.accommodation.allocatedRoom) {
      html += `<tr><td class="label">Allotted Room:</td><td><strong style="color:#065F46;">${esc(request.accommodation.allocatedRoom)}</strong></td></tr>`;
    }
    if (request.accommodation.specialRequests) {
      html += `<tr><td class="label">Remarks:</td><td>${esc(request.accommodation.specialRequests)}</td></tr>`;
    }
    if (request.accommodation.adminNotes) {
      html += `<tr><td class="label">Warden Note:</td><td>${esc(request.accommodation.adminNotes)}</td></tr>`;
    }
  } else {
    html += `<tr><td class="label">Lodging:</td><td>Not Requested (Day Visit)</td></tr>`;
  }
  html += `</table>`;

  // Food / Mess
  html += `<div class="section-title">Hostel Mess Dining</div><table class="table-box">`;
  if (request.food?.selected) {
    html += `<tr><td class="label">Status:</td><td><strong>${esc((request.food.cateringStatus || 'pending').toUpperCase())}</strong></td></tr>`;
    html += `<tr><td class="label">Meals Required:</td><td>${esc((request.food.mealsRequired || []).join(', ') || 'Mess Meals')}</td></tr>`;
    if (request.food.adminNotes) {
      html += `<tr><td class="label">Mess Note:</td><td>${esc(request.food.adminNotes)}</td></tr>`;
    }
  } else {
    html += `<tr><td class="label">Mess Meals:</td><td>Not Requested</td></tr>`;
  }
  html += `</table>`;

  // Arrival Transport
  html += `<div class="section-title">Arrival Transport / Gate Shuttle</div><table class="table-box">`;
  if (request.transport?.selected) {
    html += `<tr><td class="label">Status:</td><td><strong>${esc((request.transport.status || 'pending').toUpperCase())}</strong></td></tr>`;
    if (request.transport.modeOfTransport) {
      html += `<tr><td class="label">Mode of Transport:</td><td>${esc(request.transport.modeOfTransport)}</td></tr>`;
    }
    html += `<tr><td class="label">Pickup Point:</td><td>${esc(request.transport.pickupLocation || 'Main Gate')}</td></tr>`;
    html += `<tr><td class="label">Arrival Date &amp; Time:</td><td>${esc(request.transport.pickupDateTime || 'TBD')}</td></tr>`;
    if (request.transport.specialRequests) {
      html += `<tr><td class="label">Travel Details:</td><td>${esc(request.transport.specialRequests)}</td></tr>`;
    }
    if (request.transport.allocatedVehicle || request.transport.allocatedDriver) {
      html += `<tr><td class="label">Vehicle &amp; Driver:</td><td><strong>${esc(request.transport.allocatedVehicle || 'Shuttle')}</strong> • Driver: <strong>${esc(request.transport.allocatedDriver || 'Assigned')}</strong>${request.transport.driverPhone ? ` (📞 ${esc(request.transport.driverPhone)})` : ''}</td></tr>`;
    }
  } else {
    html += `<tr><td class="label">Arrival Shuttle:</td><td>Own Conveyance / Not Requested</td></tr>`;
  }
  html += `</table>`;

  // Departure Transport
  if (request.transport?.departure?.selected) {
    const dep = request.transport.departure;
    html += `<div class="section-title">Departure / Return Transport</div><table class="table-box">`;
    html += `<tr><td class="label">Status:</td><td><strong>${esc((dep.status || 'pending').toUpperCase())}</strong></td></tr>`;
    if (dep.modeOfTransport) {
      html += `<tr><td class="label">Mode of Transport:</td><td>${esc(dep.modeOfTransport)}</td></tr>`;
    }
    html += `<tr><td class="label">Route:</td><td>${esc(dep.pickupLocation || 'Campus')} → ${esc(dep.dropLocation || 'TBD')}</td></tr>`;
    html += `<tr><td class="label">Departure Date &amp; Time:</td><td>${esc(dep.departureDateTime || 'TBD')}</td></tr>`;
    if (dep.specialRequests) {
      html += `<tr><td class="label">Travel Details:</td><td>${esc(dep.specialRequests)}</td></tr>`;
    }
    if (dep.allocatedVehicle || dep.allocatedDriver) {
      html += `<tr><td class="label">Vehicle &amp; Driver:</td><td><strong>${esc(dep.allocatedVehicle || 'Shuttle')}</strong> • Driver: <strong>${esc(dep.allocatedDriver || 'Assigned')}</strong>${dep.driverPhone ? ` (📞 ${esc(dep.driverPhone)})` : ''}</td></tr>`;
    }
    html += `</table>`;
  }

  return html;
}

async function prepareQrAttachment(request) {
  try {
    if (!request?.referenceCode) return { qrIncluded: false, attachments: [], gateVerifyUrl: '' };
    const gateVerifyUrl = buildGateVerifyUrl(request.referenceCode, request.gateCheckIn?.token);
    const pngBuffer = await generateGateQrBuffer(request.referenceCode, request.gateCheckIn?.token);
    return {
      qrIncluded: true,
      gateVerifyUrl,
      attachments: [
        {
          filename: `${request.referenceCode}-gate-qr.png`,
          content: pngBuffer,
          cid: 'ctu-gate-qr',
          contentType: 'image/png',
        },
      ],
    };
  } catch (err) {
    console.error('QR attachment generation warning:', err.message);
    return { qrIncluded: false, attachments: [], gateVerifyUrl: '' };
  }
}

/**
 * Resolve an aligned From address so DKIM/SPF matches the configured SMTP account
 */
function getFromAddress() {
  if (process.env.EMAIL_FROM && process.env.EMAIL_FROM.trim()) {
    return process.env.EMAIL_FROM.trim();
  }
  if (process.env.SMTP_USER && process.env.SMTP_USER.includes('@')) {
    return `"CT University Campus Desk" <${process.env.SMTP_USER.trim()}>`;
  }
  return '"CT University Campus Desk" <noreply@ctuniversity.in>';
}

/**
 * Convert HTML body into readable plain-text fallback
 */
function stripHtmlToText(html = '') {
  return String(html)
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Dispatch mail or log to preview
 */
async function sendMail({ to, subject, html, text, attachments = [], logType, referenceCode, throwOnError = false }) {
  const from = getFromAddress();
  const plainText = text || stripHtmlToText(html);

  const logEntry = {
    id: 'MAIL-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900),
    to,
    subject,
    logType,
    referenceCode,
    sentAt: new Date().toISOString(),
    status: transporter ? 'delivered' : 'simulated_preview',
  };

  emailAuditLogs.unshift(logEntry);
  if (emailAuditLogs.length > 80) emailAuditLogs.pop();

  console.log(`\n======================================================`);
  console.log(`📧 [EMAIL DISPATCHED] -> To: ${to}`);
  console.log(`📌 Subject: ${subject}`);
  console.log(`🏷️ Type: ${logType} | Ref: ${referenceCode || 'N/A'}`);
  console.log(`======================================================\n`);

  if (transporter) {
    try {
      const info = await transporter.sendMail({
        from,
        to,
        subject,
        text: plainText,
        html,
        attachments,
      });
      console.log('✅ Real SMTP Email sent successfully! MessageId:', info.messageId);
      return { success: true, messageId: info.messageId };
    } catch (err) {
      console.error('❌ SMTP delivery failed:', err.message);
      logEntry.status = 'failed_smtp';
      logEntry.error = err.message;
      if (throwOnError) {
        throw err;
      }
      return { success: false, error: err.message };
    }
  }

  return { success: true, simulated: true, logId: logEntry.id };
}

/**
 * 1. Guest Form Submitted -> Complete summary + QR Email
 */
async function sendApplicationReceivedEmail(request) {
  const title = 'Campus Visit Request Received';
  const subtitle = `Dear ${request.guestName}, thank you for registering your planned visit to CT University.`;
  const qr = await prepareQrAttachment(request);

  const bodyHtml = `
    <p>Your visit clearance request has been successfully registered and placed in the review queue for the <strong>Dean / Super Admin Office</strong>. Below is the complete summary of your submission:</p>
    ${buildFullDetailsTableHtml(request)}
    <p style="font-size: 13px; color: #475569;">
      Once approved, your Digital Gate Entry QR pass will be active for Main Security Gate verification and the respective Caretaker Desks (Hostel / Mess / Transport) will process your amenities.
    </p>
  `;

  const html = createEmailTemplate({
    title,
    subtitle,
    bodyHtml,
    referenceCode: request.referenceCode,
    actionButtonText: 'Check Application Status Live ➔',
    qrIncluded: qr.qrIncluded,
    gateVerifyUrl: qr.gateVerifyUrl,
  });

  return sendMail({
    to: request.guestEmail,
    subject: `[CT University] Application Received: Campus Visit Request #${request.referenceCode}`,
    html,
    attachments: qr.attachments,
    logType: 'APPLICATION_RECEIVED',
    referenceCode: request.referenceCode,
  });
}

/**
 * 2. Super Admin Decision -> Approval or Rejection Email (with QR pass on approval)
 */
async function sendClearanceDecisionEmail(request, decision, notes = '') {
  const isApproved = decision === 'approved';
  const title = isApproved ? 'Campus Visit Clearance APPROVED!' : 'Campus Visit Request Update';
  const subtitle = isApproved
    ? `Dear ${request.guestName}, official visit clearance has been granted by the Dean Office.`
    : `Dear ${request.guestName}, update regarding your CT University campus visit request.`;

  const qr = isApproved ? await prepareQrAttachment(request) : { qrIncluded: false, attachments: [], gateVerifyUrl: '' };

  const statusBanner = isApproved
    ? `
      <div style="background: #ECFDF5; border-left: 4px solid #059669; padding: 12px 16px; margin-bottom: 16px; border-radius: 4px;">
        <strong style="color: #065F46; font-size: 14px;">✓ Clearance Status: APPROVED &amp; CLEARED</strong>
        <p style="margin: 4px 0 0; font-size: 13px; color: #047857;">
          Your campus entry permission is confirmed. Present your QR Code or Reference Code <strong>${esc(request.referenceCode)}</strong> at the University Main Security Gate.
        </p>
      </div>
    `
    : `
      <div style="background: #FEF2F2; border-left: 4px solid #DC2626; padding: 12px 16px; margin-bottom: 16px; border-radius: 4px;">
        <strong style="color: #991B1B; font-size: 14px;">✕ Clearance Status: NOT CLEARED / REJECTED</strong>
        <p style="margin: 4px 0 0; font-size: 13px; color: #B91C1C;">
          We regret to inform you that your campus visit request could not be approved at this time.
        </p>
      </div>
    `;

  const bodyHtml = `
    ${statusBanner}
    ${notes ? `<p style="font-size: 13px; background: #F8FAFC; padding: 10px 12px; border-radius: 4px; border: 1px solid #E2E8F0;"><strong>Admin Remarks:</strong> ${esc(notes)}</p>` : ''}
    ${buildFullDetailsTableHtml(request)}
  `;

  const html = createEmailTemplate({
    title,
    subtitle,
    bodyHtml,
    referenceCode: request.referenceCode,
    actionButtonText: isApproved ? 'View Live Digital Gate Pass ➔' : 'View Application Details',
    qrIncluded: qr.qrIncluded,
    gateVerifyUrl: qr.gateVerifyUrl,
  });

  return sendMail({
    to: request.guestEmail,
    subject: isApproved
      ? `[CT University] Visit Clearance Approved - Official Gate Reference #${request.referenceCode}`
      : `[CT University] Notice: Campus Visit Request #${request.referenceCode} Not Approved`,
    html,
    attachments: qr.attachments,
    logType: isApproved ? 'CLEARANCE_APPROVED' : 'CLEARANCE_REJECTED',
    referenceCode: request.referenceCode,
  });
}

/**
 * 3. Departure Transport Requested / Updated Later -> Confirmation Email
 */
async function sendDepartureRequestedEmail(request) {
  const dep = request.transport?.departure || {};
  const title = 'Departure Transport Request Recorded';
  const subtitle = `Dear ${request.guestName}, your return / departure transport request has been forwarded to the Campus Transport Desk.`;
  const qr = await prepareQrAttachment(request);

  const bodyHtml = `
    <div style="background: #EFF6FF; border-left: 4px solid #1E3A8A; padding: 12px 16px; margin-bottom: 14px; border-radius: 4px;">
      <strong style="color: #1E3A8A;">Departure Drop Requested</strong>
      <div style="font-size: 13px; color: #334155; margin-top: 4px;">
        ${esc(dep.pickupLocation || 'CT University Campus')} → <strong>${esc(dep.dropLocation || 'TBD')}</strong><br/>
        Scheduled Time: <strong>${esc(dep.departureDateTime || 'TBD')}</strong>
        ${dep.modeOfTransport ? ` • Mode: ${esc(dep.modeOfTransport)}` : ''}
      </div>
    </div>
    ${buildFullDetailsTableHtml(request)}
  `;

  const html = createEmailTemplate({
    title,
    subtitle,
    bodyHtml,
    referenceCode: request.referenceCode,
    actionButtonText: 'Track Departure Assignment Live ➔',
    qrIncluded: qr.qrIncluded,
    gateVerifyUrl: qr.gateVerifyUrl,
  });

  return sendMail({
    to: request.guestEmail,
    subject: `[CT University] Departure Transport Requested (Ref #${request.referenceCode})`,
    html,
    attachments: qr.attachments,
    logType: 'DEPARTURE_REQUESTED',
    referenceCode: request.referenceCode,
  });
}

/**
 * 4. Individual Department Allotment / Driver Change Updates
 */
async function sendFacilityUpdateEmail(request, facilityType, details = {}) {
  let title = '';
  let subtitle = '';
  let highlightHtml = '';
  let subject = '';

  const leg = details.leg === 'departure' ? 'departure' : 'arrival';
  const isDriverChange = Boolean(details.isDriverChange);
  const previousDriver = details.previousDriver || null;

  const status =
    facilityType === 'food'
      ? request.food?.cateringStatus
      : facilityType === 'transport'
        ? leg === 'departure'
          ? request.transport?.departure?.status
          : request.transport?.status
        : request.accommodation?.status;

  const facilityName =
    facilityType === 'food'
      ? 'Mess Dining'
      : facilityType === 'transport'
        ? leg === 'departure'
          ? 'Departure Transport'
          : 'Arrival Transport'
        : 'Accommodation';

  if (status === 'cancelled' || status === 'completed') {
    const completed = status === 'completed';
    title = completed ? `${facilityName} Service Completed` : `${facilityName} Request Cancelled`;
    subtitle = completed
      ? `Dear ${request.guestName}, your ${facilityName.toLowerCase()} service has been marked complete.`
      : `Dear ${request.guestName}, your ${facilityName.toLowerCase()} request was declined/cancelled.`;
    subject = `[CT University] ${facilityName} ${completed ? 'Completed' : 'Request Update'} (Ref #${request.referenceCode})`;
    highlightHtml = `
      <p style="font-size: 14px; color: #475569;">
        Your ${esc(facilityName.toLowerCase())} request status is now <strong>${completed ? 'COMPLETED' : 'CANCELLED'}</strong>.
      </p>
    `;
  } else if (facilityType === 'accommodation') {
    title = 'Hostel Room Allotted!';
    subtitle = `Dear ${request.guestName}, your on-campus transit accommodation has been confirmed by the Hostel Warden.`;
    subject = `[CT University] Room Allotted: ${details.roomNumber || request.accommodation?.allocatedRoom} (Ref #${request.referenceCode})`;
    highlightHtml = `
      <div style="background: #ECFDF5; border: 1px solid #A7F3D0; padding: 14px 18px; border-radius: 6px; margin-bottom: 16px;">
        <div style="font-size: 11px; color: #047857; text-transform: uppercase; font-weight: 700;">Confirmed Room Number:</div>
        <div style="font-size: 20px; font-weight: 800; color: #065F46; margin: 4px 0;">
          ${esc(details.roomNumber || request.accommodation?.allocatedRoom || 'Faculty Transit Quarters')}
        </div>
        <div style="font-size: 12px; color: #059669;">
          Check-In: ${esc(request.accommodation?.checkInDate || 'TBD')} • Check-Out: ${esc(request.accommodation?.checkOutDate || 'TBD')}
          ${request.accommodation?.gender ? ` • Gender: ${esc(request.accommodation.gender)}` : ''}
        </div>
      </div>
    `;
  } else if (facilityType === 'food') {
    title = 'Hostel Mess Meal Passes Issued!';
    subtitle = `Dear ${request.guestName}, your dining meal passes have been approved by the Mess In-Charge.`;
    subject = `[CT University] Mess Dining Passes Issued (Ref #${request.referenceCode})`;
    highlightHtml = `
      <div style="background: #EFF6FF; border: 1px solid #BFDBFE; padding: 14px 18px; border-radius: 6px; margin-bottom: 16px;">
        <div style="font-size: 11px; color: #1E40AF; text-transform: uppercase; font-weight: 700;">Approved Meal Passes:</div>
        <div style="font-size: 18px; font-weight: 800; color: #1E3A8A; margin: 4px 0;">
          ${esc(request.food?.mealsRequired?.join(', ') || 'Hostel Mess Meals')}
        </div>
        <div style="font-size: 12px; color: #2563EB;">Present your Reference Code or QR Pass at the Campus Dining Hall counter.</div>
      </div>
    `;
  } else if (facilityType === 'transport') {
    const legLabel = leg === 'departure' ? 'Departure Drop' : 'Arrival Pickup';
    const tObj = leg === 'departure' ? request.transport?.departure || {} : request.transport || {};
    title = isDriverChange
      ? `${legLabel} Driver / Vehicle Details Updated`
      : `${legLabel} Shuttle Scheduled!`;
    subtitle = isDriverChange
      ? `Dear ${request.guestName}, the Campus Transport Officer has updated your assigned driver/vehicle details.`
      : `Dear ${request.guestName}, transit assistance has been scheduled by the Campus Transport Desk.`;
    subject = isDriverChange
      ? `[CT University] UPDATED Driver Details for ${legLabel} (Ref #${request.referenceCode})`
      : `[CT University] ${legLabel} Shuttle Assigned (Ref #${request.referenceCode})`;

    highlightHtml = `
      <div style="background: ${isDriverChange ? '#FFFBEB' : '#F0FDF4'}; border: 1px solid ${isDriverChange ? '#FCD34D' : '#BBF7D0'}; padding: 14px 18px; border-radius: 6px; margin-bottom: 16px;">
        <div style="font-size: 11px; color: ${isDriverChange ? '#92400E' : '#166534'}; text-transform: uppercase; font-weight: 700;">
          ${isDriverChange ? `Updated ${legLabel} Driver & Vehicle:` : `Assigned ${legLabel} Vehicle & Driver:`}
        </div>
        <div style="font-size: 18px; font-weight: 800; color: ${isDriverChange ? '#78350F' : '#14532D'}; margin: 4px 0;">
          ${esc(details.vehicle || tObj.allocatedVehicle || 'Campus Shuttle')}
        </div>
        <div style="font-size: 13px; color: ${isDriverChange ? '#92400E' : '#15803D'};">
          Driver: <strong>${esc(details.driver || tObj.allocatedDriver || 'Campus Fleet Driver')}</strong>
          ${details.driverPhone || tObj.driverPhone ? ` (📞 ${esc(details.driverPhone || tObj.driverPhone)})` : ''}
        </div>
        ${isDriverChange && previousDriver ? `
          <div style="margin-top: 8px; padding-top: 8px; border-top: 1px dashed #F59E0B; font-size: 12px; color: #92400E;">
            Previous Assignment: ${esc(previousDriver.driver || 'N/A')} • ${esc(previousDriver.vehicle || 'N/A')} • ${esc(previousDriver.driverPhone || 'N/A')}
          </div>
        ` : ''}
      </div>
    `;
  }

  const qr = await prepareQrAttachment(request);
  const bodyHtml = `${highlightHtml}${buildFullDetailsTableHtml(request)}`;

  const html = createEmailTemplate({
    title,
    subtitle,
    bodyHtml,
    referenceCode: request.referenceCode,
    actionButtonText: 'View Updated Digital Gate Pass ➔',
    qrIncluded: qr.qrIncluded,
    gateVerifyUrl: qr.gateVerifyUrl,
  });

  return sendMail({
    to: request.guestEmail,
    subject,
    html,
    attachments: qr.attachments,
    logType: isDriverChange
      ? `DRIVER_UPDATED_${leg.toUpperCase()}`
      : `FACILITY_${facilityType.toUpperCase()}_${leg.toUpperCase()}_UPDATED`,
    referenceCode: request.referenceCode,
  });
}

/**
 * 5. Send Alert Email to Configured Notification Recipients
 */
async function sendHeadsNotificationEmail({ recipients, eventLabel, request, extraNote = '' }) {
  if (!Array.isArray(recipients) || recipients.length === 0) return [];
  const portalUrl = getClientUrl();
  const adminUrl = `${portalUrl}/super-admin`;
  const results = [];

  for (const r of recipients) {
    if (!r.email) continue;
    const recipientLabel = (r.label || '').trim();
    const bodyHtml = `
      <div style="background: #EFF6FF; border-left: 4px solid #1E3A8A; padding: 12px 16px; border-radius: 4px; margin-bottom: 14px;">
        <div style="font-size: 12px; font-weight: 700; color: #1E3A8A; text-transform: uppercase;">
          Campus Visitor Alert${recipientLabel ? ` • ${esc(recipientLabel)}` : ''}
        </div>
        <div style="font-size: 14px; font-weight: 700; color: #0F172A; margin-top: 4px;">
          ${esc(eventLabel)}
        </div>
        ${extraNote ? `<div style="font-size: 13px; color: #334155; margin-top: 4px;">${esc(extraNote)}</div>` : ''}
      </div>
      ${buildFullDetailsTableHtml(request)}
    `;

    const html = createEmailTemplate({
      title: `Campus Visitor Alert: ${eventLabel}`,
      subtitle: `${recipientLabel ? `Notification for ${recipientLabel} — ` : ''}Ref #${request.referenceCode}`,
      bodyHtml,
      referenceCode: request.referenceCode,
      actionButtonText: 'Open Super Admin Portal ➔',
      actionButtonUrl: adminUrl,
    });

    const res = await sendMail({
      to: r.email,
      subject: `[CTU Alert] ${eventLabel} • ${request.guestName} (#${request.referenceCode})`,
      html,
      logType: `RECIPIENT_ALERT_${(r.roleKey || 'RECIPIENT').toUpperCase()}`,
      referenceCode: request.referenceCode,
    });
    results.push({ email: r.email, label: recipientLabel, ...res });
  }

  return results;
}

/**
 * 6. Send test alert to confirm recipient email configuration
 */
async function sendTestHeadEmail({ to, label }) {
  const displayLabel = (label || '').trim() || to;
  const html = createEmailTemplate({
    title: 'Notification Email Test Alert',
    subtitle: `Confirmation test for ${displayLabel}`,
    bodyHtml: `
      <p>This is a test notification from the <strong>CT University Campus Visitor &amp; Hospitality Portal</strong>.</p>
      <p>Your email address (<strong>${esc(to)}</strong>) is configured to receive automated campus visitor alerts.</p>
    `,
    actionButtonText: 'Open Super Admin Console ➔',
    actionButtonUrl: `${getClientUrl()}/super-admin/notification-heads`,
  });

  return sendMail({
    to,
    subject: `[CT University] Test Notification Verified — ${displayLabel}`,
    html,
    logType: 'RECIPIENT_TEST_ALERT',
    throwOnError: false,
  });
}

/**
 * Send official credentials when Super Admin provisions a staff account
 */
async function sendStaffProvisionedEmail({ staffName, staffEmail, staffId, department, designation, tempPassword }) {
  const portalUrl = getClientUrl();
  const loginUrl = `${portalUrl}/login`;

  const title = 'CT University Portal • Official Staff Credentials Issued';
  const subtitle = 'Department Governance & Academic Operational Desk Access';
  const subject = `[CT University] Official Staff Account Credentials - Staff ID: ${staffId}`;

  const bodyHtml = `
    <p>Dear <strong>${esc(staffName)}</strong>,</p>
    <p>Your institutional staff account has been created on the <strong>CT University Campus Visitor &amp; Caretaker Operations Portal</strong> by the Dean's Office.</p>

    <div style="background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 18px; margin: 20px 0;">
      <div style="font-size: 11px; text-transform: uppercase; font-weight: 700; color: #1E3A8A; letter-spacing: 0.5px; margin-bottom: 8px;">
        OFFICIAL LOGIN CREDENTIALS
      </div>
      <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
        <tr>
          <td style="padding: 6px 0; color: #475569; width: 40%;"><strong>Staff Login ID:</strong></td>
          <td style="padding: 6px 0;"><code style="background: #FFFFFF; border: 1px solid #CBD5E1; padding: 3px 8px; border-radius: 4px; font-weight: 700; color: #1E3A8A; font-size: 15px;">${esc(staffId)}</code></td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #475569;"><strong>Official Email:</strong></td>
          <td style="padding: 6px 0;"><strong>${esc(staffEmail)}</strong></td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #475569;"><strong>Temporary Password:</strong></td>
          <td style="padding: 6px 0;"><code style="background: #FEF3C7; border: 1px solid #FCD34D; color: #92400E; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 15px;">${esc(tempPassword)}</code></td>
        </tr>
        <tr>
          <td style="padding: 6px 0; color: #475569;"><strong>Department:</strong></td>
          <td style="padding: 6px 0;">${esc(department || 'General Academic')}${designation ? ` (${esc(designation)})` : ''}</td>
        </tr>
      </table>
    </div>

    <div style="background: #FFFBEB; border-left: 4px solid #F59E0B; padding: 12px 16px; border-radius: 4px; font-size: 13px; color: #92400E; margin: 16px 0;">
      <strong>⚠️ Mandatory First Login Security Policy:</strong><br />
      Upon your first login, the university system will prompt you to set your own permanent, confidential password before proceeding to your dashboard.
    </div>

    <p style="font-size: 13px; color: #64748B;">Please click the button below to sign in using your Staff ID and temporary password:</p>
  `;

  const html = createEmailTemplate({
    title,
    subtitle,
    bodyHtml,
    actionButtonText: 'Access Staff Login Portal ➔',
    actionButtonUrl: loginUrl,
    referenceCode: staffId,
  });

  return sendMail({
    to: staffEmail,
    subject,
    html,
    logType: 'STAFF_ACCOUNT_PROVISIONED',
    referenceCode: staffId,
  });
}

async function sendOTPEmail({ to, otp }) {
  if (!transporter && process.env.NODE_ENV === 'production') {
    throw new Error('SMTP is not configured. Configure SMTP before enabling guest registration.');
  }

  const html = createEmailTemplate({
    title: 'Verify Your Email Address',
    subtitle: 'Welcome to CT University Campus Visitor Portal.',
    bodyHtml: `
      <p>Your email verification OTP is:</p>
      <div style="background: #EFF6FF; border: 1px solid #BFDBFE; padding: 20px; text-align: center; border-radius: 8px; margin: 20px 0;">
        <strong style="font-size: 32px; letter-spacing: 10px; color: #1E3A8A;">${esc(otp)}</strong>
      </div>
      <p>This OTP is valid for <strong>5 minutes</strong>. Do not share this code with anyone.</p>
      <p>If you did not request this verification, please ignore this email.</p>
    `,
  });

  const text = `CT University Campus Visitor Portal\n\nYour email verification OTP is: ${otp}\nThis OTP is valid for 5 minutes. Do not share this code with anyone.\nIf you did not request this verification, please ignore this email.`;

  if (!transporter) {
    console.info(`[OTP PREVIEW] Verification code for ${to}: ${otp}`);
  }

  return sendMail({
    to,
    subject: '[CT University] Your Email Verification OTP',
    html,
    text,
    logType: 'OTP_VERIFICATION',
    throwOnError: true,
  });
}

function getRecentEmailLogs() {
  return emailAuditLogs;
}

module.exports = {
  sendApplicationReceivedEmail,
  sendClearanceDecisionEmail,
  sendDepartureRequestedEmail,
  sendFacilityUpdateEmail,
  sendHeadsNotificationEmail,
  sendTestHeadEmail,
  sendStaffProvisionedEmail,
  sendOTPEmail,
  getRecentEmailLogs,
};
