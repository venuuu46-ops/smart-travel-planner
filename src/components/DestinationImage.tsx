import { useState } from 'react';
import { Compass, MapPin } from 'lucide-react';

interface DestinationImageProps {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  gradientClass: string;
  className?: string;
}

export function DestinationImage({
  src,
  alt,
  title,
  subtitle,
  gradientClass,
  className = '',
}: DestinationImageProps) {
  const [hasError, setHasError] = useState(false);

  if (!src || hasError) {
    return (
      <div
        className={`relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br ${gradientClass} text-white ${className}`}
        role="img"
        aria-label={alt}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(255,255,255,0.45) 0%, transparent 45%), radial-gradient(circle at 80% 80%, rgba(147,197,253,0.35) 0%, transparent 50%)',
          }}
        />
        <div className="relative z-10 flex flex-col items-center px-5 text-center">
          <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl border border-white/20 bg-white/10">
            {src ? <MapPin className="h-5 w-5 text-white" /> : <Compass className="h-5 w-5 text-white" />}
          </div>
          <p className="text-base font-semibold tracking-tight text-white">{title}</p>
          {subtitle && <p className="mt-1 text-xs text-slate-200">{subtitle}</p>}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-slate-900 ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setHasError(true)}
        className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
