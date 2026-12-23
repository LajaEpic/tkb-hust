import { useEffect } from 'react';
import { X } from 'lucide-react';
import type { ScheduleOption } from '../types/timetable';
import { formatDayShort, formatMinutesToHHMM } from '../utils/exportUtils';
import { classTypeBadgeClass } from './warningMeta';

interface ClassDetailsModalProps {
  open: boolean;
  schedule: ScheduleOption | null;
  onClose: () => void;
}

export function ClassDetailsModal({ open, schedule, onClose }: ClassDetailsModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || !schedule) return null;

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
        aria-label="Chi tiết các lớp trong thời khóa biểu"
        className="flex max-h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl dark:border-[#26334D] dark:bg-[#111827]"
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 dark:border-[#26334D]">
          <div>
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
              Chi tiết các lớp ({schedule.sessions.length} buổi học)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Mã lớp cần đăng ký: {schedule.registrationCodes.join(', ')}
            </p>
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

        <div className="tkb-scroll flex-1 overflow-auto">
          <table className="w-full min-w-[980px] border-collapse text-left text-xs">
            <thead className="sticky top-0 z-10 bg-slate-100 text-[11px] font-bold uppercase tracking-wide text-slate-600 dark:bg-[#172033] dark:text-slate-300">
              <tr>
                <th className="px-3.5 py-2.5">Mã lớp</th>
                <th className="px-3.5 py-2.5">Mã HP</th>
                <th className="px-3.5 py-2.5">Tên học phần</th>
                <th className="px-2.5 py-2.5 text-center">Loại</th>
                <th className="px-2.5 py-2.5 text-center">Thứ</th>
                <th className="px-3 py-2.5">Giờ</th>
                <th className="px-3 py-2.5">Tuần</th>
                <th className="px-3 py-2.5">Phòng</th>
                <th className="px-2.5 py-2.5 text-center">SLĐK/Max</th>
                <th className="px-3 py-2.5">Trạng thái</th>
                <th className="px-3 py-2.5">Ghi chú</th>
                <th className="px-3 py-2.5">Mã QL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#26334D]/70">
              {schedule.sessions.map((s) => (
                <tr
                  key={s.id}
                  className="hover:bg-slate-50 dark:hover:bg-[#172033]/60"
                >
                  <td className="px-3.5 py-2.5 font-mono font-bold text-[#05369C] dark:text-[#25C5F9]">
                    {s.classCode}
                  </td>
                  <td className="px-3.5 py-2.5 font-mono font-semibold text-slate-800 dark:text-slate-100">
                    {s.courseCode}
                  </td>
                  <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                    {s.courseName}
                  </td>
                  <td className="px-2.5 py-2.5 text-center">
                    <span
                      className={`inline-flex rounded border px-1.5 py-0.5 text-[10px] font-bold ${classTypeBadgeClass(
                        s.classType
                      )}`}
                    >
                      {s.classType || '—'}
                    </span>
                  </td>
                  <td className="px-2.5 py-2.5 text-center font-semibold">
                    {formatDayShort(s.day)}
                  </td>
                  <td className="px-3 py-2.5 font-mono tabular-nums whitespace-nowrap">
                    {formatMinutesToHHMM(s.startMin)}–{formatMinutesToHHMM(s.endMin)}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                    {s.weeksRaw || '—'}
                  </td>
                  <td className="px-3 py-2.5 font-semibold text-slate-800 dark:text-slate-100">
                    {s.room || '—'}
                  </td>
                  <td className="px-2.5 py-2.5 text-center tabular-nums">
                    {s.enrolled}/{s.maxCapacity || '—'}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                    {s.status || '—'}
                  </td>
                  <td className="max-w-[200px] truncate px-3 py-2.5 text-slate-500 dark:text-slate-400">
                    {s.note || '—'}
                  </td>
                  <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                    {s.programCode || '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
