import type { SpecialWarningKind } from '../types/timetable';

export interface CourseColorStyle {
  dot: string;
  blockLight: string;
  blockDark: string;
  accentBar: string;
  codeText: string;
}

export const COURSE_PALETTE: CourseColorStyle[] = [
  {
    dot: 'bg-[#05369C] dark:bg-[#3B82F6]',
    blockLight: 'bg-[#EFF5FF] border-[#93B8F8] text-[#0F2A6B]',
    blockDark: 'dark:bg-[#05369C]/35 dark:border-[#3B82F6]/60 dark:text-[#DBEAFE]',
    accentBar: 'bg-[#05369C] dark:bg-[#60A5FA]',
    codeText: 'text-[#05369C] dark:text-[#93C5FD]',
  },
  {
    dot: 'bg-[#0284C7] dark:bg-[#25C5F9]',
    blockLight: 'bg-[#ECFAFF] border-[#6FD7FA] text-[#0C4A6E]',
    blockDark: 'dark:bg-[#0284C7]/28 dark:border-[#25C5F9]/60 dark:text-[#E0F2FE]',
    accentBar: 'bg-[#0284C7] dark:bg-[#25C5F9]',
    codeText: 'text-[#0369A1] dark:text-[#7DD3FC]',
  },
  {
    dot: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
    blockLight: 'bg-[#ECFDFA] border-[#5EEAD4] text-[#115E59]',
    blockDark: 'dark:bg-[#0D9488]/28 dark:border-[#2DD4BF]/55 dark:text-[#CCFBF1]',
    accentBar: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
    codeText: 'text-[#0F766E] dark:text-[#5EEAD4]',
  },
  {
    dot: 'bg-[#4F46E5] dark:bg-[#818CF8]',
    blockLight: 'bg-[#EEF2FF] border-[#A5B4FC] text-[#312E81]',
    blockDark: 'dark:bg-[#4F46E5]/30 dark:border-[#818CF8]/55 dark:text-[#E0E7FF]',
    accentBar: 'bg-[#4F46E5] dark:bg-[#818CF8]',
    codeText: 'text-[#4338CA] dark:text-[#A5B4FC]',
  },
  {
    dot: 'bg-[#059669] dark:bg-[#34D399]',
    blockLight: 'bg-[#ECFDF5] border-[#6EE7B7] text-[#065F46]',
    blockDark: 'dark:bg-[#059669]/28 dark:border-[#34D399]/55 dark:text-[#D1FAE5]',
    accentBar: 'bg-[#059669] dark:bg-[#34D399]',
    codeText: 'text-[#047857] dark:text-[#6EE7B7]',
  },
  {
    dot: 'bg-[#D97706] dark:bg-[#FBBF24]',
    blockLight: 'bg-[#FFFBEB] border-[#FCD34D] text-[#78350F]',
    blockDark: 'dark:bg-[#D97706]/25 dark:border-[#FBBF24]/55 dark:text-[#FEF3C7]',
    accentBar: 'bg-[#D97706] dark:bg-[#FBBF24]',
    codeText: 'text-[#B45309] dark:text-[#FCD34D]',
  },
  {
    dot: 'bg-[#7C3AED] dark:bg-[#A78BFA]',
    blockLight: 'bg-[#F5F3FF] border-[#C4B5FD] text-[#4C1D95]',
    blockDark: 'dark:bg-[#7C3AED]/28 dark:border-[#A78BFA]/55 dark:text-[#EDE9FE]',
    accentBar: 'bg-[#7C3AED] dark:bg-[#A78BFA]',
    codeText: 'text-[#6D28D9] dark:text-[#C4B5FD]',
  },
  {
    dot: 'bg-[#E11D48] dark:bg-[#FB7185]',
    blockLight: 'bg-[#FFF1F2] border-[#FDA4AF] text-[#881337]',
    blockDark: 'dark:bg-[#E11D48]/25 dark:border-[#FB7185]/55 dark:text-[#FFE4E6]',
    accentBar: 'bg-[#E11D48] dark:bg-[#FB7185]',
    codeText: 'text-[#BE123C] dark:text-[#FDA4AF]',
  },
];

export const TYPE_COLOR_STYLES: Record<string, CourseColorStyle> = {
  LT: {
    dot: 'bg-[#05369C] dark:bg-[#3B82F6]',
    blockLight: 'bg-[#EFF5FF] border-[#93B8F8] text-[#0F2A6B]',
    blockDark: 'dark:bg-[#05369C]/35 dark:border-[#3B82F6]/60 dark:text-[#DBEAFE]',
    accentBar: 'bg-[#05369C] dark:bg-[#60A5FA]',
    codeText: 'text-[#05369C] dark:text-[#93C5FD]',
  },
  BT: {
    dot: 'bg-[#0284C7] dark:bg-[#25C5F9]',
    blockLight: 'bg-[#ECFAFF] border-[#6FD7FA] text-[#0C4A6E]',
    blockDark: 'dark:bg-[#0284C7]/28 dark:border-[#25C5F9]/60 dark:text-[#E0F2FE]',
    accentBar: 'bg-[#0284C7] dark:bg-[#25C5F9]',
    codeText: 'text-[#0369A1] dark:text-[#7DD3FC]',
  },
  TN: {
    dot: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
    blockLight: 'bg-[#ECFDFA] border-[#5EEAD4] text-[#115E59]',
    blockDark: 'dark:bg-[#0D9488]/28 dark:border-[#2DD4BF]/55 dark:text-[#CCFBF1]',
    accentBar: 'bg-[#0D9488] dark:bg-[#2DD4BF]',
    codeText: 'text-[#0F766E] dark:text-[#5EEAD4]',
  },
};

export function getCourseColorStyle(index: number): CourseColorStyle {
  return COURSE_PALETTE[((index % COURSE_PALETTE.length) + COURSE_PALETTE.length) % COURSE_PALETTE.length];
}

export function getSessionTypeColorStyle(classType: string): CourseColorStyle {
  const upper = classType.toUpperCase();
  if (upper.includes('TN')) return TYPE_COLOR_STYLES.TN;
  if (upper === 'BT') return TYPE_COLOR_STYLES.BT;
  return TYPE_COLOR_STYLES.LT;
}

export const WARNING_BADGE_META: Record<
  SpecialWarningKind,
  { label: string; badgeClass: string }
> = {
  cancelled: {
    label: 'Huỷ lớp',
    badgeClass:
      'bg-rose-100 text-rose-700 border-rose-200 dark:bg-rose-500/20 dark:text-rose-300 dark:border-rose-500/40',
  },
  full: {
    label: 'Đã đầy',
    badgeClass:
      'bg-amber-100 text-amber-800 border-amber-200 dark:bg-amber-500/20 dark:text-amber-300 dark:border-amber-500/40',
  },
  elitech: {
    label: 'ELITECH',
    badgeClass:
      'bg-indigo-100 text-indigo-700 border-indigo-200 dark:bg-indigo-500/20 dark:text-indigo-300 dark:border-indigo-500/40',
  },
  sie: {
    label: 'SIE',
    badgeClass:
      'bg-violet-100 text-violet-700 border-violet-200 dark:bg-violet-500/20 dark:text-violet-300 dark:border-violet-500/40',
  },
  freshman: {
    label: 'Năm nhất',
    badgeClass:
      'bg-sky-100 text-sky-700 border-sky-200 dark:bg-sky-500/20 dark:text-sky-300 dark:border-sky-500/40',
  },
  foreign: {
    label: 'Ngoại ngữ',
    badgeClass:
      'bg-teal-100 text-teal-700 border-teal-200 dark:bg-teal-500/20 dark:text-teal-300 dark:border-teal-500/40',
  },
};

export function classTypeBadgeClass(classType: string): string {
  const upper = classType.toUpperCase();
  if (upper.includes('TN')) {
    return 'bg-teal-100 text-teal-800 border-teal-200 dark:bg-teal-500/20 dark:text-teal-200 dark:border-teal-400/40';
  }
  if (upper === 'LT+BT') {
    return 'bg-[#05369C]/10 text-[#05369C] border-[#05369C]/25 dark:bg-[#3B82F6]/20 dark:text-[#BFDBFE] dark:border-[#60A5FA]/40';
  }
  if (upper === 'BT') {
    return 'bg-sky-100 text-sky-800 border-sky-200 dark:bg-sky-500/20 dark:text-sky-200 dark:border-sky-400/40';
  }
  return 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-700/60 dark:text-slate-200 dark:border-slate-600';
}

export function formatShortClassSessions(
  sessions: { day: number | null; startMin: number | null; endMin: number | null; room: string }[]
): string {
  const parts: string[] = [];
  for (const s of sessions) {
    if (s.day === null) continue;
    const dayStr = s.day >= 2 && s.day <= 7 ? `T${s.day}` : 'CN';
    const timeStr =
      s.startMin !== null && s.endMin !== null
        ? `${String(Math.floor(s.startMin / 60)).padStart(2, '0')}:${String(s.startMin % 60).padStart(2, '0')}-${String(Math.floor(s.endMin / 60)).padStart(2, '0')}:${String(s.endMin % 60).padStart(2, '0')}`
        : '';
    parts.push(`${dayStr} ${timeStr}`.trim());
  }
  return parts.length > 0 ? parts.join(' · ') : 'Chưa xếp giờ';
}
