import { useEffect, useState } from 'react';
import { Check, Code2, Copy, Terminal, X } from 'lucide-react';
import type { ScheduleOption } from '../types/timetable';
import {
  copyToClipboard,
  formatClassCodeList,
  generateAutoRegScript,
} from '../utils/exportUtils';

interface AutoRegCodeModalProps {
  open: boolean;
  schedule: ScheduleOption | null;
  onClose: () => void;
}

export function AutoRegCodeModal({ open, schedule, onClose }: AutoRegCodeModalProps) {
  const [copiedCodes, setCopiedCodes] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !schedule) return null;

  const codes = formatClassCodeList(schedule);
  const script = generateAutoRegScript(codes);

  const handleCopyCodes = async () => {
    if (await copyToClipboard(codes.join('\n'))) {
      setCopiedCodes(true);
      window.setTimeout(() => setCopiedCodes(false), 1800);
    }
  };

  const handleCopyScript = async () => {
    if (await copyToClipboard(script)) {
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 1800);
    }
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
        aria-label="Code đăng ký tự động"
        className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#26334D] dark:bg-[#111827]"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#26334D]">
          <div className="flex items-center gap-2">
            <Code2 className="h-5 w-5 text-[#05369C] dark:text-[#25C5F9]" />
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Code đăng ký học phần tự động
            </h2>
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

        <div className="tkb-scroll flex-1 space-y-4 overflow-y-auto p-5">
          {/* Registration code chips */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#26334D] dark:bg-[#172033]">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 dark:text-white">
                Danh sách mã lớp ({codes.length} mã)
              </span>
              <button
                type="button"
                onClick={() => void handleCopyCodes()}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold transition ${
                  copiedCodes
                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300'
                    : 'bg-white text-[#05369C] ring-1 ring-slate-200 hover:bg-[#05369C]/5 dark:bg-[#111827] dark:text-[#7DD3FC] dark:ring-[#26334D]'
                }`}
              >
                {copiedCodes ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedCodes ? 'Đã copy' : 'Copy mã lớp'}</span>
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {codes.map((code) => (
                <span
                  key={code}
                  className="rounded-md bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#05369C] ring-1 ring-slate-200 dark:bg-[#0B1120] dark:text-[#7DD3FC] dark:ring-[#26334D]"
                >
                  {code}
                </span>
              ))}
            </div>
          </div>

          {/* Usage hint */}
          <div className="flex items-start gap-2 rounded-xl border border-[#25C5F9]/35 bg-[#25C5F9]/10 px-3.5 py-2.5 text-xs text-[#0C4A6E] dark:text-[#BAE6FD]">
            <Terminal className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              Mở trang đăng ký tín chỉ HUST → nhấn <strong>F12</strong> → chọn tab{' '}
              <strong>Console</strong> → dán đoạn mã JavaScript bên dưới và nhấn{' '}
              <strong>Enter</strong>.
            </p>
          </div>

          {/* Script box */}
          <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-[#26334D]">
            <div className="flex items-center justify-between bg-slate-900 px-3.5 py-2 text-xs text-slate-300">
              <span className="font-mono font-semibold">auto-register.js</span>
              <button
                type="button"
                onClick={() => void handleCopyScript()}
                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-bold transition ${
                  copiedScript
                    ? 'bg-emerald-500 text-white'
                    : 'bg-[#25C5F9] text-[#0B1120] hover:bg-[#35B8F0]'
                }`}
              >
                {copiedScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedScript ? 'Đã copy code' : 'Copy script'}</span>
              </button>
            </div>
            <pre className="tkb-scroll max-h-72 overflow-auto bg-[#0B1120] p-4 font-mono text-[11px] leading-relaxed text-sky-100">
              <code>{script}</code>
            </pre>
          </div>
        </div>

        <div className="flex justify-end border-t border-slate-200 bg-slate-50 px-5 py-3 dark:border-[#26334D] dark:bg-[#0F172A]">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl bg-[#05369C] px-4 py-2 text-xs font-bold text-white hover:bg-[#042B8A] dark:bg-[#25C5F9] dark:text-[#0B1120]"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
}
