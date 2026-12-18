import { Package } from 'lucide-react';
import { useState } from 'react';

interface ProductThumbProps {
  src?: string;
  alt: string;
  code?: string;
  className?: string;
  iconClassName?: string;
}

export function ProductThumb({
  src,
  alt,
  code,
  className = 'h-11 w-11 rounded-lg',
  iconClassName = 'h-5 w-5',
}: ProductThumbProps) {
  const [failed, setFailed] = useState(false);

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={alt}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`shrink-0 border border-slate-200 bg-slate-50 object-cover ${className}`}
      />
    );
  }

  return (
    <div
      className={`flex shrink-0 flex-col items-center justify-center border border-slate-200 bg-slate-50 text-slate-400 ${className}`}
    >
      <Package className={iconClassName} />
      {code && className.includes('h-44') && (
        <span dir="ltr" className="font-mono-code mt-1.5 text-[11px] text-slate-400">
          {code}
        </span>
      )}
    </div>
  );
}
