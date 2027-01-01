// Official brand logo — /brand/starnet-brand-logo.png
// Single unified logo works perfectly in light and dark modes with white stroke support

import Image from 'next/image';

export const BRAND_LOGO_SRC = '/brand/starnet-brand-logo.png';
const ALT = 'StarNet — a higher speed internet';

interface LogoImageProps {
  width?: number;
  height?: number;
  className?: string;
  priority?: boolean;
  containerBg?: 'light' | 'dark' | 'gradient' | 'premium-dark' | 'none';
}

function logoStyle(width: number, height: number) {
  return { width, height, maxWidth: '100%', objectFit: 'contain' as const };
}

export function LogoImage({
  width = 240,
  height = 120,
  className,
  priority,
  containerBg = 'none',
}: LogoImageProps) {
  const cls = ['shrink-0', className ?? ''].filter(Boolean).join(' ');

  const containerClass = {
    light: 'bg-white/95 border-2 border-red-200/50 rounded-2xl p-3',
    dark: 'bg-white/95 border-2 border-gray-300/50 rounded-2xl p-3',
    gradient: 'bg-gradient-to-br from-brandRed to-red-700 rounded-2xl p-4',
    'premium-dark': 'bg-white/90 rounded-2xl p-4 shadow-xl shadow-white/20 backdrop-blur-sm',
    none: '',
  }[containerBg];

  const img = (
    <Image
      src={BRAND_LOGO_SRC}
      alt={ALT}
      width={width}
      height={height}
      priority={priority}
      className={cls}
      style={logoStyle(width, height)}
    />
  );

  if (containerBg === 'none') return img;
  if (containerBg === 'premium-dark') {
    return (
      <div className="flex items-center justify-center">
        <div className={containerClass}>{img}</div>
      </div>
    );
  }
  return <div className={containerClass}>{img}</div>;
}

/** Plain img for print/PDF (html2canvas compatible) */
export function LogoPrint({
  width = 180,
  className,
  containerBg = 'none',
}: {
  width?: number;
  className?: string;
  containerBg?: 'light' | 'none';
}) {
  const containerClass = {
    light: 'border-2 border-red-200 rounded-xl p-2 display:inline-block',
    none: '',
  }[containerBg];

  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={BRAND_LOGO_SRC}
      alt={ALT}
      width={width}
      className={className}
      style={{ maxWidth: '100%', height: 'auto', objectFit: 'contain', display: 'block' }}
    />
  );

  if (containerBg === 'none') return img;
  return <div style={{ borderRadius: '8px', border: '2px solid #fecaca', padding: '8px', display: 'inline-block' }}>{img}</div>;
}
