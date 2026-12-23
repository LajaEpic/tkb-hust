import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Building2,
  FlaskConical,
  Layers,
  Search,
} from 'lucide-react';
import type { ParsedWorkbook, StatBreakdownItem, WorkbookStats } from '../types/timetable';

interface StatsViewProps {
  workbook: ParsedWorkbook | null;
  stats: WorkbookStats | null;
  loading: boolean;
}

function BarSection({
  title,
  items,
  maxItems,
  colorClass,
}: {
  title: string;
  items: StatBreakdownItem[];
  maxItems?: number;
  colorClass: string;
}) {
  const visible = maxItems ? items.slice(0, maxItems) : items;
  const maxCount = Math.max(1, ...visible.map((i) => i.count));

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
      <h3 className="mb-4 text-sm font-bold text-slate-900 dark:text-white">{title}</h3>
      <div className="space-y-3">
        {visible.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">Không có dữ liệu</p>
        ) : (
          visible.map((item) => (
            <div key={item.key} className="space-y-1">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-700 dark:text-slate-200">
                  {item.label}
                </span>
                <span className="shrink-0 font-semibold text-slate-900 dark:text-white">
                  {item.count.toLocaleString('vi-VN')}{' '}
                  <span className="font-normal text-slate-400">({item.percent.toFixed(1)}%)</span>
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-[#172033]">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${colorClass}`}
                  style={{ width: `${Math.max(2, (item.count / maxCount) * 100)}%` }}
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

export function StatsView({ workbook, stats, loading }: StatsViewProps) {
  const [keyword, setKeyword] = useState('');
  const [facultyFilter, setFacultyFilter] = useState('ALL');
  const [programFilter, setProgramFilter] = useState('ALL');
  const [labFilter, setLabFilter] = useState<'ALL' | 'TN' | 'NO_TN'>('ALL');
  const [page, setPage] = useState(1);
  const pageSize = 40;

  const facultyOptions = useMemo(() => {
    if (!stats) return [];
    return stats.byFaculty.map((f) => f.label);
  }, [stats]);

  const programOptions = useMemo(() => {
    if (!stats) return [];
    return stats.byProgram.map((p) => p.label);
  }, [stats]);

  const filteredCourses = useMemo(() => {
    if (!stats) return [];
    const q = keyword.trim().toLowerCase();
    return stats.courses.filter((row) => {
      if (q) {
        const hit =
          row.courseCode.toLowerCase().includes(q) || row.courseName.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (facultyFilter !== 'ALL' && !row.faculties.includes(facultyFilter)) return false;
      if (programFilter !== 'ALL' && !row.programs.includes(programFilter)) return false;
      if (labFilter === 'TN' && !row.needLab) return false;
      if (labFilter === 'NO_TN' && row.needLab) return false;
      return true;
    });
  }, [stats, keyword, facultyFilter, programFilter, labFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredCourses.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredCourses.slice((safePage - 1) * pageSize, safePage * pageSize);

  if (loading || !stats || !workbook) {
    return (
      <div className="mx-auto max-w-[1400px] px-4 py-16 text-center text-sm text-slate-500 dark:text-slate-400">
        Đang tính toán thống kê mở lớp...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1400px] space-y-6 px-4 py-6 sm:px-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl dark:text-white">
            Thống kê mở lớp
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm dark:text-slate-400">
            {workbook.semesterTitle}
          </p>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#05369C]/20 bg-[#05369C]/8 px-3 py-1 text-xs font-semibold text-[#05369C] dark:border-[#25C5F9]/35 dark:bg-[#25C5F9]/15 dark:text-[#7DD3FC]">
          <Building2 className="h-3.5 w-3.5" />
          {stats.byFaculty.length} Trường/Viện/Khoa
        </span>
      </div>

      {/* KPI cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Tổng số lớp</span>
            <Layers className="h-4 w-4 text-[#05369C] dark:text-[#25C5F9]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.totalClasses.toLocaleString('vi-VN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {stats.totalRows.toLocaleString('vi-VN')} dòng lịch học
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Số học phần</span>
            <BookOpen className="h-4 w-4 text-[#0284C7] dark:text-[#38BDF8]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.totalCourses.toLocaleString('vi-VN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Mã học phần duy nhất</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Học phần cần TN</span>
            <FlaskConical className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.needLabCourses.toLocaleString('vi-VN')}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Đánh dấu Cần_TN = TN</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
          <div className="flex items-center justify-between text-xs font-semibold text-slate-500 dark:text-slate-400">
            <span>Đã đầy / Huỷ</span>
            <AlertTriangle className="h-4 w-4 text-amber-500 dark:text-amber-400" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-slate-900 dark:text-white">
            {stats.fullClasses.toLocaleString('vi-VN')}
            <span className="mx-1.5 text-base font-medium text-slate-400">/</span>
            <span className="text-rose-600 dark:text-rose-400">
              {stats.cancelledClasses.toLocaleString('vi-VN')}
            </span>
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">Lớp đầy chỗ / lớp đã huỷ</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-3">
        <BarSection
          title="Theo chương trình (Mã_QL)"
          items={stats.byProgram}
          maxItems={8}
          colorClass="bg-gradient-to-r from-[#05369C] to-[#25C5F9]"
        />
        <BarSection
          title="Theo loại lớp (Loại_lớp)"
          items={stats.byClassType}
          maxItems={8}
          colorClass="bg-gradient-to-r from-[#0284C7] to-[#2DD4BF]"
        />
        <BarSection
          title="Top Trường / Viện / Khoa"
          items={stats.byFaculty}
          maxItems={8}
          colorClass="bg-gradient-to-r from-[#4F46E5] to-[#35B8F0]"
        />
      </div>

      {/* Searchable course table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs dark:border-[#26334D] dark:bg-[#111827]">
        <div className="flex flex-col gap-3 border-b border-slate-200 p-4 sm:p-5 lg:flex-row lg:items-center lg:justify-between dark:border-[#26334D]">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Danh sách học phần ({filteredCourses.length.toLocaleString('vi-VN')})
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:flex-none">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={keyword}
                onChange={(e) => {
                  setKeyword(e.target.value);
                  setPage(1);
                }}
                placeholder="Lọc mã hoặc tên HP..."
                className="w-full rounded-xl border border-slate-300 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 focus:border-[#05369C] focus:outline-none sm:w-52 dark:border-[#26334D] dark:bg-[#172033] dark:text-white dark:focus:border-[#25C5F9]"
              />
            </div>

            <select
              value={facultyFilter}
              onChange={(e) => {
                setFacultyFilter(e.target.value);
                setPage(1);
              }}
              className="max-w-[200px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#05369C] focus:outline-none dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-100"
            >
              <option value="ALL">Tất cả Trường/Viện</option>
              {facultyOptions.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
            </select>

            <select
              value={programFilter}
              onChange={(e) => {
                setProgramFilter(e.target.value);
                setPage(1);
              }}
              className="max-w-[160px] rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#05369C] focus:outline-none dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-100"
            >
              <option value="ALL">Tất cả Mã QL</option>
              {programOptions.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>

            <select
              value={labFilter}
              onChange={(e) => {
                setLabFilter(e.target.value as 'ALL' | 'TN' | 'NO_TN');
                setPage(1);
              }}
              className="rounded-xl border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs text-slate-800 focus:border-[#05369C] focus:outline-none dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-100"
            >
              <option value="ALL">Tất cả TN</option>
              <option value="TN">Có TN</option>
              <option value="NO_TN">Không TN</option>
            </select>
          </div>
        </div>

        <div className="tkb-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wide text-slate-500 dark:border-[#26334D] dark:bg-[#172033] dark:text-slate-400">
                <th className="px-4 py-3">Mã HP</th>
                <th className="px-4 py-3">Tên học phần</th>
                <th className="px-3 py-3 text-center">TC</th>
                <th className="px-3 py-3 text-center">Số lớp</th>
                <th className="px-3 py-3 text-center">TN</th>
                <th className="px-3 py-3 text-center">Đầy / Huỷ</th>
                <th className="px-4 py-3">Trường / Viện</th>
                <th className="px-4 py-3">Mã QL</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#26334D]/70">
              {pageRows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-slate-500 dark:text-slate-400">
                    Không có học phần nào khớp bộ lọc.
                  </td>
                </tr>
              ) : (
                pageRows.map((row) => (
                  <tr
                    key={row.courseCode}
                    className="transition hover:bg-slate-50 dark:hover:bg-[#172033]/60"
                  >
                    <td className="px-4 py-2.5 font-mono font-bold text-[#05369C] dark:text-[#25C5F9]">
                      {row.courseCode}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 dark:text-slate-100">
                      {row.courseName}
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-700 dark:text-slate-200">
                      {row.creditCount}
                    </td>
                    <td className="px-3 py-2.5 text-center font-semibold text-slate-800 dark:text-slate-100">
                      {row.classCount}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      {row.needLab ? (
                        <span className="inline-flex items-center gap-0.5 rounded-full border border-teal-200 bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-teal-700 dark:border-teal-500/40 dark:bg-teal-500/15 dark:text-teal-300">
                          TN{row.tnClassCount > 0 ? ` (${row.tnClassCount})` : ''}
                        </span>
                      ) : (
                        <span className="text-slate-300 dark:text-slate-600">—</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-center">
                      <span className="font-semibold text-amber-600 dark:text-amber-400">
                        {row.fullClassCount}
                      </span>
                      <span className="mx-1 text-slate-300 dark:text-slate-600">/</span>
                      <span className="font-semibold text-rose-600 dark:text-rose-400">
                        {row.cancelledClassCount}
                      </span>
                    </td>
                    <td className="max-w-[200px] truncate px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {row.faculties.join(', ') || '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <div className="flex flex-wrap gap-1">
                        {row.programs.slice(0, 2).map((p) => (
                          <span
                            key={p}
                            className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:bg-[#172033] dark:text-slate-300"
                          >
                            {p}
                          </span>
                        ))}
                        {row.programs.length > 2 && (
                          <span className="text-[10px] text-slate-400">
                            +{row.programs.length - 2}
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-slate-200 px-4 py-3 text-xs dark:border-[#26334D]">
            <span className="text-slate-500 dark:text-slate-400">
              Trang {safePage} / {totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-[#26334D] dark:text-slate-200 dark:hover:bg-[#172033]"
              >
                Trước
              </button>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="rounded-lg border border-slate-200 px-3 py-1 font-semibold text-slate-700 transition hover:bg-slate-50 disabled:opacity-40 dark:border-[#26334D] dark:text-slate-200 dark:hover:bg-[#172033]"
              >
                Sau
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
