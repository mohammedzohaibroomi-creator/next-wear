import QRCode from 'qrcode';

export async function downloadBrandedProductQr(productUrl, filenameSlug, productName = 'Next Way') {
  const canvas = document.createElement('canvas');
  await QRCode.toCanvas(canvas, productUrl, {
    width: 480,
    margin: 2,
    errorCorrectionLevel: 'H',
    color: {
      dark: '#4A2511',
      light: '#FAF3E8',
    },
  });

  const ctx = canvas.getContext('2d');
  if (ctx) {
    const cx = canvas.width / 2;
    const cy = canvas.height / 2;
    const radius = 48;

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius + 6, 0, Math.PI * 2);
    ctx.fillStyle = '#FAF3E8';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fillStyle = '#4A2511';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#D6C4AA';
    ctx.stroke();

    ctx.fillStyle = '#FAF3E8';
    ctx.font = '800 30px Syne, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('NW', cx, cy - 6);
    ctx.font = '700 10px Inter, Arial, sans-serif';
    ctx.fillText('NEXT WAY', cx, cy + 20);
    ctx.restore();
  }

  const link = document.createElement('a');
  link.download = `${filenameSlug || 'nextway-product'}-qr.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  return productName;
}
