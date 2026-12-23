import { useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  BookOpen,
  CalendarOff,
  Check,
  Clock,
  FileSpreadsheet,
  FlaskConical,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import type { TimetableAppState } from '../hooks/useTimetableApp';
import type { DayNumber, OffSessionKey, SessionShift } from '../types/timetable';
import { ClassCodeInputCard } from './ClassCodeInputCard';
import { getCourseColorStyle, WARNING_BADGE_META } from './warningMeta';

interface SetupViewProps {
  app: TimetableAppState;
}

const DAYS: DayNumber[] = [2, 3, 4, 5, 6, 7];
const SHIFTS: SessionShift[] = ['Sáng', 'Chiều'];

export function SetupView({ app }: SetupViewProps) {
  const {
    workbook,
    workbookLoading,
    workbookError,
    reloadDefaultWorkbook,
    uploadWorkbook,
    selectedCourseCodes,
    selectedCourses,
    totalCredits,
    searchQuery,
    setSearchQuery,
    searchResults,
    addCourse,
    removeCourse,
    clearCourses,
    allowedByCourse,
    openClassPicker,
    offSessions,
    toggleOffSession,
    toggleOffDay,
    clearOffSessions,
    scheduling,
    runSchedule,
    resetAndSchedule,
    hasPreviousSchedule,
    lockedCount,
    diagnostics,
    totalResults,
    setView,
    classCodeInput,
    setClassCodeInput,
    classCodeImportResult,
    clearClassCodeImportResult,
    applyClassCodes,
  } = app;

  const [isDragging, setIsDragging] = useState(false);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void uploadWorkbook(file);
    }
    e.target.value = '';
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file && (file.name.endsWith('.xlsx') || file.name.endsWith('.xls'))) {
      void uploadWorkbook(file);
    }
  };

  const selectedSet = new Set(selectedCourseCodes);
  const isSatFullOff = offSessions.has('7-Sáng') && offSessions.has('7-Chiều');

  return (
    <div className="mx-auto max-w-[1280px] space-y-6 px-4 py-6 sm:px-6">
      {/* Hero / Semester & Upload card */}
      <section
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={`relative overflow-hidden rounded-2xl border bg-white p-5 shadow-xs transition sm:p-6 dark:bg-[#111827] ${
          isDragging
            ? 'border-[#25C5F9] ring-2 ring-[#25C5F9]/40'
            : 'border-slate-200 dark:border-[#26334D]'
        }`}
      >
        <div className="pointer-events-none absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[#25C5F9]/10 blur-3xl dark:bg-[#25C5F9]/12" />
        <div className="pointer-events-none absolute -bottom-24 -left-24 h-56 w-56 rounded-full bg-[#05369C]/10 blur-3xl dark:bg-[#05369C]/25" />

        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#05369C]/20 bg-[#05369C]/8 px-3 py-1 text-xs font-semibold text-[#05369C] dark:border-[#25C5F9]/35 dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]">
                <FileSpreadsheet className="h-3.5 w-3.5" />
                {workbook?.fileName || 'Đang tải TKB.xlsx...'}
              </span>
              {workbook?.semesterCode && (
                <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700 dark:bg-[#172033] dark:text-slate-200">
                  Học kỳ {workbook.semesterCode}
                </span>
              )}
            </div>

            <h1 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
              {workbookLoading
                ? 'Đang đọc dữ liệu thời khóa biểu...'
                : workbook?.semesterTitle || 'Xếp Thời Khóa Biểu Tự Động'}
            </h1>

            {workbook && !workbookLoading && (
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 sm:text-sm dark:text-slate-300">
                <span>
                  <strong className="font-bold text-[#05369C] dark:text-[#25C5F9]">
                    {workbook.courseCount.toLocaleString('vi-VN')}
                  </strong>{' '}
                  học phần
                </span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>
                  <strong className="font-bold text-[#05369C] dark:text-[#25C5F9]">
                    {workbook.classCount.toLocaleString('vi-VN')}
                  </strong>{' '}
                  lớp học
                </span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>
                  <strong className="font-bold text-slate-800 dark:text-slate-100">
                    {workbook.rowCount.toLocaleString('vi-VN')}
                  </strong>{' '}
                  dòng dữ liệu
                </span>
              </div>
            )}

            {workbookError && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-200">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{workbookError}</span>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx,.xls"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              disabled={workbookLoading}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 rounded-xl border border-dashed border-[#05369C]/40 bg-[#05369C]/5 px-4 py-2.5 text-xs font-semibold text-[#05369C] transition hover:border-[#05369C] hover:bg-[#05369C]/10 disabled:opacity-50 sm:text-sm dark:border-[#25C5F9]/45 dark:bg-[#25C5F9]/10 dark:text-[#7DD3FC] dark:hover:bg-[#25C5F9]/20"
            >
              {workbookLoading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Upload className="h-4 w-4" />
              )}
              <span>Tải lên / Kéo thả file .xlsx</span>
            </button>

            <button
              type="button"
              disabled={workbookLoading}
              onClick={() => void reloadDefaultWorkbook()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-50 disabled:opacity-50 sm:text-sm dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1E2B45]"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Dùng TKB mặc định</span>
            </button>

            {totalResults > 0 && (
              <button
                type="button"
                onClick={() => setView('results')}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#25C5F9]/40 bg-[#25C5F9]/12 px-3.5 py-2.5 text-xs font-semibold text-[#0369A1] transition hover:bg-[#25C5F9]/20 sm:text-sm dark:text-[#7DD3FC]"
              >
                <span>Xem {totalResults.toLocaleString('vi-VN')} kết quả</span>
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Main 2-column setup area */}
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        {/* LEFT: Search & Selected Courses */}
        <section className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#05369C] text-xs font-bold text-white dark:bg-[#25C5F9] dark:text-[#0B1120]">
                  1
                </span>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">
                  Chọn học phần cần xếp
                </h2>
              </div>

              {selectedCourses.length > 0 && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-full bg-[#05369C]/10 px-2.5 py-1 font-semibold text-[#05369C] dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]">
                    {selectedCourses.length} môn · {totalCredits} TC
                  </span>
                  <button
                    type="button"
                    onClick={clearCourses}
                    className="inline-flex items-center gap-1 rounded-lg px-2 py-1 font-medium text-rose-600 transition hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-500/15"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Xóa tất cả</span>
                  </button>
                </div>
              )}
            </div>

            {/* Search input + autocomplete dropdown */}
            <div ref={searchContainerRef} className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                disabled={workbookLoading || !workbook}
                onFocus={() => setDropdownOpen(true)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setDropdownOpen(true);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Escape') {
                    setDropdownOpen(false);
                  } else if (e.key === 'Enter' && searchResults.length > 0) {
                    const firstNew = searchResults.find((c) => !selectedSet.has(c.courseCode));
                    if (firstNew) {
                      addCourse(firstNew.courseCode);
                      setDropdownOpen(false);
                    }
                  }
                }}
                placeholder="Tìm theo mã HP (vd: PH1110, AC2030, IT3011) hoặc tên học phần..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2.5 pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#05369C] focus:bg-white focus:ring-2 focus:ring-[#05369C]/20 focus:outline-none dark:border-[#26334D] dark:bg-[#172033] dark:text-white dark:placeholder:text-slate-500 dark:focus:border-[#25C5F9] dark:focus:ring-[#25C5F9]/25"
              />

              {dropdownOpen && workbook && (
                <div className="tkb-scroll absolute right-0 left-0 z-30 mt-2 max-h-80 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-[#26334D] dark:bg-[#172033]">
                  {searchResults.length === 0 ? (
                    <div className="px-4 py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                      Không tìm thấy học phần khớp với &ldquo;{searchQuery}&rdquo;
                    </div>
                  ) : (
                    searchResults.map((course) => {
                      const alreadySelected = selectedSet.has(course.courseCode);
                      return (
                        <button
                          key={course.courseCode}
                          type="button"
                          onClick={() => {
                            if (alreadySelected) {
                              removeCourse(course.courseCode);
                            } else {
                              addCourse(course.courseCode);
                            }
                            setDropdownOpen(false);
                          }}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-left transition ${
                            alreadySelected
                              ? 'bg-[#05369C]/6 dark:bg-[#25C5F9]/10'
                              : 'hover:bg-slate-100 dark:hover:bg-[#1F2C45]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-mono text-xs font-bold text-[#05369C] dark:text-[#25C5F9]">
                                {course.courseCode}
                              </span>
                              <span className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                                {course.courseName}
                              </span>
                              {course.needLab && (
                                <span className="inline-flex items-center gap-0.5 rounded-full border border-teal-200 bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold text-teal-700 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-300">
                                  <FlaskConical className="h-2.5 w-2.5" />
                                  TN
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span>{course.creditCount} TC</span>
                              <span>•</span>
                              <span>{course.totalClassCount} lớp</span>
                              {course.faculties[0] && (
                                <>
                                  <span>•</span>
                                  <span className="truncate max-w-[260px]">{course.faculties[0]}</span>
                                </>
                              )}
                            </div>
                          </div>

                          <span
                            className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                              alreadySelected
                                ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                                : 'bg-[#05369C]/10 text-[#05369C] dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]'
                            }`}
                          >
                            {alreadySelected ? (
                              <>
                                <Check className="h-3.5 w-3.5" />
                                <span>Đã thêm</span>
                              </>
                            ) : (
                              <>
                                <Plus className="h-3.5 w-3.5" />
                                <span>Thêm</span>
                              </>
                            )}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>
              )}
            </div>

            {/* Selected course cards */}
            <div className="mt-4 space-y-2.5">
              {selectedCourses.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 py-10 text-center dark:border-[#26334D] dark:bg-[#0B1120]/50">
                  <BookOpen className="mb-2.5 h-8 w-8 text-slate-300 dark:text-slate-600" />
                  <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
                    Chưa có học phần nào được chọn
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Nhập mã học phần (ví dụ <span className="font-mono font-semibold">AC2030</span>,{' '}
                    <span className="font-mono font-semibold">AC2060</span>,{' '}
                    <span className="font-mono font-semibold">PH1110</span>) vào ô tìm kiếm phía trên.
                  </p>
                </div>
              ) : (
                selectedCourses.map((course, idx) => {
                  const color = getCourseColorStyle(idx);
                  const allowed = allowedByCourse[course.courseCode];
                  const selectedMainCount = allowed ? allowed.mainIds.size : course.mainOptions.length;
                  const totalMainCount = course.mainOptions.length;
                  const hasTnClasses = course.tnClasses.length > 0;
                  const selectedTnCount = allowed ? allowed.tnCodes.size : course.tnClasses.length;
                  const zeroSelected = selectedMainCount === 0 || (hasTnClasses && selectedTnCount === 0);

                  return (
                    <div
                      key={course.courseCode}
                      className={`flex flex-col justify-between gap-3 rounded-xl border bg-slate-50/60 p-3.5 transition sm:flex-row sm:items-center dark:bg-[#172033]/70 ${
                        zeroSelected
                          ? 'border-rose-300 bg-rose-50/50 dark:border-rose-500/50 dark:bg-rose-500/10'
                          : 'border-slate-200 hover:border-[#05369C]/35 dark:border-[#26334D] dark:hover:border-[#25C5F9]/40'
                      }`}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span className={`mt-1.5 h-3 w-3 shrink-0 rounded-full ${color.dot}`} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-mono text-xs font-extrabold text-[#05369C] dark:text-[#25C5F9]">
                              {course.courseCode}
                            </span>
                            <span className="truncate text-sm font-bold text-slate-900 dark:text-white">
                              {course.courseName}
                            </span>
                            <span className="rounded-md bg-slate-200/80 px-1.5 py-0.5 text-[11px] font-semibold text-slate-700 dark:bg-slate-700/70 dark:text-slate-200">
                              {course.creditCount} TC
                            </span>
                            {course.needLab && (
                              <span className="inline-flex items-center gap-0.5 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-300">
                                <FlaskConical className="h-3 w-3" />
                                {hasTnClasses ? `Cần TN (${selectedTnCount}/${course.tnClasses.length})` : 'Cần TN'}
                              </span>
                            )}
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                            <span
                              className={
                                selectedMainCount === 0
                                  ? 'font-semibold text-rose-600 dark:text-rose-400'
                                  : ''
                              }
                            >
                              Lớp chính:{' '}
                              <strong className="text-slate-800 dark:text-slate-100">
                                {selectedMainCount}/{totalMainCount}
                              </strong>
                            </span>
                            {course.warningsSummary
                              .filter((w) => w !== 'foreign')
                              .slice(0, 4)
                              .map((kind) => {
                                const meta = WARNING_BADGE_META[kind];
                                return (
                                  <span
                                    key={kind}
                                    className={`inline-flex items-center rounded-full border px-1.5 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                                  >
                                    {meta.label}
                                  </span>
                                );
                              })}
                          </div>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openClassPicker(course.courseCode)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#05369C]/25 bg-white px-3 py-1.5 text-xs font-semibold text-[#05369C] shadow-xs transition hover:border-[#05369C] hover:bg-[#05369C]/5 dark:border-[#25C5F9]/35 dark:bg-[#111827] dark:text-[#7DD3FC] dark:hover:bg-[#25C5F9]/15"
                        >
                          <SlidersHorizontal className="h-3.5 w-3.5" />
                          <span>Chọn lớp</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => removeCourse(course.courseCode)}
                          aria-label={`Xóa học phần ${course.courseCode}`}
                          title="Xóa học phần"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 dark:hover:border-rose-500/30 dark:hover:bg-rose-500/15 dark:hover:text-rose-400"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick jump straight to TKB via class codes */}
          <ClassCodeInputCard
            variant="setup"
            value={classCodeInput}
            onChange={setClassCodeInput}
            onApply={(mode) => applyClassCodes(classCodeInput, mode)}
            result={classCodeImportResult}
            onDismissResult={clearClassCodeImportResult}
            hasPreviousSchedule={hasPreviousSchedule}
            disabled={workbookLoading || !workbook}
          />

          {/* Conflict diagnostics panel */}
          {diagnostics.length > 0 && (
            <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 dark:border-rose-500/40 dark:bg-rose-950/30">
              <div className="mb-2.5 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-600 dark:text-rose-400" />
                <h3 className="text-sm font-bold text-rose-900 dark:text-rose-200">
                  Không tìm thấy thời khóa biểu phù hợp
                </h3>
              </div>
              <div className="space-y-2">
                {diagnostics.map((diag, i) => {
                  const Icon =
                    diag.severity === 'error'
                      ? AlertCircle
                      : diag.severity === 'warning'
                      ? AlertTriangle
                      : Info;
                  return (
                    <div
                      key={`${diag.title}-${i}`}
                      className="flex items-start gap-2.5 rounded-xl border border-rose-200/80 bg-white/90 p-3 text-xs dark:border-rose-500/30 dark:bg-[#111827]/90"
                    >
                      <Icon
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          diag.severity === 'error'
                            ? 'text-rose-600 dark:text-rose-400'
                            : diag.severity === 'warning'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-sky-600 dark:text-sky-400'
                        }`}
                      />
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 dark:text-white">{diag.title}</p>
                        <p className="mt-0.5 text-slate-600 dark:text-slate-300">{diag.detail}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {/* RIGHT: Off-session grid + Primary CTA */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#05369C] text-xs font-bold text-white dark:bg-[#25C5F9] dark:text-[#0B1120]">
                  2
                </span>
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    Buổi muốn nghỉ
                  </h2>
                </div>
              </div>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {offSessions.size} buổi
              </span>
            </div>

            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">
              Nhấn vào các buổi bên dưới để tránh xếp lớp vào khung giờ đó.
            </p>

            {/* Quick presets */}
            <div className="mb-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => toggleOffDay(7)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                  isSatFullOff
                    ? 'border-[#05369C] bg-[#05369C] text-white dark:border-[#25C5F9] dark:bg-[#25C5F9] dark:text-[#0B1120]'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#05369C]/40 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200'
                }`}
              >
                <CalendarOff className="h-3.5 w-3.5" />
                <span>Nghỉ T7</span>
              </button>
              <button
                type="button"
                disabled={offSessions.size === 0}
                onClick={clearOffSessions}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 disabled:opacity-40 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-300 dark:hover:bg-[#1E2B45]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Xóa chọn</span>
              </button>
            </div>

            {/* Interactive T2-T7 × Sáng/Chiều Grid */}
            <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-[#26334D]">
              <div className="grid grid-cols-[62px_repeat(6,1fr)] bg-slate-100 text-center text-[11px] font-bold text-slate-600 dark:bg-[#172033] dark:text-slate-300">
                <div className="py-2">Buổi</div>
                {DAYS.map((day) => {
                  const dayOff =
                    offSessions.has(`${day}-Sáng`) && offSessions.has(`${day}-Chiều`);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleOffDay(day)}
                      title={`Chọn/bỏ nghỉ cả Thứ ${day}`}
                      className={`py-2 transition hover:bg-[#05369C]/10 dark:hover:bg-[#25C5F9]/15 ${
                        dayOff ? 'text-rose-600 dark:text-rose-400' : ''
                      }`}
                    >
                      T{day}
                    </button>
                  );
                })}
              </div>

              {SHIFTS.map((shift) => (
                <div
                  key={shift}
                  className="grid grid-cols-[62px_repeat(6,1fr)] border-t border-slate-200 dark:border-[#26334D]"
                >
                  <div className="flex items-center justify-center bg-slate-50 px-1 py-2.5 text-[11px] font-semibold text-slate-600 dark:bg-[#111827] dark:text-slate-300">
                    {shift}
                  </div>
                  {DAYS.map((day) => {
                    const key: OffSessionKey = `${day}-${shift}`;
                    const blocked = offSessions.has(key);
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => toggleOffSession(key)}
                        aria-pressed={blocked}
                        title={`${shift} Thứ ${day}: ${blocked ? 'Đang tránh' : 'Có thể học'}`}
                        className={`flex h-11 items-center justify-center border-l border-slate-200 text-xs font-bold transition dark:border-[#26334D] ${
                          blocked
                            ? 'bg-rose-500/15 text-rose-600 hover:bg-rose-500/25 dark:bg-rose-500/25 dark:text-rose-300'
                            : 'bg-white text-slate-300 hover:bg-[#05369C]/8 hover:text-[#05369C] dark:bg-[#0F172A] dark:text-slate-600 dark:hover:bg-[#25C5F9]/15 dark:hover:text-[#25C5F9]'
                        }`}
                      >
                        {blocked ? <CalendarOff className="h-4 w-4" /> : '·'}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
              <Clock className="h-3.5 w-3.5 shrink-0" />
              <span>Buổi sáng: 06:45–12:00 · Buổi chiều: 12:30–17:45</span>
            </div>
          </div>

          {/* Primary CTA Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
            <button
              type="button"
              disabled={scheduling || workbookLoading || selectedCourses.length === 0}
              onClick={() => runSchedule()}
              className="btn-brand-primary flex w-full items-center justify-center gap-2 rounded-xl px-5 py-3.5 text-sm font-extrabold text-white shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {scheduling ? (
                <>
                  <Loader2 className="h-5 w-5 animate-spin" />
                  <span>Đang xếp lịch...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-5 w-5" />
                  <span>
                    {hasPreviousSchedule ? 'Cập nhật & Xếp lại TKB' : 'Xếp thời khóa biểu'}
                  </span>
                </>
              )}
            </button>
            {hasPreviousSchedule && selectedCourses.length > 0 && (
              <button
                type="button"
                disabled={scheduling || workbookLoading}
                onClick={() => resetAndSchedule()}
                className="mt-2.5 flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:border-slate-300 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-300 dark:hover:bg-[#1E2B45] dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Xếp mới từ đầu (bỏ khóa)</span>
              </button>
            )}
            <p className="mt-2.5 text-center text-[11px] text-slate-500 dark:text-slate-400">
              {selectedCourses.length === 0
                ? 'Hãy thêm ít nhất 1 học phần để bắt đầu'
                : hasPreviousSchedule
                ? `Giữ nguyên ${lockedCount > 0 ? `${lockedCount} lớp đang khóa & ` : ''}bố cục TKB trước đó, chỉ cập nhật thay đổi.`
                : `Sẵn sàng xếp ${selectedCourses.length} học phần (${totalCredits} tín chỉ)`}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
