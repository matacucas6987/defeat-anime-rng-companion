import { useEffect, useState } from 'react';
import type { ElementType } from '../types/database';

const ELEMENT_GRADIENT: Record<ElementType, string> = {
  Fire: 'from-rose-600/40 via-orange-600/30 to-slate-900',
  Ice: 'from-sky-500/40 via-cyan-600/30 to-slate-900',
  Wind: 'from-emerald-500/40 via-teal-600/30 to-slate-900',
  Earth: 'from-amber-600/40 via-yellow-700/30 to-slate-900',
  Light: 'from-yellow-400/40 via-amber-500/25 to-slate-900',
  Dark: 'from-purple-600/45 via-fuchsia-700/30 to-slate-900',
  Unknown: 'from-slate-600/40 via-slate-700/30 to-slate-900',
};

interface UnitAvatarProps {
  name: string;
  imageUrl?: string;
  element?: ElementType;
  showRemoteImages: boolean;
  size?: 'sm' | 'md' | 'lg' | 'xl';
}

export function UnitAvatar({
  name,
  imageUrl,
  element = 'Unknown',
  showRemoteImages,
  size = 'md',
}: UnitAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [imageUrl]);

  const dims =
    size === 'sm'
      ? 'w-10 h-10 text-xs'
      : size === 'lg'
        ? 'w-20 h-20 text-xl'
        : size === 'xl'
          ? 'w-24 h-24 sm:w-28 sm:h-28 text-2xl'
          : 'w-12 h-12 text-sm';

  const initials = name
    .replace(/[^A-Za-z0-9 ]/g, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  if (showRemoteImages && imageUrl && !failed) {
    return (
      <div
        className={`${dims} shrink-0 rounded-xl overflow-hidden border border-white/10 bg-gradient-to-br ${ELEMENT_GRADIENT[element]} relative`}
      >
        <img
          key={imageUrl}
          src={imageUrl}
          alt={name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      </div>
    );
  }

  return (
    <div
      className={`${dims} shrink-0 rounded-xl border border-white/15 bg-gradient-to-br ${ELEMENT_GRADIENT[element]} flex items-center justify-center font-black tracking-tight text-white/90 select-none`}
      title={name}
    >
      {initials || '?'}
    </div>
  );
}
