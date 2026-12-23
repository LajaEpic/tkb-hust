import { useRef, type ChangeEvent } from 'react';
import { BarChart3, CalendarDays, Moon, Sun, Upload } from 'lucide-react';
import type { AppTab, ThemeMode } from '../hooks/useTimetableApp';

interface HeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeTab: AppTab;
  onChangeTab: (tab: AppTab) => void;
  semesterCode: string;
  semesterTitle: string;
  onUploadFile: (file: File) => void;
  workbookLoading: boolean;
}

export function Header({
  theme,
  onToggleTheme,
  activeTab,
  onChangeTab,
  semesterCode,
  semesterTitle,
  onUploadFile,
  workbookLoading,
}: HeaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      onUploadFile(file);
    }
    e.target.value = '';
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-[#26334D]/90 dark:bg-[#0B1120]/90">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5 sm:px-6">
        {/* Brand + Logo */}
        <button
          type="button"
          onClick={() => onChangeTab('scheduler')}
          className="group flex min-w-0 items-center gap-3 text-left focus:outline-none"
        >
          <div className="shrink-0 rounded-xl bg-white px-2.5 py-1 shadow-xs ring-1 ring-slate-200/80 transition group-hover:ring-[#25C5F9]/60 dark:bg-white/95 dark:ring-[#25C5F9]/30">
            <img
              src="./default-logo.svg"
              alt="Logo"
              className="h-7 w-auto object-contain sm:h-8"
            />
          </div>
          <div className="hidden min-w-0 sm:block">
            <div className="flex items-center gap-2">
              <span className="truncate text-sm font-bold tracking-tight text-[#05369C] dark:text-[#25C5F9]">
                Xếp Thời Khóa Biểu
              </span>
              {semesterCode && (
                <span
                  title={semesterTitle}
                  className="inline-flex shrink-0 items-center rounded-full border border-[#05369C]/20 bg-[#05369C]/8 px-2 py-0.5 text-[11px] font-semibold text-[#05369C] dark:border-[#25C5F9]/35 dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]"
                >
                  Kỳ {semesterCode}
                </span>
              )}
            </div>
            <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {semesterTitle || 'Hỗ trợ đăng ký tín chỉ Bách Khoa'}
            </p>
          </div>
        </button>

        {/* Center Tabs */}
        <nav
          aria-label="Điều hướng chính"
          className="flex items-center gap-1 rounded-xl border border-slate-200 bg-slate-100/90 p-1 dark:border-[#26334D] dark:bg-[#111827]"
        >
          <button
            type="button"
            onClick={() => onChangeTab('scheduler')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
              activeTab === 'scheduler'
                ? 'bg-[#05369C] text-white shadow-xs dark:bg-[#25C5F9] dark:text-[#0B1120]'
                : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#172033] dark:hover:text-white'
            }`}
          >
            <CalendarDays className="h-4 w-4" />
            <span>Xếp lịch</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('stats')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:px-3.5 sm:text-sm ${
              activeTab === 'stats'
                ? 'bg-[#05369C] text-white shadow-xs dark:bg-[#25C5F9] dark:text-[#0B1120]'
                : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-[#172033] dark:hover:text-white'
            }`}
          >
            <BarChart3 className="h-4 w-4" />
            <span>Thống kê</span>
            <span className="hidden md:inline">mở lớp</span>
          </button>
        </nav>

        {/* Right Actions */}
        <div className="flex shrink-0 items-center gap-2">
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
            title="Tải file Excel TKB mới (.xlsx)"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 shadow-xs transition hover:border-[#05369C]/40 hover:text-[#05369C] disabled:opacity-50 sm:px-3 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-200 dark:hover:border-[#25C5F9]/50 dark:hover:text-[#25C5F9]"
          >
            <Upload className="h-4 w-4" />
            <span className="hidden md:inline">Tải Excel</span>
          </button>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
            title={theme === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-xs transition hover:border-[#05369C]/40 hover:text-[#05369C] dark:border-[#26334D] dark:bg-[#172033] dark:text-[#25C5F9] dark:hover:border-[#25C5F9]/60"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
