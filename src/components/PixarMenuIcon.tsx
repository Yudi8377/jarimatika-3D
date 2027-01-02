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
  | 'enterprise'
  | 'nara'
  | 'raka'
  | 'apk'
  | 'student'
  | 'family'
  | 'sinta'
  | 'multiply'
  | 'fist'
  | 'speaker'
  | 'bulb';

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
  nara: 'pixar-nara.png',
  raka: 'pixar-raka.png',
  apk: 'pixar-apk.png',
  student: 'pixar-student.png',
  family: 'pixar-family.png',
  sinta: 'pixar-sinta.png',
  multiply: 'pixar-multiply.png',
  fist: 'pixar-fist.png',
  speaker: 'pixar-speaker.png',
  bulb: 'pixar-bulb.png',
};

export function resolveMenuPixarIcon(pathOrSlug: string): PixarIconName {
  const key = pathOrSlug.toLowerCase();
  if (key.includes('studio3d') || key.includes('demo')) return 'demo3d';
  if (key.includes('learn') || key.includes('kurikulum') || key.includes('program') || key.includes('proposal')) return 'program';
  if (key.includes('practice') || key.includes('latihan') || key.includes('operations')) return 'practice';
  if (key.includes('profile') || key.includes('progres') || key.includes('overview') || key.includes('accounting')) return 'progress';
  if (key.includes('harga') || key.includes('billing') || key.includes('price')) return 'price';
  if (key.includes('kontak') || key.includes('live_host') || key.includes('crm') || key.includes('hrd') || key.includes('contact')) return 'contact';
  if (key.includes('school') || key.includes('sekolah')) return 'school';
  if (key.includes('apk') || key.includes('installer') || key.includes('mobile')) return 'apk';
  if (key.includes('trial')) return 'trial';
  if (key.includes('enterprise') || key.includes('licenses') || key.includes('erp') || key.includes('knowledge')) return 'enterprise';
  if (key.includes('dashboard') || key.includes('users') || key.includes('auth')) return 'dashboard';
  if (key.includes('nara')) return 'nara';
  if (key.includes('raka')) return 'raka';
  if (key.includes('sinta')) return 'sinta';
  return 'home';
}

export function resolveAudiencePixarIcon(idOrKey: string): PixarIconName {
  const key = idOrKey.toLowerCase();
  if (key.includes('school') || key.includes('sekolah') || key.includes('sim')) return 'school';
  if (key.includes('orang-tua') || key.includes('personal') || key.includes('family') || key.includes('umum')) {
    return 'family';
  }
  if (key.includes('pelajar') || key.includes('public') || key.includes('anak') || key.includes('student')) {
    return 'student';
  }
  return 'program';
}

export function resolveGalleryPixarIcon(idOrTag: string): PixarIconName {
  const key = idOrTag.toLowerCase();
  if (key.includes('sim') || key.includes('sekolah')) return 'school';
  if (key.includes('voice') || key.includes('suara')) return 'speaker';
  if (key.includes('mul') || key.includes('3d')) return 'demo3d';
  if (key.includes('count') || key.includes('jenjang')) return 'program';
  if (key.includes('add') || key.includes('ai')) return 'bulb';
  if (key.includes('practice') || key.includes('latihan')) return 'practice';
  if (key.includes('full') || key.includes('progres') || key.includes('cloud')) return 'progress';
  return 'apk';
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
