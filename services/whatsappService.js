const { buildGateVerifyUrl, getClientUrl } = require('./qrService');

// In-memory audit log for WhatsApp messages (accessible via Super Admin API)
const whatsappAuditLogs = [];

function getWhatsAppProvider() {
  if (process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_ACCESS_TOKEN) {
    return 'meta_cloud';
  }
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN && process.env.TWILIO_WHATSAPP_FROM) {
    return 'twilio';
  }
  return 'simulated';
}

const activeProvider = getWhatsAppProvider();
if (activeProvider === 'meta_cloud') {
  console.log('💬 WhatsApp Meta Cloud API configured.');
} else if (activeProvider === 'twilio') {
  console.log('💬 Twilio WhatsApp API configured.');
} else {
  console.log('ℹ️ Live WhatsApp API not configured in .env. WhatsApp Service running in simulated/preview mode.');
}

/**
 * Normalize Indian/international phone number to digits (E.164 without '+')
 */
function normalizeWhatsAppPhone(rawPhone = '') {
  const digits = String(rawPhone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

/**
 * Build a WhatsApp wa.me deep link for manual sending/sharing
 */
function buildWhatsAppDeepLink(phone, messageText) {
  const normalized = normalizeWhatsAppPhone(phone);
  const encoded = encodeURIComponent(messageText || '');
  return normalized ? `https://wa.me/${normalized}?text=${encoded}` : `https://wa.me/?text=${encoded}`;
}

/**
 * Build complete plain-text WhatsApp summary containing ALL guest request info
 */
function formatFullRequestWhatsAppMessage(request, { heading, note, isDriverChange = false, changedLeg = '', previousDriver = null } = {}) {
  const portalUrl = getClientUrl();
  const trackUrl = `${portalUrl}/track?ref=${encodeURIComponent(request.referenceCode || '')}`;
  const gateUrl = buildGateVerifyUrl(request.referenceCode, request.gateCheckIn?.token);

  const lines = [
    `*🏛️ CT UNIVERSITY • CAMPUS VISITOR PASS*`,
    heading ? `*${heading}*` : '',
    '',
    `*Reference Code:* ${request.referenceCode}`,
    `*Clearance Status:* ${(request.clearanceStatus || 'pending').toUpperCase()}`,
    `*Visitor:* ${request.guestName}${request.designation ? ` (${request.designation})` : ''}`,
    `*Email:* ${request.guestEmail}`,
    request.guestPhone ? `*Mobile:* ${request.guestPhone}` : '',
    request.institution ? `*Organization:* ${request.institution}` : '',
    request.hostDepartment ? `*Host Dept:* ${request.hostDepartment}` : '',
    request.hostFacultyRef ? `*Host Ref:* ${request.hostFacultyRef}` : '',
    request.visitDate ? `*Visit Date:* ${request.visitDate}` : '',
    request.purposeOfVisit ? `*Purpose:* ${request.purposeOfVisit}` : '',
    request.idProof?.idType
      ? `*ID Proof:* ${request.idProof.idType} (Uploaded ✓)`
      : '*ID Proof:* Carry valid Photo ID at gate',
  ];

  // Accommodation
  lines.push('');
  lines.push('*🛏️ Accommodation:*');
  if (request.accommodation?.selected) {
    lines.push(
      `Status: ${(request.accommodation.status || 'pending').toUpperCase()} | Guests: ${request.accommodation.guestsCount || 1}` +
        (request.accommodation.gender ? ` | Gender: ${request.accommodation.gender}` : '')
    );
    lines.push(`Dates: ${request.accommodation.checkInDate || 'TBD'} to ${request.accommodation.checkOutDate || 'TBD'}`);
    if (request.accommodation.allocatedRoom) {
      lines.push(`Allotted Room: *${request.accommodation.allocatedRoom}*`);
    }
    if (request.accommodation.specialRequests) {
      lines.push(`Remarks: ${request.accommodation.specialRequests}`);
    }
    if (request.accommodation.adminNotes) {
      lines.push(`Warden Note: ${request.accommodation.adminNotes}`);
    }
  } else {
    lines.push('Not Requested (Day Visit)');
  }

  // Mess Dining
  lines.push('');
  lines.push('*🍽️ Hostel Mess Dining:*');
  if (request.food?.selected) {
    lines.push(
      `Status: ${(request.food.cateringStatus || 'pending').toUpperCase()} | Meals: ${(request.food.mealsRequired || []).join(', ') || 'Meals'}`
    );
    if (request.food.adminNotes) {
      lines.push(`Mess Note: ${request.food.adminNotes}`);
    }
  } else {
    lines.push('Not Requested');
  }

  // Arrival Transport
  lines.push('');
  lines.push('*🚗 Arrival Transport:*');
  if (request.transport?.selected) {
    lines.push(`Status: ${(request.transport.status || 'pending').toUpperCase()}`);
    if (request.transport.modeOfTransport) {
      lines.push(`Mode: ${request.transport.modeOfTransport}`);
    }
    lines.push(`Pickup: ${request.transport.pickupLocation || 'Main Gate'} | Time: ${request.transport.pickupDateTime || 'TBD'}`);
    if (request.transport.specialRequests) {
      lines.push(`Details: ${request.transport.specialRequests}`);
    }
    if (isDriverChange && changedLeg === 'arrival' && previousDriver) {
      lines.push(
        `⚠️ *DRIVER CHANGED* (Previous: ${previousDriver.driver || 'N/A'} / ${previousDriver.vehicle || 'N/A'} / ${previousDriver.driverPhone || 'N/A'})`
      );
    }
    if (request.transport.allocatedVehicle || request.transport.allocatedDriver) {
      lines.push(
        `Assigned: *${request.transport.allocatedVehicle || 'Shuttle'}* | Driver: *${request.transport.allocatedDriver || 'Assigned'}* (${request.transport.driverPhone || 'N/A'})`
      );
    }
  } else {
    lines.push('Own Conveyance / Not Requested');
  }

  // Departure Transport
  if (request.transport?.departure?.selected) {
    const dep = request.transport.departure;
    lines.push('');
    lines.push('*🏁 Departure Transport:*');
    lines.push(`Status: ${(dep.status || 'pending').toUpperCase()}`);
    if (dep.modeOfTransport) {
      lines.push(`Mode: ${dep.modeOfTransport}`);
    }
    lines.push(`Pickup: ${dep.pickupLocation || 'Campus'} → Drop: ${dep.dropLocation || 'TBD'}`);
    lines.push(`Departure Time: ${dep.departureDateTime || 'TBD'}`);
    if (dep.specialRequests) {
      lines.push(`Details: ${dep.specialRequests}`);
    }
    if (isDriverChange && changedLeg === 'departure' && previousDriver) {
      lines.push(
        `⚠️ *DEPARTURE DRIVER CHANGED* (Previous: ${previousDriver.driver || 'N/A'} / ${previousDriver.vehicle || 'N/A'} / ${previousDriver.driverPhone || 'N/A'})`
      );
    }
    if (dep.allocatedVehicle || dep.allocatedDriver) {
      lines.push(
        `Assigned: *${dep.allocatedVehicle || 'Shuttle'}* | Driver: *${dep.allocatedDriver || 'Assigned'}* (${dep.driverPhone || 'N/A'})`
      );
    }
  }

  if (note) {
    lines.push('');
    lines.push(`*Remarks:* ${note}`);
  }

  lines.push('');
  lines.push(`*Track Live Pass:* ${trackUrl}`);
  lines.push(`*Gate QR Verification:* ${gateUrl}`);
  lines.push('For help: +91 161 520 2222');

  return lines.filter((line) => line !== undefined && line !== null).join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Send WhatsApp message via configured provider or simulated preview
 */
async function sendWhatsAppMessage({ to, message, logType, referenceCode }) {
  const normalizedPhone = normalizeWhatsAppPhone(to);
  if (!normalizedPhone) {
    return { success: false, skipped: true, reason: 'No phone number provided' };
  }

  const provider = getWhatsAppProvider();
  const logEntry = {
    id: 'WA-' + Date.now() + '-' + Math.floor(100 + Math.random() * 900),
    to: `+${normalizedPhone}`,
    logType: logType || 'NOTIFICATION',
    referenceCode: referenceCode || '',
    messagePreview: message.slice(0, 600),
    sentAt: new Date().toISOString(),
    provider,
    status: provider === 'simulated' ? 'simulated_preview' : 'delivered',
  };

  whatsappAuditLogs.unshift(logEntry);
  if (whatsappAuditLogs.length > 50) whatsappAuditLogs.pop();

  console.log(`\n======================================================`);
  console.log(`💬 [WHATSAPP DISPATCHED - ${provider.toUpperCase()}] -> To: +${normalizedPhone}`);
  console.log(`🏷️ Type: ${logEntry.logType} | Ref: ${referenceCode || 'N/A'}`);
  console.log(`======================================================\n`);

  if (provider === 'meta_cloud') {
    try {
      const apiUrl = `https://graph.facebook.com/v20.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`;
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: normalizedPhone,
          type: 'text',
          text: { body: message },
        }),
      });
      if (!resp.ok) {
        const errBody = await resp.text();
        throw new Error(`Meta Cloud API ${resp.status}: ${errBody}`);
      }
      const data = await resp.json();
      return { success: true, provider: 'meta_cloud', data };
    } catch (err) {
      logEntry.status = 'failed_api';
      logEntry.error = err.message;
      console.error('❌ WhatsApp Meta Cloud API delivery failed:', err.message);
      return { success: false, error: err.message };
    }
  }

  if (provider === 'twilio') {
    try {
      const sid = process.env.TWILIO_ACCOUNT_SID;
      const auth = process.env.TWILIO_AUTH_TOKEN;
      const from = process.env.TWILIO_WHATSAPP_FROM;
      const apiUrl = `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`;
      const body = new URLSearchParams({
        From: from.startsWith('whatsapp:') ? from : `whatsapp:${from}`,
        To: `whatsapp:+${normalizedPhone}`,
        Body: message,
      });
      const resp = await fetch(apiUrl, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${auth}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body,
      });
      if (!resp.ok) {
        const errBody = await resp.text();
        throw new Error(`Twilio API ${resp.status}: ${errBody}`);
      }
      const data = await resp.json();
      return { success: true, provider: 'twilio', sid: data.sid };
    } catch (err) {
      logEntry.status = 'failed_api';
      logEntry.error = err.message;
      console.error('❌ Twilio WhatsApp delivery failed:', err.message);
      return { success: false, error: err.message };
    }
  }

  // Simulated delivery preview
  return { success: true, simulated: true, logId: logEntry.id };
}

function getRecentWhatsAppLogs() {
  return whatsappAuditLogs;
}

module.exports = {
  normalizeWhatsAppPhone,
  buildWhatsAppDeepLink,
  formatFullRequestWhatsAppMessage,
  sendWhatsAppMessage,
  getRecentWhatsAppLogs,
};
