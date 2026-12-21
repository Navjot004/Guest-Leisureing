const NotificationSettings = require('../models/NotificationSettings');
const emailService = require('./emailService');
const whatsappService = require('./whatsappService');

async function getEnabledHeads(eventFlag) {
  try {
    const settings = await NotificationSettings.getOrSeed();
    const seenEmails = new Set();
    const emailRecipients = [];
    const seenPhones = new Set();
    const waRecipients = [];

    for (const r of settings.recipients || []) {
      if (!r.enabled) continue;
      if (eventFlag && r[eventFlag] === false) continue;

      if (r.email) {
        const cleanEmail = r.email.trim().toLowerCase();
        if (!seenEmails.has(cleanEmail)) {
          seenEmails.add(cleanEmail);
          emailRecipients.push({ label: r.label, roleKey: r.roleKey, email: cleanEmail });
        }
      }

      if (r.phone) {
        const normPhone = whatsappService.normalizeWhatsAppPhone(r.phone);
        if (normPhone && !seenPhones.has(normPhone)) {
          seenPhones.add(normPhone);
          waRecipients.push({ label: r.label, roleKey: r.roleKey, phone: normPhone });
        }
      }
    }

    return { emailRecipients, waRecipients };
  } catch (err) {
    console.error('Error reading notification head settings:', err.message);
    return { emailRecipients: [], waRecipients: [] };
  }
}

async function notifyHeads(eventFlag, eventLabel, request, extraNote = '', waOptions = {}) {
  const { emailRecipients, waRecipients } = await getEnabledHeads(eventFlag);

  if (emailRecipients.length > 0) {
    emailService
      .sendHeadsNotificationEmail({ recipients: emailRecipients, eventLabel, request, extraNote })
      .catch((err) => console.error('Heads email alert warning:', err.message));
  }

  for (const h of waRecipients) {
    const msg = whatsappService.formatFullRequestWhatsAppMessage(request, {
      heading: h.label ? `NOTIFICATION ALERT (${h.label}): ${eventLabel}` : `NOTIFICATION ALERT: ${eventLabel}`,
      note: extraNote,
      ...waOptions,
    });
    whatsappService
      .sendWhatsAppMessage({
        to: h.phone,
        message: msg,
        logType: `RECIPIENT_ALERT_${(h.roleKey || 'RECIPIENT').toUpperCase()}`,
        referenceCode: request.referenceCode,
      })
      .catch((err) => console.error('Recipient WhatsApp alert warning:', err.message));
  }
}

function notifyApplicationReceived(request) {
  emailService.sendApplicationReceivedEmail(request).catch((err) => {
    console.error('Email dispatch warning (Application Received):', err.message);
  });

  if (request.guestPhone) {
    const msg = whatsappService.formatFullRequestWhatsAppMessage(request, {
      heading: 'Visit Request Received (Under Dean Review)',
      note: 'Show your Reference Code or Gate QR pass at Main Security Gate after approval.',
    });
    whatsappService
      .sendWhatsAppMessage({
        to: request.guestPhone,
        message: msg,
        logType: 'APPLICATION_RECEIVED',
        referenceCode: request.referenceCode,
      })
      .catch((err) => console.error('WhatsApp dispatch warning (Application Received):', err.message));
  }

  notifyHeads(
    'notifyOnSubmit',
    'New Campus Visit Request Submitted',
    request,
    'Awaiting Dean / Super Admin clearance decision.'
  ).catch(() => {});
}

function notifyClearanceDecision(request, decision, notes = '') {
  emailService.sendClearanceDecisionEmail(request, decision, notes).catch((err) => {
    console.error('Warning: Decision email delivery failed:', err.message);
  });

  if (request.guestPhone) {
    const isApproved = decision === 'approved';
    const msg = whatsappService.formatFullRequestWhatsAppMessage(request, {
      heading: isApproved ? 'Visit Clearance APPROVED! ✅' : 'Visit Clearance NOT APPROVED ❌',
      note: notes || (isApproved ? 'Present this pass & QR code at CT University Main Gate.' : ''),
    });
    whatsappService
      .sendWhatsAppMessage({
        to: request.guestPhone,
        message: msg,
        logType: isApproved ? 'CLEARANCE_APPROVED' : 'CLEARANCE_REJECTED',
        referenceCode: request.referenceCode,
      })
      .catch((err) => console.error('Warning: Decision WhatsApp delivery failed:', err.message));
  }

  notifyHeads(
    'notifyOnDecision',
    decision === 'approved' ? 'Visit Clearance Approved & Dispatched' : 'Visit Clearance Rejected',
    request,
    notes || ''
  ).catch(() => {});
}

function notifyDepartureRequested(request) {
  emailService.sendDepartureRequestedEmail(request).catch((err) => {
    console.error('Warning: Departure email delivery failed:', err.message);
  });

  if (request.guestPhone) {
    const msg = whatsappService.formatFullRequestWhatsAppMessage(request, {
      heading: 'Departure Transport Requested',
      note: 'Your return / departure drop request has been forwarded to the Transport Officer.',
    });
    whatsappService
      .sendWhatsAppMessage({
        to: request.guestPhone,
        message: msg,
        logType: 'DEPARTURE_REQUESTED',
        referenceCode: request.referenceCode,
      })
      .catch((err) => console.error('Warning: Departure WhatsApp delivery failed:', err.message));
  }

  notifyHeads(
    'notifyOnDeparture',
    'Departure Transport Requested by Guest',
    request,
    `Drop: ${request.transport?.departure?.dropLocation || 'TBD'} at ${request.transport?.departure?.departureDateTime || 'TBD'}`
  ).catch(() => {});
}

function notifyFacilityUpdate(request, facilityType, details = {}) {
  emailService.sendFacilityUpdateEmail(request, facilityType, details).catch((err) => {
    console.error('Facility update email notification error:', err.message);
  });

  const leg = details.leg === 'departure' ? 'departure' : 'arrival';
  const heading = details.isDriverChange
    ? `${leg === 'departure' ? 'Departure' : 'Arrival'} Driver Details UPDATED`
    : facilityType === 'accommodation'
      ? 'Hostel Room Allotted'
      : facilityType === 'food'
        ? 'Hostel Mess Meal Passes Issued'
        : `${leg === 'departure' ? 'Departure' : 'Arrival'} Transport Assigned`;

  if (request.guestPhone) {
    const msg = whatsappService.formatFullRequestWhatsAppMessage(request, {
      heading,
      isDriverChange: Boolean(details.isDriverChange),
      changedLeg: leg,
      previousDriver: details.previousDriver || null,
    });
    whatsappService
      .sendWhatsAppMessage({
        to: request.guestPhone,
        message: msg,
        logType: details.isDriverChange
          ? `DRIVER_UPDATED_${leg.toUpperCase()}`
          : `FACILITY_${facilityType.toUpperCase()}_${leg.toUpperCase()}_UPDATED`,
        referenceCode: request.referenceCode,
      })
      .catch((err) => console.error('Facility update WhatsApp error:', err.message));
  }

  notifyHeads('notifyOnFacilityUpdate', heading, request, details.assignedBy ? `Updated by ${details.assignedBy}` : '', {
    isDriverChange: Boolean(details.isDriverChange),
    changedLeg: leg,
    previousDriver: details.previousDriver || null,
  }).catch(() => {});
}

module.exports = {
  getEnabledHeads,
  notifyApplicationReceived,
  notifyClearanceDecision,
  notifyDepartureRequested,
  notifyFacilityUpdate,
};
