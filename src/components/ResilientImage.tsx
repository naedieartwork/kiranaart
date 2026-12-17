import React, { useEffect, useState } from 'react';
import { MegaMendungCrestIcon } from './MegaMendungPattern';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  loading?: 'lazy' | 'eager';
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  loading = 'lazy',
}) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#121824] via-[#0E131D] to-[#161E2E] p-4 text-center select-none">
        <MegaMendungCrestIcon className="w-12 h-8 text-[#38BDF8]/40 mb-2" />
        <span className="text-xs font-medium text-slate-400 line-clamp-2 max-w-[160px]">
          {fallbackLabel || alt || 'Kirana Art'}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
      loading={loading}
      decoding="async"
    />
  );
};
