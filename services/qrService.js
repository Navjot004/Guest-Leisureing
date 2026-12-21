const QRCode = require('qrcode');

function getClientUrl() {
  return (process.env.CLIENT_URL || 'http://localhost:5173').replace(/\/+$/, '');
}

function buildGateVerifyUrl(referenceCode, token) {
  const base = getClientUrl();
  const params = new URLSearchParams({ ref: referenceCode || '' });
  if (token) {
    params.set('token', token);
  }
  return `${base}/gate-verify?${params.toString()}`;
}

async function generateGateQrBuffer(referenceCode, token) {
  const verifyUrl = buildGateVerifyUrl(referenceCode, token);
  return QRCode.toBuffer(verifyUrl, {
    type: 'png',
    width: 300,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

async function generateGateQrDataUrl(referenceCode, token) {
  const verifyUrl = buildGateVerifyUrl(referenceCode, token);
  return QRCode.toDataURL(verifyUrl, {
    width: 280,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: {
      dark: '#0F172A',
      light: '#FFFFFF',
    },
  });
}

module.exports = {
  getClientUrl,
  buildGateVerifyUrl,
  generateGateQrBuffer,
  generateGateQrDataUrl,
};
