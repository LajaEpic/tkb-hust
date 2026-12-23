import { useEffect, useMemo, useState } from 'react';
import {
  CheckSquare,
  FlaskConical,
  Info,
  Search,
  Square,
  X,
} from 'lucide-react';
import type { Course, CourseAllowedClasses } from '../types/timetable';
import {
  classTypeBadgeClass,
  formatShortClassSessions,
  WARNING_BADGE_META,
} from './warningMeta';

interface ClassPickerModalProps {
  course: Course | null;
  allowed: CourseAllowedClasses | undefined;
  isResultsView: boolean;
  onClose: () => void;
  onApply: (courseCode: string, nextAllowed: CourseAllowedClasses) => void;
}

export function ClassPickerModal({
  course,
  allowed,
  isResultsView,
  onClose,
  onApply,
}: ClassPickerModalProps) {
  const [draftMain, setDraftMain] = useState<Set<string>>(new Set());
  const [draftTn, setDraftTn] = useState<Set<string>>(new Set());
  const [filterText, setFilterText] = useState('');

  useEffect(() => {
    if (!course) return;
    setDraftMain(
      new Set(allowed ? allowed.mainIds : course.mainOptions.map((m) => m.id))
    );
    setDraftTn(
      new Set(allowed ? allowed.tnCodes : course.tnClasses.map((t) => t.classCode))
    );
    setFilterText('');
  }, [course, allowed]);

  useEffect(() => {
    if (!course) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [course, onClose]);

  const query = filterText.trim().toLowerCase();

  const filteredGroups = useMemo(() => {
    if (!course) return [];
    if (!query) return course.ltGroups;
    return course.ltGroups
      .map((g) => {
        const ltMatch = g.ltClass
          ? g.ltClass.classCode.toLowerCase().includes(query) ||
            g.ltClass.note.toLowerCase().includes(query)
          : false;
        const children = ltMatch
          ? g.children
          : g.children.filter(
              (c) =>
                c.registrationCode.toLowerCase().includes(query) ||
                c.roomSummary.toLowerCase().includes(query) ||
                c.shortTime.toLowerCase().includes(query) ||
                c.primaryClass.note.toLowerCase().includes(query)
            );
        return { ...g, children };
      })
      .filter((g) => g.children.length > 0);
  }, [course, query]);

  const filteredTn = useMemo(() => {
    if (!course) return [];
    if (!query) return course.tnClasses;
    return course.tnClasses.filter(
      (t) =>
        t.classCode.toLowerCase().includes(query) ||
        t.note.toLowerCase().includes(query) ||
        t.sessions.some((s) => s.room.toLowerCase().includes(query))
    );
  }, [course, query]);

  if (!course) return null;

  const hasTnColumn = course.tnClasses.length > 0;

  const toggleMain = (id: string) => {
    setDraftMain((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleGroup = (childIds: string[]) => {
    setDraftMain((prev) => {
      const next = new Set(prev);
      const allOn = childIds.every((id) => next.has(id));
      if (allOn) {
        childIds.forEach((id) => next.delete(id));
      } else {
        childIds.forEach((id) => next.add(id));
      }
      return next;
    });
  };

  const toggleTn = (code: string) => {
    setDraftTn((prev) => {
      const next = new Set(prev);
      if (next.has(code)) next.delete(code);
      else next.add(code);
      return next;
    });
  };

  const handleSave = () => {
    onApply(course.courseCode, {
      mainIds: new Set(draftMain),
      tnCodes: new Set(draftTn),
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 backdrop-blur-xs sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Chọn lớp cho ${course.courseCode}`}
        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#26334D] dark:bg-[#111827]"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-[#26334D]">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-[#05369C] px-2.5 py-0.5 font-mono text-xs font-extrabold text-white dark:bg-[#25C5F9] dark:text-[#0B1120]">
                {course.courseCode}
              </span>
              <h2 className="text-base font-extrabold text-slate-900 sm:text-lg dark:text-white">
                {course.courseName}
              </h2>
              <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700 dark:bg-[#172033] dark:text-slate-200">
                {course.creditCount} TC
              </span>
              {course.needLab && (
                <span className="inline-flex items-center gap-1 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-700 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-300">
                  <FlaskConical className="h-3.5 w-3.5" />
                  Cần thí nghiệm (TN)
                </span>
              )}
            </div>
            {course.courseNameEn && (
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {course.courseNameEn}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng"
            className="rounded-xl p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#172033] dark:hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Info strip + quick filter */}
        <div className="flex flex-col gap-2.5 border-b border-slate-200 bg-slate-50/80 px-5 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-[#26334D] dark:bg-[#0F172A]/70">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={filterText}
              onChange={(e) => setFilterText(e.target.value)}
              placeholder="Lọc mã lớp, thứ, phòng, ghi chú..."
              className="w-full rounded-xl border border-slate-300 bg-white py-1.5 pr-3 pl-9 text-xs text-slate-900 focus:border-[#05369C] focus:outline-none dark:border-[#26334D] dark:bg-[#172033] dark:text-white dark:focus:border-[#25C5F9]"
            />
          </div>

          {isResultsView && (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#25C5F9]/40 bg-[#25C5F9]/10 px-2.5 py-1 text-[11px] font-medium text-[#0369A1] dark:text-[#7DD3FC]">
              <Info className="h-3.5 w-3.5 shrink-0" />
              <span>Áp dụng sẽ tự động đồng bộ lại danh sách TKB khả thi &amp; lớp đang khóa.</span>
            </div>
          )}
        </div>

        {course.needLab && !hasTnColumn && (
          <div className="mx-5 mt-3 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
            <Info className="h-4 w-4 shrink-0" />
            <span>
              Học phần này đánh dấu <strong>Cần_TN = TN</strong> trong Excel, nhưng file hiện tại
              không liệt kê lớp TN riêng. Bạn chỉ cần chọn lớp LT/BT bên dưới.
            </span>
          </div>
        )}

        {/* Body */}
        <div
          className={`grid flex-1 gap-4 overflow-hidden p-5 ${
            hasTnColumn ? 'md:grid-cols-2' : 'grid-cols-1'
          }`}
        >
          {/* LEFT: Main LT / BT options */}
          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-200 dark:border-[#26334D]">
            <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-[#26334D] dark:bg-[#172033]">
              <span className="text-xs font-extrabold text-slate-800 dark:text-white">
                Lớp LT / BT ({draftMain.size}/{course.mainOptions.length})
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setDraftMain(new Set(course.mainOptions.map((m) => m.id)))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-[#05369C] hover:bg-[#05369C]/5 dark:border-[#26334D] dark:bg-[#111827] dark:text-[#7DD3FC]"
                >
                  <CheckSquare className="h-3 w-3" />
                  Chọn hết
                </button>
                <button
                  type="button"
                  onClick={() => setDraftMain(new Set())}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-[#26334D] dark:bg-[#111827] dark:text-slate-300"
                >
                  <Square className="h-3 w-3" />
                  Bỏ hết
                </button>
              </div>
            </div>

            <div className="tkb-scroll flex-1 space-y-3 overflow-y-auto p-3">
              {filteredGroups.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                  Không có lớp phù hợp.
                </p>
              ) : (
                filteredGroups.map((group, gIdx) => {
                  const childIds = group.children.map((c) => c.id);
                  const selectedInGroup = childIds.filter((id) => draftMain.has(id)).length;
                  const allOn = childIds.length > 0 && selectedInGroup === childIds.length;
                  const someOn = selectedInGroup > 0 && !allOn;

                  return (
                    <div
                      key={group.ltClass?.classCode ?? `standalone-${gIdx}`}
                      className="rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 dark:border-[#26334D] dark:bg-[#0F172A]/60"
                    >
                      {group.ltClass && (
                        <label className="mb-2 flex cursor-pointer items-start gap-2 rounded-lg bg-white p-2 ring-1 ring-slate-200/80 dark:bg-[#172033] dark:ring-[#26334D]">
                          <input
                            type="checkbox"
                            checked={allOn}
                            ref={(el) => {
                              if (el) el.indeterminate = someOn;
                            }}
                            onChange={() => toggleGroup(childIds)}
                            className="mt-0.5 h-4 w-4 rounded accent-[#05369C] dark:accent-[#25C5F9]"
                          />
                          <div className="min-w-0 flex-1 text-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono font-extrabold text-[#05369C] dark:text-[#25C5F9]">
                                LT {group.ltClass.classCode}
                              </span>
                              <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#111827] dark:text-slate-300">
                                {selectedInGroup}/{childIds.length} lớp BT
                              </span>
                              {group.ltClass.warnings.map((w) => (
                                <span
                                  key={`${w.kind}-${w.label}`}
                                  className={`rounded-full border px-1.5 py-0 text-[10px] font-semibold ${
                                    WARNING_BADGE_META[w.kind].badgeClass
                                  }`}
                                >
                                  {w.label}
                                </span>
                              ))}
                            </div>
                            <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              {formatShortClassSessions(group.ltClass.sessions)} · SLĐK{' '}
                              {group.ltClass.enrolled}/{group.ltClass.maxCapacity || '—'}
                            </p>
                          </div>
                        </label>
                      )}

                      <div className={`space-y-1.5 ${group.ltClass ? 'pl-3' : ''}`}>
                        {group.children.map((opt) => {
                          const checked = draftMain.has(opt.id);
                          return (
                            <label
                              key={opt.id}
                              className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                                checked
                                  ? 'border-[#05369C]/45 bg-[#05369C]/[0.04] dark:border-[#25C5F9]/55 dark:bg-[#25C5F9]/10'
                                  : 'border-slate-200 bg-white hover:border-slate-300 dark:border-[#26334D] dark:bg-[#111827]'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleMain(opt.id)}
                                className="mt-0.5 h-4 w-4 rounded accent-[#05369C] dark:accent-[#25C5F9]"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-mono font-bold text-slate-900 dark:text-white">
                                    {opt.registrationCode}
                                  </span>
                                  <span
                                    className={`rounded border px-1.5 py-0 text-[10px] font-bold ${classTypeBadgeClass(
                                      opt.primaryClass.classType
                                    )}`}
                                  >
                                    {opt.kind === 'BT_WITH_LT'
                                      ? 'BT'
                                      : opt.primaryClass.classType || 'Lớp'}
                                  </span>
                                  {opt.warnings.map((w) => (
                                    <span
                                      key={`${w.kind}-${w.label}`}
                                      className={`rounded-full border px-1.5 py-0 text-[10px] font-semibold ${
                                        WARNING_BADGE_META[w.kind].badgeClass
                                      }`}
                                    >
                                      {w.label}
                                    </span>
                                  ))}
                                </div>
                                <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                                  {opt.shortTime}
                                  {opt.roomSummary ? ` · ${opt.roomSummary}` : ''} ·{' '}
                                  <span className="text-slate-500 dark:text-slate-400">
                                    SLĐK {opt.primaryClass.enrolled}/
                                    {opt.primaryClass.maxCapacity || '—'}
                                  </span>
                                </p>
                                {opt.primaryClass.note && (
                                  <p className="mt-0.5 truncate text-[10px] italic text-slate-500 dark:text-slate-400">
                                    {opt.primaryClass.note}
                                  </p>
                                )}
                              </div>
                            </label>
                          );
                        })}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* RIGHT: TN Lab classes column (only when course has TN rows) */}
          {hasTnColumn && (
            <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-teal-200 dark:border-teal-500/35">
              <div className="flex shrink-0 items-center justify-between gap-2 border-b border-teal-200 bg-teal-50/70 px-3.5 py-2.5 dark:border-teal-500/30 dark:bg-teal-950/30">
                <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-teal-800 dark:text-teal-200">
                  <FlaskConical className="h-3.5 w-3.5" />
                  Lớp TN ({draftTn.size}/{course.tnClasses.length})
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setDraftTn(new Set(course.tnClasses.map((t) => t.classCode)))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-1 text-[11px] font-semibold text-teal-700 hover:bg-teal-50 dark:border-teal-500/40 dark:bg-[#111827] dark:text-teal-300"
                  >
                    <CheckSquare className="h-3 w-3" />
                    Chọn hết
                  </button>
                  <button
                    type="button"
                    onClick={() => setDraftTn(new Set())}
                    className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-600 hover:bg-slate-100 dark:border-teal-500/40 dark:bg-[#111827] dark:text-slate-300"
                  >
                    <Square className="h-3 w-3" />
                    Bỏ hết
                  </button>
                </div>
              </div>

              <div className="tkb-scroll flex-1 space-y-2 overflow-y-auto p-3">
                {filteredTn.length === 0 ? (
                  <p className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
                    Không có lớp TN phù hợp.
                  </p>
                ) : (
                  filteredTn.map((tn) => {
                    const checked = draftTn.has(tn.classCode);
                    const rooms = Array.from(
                      new Set(tn.sessions.map((s) => s.room).filter(Boolean))
                    ).join(', ');
                    return (
                      <label
                        key={tn.classCode}
                        className={`flex cursor-pointer items-start gap-2 rounded-lg border px-2.5 py-2 text-xs transition ${
                          checked
                            ? 'border-teal-400 bg-teal-50/60 dark:border-teal-400/60 dark:bg-teal-500/15'
                            : 'border-slate-200 bg-white hover:border-teal-300 dark:border-[#26334D] dark:bg-[#111827]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleTn(tn.classCode)}
                          className="mt-0.5 h-4 w-4 rounded accent-teal-600 dark:accent-teal-400"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono font-bold text-teal-800 dark:text-teal-200">
                              {tn.classCode}
                            </span>
                            {tn.warnings.map((w) => (
                              <span
                                key={`${w.kind}-${w.label}`}
                                className={`rounded-full border px-1.5 py-0 text-[10px] font-semibold ${
                                  WARNING_BADGE_META[w.kind].badgeClass
                                }`}
                              >
                                {w.label}
                              </span>
                            ))}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-300">
                            {formatShortClassSessions(tn.sessions)}
                            {rooms ? ` · ${rooms}` : ''} · SLĐK {tn.enrolled}/
                            {tn.maxCapacity || '—'}
                          </p>
                          {tn.note && (
                            <p className="mt-0.5 truncate text-[10px] italic text-slate-500 dark:text-slate-400">
                              {tn.note}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3.5 dark:border-[#26334D] dark:bg-[#0F172A]">
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Đã chọn <strong className="text-slate-800 dark:text-white">{draftMain.size}</strong> lớp
            chính
            {hasTnColumn && (
              <>
                {' '}
                · <strong className="text-teal-700 dark:text-teal-300">{draftTn.size}</strong> lớp
                TN
              </>
            )}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1E2B45]"
            >
              Đóng
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl bg-[#05369C] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#042B8A] dark:bg-[#25C5F9] dark:text-[#0B1120] dark:hover:bg-[#35B8F0]"
            >
              Áp dụng
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
