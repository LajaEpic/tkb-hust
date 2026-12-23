import { useMemo, useState, type RefObject } from 'react';
import { AlertTriangle, Clock, FlaskConical, MapPin, X } from 'lucide-react';
import type {
  ClassSession,
  DisplaySettings,
  ScheduleOption,
} from '../types/timetable';
import { formatDayLabel, formatMinutesToHHMM } from '../utils/exportUtils';
import {
  classTypeBadgeClass,
  getCourseColorStyle,
  getSessionTypeColorStyle,
} from './warningMeta';

interface TimetableGridProps {
  schedule: ScheduleOption;
  courseOrder: string[];
  semesterTitle: string;
  totalCredits: number;
  displaySettings: DisplaySettings;
  exportRef: RefObject<HTMLDivElement | null>;
}

const DAYS = [2, 3, 4, 5, 6, 7] as const;
const DEFAULT_START_MIN = 6 * 60 + 45; // 06:45
const DEFAULT_END_MIN = 18 * 60; // 18:00
const EVENING_END_MIN = 21 * 60 + 15; // 21:15

interface PositionedSession {
  session: ClassSession;
  colIndex: number;
  colCount: number;
  topPx: number;
  heightPx: number;
  isConflicting: boolean;
}

function layoutDaySessions(
  daySessions: ClassSession[],
  startMin: number,
  pxPerMinute: number,
  conflictKeys: Set<string>
): PositionedSession[] {
  const sorted = [...daySessions].sort((a, b) => {
    const aStart = a.startMin ?? 0;
    const bStart = b.startMin ?? 0;
    if (aStart !== bStart) return aStart - bStart;
    return (a.endMin ?? 0) - (b.endMin ?? 0);
  });

  // Assign columns using greedy interval coloring
  const groups: ClassSession[][] = [];
  let currentGroup: ClassSession[] = [];
  let groupEnd = -1;

  for (const s of sorted) {
    const sStart = s.startMin ?? startMin;
    const sEnd = s.endMin ?? sStart + 45;
    if (currentGroup.length === 0 || sStart < groupEnd) {
      currentGroup.push(s);
      groupEnd = Math.max(groupEnd, sEnd);
    } else {
      groups.push(currentGroup);
      currentGroup = [s];
      groupEnd = sEnd;
    }
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  const output: PositionedSession[] = [];
  for (const group of groups) {
    const colEnds: number[] = [];
    const assignments: { session: ClassSession; col: number }[] = [];

    for (const s of group) {
      const sStart = s.startMin ?? startMin;
      const sEnd = s.endMin ?? sStart + 45;
      let placedCol = -1;
      for (let i = 0; i < colEnds.length; i++) {
        if (sStart >= colEnds[i]) {
          placedCol = i;
          break;
        }
      }
      if (placedCol === -1) {
        placedCol = colEnds.length;
        colEnds.push(sEnd);
      } else {
        colEnds[placedCol] = sEnd;
      }
      assignments.push({ session: s, col: placedCol });
    }

    const colCount = Math.max(1, colEnds.length);
    for (const { session, col } of assignments) {
      const sStart = session.startMin ?? startMin;
      const sEnd = session.endMin ?? sStart + 45;
      const topPx = (sStart - startMin) * pxPerMinute;
      const heightPx = Math.max(36, (sEnd - sStart) * pxPerMinute);
      const isConflicting = conflictKeys.has(`${session.courseCode}|${session.classCode}|${session.day}`);
      output.push({
        session,
        colIndex: col,
        colCount,
        topPx,
        heightPx,
        isConflicting,
      });
    }
  }

  return output;
}

export function TimetableGrid({
  schedule,
  courseOrder,
  semesterTitle,
  totalCredits,
  displaySettings,
  exportRef,
}: TimetableGridProps) {
  const [selectedSession, setSelectedSession] = useState<ClassSession | null>(null);

  const courseColorIndex = useMemo(() => {
    const map: Record<string, number> = {};
    courseOrder.forEach((code, idx) => {
      map[code] = idx;
    });
    return map;
  }, [courseOrder]);

  const conflictKeys = useMemo(() => {
    const set = new Set<string>();
    for (const c of schedule.conflicts) {
      set.add(`${c.courseA}|${c.classCodeA}|${c.day}`);
      set.add(`${c.courseB}|${c.classCodeB}|${c.day}`);
    }
    return set;
  }, [schedule.conflicts]);

  const { hasEvening, unscheduledSessions, sessionsByDay } = useMemo(() => {
    let evening = false;
    const unscheduled: ClassSession[] = [];
    const byDay: Record<number, ClassSession[]> = { 2: [], 3: [], 4: [], 5: [], 6: [], 7: [] };

    for (const s of schedule.sessions) {
      if (s.day === null || s.startMin === null || s.endMin === null || s.day < 2 || s.day > 7) {
        unscheduled.push(s);
        continue;
      }
      if (s.endMin > 17 * 60 + 50) evening = true;
      byDay[s.day].push(s);
    }
    return { hasEvening: evening, unscheduledSessions: unscheduled, sessionsByDay: byDay };
  }, [schedule.sessions]);

  const startMin = DEFAULT_START_MIN;
  const endMin = hasEvening ? EVENING_END_MIN : DEFAULT_END_MIN;
  const pxPerMinute = 0.88 * Math.max(0.75, Math.min(1.4, displaySettings.scale));
  const totalHeight = Math.round((endMin - startMin) * pxPerMinute);

  const hourMarks = useMemo(() => {
    const marks: { min: number; label: string; isMajor?: boolean }[] = [];
    for (let h = 7; h <= (hasEvening ? 21 : 18); h++) {
      marks.push({ min: h * 60, label: `${String(h).padStart(2, '0')}:00`, isMajor: true });
    }
    return marks;
  }, [hasEvening]);

  const lunchTop = (12 * 60 - startMin) * pxPerMinute;
  const lunchHeight = 30 * pxPerMinute;
  const eveningTop = hasEvening ? (17 * 60 + 45 - startMin) * pxPerMinute : 0;

  return (
    <div className="space-y-3">
      {/* Exportable container */}
      <div
        ref={exportRef}
        className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#26334D] dark:bg-[#111827]"
      >
        {/* Subtle header strip (also renders beautifully in exported PNG) */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/90 px-4 py-2.5 dark:border-[#26334D] dark:bg-[#172033]">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src="./default-logo.svg"
              alt="Logo"
              className="h-6 w-auto rounded bg-white px-1.5 py-0.5 ring-1 ring-slate-200/70"
            />
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {semesterTitle}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {schedule.orderedChoices.length} học phần · {totalCredits} TC ·{' '}
                {schedule.stats.totalDays} ngày đi học · {schedule.stats.offSessions} buổi nghỉ
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            {schedule.conflicts.length > 0 && (
              <span className="inline-flex items-center gap-1 rounded-full border border-rose-300 bg-rose-100 px-2.5 py-0.5 font-bold text-rose-700 dark:border-rose-500/50 dark:bg-rose-500/20 dark:text-rose-200">
                <AlertTriangle className="h-3 w-3" />
                {schedule.conflicts.length} cặp trùng lịch
              </span>
            )}
            <span className="rounded-full bg-[#05369C]/10 px-2.5 py-0.5 font-semibold text-[#05369C] dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]">
              Trống giữa giờ: {schedule.stats.gapMinutes}p
            </span>
          </div>
        </div>

        {/* Horizontally scrollable weekly grid on narrow viewports */}
        <div className="tkb-scroll overflow-x-auto">
          <div className="min-w-[740px]">
            {/* Day header */}
            <div className="grid grid-cols-[60px_repeat(6,1fr)] border-b border-slate-200 bg-slate-100/80 text-center text-xs font-bold text-slate-700 dark:border-[#26334D] dark:bg-[#0F172A] dark:text-slate-200">
              <div className="flex items-center justify-center border-r border-slate-200 py-2.5 text-[11px] text-slate-400 dark:border-[#26334D]">
                Giờ
              </div>
              {DAYS.map((day) => {
                const count = sessionsByDay[day].length;
                return (
                  <div
                    key={day}
                    className="flex items-center justify-center gap-1.5 border-r border-slate-200 py-2.5 last:border-r-0 dark:border-[#26334D]"
                  >
                    <span>Thứ {day}</span>
                    {count > 0 && (
                      <span className="inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#05369C]/12 px-1 text-[10px] font-bold text-[#05369C] dark:bg-[#25C5F9]/20 dark:text-[#7DD3FC]">
                        {count}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Body timeline */}
            <div
              className="relative grid grid-cols-[60px_repeat(6,1fr)]"
              style={{ height: `${totalHeight}px` }}
            >
              {/* Time axis */}
              <div className="relative border-r border-slate-200 bg-slate-50/70 dark:border-[#26334D] dark:bg-[#0F172A]/60">
                {hourMarks.map((mark) => {
                  const top = (mark.min - startMin) * pxPerMinute;
                  return (
                    <div
                      key={mark.min}
                      className="pointer-events-none absolute right-0 left-0 -translate-y-1/2 pr-1.5 text-right text-[10px] font-semibold tabular-nums text-slate-400 dark:text-slate-500"
                      style={{ top: `${top}px` }}
                    >
                      {mark.label}
                    </div>
                  );
                })}
              </div>

              {/* Background Lunch band across days */}
              <div
                className="pointer-events-none absolute right-0 left-[60px] z-0 flex items-center justify-center border-y border-dashed border-amber-200/80 bg-amber-50/50 text-[10px] font-semibold uppercase tracking-widest text-amber-600/70 dark:border-amber-500/25 dark:bg-amber-500/5 dark:text-amber-300/60"
                style={{ top: `${lunchTop}px`, height: `${lunchHeight}px` }}
              >
                Nghỉ trưa (12:00 – 12:30)
              </div>

              {/* Optional Evening band divider */}
              {hasEvening && (
                <div
                  className="pointer-events-none absolute right-0 left-[60px] z-0 border-t border-dashed border-indigo-300/70 dark:border-indigo-500/35"
                  style={{ top: `${eveningTop}px` }}
                >
                  <span className="ml-2 inline-block -translate-y-1/2 rounded bg-indigo-50 px-1.5 text-[9px] font-bold uppercase text-indigo-500 dark:bg-[#111827] dark:text-indigo-300">
                    Ca tối
                  </span>
                </div>
              )}

              {/* Day columns */}
              {DAYS.map((day) => {
                const positioned = layoutDaySessions(
                  sessionsByDay[day],
                  startMin,
                  pxPerMinute,
                  conflictKeys
                );

                return (
                  <div
                    key={day}
                    className="relative border-r border-slate-200/80 last:border-r-0 dark:border-[#26334D]/80"
                  >
                    {/* Hour guide lines */}
                    {hourMarks.map((mark) => {
                      const top = (mark.min - startMin) * pxPerMinute;
                      return (
                        <div
                          key={mark.min}
                          className="pointer-events-none absolute right-0 left-0 border-t border-slate-100 dark:border-[#1E293B]"
                          style={{ top: `${top}px` }}
                        />
                      );
                    })}

                    {/* Session cards */}
                    {positioned.map((pos) => {
                      const s = pos.session;
                      const style = displaySettings.colorByCourse
                        ? getCourseColorStyle(courseColorIndex[s.courseCode] ?? 0)
                        : getSessionTypeColorStyle(s.classType);
                      const isCompact = pos.heightPx < 68;
                      const isLab = s.classType.toUpperCase().includes('TN');
                      const widthPct = 100 / pos.colCount;
                      const leftPct = pos.colIndex * widthPct;

                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSelectedSession(s)}
                          style={{
                            top: `${pos.topPx + 1}px`,
                            height: `${Math.max(30, pos.heightPx - 2)}px`,
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${widthPct}% - 4px)`,
                          }}
                          title={`${s.courseCode} - ${s.courseName} | Lớp ${s.classCode} | ${formatMinutesToHHMM(
                            s.startMin
                          )}-${formatMinutesToHHMM(s.endMin)} | ${s.room || 'Chưa có phòng'}`}
                          className={`group absolute z-10 flex flex-col overflow-hidden rounded-lg border px-2 py-1 text-left shadow-xs transition hover:z-20 hover:shadow-md focus:z-20 focus:ring-2 focus:ring-[#25C5F9] focus:outline-none ${
                            style.blockLight
                          } ${style.blockDark} ${
                            pos.isConflicting
                              ? 'ring-2 ring-rose-500 border-rose-500 dark:border-rose-400 dark:ring-rose-400'
                              : ''
                          }`}
                        >
                          {/* Left accent bar */}
                          <span
                            className={`absolute top-0 bottom-0 left-0 w-1 ${
                              pos.isConflicting ? 'bg-rose-500' : style.accentBar
                            }`}
                          />

                          <div className="pl-1 space-y-0.5 min-w-0">
                            <div className="flex flex-wrap items-center justify-between gap-1">
                              <span
                                className={`truncate font-mono text-[10px] font-extrabold leading-tight ${style.codeText}`}
                              >
                                {displaySettings.showCourseCode ? s.courseCode : ''}
                                {displaySettings.showCourseCode && displaySettings.showClassCode
                                  ? ' · '
                                  : ''}
                                {displaySettings.showClassCode ? s.classCode : ''}
                              </span>

                              {displaySettings.showType && s.classType && (
                                <span
                                  className={`inline-flex shrink-0 items-center gap-0.5 rounded border px-1 py-0 text-[9px] font-bold leading-tight ${classTypeBadgeClass(
                                    s.classType
                                  )}`}
                                >
                                  {isLab && <FlaskConical className="h-2.5 w-2.5" />}
                                  {s.classType}
                                </span>
                              )}
                            </div>

                            {!isCompact && (
                              <p className="line-clamp-2 text-[10px] font-semibold leading-tight opacity-95">
                                {s.courseName}
                              </p>
                            )}

                            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0 text-[9.5px] font-medium opacity-85 leading-tight">
                              {displaySettings.showTime && (
                                <span className="tabular-nums">
                                  {formatMinutesToHHMM(s.startMin)}-{formatMinutesToHHMM(s.endMin)}
                                </span>
                              )}
                              {displaySettings.showRoom && s.room && (
                                <span className="font-bold">• {s.room}</span>
                              )}
                            </div>

                            {displaySettings.showWeeks && s.weeksRaw && !isCompact && (
                              <p className="truncate text-[9px] opacity-75">Tuần: {s.weeksRaw}</p>
                            )}

                            {displaySettings.showNote && s.note && !isCompact && (
                              <p className="truncate text-[9px] italic opacity-75">{s.note}</p>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Unscheduled / TBA classes (e.g. ĐA, TT, NULL day) */}
        {unscheduledSessions.length > 0 && (
          <div className="border-t border-slate-200 bg-slate-50/70 px-4 py-3 dark:border-[#26334D] dark:bg-[#0F172A]/60">
            <p className="mb-2 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              Lớp chưa có lịch cố định / Thời gian linh hoạt ({unscheduledSessions.length}):
            </p>
            <div className="flex flex-wrap gap-2">
              {unscheduledSessions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setSelectedSession(s)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-[#05369C]/40 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200"
                >
                  <span className="font-mono font-bold text-[#05369C] dark:text-[#25C5F9]">
                    {s.courseCode}
                  </span>
                  <span>({s.classCode})</span>
                  {s.classType && (
                    <span className="text-[10px] text-slate-400">· {s.classType}</span>
                  )}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Quick detail popover card when user clicks a session */}
      {selectedSession && (
        <div className="rounded-xl border border-[#25C5F9]/40 bg-white p-4 shadow-md dark:border-[#25C5F9]/40 dark:bg-[#172033]">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-mono text-xs font-extrabold text-[#05369C] dark:text-[#25C5F9]">
                  {selectedSession.courseCode}
                </span>
                <span className="text-sm font-bold text-slate-900 dark:text-white">
                  {selectedSession.courseName}
                </span>
                <span
                  className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[10px] font-bold ${classTypeBadgeClass(
                    selectedSession.classType
                  )}`}
                >
                  {selectedSession.classType || 'Lớp'}
                </span>
              </div>

              <div className="mt-2 grid gap-x-6 gap-y-1 text-xs text-slate-600 sm:grid-cols-2 md:grid-cols-3 dark:text-slate-300">
                <div>
                  Mã lớp:{' '}
                  <strong className="font-mono text-slate-900 dark:text-white">
                    {selectedSession.classCode}
                  </strong>
                  {selectedSession.companionCode &&
                    selectedSession.companionCode !== selectedSession.classCode && (
                      <span className="text-slate-400"> (kèm {selectedSession.companionCode})</span>
                    )}
                </div>
                <div className="flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>
                    {formatDayLabel(selectedSession.day)} ·{' '}
                    {formatMinutesToHHMM(selectedSession.startMin)}–
                    {formatMinutesToHHMM(selectedSession.endMin)}
                  </span>
                </div>
                <div className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  <span>{selectedSession.room || 'Chưa rõ phòng'}</span>
                </div>
                <div>Tuần học: {selectedSession.weeksRaw || '—'}</div>
                <div>
                  SLĐK:{' '}
                  <strong>
                    {selectedSession.enrolled}/{selectedSession.maxCapacity || '—'}
                  </strong>
                </div>
                <div>Trạng thái: {selectedSession.status || '—'}</div>
              </div>

              {selectedSession.note && (
                <p className="mt-2 rounded-lg bg-slate-50 px-2.5 py-1.5 text-[11px] text-slate-600 dark:bg-[#111827] dark:text-slate-300">
                  <strong>Ghi chú:</strong> {selectedSession.note}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={() => setSelectedSession(null)}
              aria-label="Đóng chi tiết ca học"
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#111827] dark:hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
