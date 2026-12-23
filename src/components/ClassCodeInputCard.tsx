import type { KeyboardEvent } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Hash,
  Info,
  Lock,
  Plus,
  Replace,
  X,
} from 'lucide-react';
import type { ClassCodeImportResult } from '../types/timetable';

interface ClassCodeInputCardProps {
  variant: 'results' | 'setup';
  value: string;
  onChange: (value: string) => void;
  onApply: (mode: 'merge' | 'replace') => void;
  result: ClassCodeImportResult | null;
  onDismissResult: () => void;
  hasPreviousSchedule: boolean;
  disabled?: boolean;
}

export function ClassCodeInputCard({
  variant,
  value,
  onChange,
  onApply,
  result,
  onDismissResult,
  hasPreviousSchedule,
  disabled = false,
}: ClassCodeInputCardProps) {
  const isResults = variant === 'results';
  const trimmed = value.trim();

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!disabled && trimmed) {
        onApply('merge');
      }
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
      <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
        {/* Header / Label */}
        <div className="shrink-0 space-y-1 lg:w-[245px]">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-6 w-6 items-center justify-center rounded-lg bg-[#05369C]/10 text-[#05369C] dark:bg-[#25C5F9]/15 dark:text-[#25C5F9]">
              <Hash className="h-3.5 w-3.5" />
            </span>
            <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
              {isResults ? 'Nhập mã lớp trực tiếp' : 'Vào thẳng TKB bằng mã lớp'}
            </h2>
          </div>
          <p className="text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
            {isResults
              ? 'Dán mã lớp để vẽ ngay lên TKB & tự động khóa (hỗ trợ LT, BT, TN).'
              : 'Dán sẵn danh sách mã lớp để mở thẳng bảng TKB không cần tìm từng môn.'}
          </p>
        </div>

        {/* Input + Action buttons */}
        <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-stretch">
          <div className="relative min-w-0 flex-1">
            <textarea
              rows={isResults ? 1 : 2}
              value={value}
              disabled={disabled}
              onChange={(e) => onChange(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="VD: 158783, 158785, 159508 (cách nhau bằng dấu phẩy, khoảng trắng hoặc xuống dòng)"
              aria-label="Nhập danh sách mã lớp"
              className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50 px-3.5 py-2 font-mono text-xs text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-[#05369C] focus:bg-white focus:ring-2 focus:ring-[#05369C]/20 focus:outline-none disabled:opacity-50 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-[#25C5F9] dark:focus:ring-[#25C5F9]/25"
            />
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2 sm:flex-nowrap">
            <button
              type="button"
              disabled={disabled || !trimmed}
              onClick={() => onApply('merge')}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#05369C] px-3.5 py-2 text-xs font-bold whitespace-nowrap text-white transition hover:bg-[#042B8A] disabled:cursor-not-allowed disabled:opacity-45 sm:flex-initial dark:bg-[#25C5F9] dark:text-[#0B1120] dark:hover:bg-[#35B8F0]"
            >
              {isResults ? (
                <>
                  <Lock className="h-3.5 w-3.5" />
                  <span>Thêm &amp; Khóa lên TKB</span>
                </>
              ) : (
                <>
                  <Plus className="h-3.5 w-3.5" />
                  <span>Hiện lên TKB</span>
                </>
              )}
            </button>

            {(isResults || hasPreviousSchedule) && (
              <button
                type="button"
                disabled={disabled || !trimmed}
                onClick={() => onApply('replace')}
                title="Xóa các môn cũ không có trong danh sách vừa nhập"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold whitespace-nowrap text-slate-700 transition hover:border-[#05369C]/40 hover:text-[#05369C] disabled:cursor-not-allowed disabled:opacity-45 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]"
              >
                <Replace className="h-3.5 w-3.5" />
                <span>Thay thế toàn bộ</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Inline Feedback Banner */}
      {result && (
        <div className="mt-3 flex items-start justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50/90 px-3 py-2.5 text-[11px] dark:border-[#26334D] dark:bg-[#0F172A]/80">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1.5">
              {result.appliedCodes.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-semibold text-emerald-700 dark:border-emerald-500/40 dark:bg-emerald-500/15 dark:text-emerald-300">
                  <CheckCircle2 className="h-3 w-3 shrink-0" />
                  <span>
                    {result.mode === 'replace' ? 'Đã thay thế & khóa' : 'Đã áp dụng & khóa'}:{' '}
                    <span className="font-mono">{result.appliedCodes.join(', ')}</span>
                  </span>
                </span>
              )}

              {result.notFoundCodes.length > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/15 dark:text-rose-300">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>
                    Không tìm thấy mã:{' '}
                    <span className="font-mono">{result.notFoundCodes.join(', ')}</span>
                  </span>
                </span>
              )}

              {result.hasConflict && (
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-200">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>
                    TKB đang có {result.conflictCount} cặp trùng lịch — xem đánh dấu đỏ trên lưới.
                  </span>
                </span>
              )}
            </div>

            {result.notes.length > 0 && (
              <div className="space-y-0.5 text-slate-600 dark:text-slate-300">
                {result.notes.map((note, idx) => (
                  <p key={`${idx}-${note}`} className="flex items-start gap-1.5">
                    <Info className="mt-0.5 h-3 w-3 shrink-0 text-[#05369C] dark:text-[#25C5F9]" />
                    <span>{note}</span>
                  </p>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onDismissResult}
            aria-label="Đóng thông báo nhập mã lớp"
            className="shrink-0 rounded-lg p-1 text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-[#1E2B45] dark:hover:text-slate-200"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </section>
  );
}
