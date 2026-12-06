import { useEffect, useState } from 'react';

export const PLACEHOLDER_PRODUCT_IMAGE = '/images/prod-oversized-tee.jpg';

const FALLBACK_SVG_DATA_URI =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500">' +
      '<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0%" stop-color="#261016"/><stop offset="100%" stop-color="#101010"/>' +
      '</linearGradient></defs>' +
      '<rect width="400" height="500" fill="url(#g)"/>' +
      '<text x="200" y="245" text-anchor="middle" fill="#E8DFD3" font-family="sans-serif" font-size="34" font-weight="700" letter-spacing="8">NW</text>' +
      '<text x="200" y="278" text-anchor="middle" fill="#858585" font-family="sans-serif" font-size="11" letter-spacing="4">NEXTWEAR STUDIO</text>' +
      '</svg>'
  );

export function getStorefrontBaseUrl() {
  if (import.meta.env.VITE_STOREFRONT_URL) {
    return String(import.meta.env.VITE_STOREFRONT_URL).replace(/\/$/, '');
  }
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.netlify.app')) {
    return 'https://nextwear-website.netlify.app';
  }
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('.vercel.app')) {
    return 'https://next-wear-zeta.vercel.app';
  }
  return 'http://localhost:5000';
}

export function resolveMediaSrc(src) {
  const clean = String(src || '').trim();
  if (!clean) return FALLBACK_SVG_DATA_URI;
  return clean;
}

/**
 * Image element with automatic cross-origin fallback and studio SVG placeholder,
 * preventing broken-image "?" placeholders in Admin Portal previews and lists.
 */
export function SafeImg({ src, alt = '', className = '', ...rest }) {
  const [stage, setStage] = useState(0);

  useEffect(() => {
    setStage(0);
  }, [src]);

  const clean = resolveMediaSrc(src);
  let effectiveSrc = clean;
  if (stage === 1 && clean.startsWith('/')) {
    effectiveSrc = `${getStorefrontBaseUrl()}${clean}`;
  } else if (stage >= 2) {
    effectiveSrc = FALLBACK_SVG_DATA_URI;
  }

  return (
    <img
      src={effectiveSrc}
      alt={alt}
      className={className}
      onError={() => setStage((s) => (s < 2 ? s + 1 : 2))}
      {...rest}
    />
  );
}
