import React from 'react';

export type PixarIconName =
  | 'home'
  | 'demo3d'
  | 'program'
  | 'practice'
  | 'progress'
  | 'price'
  | 'contact'
  | 'school'
  | 'dashboard'
  | 'trial'
  | 'enterprise';

const ICON_FILE_MAP: Record<PixarIconName, string> = {
  home: 'pixar-home.png',
  demo3d: 'pixar-demo3d.png',
  program: 'pixar-program.png',
  practice: 'pixar-practice.png',
  progress: 'pixar-progress.png',
  price: 'pixar-price.png',
  contact: 'pixar-contact.png',
  school: 'pixar-school.png',
  dashboard: 'pixar-dashboard.png',
  trial: 'pixar-trial.png',
  enterprise: 'pixar-enterprise.png',
};

export function resolveMenuPixarIcon(pathOrSlug: string): PixarIconName {
  const key = pathOrSlug.toLowerCase();
  if (key.includes('studio3d') || key.includes('demo')) return 'demo3d';
  if (key.includes('learn') || key.includes('kurikulum') || key.includes('program') || key.includes('proposal')) return 'program';
  if (key.includes('practice') || key.includes('latihan') || key.includes('operations')) return 'practice';
  if (key.includes('profile') || key.includes('progres') || key.includes('overview') || key.includes('accounting')) return 'progress';
  if (key.includes('harga') || key.includes('billing') || key.includes('price')) return 'price';
  if (key.includes('kontak') || key.includes('live_host') || key.includes('crm') || key.includes('hrd') || key.includes('contact')) return 'contact';
  if (key.includes('school')) return 'school';
  if (key.includes('trial')) return 'trial';
  if (key.includes('enterprise') || key.includes('licenses') || key.includes('erp') || key.includes('knowledge')) return 'enterprise';
  if (key.includes('dashboard') || key.includes('users') || key.includes('auth')) return 'dashboard';
  return 'home';
}

interface Props {
  name: PixarIconName;
  size?: number;
  className?: string;
  alt?: string;
}

export const PixarMenuIcon: React.FC<Props> = ({
  name,
  size = 24,
  className = '',
  alt = '',
}) => {
  const base = import.meta.env.BASE_URL || '/';
  const cleanBase = base.endsWith('/') ? base : `${base}/`;
  const src = `${cleanBase}images/icons/${ICON_FILE_MAP[name]}`;

  return (
    <span
      style={{ width: size, height: size }}
      className={`inline-flex shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/15 bg-[#161616] shadow-[0_3px_10px_rgba(0,0,0,0.45),inset_0_1px_0_rgba(255,255,255,0.2)] transition-transform duration-200 group-hover:scale-110 ${className}`}
    >
      <img
        src={src}
        alt={alt}
        loading="lazy"
        draggable={false}
        className="h-full w-full object-cover scale-110"
      />
    </span>
  );
};
