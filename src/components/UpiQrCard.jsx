import { useEffect, useRef } from 'react';
import QRCode from 'qrcode';

/**
 * Renders a scannable high-error-correction QR code on <canvas>
 * styled with Next Way artisanal brown modules on cream with centered emblem.
 */
export default function UpiQrCard({
  value,
  size = 272,
  label = 'Next Way • Scan & Pay',
  className = '',
}) {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !value) return;
    let active = true;

    QRCode.toCanvas(
      canvas,
      value,
      {
        width: size,
        margin: 2,
        errorCorrectionLevel: 'H',
        color: {
          dark: '#4A2511', // Artisanal brown modules
          light: '#FAF3E8', // Warm cream background
        },
      },
      (err) => {
        if (err || !active) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        // Draw crisp centered Next Way circular cream badge without obscuring H-level ECC
        const cx = canvas.width / 2;
        const cy = canvas.height / 2;
        const radius = Math.round(canvas.width * 0.13);

        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, radius + 4, 0, Math.PI * 2);
        ctx.fillStyle = '#FAF3E8';
        ctx.fill();

        ctx.beginPath();
        ctx.arc(cx, cy, radius, 0, Math.PI * 2);
        ctx.fillStyle = '#4A2511';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = '#D6C4AA';
        ctx.stroke();

        ctx.fillStyle = '#FAF3E8';
        ctx.font = `800 ${Math.round(radius * 0.68)}px Syne, Arial, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('NW', cx, cy - Math.round(radius * 0.1));

        ctx.font = `700 ${Math.max(8, Math.round(radius * 0.24))}px Inter, Arial, sans-serif`;
        ctx.fillStyle = '#E8DFD3';
        ctx.fillText('NEXT WAY', cx, cy + Math.round(radius * 0.44));
        ctx.restore();
      }
    );

    return () => {
      active = false;
    };
  }, [value, size]);

  return (
    <div
      className={`inline-flex flex-col items-center p-4 rounded-3xl bg-[#FAF3E8] text-[#4A2511] border-2 border-[#4A2511]/25 shadow-xl ${className}`}
    >
      <canvas
        ref={canvasRef}
        width={size}
        height={size}
        style={{ width: `${size}px`, height: `${size}px` }}
        className="rounded-xl block max-w-full"
        aria-label={label}
      />
      <p className="mt-2 text-[11px] font-bold uppercase tracking-[0.2em] text-[#4A2511]">
        {label}
      </p>
    </div>
  );
}
