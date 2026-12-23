import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  Code2,
  Copy,
  Download,
  ListChecks,
  Loader2,
  RotateCcw,
  Sliders,
} from 'lucide-react';
import type { TimetableAppState } from '../hooks/useTimetableApp';
import type { DisplaySettings, SortCriteria } from '../types/timetable';
import {
  copyToClipboard,
  exportElementToPng,
  formatClassCodeList,
} from '../utils/exportUtils';
import { ClassCodeInputCard } from './ClassCodeInputCard';
import { RightClassPanel } from './RightClassPanel';
import { TimetableGrid } from './TimetableGrid';

interface ResultsViewProps {
  app: TimetableAppState;
}

const SORT_OPTIONS: { value: SortCriteria; label: string }[] = [
  { value: 'offSessions', label: 'Nhiều buổi nghỉ nhất' },
  { value: 'gapMinutes', label: 'Ít thời gian trống giữa giờ' },
  { value: 'morning', label: 'Ưu tiên học buổi sáng' },
  { value: 'afternoon', label: 'Ưu tiên học buổi chiều' },
  { value: 'earlyEnd', label: 'Tan học sớm nhất' },
  { value: 'lateStart', label: 'Bắt đầu học muộn nhất' },
];

const DISPLAY_TOGGLES: { key: keyof Omit<DisplaySettings, 'scale'>; label: string }[] = [
  { key: 'showCourseCode', label: 'Mã HP' },
  { key: 'showClassCode', label: 'Mã lớp' },
  { key: 'showType', label: 'Loại lớp (LT/BT/TN)' },
  { key: 'showTime', label: 'Giờ học' },
  { key: 'showRoom', label: 'Phòng học' },
  { key: 'showWeeks', label: 'Tuần học' },
  { key: 'showNote', label: 'Ghi chú' },
  { key: 'colorByCourse', label: 'Tô màu theo môn' },
];

export function ResultsView({ app }: ResultsViewProps) {
  const {
    workbook,
    selectedCourseCodes,
    totalCredits,
    activeSchedule,
    searchSpaceFormatted,
    truncated,
    sortCriteria,
    setSortCriteria,
    applySort,
    currentIndex,
    totalResults,
    goPrev,
    goNext,
    goFirst,
    goToPage,
    setView,
    displaySettings,
    updateDisplaySettings,
    resetDisplaySettings,
    setShowClassDetails,
    setShowAutoRegModal,
    isCurrentOverridden,
    classCodeInput,
    setClassCodeInput,
    classCodeImportResult,
    clearClassCodeImportResult,
    applyClassCodes,
    hasPreviousSchedule,
  } = app;

  const exportRef = useRef<HTMLDivElement | null>(null);
  const settingsRef = useRef<HTMLDivElement | null>(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [jumpValue, setJumpValue] = useState(String(currentIndex + 1));

  useEffect(() => {
    setJumpValue(String(currentIndex + 1));
  }, [currentIndex]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (settingsRef.current && !settingsRef.current.contains(e.target as Node)) {
        setSettingsOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!activeSchedule) {
    return (
      <div className="mx-auto max-w-[900px] px-4 py-16 text-center">
        <p className="text-sm font-semibold text-slate-600 dark:text-slate-300">
          Chưa có kết quả thời khóa biểu nào.
        </p>
        <button
          type="button"
          onClick={() => setView('setup')}
          className="mt-4 inline-flex items-center gap-2 rounded-xl bg-[#05369C] px-4 py-2 text-sm font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại chọn môn</span>
        </button>
      </div>
    );
  }

  const handleCopyCodes = async () => {
    const codes = formatClassCodeList(activeSchedule);
    const ok = await copyToClipboard(codes.join('\n'));
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    }
  };

  const handleExportPng = async () => {
    if (!exportRef.current || exporting) return;
    setExporting(true);
    try {
      const sem = workbook?.semesterCode || 'HUST';
      await exportElementToPng(exportRef.current, `TKB_${sem}_PA${currentIndex + 1}.png`);
    } catch {
      // ignore export error
    } finally {
      setExporting(false);
    }
  };

  const handleJumpSubmit = () => {
    const num = Number.parseInt(jumpValue, 10);
    if (Number.isFinite(num) && num >= 1) {
      goToPage(num);
    } else {
      setJumpValue(String(currentIndex + 1));
    }
  };

  return (
    <div className="mx-auto max-w-[1600px] space-y-4 px-4 py-4 sm:px-6 sm:py-5">
      {/* Summary Bar */}
      <section className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between dark:border-[#26334D] dark:bg-[#111827]">
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setView('setup')}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-bold text-slate-700 transition hover:border-[#05369C]/40 hover:text-[#05369C] dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay lại chọn môn</span>
          </button>

          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm">
            <span className="font-bold text-slate-900 dark:text-white">
              Tìm thấy{' '}
              <span className="text-[#05369C] dark:text-[#25C5F9]">
                {totalResults.toLocaleString('vi-VN')}
              </span>{' '}
              phương án khả thi
            </span>
            <span className="text-slate-300 dark:text-slate-600">•</span>
            <span className="text-slate-500 dark:text-slate-400">
              Không gian tìm kiếm: <strong className="text-slate-700 dark:text-slate-200">{searchSpaceFormatted}</strong>
            </span>
            {truncated && (
              <span className="rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-700 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                Đã giới hạn kết quả
              </span>
            )}
            {isCurrentOverridden && (
              <span className="rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-[11px] font-semibold text-sky-700 dark:border-sky-500/40 dark:bg-sky-500/15 dark:text-sky-300">
                Đang chỉnh tay
              </span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 dark:bg-[#172033] dark:text-slate-200">
            {totalCredits} tín chỉ
          </span>
          <span className="rounded-lg bg-slate-100 px-2.5 py-1 font-semibold text-slate-700 dark:bg-[#172033] dark:text-slate-200">
            Sáng: {activeSchedule.stats.morningSessions} · Chiều:{' '}
            {activeSchedule.stats.afternoonSessions}
          </span>
        </div>
      </section>

      {/* Action Toolbar */}
      <section className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
        {/* Sort Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Tiêu chí sắp xếp"
            value={sortCriteria}
            onChange={(e) => setSortCriteria(e.target.value as SortCriteria)}
            className="rounded-xl border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 focus:border-[#05369C] focus:outline-none dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-100 dark:focus:border-[#25C5F9]"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => applySort(sortCriteria)}
            className="rounded-xl bg-[#05369C] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#042B8A] dark:bg-[#25C5F9] dark:text-[#0B1120] dark:hover:bg-[#35B8F0]"
          >
            Áp dụng sắp xếp
          </button>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleCopyCodes()}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              copied
                ? 'border-emerald-300 bg-emerald-50 text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300'
                : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#05369C]/40 hover:text-[#05369C] dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]'
            }`}
          >
            {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? 'Đã copy mã lớp' : 'Copy mã lớp'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowAutoRegModal(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#05369C]/40 hover:text-[#05369C] dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]"
          >
            <Code2 className="h-3.5 w-3.5" />
            <span>Code ĐK tự động</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportPng()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#05369C]/40 hover:text-[#05369C] disabled:opacity-50 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]"
          >
            {exporting ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>Tải ảnh TKB</span>
          </button>

          <button
            type="button"
            onClick={() => setShowClassDetails(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-[#05369C]/40 hover:text-[#05369C] dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]"
          >
            <ListChecks className="h-3.5 w-3.5" />
            <span>Chi tiết các lớp</span>
          </button>

          {/* Display Settings Popover */}
          <div ref={settingsRef} className="relative">
            <button
              type="button"
              onClick={() => setSettingsOpen((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                settingsOpen
                  ? 'border-[#05369C] bg-[#05369C]/10 text-[#05369C] dark:border-[#25C5F9] dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-[#05369C]/40 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200'
              }`}
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>Hiển thị</span>
            </button>

            {settingsOpen && (
              <div className="absolute right-0 z-30 mt-2 w-64 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-[#26334D] dark:bg-[#172033]">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">
                    Tùy chỉnh hiển thị
                  </span>
                  <button
                    type="button"
                    onClick={resetDisplaySettings}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 hover:text-[#05369C] dark:text-slate-400 dark:hover:text-[#25C5F9]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Mặc định
                  </button>
                </div>

                <div className="space-y-2">
                  {DISPLAY_TOGGLES.map((item) => (
                    <label
                      key={item.key}
                      className="flex cursor-pointer items-center justify-between gap-2 text-xs text-slate-700 dark:text-slate-200"
                    >
                      <span>{item.label}</span>
                      <input
                        type="checkbox"
                        checked={displaySettings[item.key]}
                        onChange={(e) =>
                          updateDisplaySettings({ [item.key]: e.target.checked })
                        }
                        className="h-4 w-4 rounded border-slate-300 text-[#05369C] accent-[#05369C] dark:accent-[#25C5F9]"
                      />
                    </label>
                  ))}
                </div>

                <div className="mt-4 border-t border-slate-200 pt-3 dark:border-[#26334D]">
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Tỉ lệ chiều cao
                    </span>
                    <span className="font-mono font-bold text-[#05369C] dark:text-[#25C5F9]">
                      {Math.round(displaySettings.scale * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.75}
                    max={1.35}
                    step={0.05}
                    value={displaySettings.scale}
                    onChange={(e) =>
                      updateDisplaySettings({ scale: Number.parseFloat(e.target.value) })
                    }
                    className="w-full accent-[#05369C] dark:accent-[#25C5F9]"
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Direct Class-Code Input Area (always visible on TKB page) */}
      <ClassCodeInputCard
        variant="results"
        value={classCodeInput}
        onChange={setClassCodeInput}
        onApply={(mode) => applyClassCodes(classCodeInput, mode)}
        result={classCodeImportResult}
        onDismissResult={clearClassCodeImportResult}
        hasPreviousSchedule={hasPreviousSchedule}
      />

      {/* Main 2-column Signature Layout */}
      <div className="grid items-start gap-5 lg:grid-cols-[1fr_345px] xl:grid-cols-[1fr_375px]">
        {/* LEFT: Timetable Grid + Pagination */}
        <div className="min-w-0 space-y-3">
          <TimetableGrid
            schedule={activeSchedule}
            courseOrder={selectedCourseCodes}
            semesterTitle={workbook?.semesterTitle || 'Thời khóa biểu'}
            totalCredits={totalCredits}
            displaySettings={displaySettings}
            exportRef={exportRef}
          />

          {/* Pagination Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIndex <= 0 && !isCurrentOverridden}
                onClick={goFirst}
                title="Quay về trang 1"
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1E2B45]"
              >
                <ChevronsLeft className="h-4 w-4" />
                <span className="hidden sm:inline">Trang 1</span>
              </button>
              <button
                type="button"
                disabled={currentIndex <= 0}
                onClick={goPrev}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1E2B45]"
              >
                <ChevronLeft className="h-4 w-4" />
                <span>Trước</span>
              </button>
            </div>

            <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
              <span>Trang</span>
              <input
                type="number"
                min={1}
                max={Math.max(1, totalResults)}
                value={jumpValue}
                onChange={(e) => setJumpValue(e.target.value)}
                onBlur={handleJumpSubmit}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleJumpSubmit();
                }}
                aria-label="Đi tới trang số"
                className="w-16 rounded-lg border border-slate-300 bg-slate-50 px-2 py-1 text-center font-mono font-bold text-slate-900 focus:border-[#05369C] focus:outline-none dark:border-[#26334D] dark:bg-[#172033] dark:text-white dark:focus:border-[#25C5F9]"
              />
              <span>/ {totalResults.toLocaleString('vi-VN')}</span>
            </div>

            <button
              type="button"
              disabled={currentIndex >= totalResults - 1}
              onClick={goNext}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-100 disabled:opacity-40 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:bg-[#1E2B45]"
            >
              <span>Sau</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* RIGHT: Sticky Signature Adjustment & Lock Column */}
        <RightClassPanel app={app} />
      </div>
    </div>
  );
}
