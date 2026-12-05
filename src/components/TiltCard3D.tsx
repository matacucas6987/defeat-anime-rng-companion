import { useRef, useState } from 'react';
import type { MouseEvent, ReactNode } from 'react';
import type { UnitRarity } from '../types/database';
import { getRarityGlowClass } from '../i18n/I18nContext';
import { useGraphics } from '../context/GraphicsContext';
import { soundEngine } from '../audio/soundEngine';

interface TiltCard3DProps {
  children: ReactNode;
  className?: string;
  rarity?: UnitRarity | 'Rainbow';
  maxTilt?: number;
  onClick?: () => void;
  hoverSound?: boolean;
  asButton?: boolean;
}

export function TiltCard3D({
  children,
  className = '',
  rarity,
  maxTilt = 8,
  onClick,
  hoverSound = false,
  asButton = false,
}: TiltCard3DProps) {
  const ref = useRef<HTMLDivElement>(null);
  const { isUltra } = useGraphics();
  const [transform, setTransform] = useState('perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
  const [glare, setGlare] = useState({ x: 50, y: 50, opacity: 0 });

  const handleMove = (e: MouseEvent<HTMLDivElement>) => {
    if (!isUltra) return;
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / Math.max(1, rect.width);
    const py = (e.clientY - rect.top) / Math.max(1, rect.height);
    const rotY = (px - 0.5) * 2 * maxTilt;
    const rotX = -(py - 0.5) * 2 * maxTilt;

    setTransform(
      `perspective(900px) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg) scale3d(1.018,1.018,1.018)`,
    );
    setGlare({ x: px * 100, y: py * 100, opacity: 1 });
  };

  const handleEnter = () => {
    if (hoverSound) soundEngine.playHover();
  };

  const handleLeave = () => {
    setTransform('perspective(900px) rotateX(0deg) rotateY(0deg) scale3d(1,1,1)');
    setGlare((prev) => ({ ...prev, opacity: 0 }));
  };

  const rarityCls = rarity ? getRarityGlowClass(rarity) : '';

  return (
    <div
      ref={ref}
      role={asButton || onClick ? 'button' : undefined}
      tabIndex={asButton || onClick ? 0 : undefined}
      onClick={onClick}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      onMouseMove={handleMove}
      onMouseEnter={handleEnter}
      onMouseLeave={handleLeave}
      style={{
        transform,
        transformStyle: 'preserve-3d',
        transition: glare.opacity ? 'transform 80ms ease-out' : 'transform 320ms cubic-bezier(0.22, 1, 0.36, 1)',
      }}
      className={`relative overflow-hidden will-change-transform ${rarityCls} ${className}`}
    >
      {/* Dynamic Holographic Specular Glare */}
      <div
        className="pointer-events-none absolute inset-0 z-10 transition-opacity duration-200"
        style={{
          opacity: glare.opacity * 0.55,
          background: `radial-gradient(circle 220px at ${glare.x}% ${glare.y}%, rgba(255,255,255,0.22), rgba(192,132,252,0.12) 40%, transparent 72%)`,
        }}
      />
      {children}
    </div>
  );
}
