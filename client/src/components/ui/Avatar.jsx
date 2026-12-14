'use client';

import { useState, useEffect } from 'react';
import { cn, getInitials } from '@/lib/utils';
import Image from 'next/image';

const colorPalette = [
  'bg-[#FF3C00]', 'bg-emerald-600', 'bg-amber-600', 'bg-[#E63500]',
  'bg-stone-700', 'bg-teal-600', 'bg-rose-600', 'bg-orange-600',
];

function getColor(name) {
  if (!name) return colorPalette[0];
  const idx = name.charCodeAt(0) % colorPalette.length;
  return colorPalette[idx];
}

const sizes = {
  xs: 'w-6 h-6 text-xs',
  sm: 'w-8 h-8 text-xs',
  md: 'w-10 h-10 text-sm',
  lg: 'w-12 h-12 text-base',
  xl: 'w-16 h-16 text-lg',
};

export function Avatar({ src, name, size = 'md', className }) {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  const initials = getInitials(name);
  const color = getColor(name);
  const sizeClass = sizes[size] || sizes.md;

  if (src && !imgError) {
    return (
      <div className={cn('relative rounded-full overflow-hidden flex-shrink-0', sizeClass, className)}>
        <Image
          src={src}
          alt={name || 'Avatar'}
          fill
          unoptimized
          onError={() => setImgError(true)}
          className="object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={cn(
        'rounded-full flex items-center justify-center font-semibold text-white flex-shrink-0 select-none',
        color,
        sizeClass,
        className
      )}
    >
      {initials}
    </div>
  );
}

export default Avatar;
