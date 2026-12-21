import type { GuestRequestItem } from '../types';

function normalizePhone(raw = '') {
  const digits = String(raw).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 11 && digits.startsWith('0')) return `91${digits.slice(1)}`;
  return digits;
}

export function buildGuestWhatsAppShareUrl(req: GuestRequestItem): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const trackUrl = `${origin}/track?ref=${encodeURIComponent(req.referenceCode)}`;
  const gateUrl = `${origin}/gate-verify?ref=${encodeURIComponent(req.referenceCode)}${
    req.gateCheckIn?.token ? `&token=${encodeURIComponent(req.gateCheckIn.token)}` : ''
  }`;

  const lines: string[] = [
    `*CT UNIVERSITY • CAMPUS VISITOR PASS*`,
    `Ref: *${req.referenceCode}* | Status: *${(req.clearanceStatus || 'pending').toUpperCase()}*`,
    `Visitor: ${req.guestName}${req.designation ? ` (${req.designation})` : ''}`,
    req.institution ? `Org: ${req.institution}` : '',
    req.hostDepartment ? `Host Dept: ${req.hostDepartment}` : '',
    req.visitDate ? `Visit Date: ${req.visitDate}` : '',
    req.purposeOfVisit ? `Purpose: ${req.purposeOfVisit}` : '',
  ];

  if (req.accommodation?.selected) {
    lines.push(
      `Lodging: ${(req.accommodation.status || 'pending').toUpperCase()} | ${req.accommodation.checkInDate || 'TBD'} to ${req.accommodation.checkOutDate || 'TBD'} | ${req.accommodation.guestsCount || 1} guest(s)${req.accommodation.gender ? ` (${req.accommodation.gender})` : ''}${req.accommodation.allocatedRoom ? ` | Room: ${req.accommodation.allocatedRoom}` : ''}`
    );
  }
  if (req.food?.selected) {
    lines.push(
      `Mess: ${(req.food.cateringStatus || 'pending').toUpperCase()} | ${(req.food.mealsRequired || []).join(', ') || 'Meals'}`
    );
  }
  if (req.transport?.selected) {
    lines.push(
      `Arrival Transport: ${(req.transport.status || 'pending').toUpperCase()}${req.transport.modeOfTransport ? ` | Mode: ${req.transport.modeOfTransport}` : ''} | Pickup: ${req.transport.pickupLocation || 'Main Gate'} (${req.transport.pickupDateTime || 'TBD'})${req.transport.allocatedDriver ? ` | Driver: ${req.transport.allocatedDriver} (${req.transport.driverPhone || 'N/A'}) Vehicle: ${req.transport.allocatedVehicle || 'Shuttle'}` : ''}`
    );
  }
  if (req.transport?.departure?.selected) {
    const dep = req.transport.departure;
    lines.push(
      `Departure Transport: ${(dep.status || 'pending').toUpperCase()}${dep.modeOfTransport ? ` | Mode: ${dep.modeOfTransport}` : ''} | ${dep.pickupLocation || 'Campus'} -> ${dep.dropLocation || 'TBD'} (${dep.departureDateTime || 'TBD'})${dep.allocatedDriver ? ` | Driver: ${dep.allocatedDriver} (${dep.driverPhone || 'N/A'}) Vehicle: ${dep.allocatedVehicle || 'Shuttle'}` : ''}`
    );
  }

  lines.push(`Digital Pass: ${trackUrl}`);
  lines.push(`Gate QR Verify: ${gateUrl}`);

  const text = encodeURIComponent(lines.filter(Boolean).join('\n'));
  const phone = normalizePhone(req.guestPhone || '');
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}
