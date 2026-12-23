import { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  FlaskConical,
  Lock,
  Shuffle,
  SlidersHorizontal,
  Unlock,
  X,
} from 'lucide-react';
import type { TimetableAppState } from '../hooks/useTimetableApp';
import type { SwitchOptionItem } from '../types/timetable';
import { copyToClipboard, formatClassCodeList } from '../utils/exportUtils';
import { getCourseColorStyle, WARNING_BADGE_META } from './warningMeta';

interface RightClassPanelProps {
  app: TimetableAppState;
}

function formatSwitchOptionText(opt: SwitchOptionItem): string {
  const warnTags = opt.warnings.map((w) => WARNING_BADGE_META[w.kind]?.label ?? w.label);
  const statusSuffix = opt.isCurrent
    ? ' (Đang chọn)'
    : !opt.compatibleWithLocks
    ? ` (Trùng lịch${opt.conflictsWithLocked.length ? `: ${opt.conflictsWithLocked.join(', ')}` : ''})`
    : opt.blockedByOffSession
    ? ' (Buổi nghỉ)'
    : opt.compatibleWithAll
    ? ' (Khả thi)'
    : ' (Cần đổi môn khác)';

  const roomPart = opt.room ? ` · ${opt.room}` : '';
  const warnPart = warnTags.length > 0 ? ` [${warnTags.join(', ')}]` : '';
  return `${opt.code} · ${opt.shortTime}${roomPart}${warnPart}${statusSuffix}`;
}

export function RightClassPanel({ app }: RightClassPanelProps) {
  const {
    selectedCourses,
    activeSchedule,
    locks,
    hasLocks,
    lockedCount,
    randomPoolCount,
    randomNotice,
    clearRandomNotice,
    toggleLock,
    unlockAll,
    randomNext,
    quickSwitchClass,
    getCourseSwitchOptions,
    openClassPicker,
    currentScheduleHasConflicts,
  } = app;

  const [copied, setCopied] = useState(false);

  if (!activeSchedule) return null;

  const codes = formatClassCodeList(activeSchedule);

  const handleCopyCodes = async () => {
    const ok = await copyToClipboard(codes.join('\n'));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const conflictingCourseSet = new Set<string>();
  for (const pair of activeSchedule.conflicts) {
    conflictingCourseSet.add(pair.courseA);
    conflictingCourseSet.add(pair.courseB);
  }

  return (
    <aside className="rounded-2xl border border-slate-200 bg-white shadow-sm lg:sticky lg:top-[76px] lg:flex lg:max-h-[calc(100vh-92px)] lg:flex-col dark:border-[#26334D] dark:bg-[#111827]">
      {/* Panel Header */}
      <div className="shrink-0 space-y-3 border-b border-slate-200 p-4 dark:border-[#26334D]">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <h2 className="truncate text-sm font-extrabold text-slate-900 dark:text-white">
              Điều chỉnh &amp; Khóa lớp
            </h2>
            {lockedCount > 0 && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#05369C]/25 bg-[#05369C]/10 px-2 py-0.5 text-[10px] font-bold text-[#05369C] dark:border-[#25C5F9]/40 dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]">
                <Lock className="h-2.5 w-2.5" />
                {lockedCount}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!hasLocks}
            onClick={unlockAll}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 disabled:opacity-40 dark:text-slate-400 dark:hover:bg-[#172033] dark:hover:text-white"
          >
            <Unlock className="h-3 w-3" />
            <span>Bỏ khóa tất cả</span>
          </button>
        </div>

        {/* Prominent Random Next Button */}
        <button
          type="button"
          onClick={randomNext}
          className="btn-brand-random flex w-full items-center justify-between gap-2 rounded-xl px-4 py-2.5 text-sm font-extrabold text-white shadow-sm active:scale-[0.99]"
        >
          <span className="flex items-center gap-2">
            <Shuffle className="h-4 w-4" />
            <span>Random tiếp</span>
          </span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-bold tabular-nums backdrop-blur-xs">
            {randomPoolCount.toLocaleString('vi-VN')} PA
          </span>
        </button>

        {/* Notice / conflict alert */}
        {randomNotice && (
          <div className="flex items-start justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
            <div className="flex items-start gap-1.5 min-w-0">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{randomNotice}</span>
            </div>
            <button
              type="button"
              onClick={clearRandomNotice}
              aria-label="Đóng thông báo"
              className="shrink-0 rounded p-0.5 hover:bg-amber-200/60 dark:hover:bg-amber-500/30"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}

        {currentScheduleHasConflicts && (
          <div className="flex items-start gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-[11px] font-medium text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>
              TKB hiện tại có {activeSchedule.conflicts.length} cặp trùng lịch do lớp được ép chọn.
            </span>
          </div>
        )}
      </div>

      {/* Scrollable Course Cards */}
      <div className="tkb-scroll flex-1 space-y-2.5 overflow-y-auto p-3.5">
        {selectedCourses.map((course, idx) => {
          const choice = activeSchedule.choices[course.courseCode];
          if (!choice) return null;

          const color = getCourseColorStyle(idx);
          const isLocked = Boolean(locks[course.courseCode]);
          const hasConflict = conflictingCourseSet.has(course.courseCode);
          const switchOpts = getCourseSwitchOptions(course.courseCode);
          const hasTnDropdown = course.tnClasses.length > 0;
          const mainOptions = switchOpts?.mainOptions ?? [];
          const tnOptions = switchOpts?.tnOptions ?? [];

          return (
            <div
              key={course.courseCode}
              className={`rounded-xl border p-3 transition ${
                isLocked
                  ? 'border-[#05369C]/60 bg-[#05369C]/[0.04] ring-2 ring-[#05369C]/20 dark:border-[#25C5F9]/70 dark:bg-[#25C5F9]/[0.07] dark:ring-[#25C5F9]/25'
                  : hasConflict
                  ? 'border-rose-300 bg-rose-50/40 dark:border-rose-500/50 dark:bg-rose-500/10'
                  : 'border-slate-200 bg-slate-50/60 dark:border-[#26334D] dark:bg-[#172033]/75'
              }`}
            >
              {/* Course Title + Lock Toggle */}
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 items-start gap-2">
                  <span className={`mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full ${color.dot}`} />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-mono text-xs font-extrabold text-[#05369C] dark:text-[#25C5F9]">
                        {course.courseCode}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {course.creditCount} TC
                      </span>
                      {hasConflict && (
                        <span className="rounded bg-rose-100 px-1 py-0 text-[9px] font-bold text-rose-700 dark:bg-rose-500/25 dark:text-rose-200">
                          Trùng
                        </span>
                      )}
                    </div>
                    <p
                      title={course.courseName}
                      className="truncate text-xs font-semibold text-slate-800 dark:text-slate-100"
                    >
                      {course.courseName}
                    </p>
                  </div>
                </div>

                {/* Lock Toggle Checkbox/Button */}
                <label
                  className={`inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-bold transition select-none ${
                    isLocked
                      ? 'border-[#05369C] bg-[#05369C] text-white dark:border-[#25C5F9] dark:bg-[#25C5F9] dark:text-[#0B1120]'
                      : 'border-slate-200 bg-white text-slate-600 hover:border-[#05369C]/40 hover:text-[#05369C] dark:border-[#26334D] dark:bg-[#111827] dark:text-slate-300 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={isLocked}
                    onChange={() => toggleLock(course.courseCode)}
                    className="sr-only"
                  />
                  {isLocked ? (
                    <>
                      <Lock className="h-3 w-3" />
                      <span>Đã khóa</span>
                    </>
                  ) : (
                    <>
                      <Unlock className="h-3 w-3" />
                      <span>Khóa</span>
                    </>
                  )}
                </label>
              </div>

              {/* Active registration codes badge row */}
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#05369C] ring-1 ring-slate-200 dark:bg-[#0B1120] dark:text-[#7DD3FC] dark:ring-[#26334D]">
                  {choice.mainOption.kind === 'BT_WITH_LT' ? 'BT' : choice.mainOption.primaryClass.classType || 'Lớp'}:{' '}
                  {choice.mainOption.registrationCode}
                </span>
                {choice.mainOption.parentLtClass && (
                  <span className="rounded-md bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600 dark:bg-slate-700/60 dark:text-slate-300">
                    LT: {choice.mainOption.parentLtClass.classCode}
                  </span>
                )}
                {choice.tnClass && (
                  <span className="inline-flex items-center gap-1 rounded-md bg-teal-50 px-2 py-0.5 font-mono text-[11px] font-bold text-teal-700 ring-1 ring-teal-200 dark:bg-teal-500/15 dark:text-teal-300 dark:ring-teal-500/35">
                    <FlaskConical className="h-3 w-3" />
                    TN: {choice.tnClass.classCode}
                  </span>
                )}
              </div>

              {/* Quick-switch Dropdowns */}
              <div className="mt-2.5 space-y-2">
                <div>
                  <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Đổi nhanh lớp chính ({mainOptions.length})
                  </label>
                  <select
                    aria-label={`Đổi nhanh lớp chính ${course.courseCode}`}
                    value={choice.mainOption.id}
                    onChange={(e) => quickSwitchClass(course.courseCode, 'main', e.target.value)}
                    className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800 focus:border-[#05369C] focus:ring-2 focus:ring-[#05369C]/20 focus:outline-none dark:border-[#26334D] dark:bg-[#0B1120] dark:text-slate-100 dark:focus:border-[#25C5F9] dark:focus:ring-[#25C5F9]/25"
                  >
                    {mainOptions.map((opt) => (
                      <option
                        key={opt.code}
                        value={opt.code}
                        className={
                          !opt.compatibleWithLocks
                            ? 'text-rose-600'
                            : opt.compatibleWithAll
                            ? 'text-emerald-700'
                            : ''
                        }
                      >
                        {formatSwitchOptionText(opt)}
                      </option>
                    ))}
                  </select>
                </div>

                {hasTnDropdown && (
                  <div>
                    <label className="mb-1 block text-[10px] font-bold uppercase tracking-wide text-teal-600 dark:text-teal-400">
                      Đổi nhanh lớp TN ({tnOptions.length})
                    </label>
                    <select
                      aria-label={`Đổi nhanh lớp thí nghiệm ${course.courseCode}`}
                      value={choice.tnClass?.classCode ?? ''}
                      onChange={(e) => quickSwitchClass(course.courseCode, 'tn', e.target.value)}
                      className="w-full rounded-lg border border-teal-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-slate-800 focus:border-teal-500 focus:ring-2 focus:ring-teal-500/20 focus:outline-none dark:border-teal-500/40 dark:bg-[#0B1120] dark:text-slate-100"
                    >
                      {tnOptions.map((opt) => (
                        <option key={opt.code} value={opt.code}>
                          {formatSwitchOptionText(opt)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              {/* Open full ClassPickerModal button */}
              <div className="mt-2.5 flex justify-end">
                <button
                  type="button"
                  onClick={() => openClassPicker(course.courseCode)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#05369C] transition hover:border-[#05369C]/40 hover:bg-[#05369C]/5 dark:border-[#26334D] dark:bg-[#111827] dark:text-[#7DD3FC] dark:hover:border-[#25C5F9]/50 dark:hover:bg-[#25C5F9]/15"
                >
                  <SlidersHorizontal className="h-3 w-3" />
                  <span>Chọn lớp</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer: Compact copyable registration codes */}
      <div className="shrink-0 border-t border-slate-200 bg-slate-50/80 p-3.5 rounded-b-2xl dark:border-[#26334D] dark:bg-[#0F172A]/80">
        <div className="mb-1.5 flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200">
            Mã lớp đăng ký ({codes.length})
          </span>
          <button
            type="button"
            onClick={() => void handleCopyCodes()}
            className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition ${
              copied
                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                : 'bg-[#05369C]/10 text-[#05369C] hover:bg-[#05369C]/20 dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC] dark:hover:bg-[#25C5F9]/25'
            }`}
          >
            {copied ? <Check className="h-3 w-3" /> : <Copy className="h-3 w-3" />}
            <span>{copied ? 'Đã copy' : 'Copy'}</span>
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {codes.map((code) => (
            <span
              key={code}
              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-slate-800 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-100"
            >
              {code}
            </span>
          ))}
        </div>
      </div>
    </aside>
  );
}
