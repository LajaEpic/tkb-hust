import type {
  ParsedWorkbook,
  StatBreakdownItem,
  StatsCourseRow,
  WorkbookStats,
} from '../types/timetable';

function toBreakdown(map: Map<string, number>, total: number): StatBreakdownItem[] {
  const safeTotal = total > 0 ? total : 1;
  return Array.from(map.entries())
    .map(([key, count]) => ({
      key,
      label: key || 'Không xác định',
      count,
      percent: Math.round((count / safeTotal) * 1000) / 10,
    }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'vi'));
}

export function computeWorkbookStats(workbook: ParsedWorkbook): WorkbookStats {
  const facultyMap = new Map<string, number>();
  const classTypeMap = new Map<string, number>();
  const programMap = new Map<string, number>();
  const statusMap = new Map<string, number>();

  let totalClasses = 0;
  let needLabCourses = 0;
  let fullClasses = 0;
  let cancelledClasses = 0;

  const courses: StatsCourseRow[] = [];

  for (const course of workbook.courses) {
    if (course.needLab) needLabCourses++;

    let courseFull = 0;
    let courseCancelled = 0;

    for (const cls of course.allClasses) {
      totalClasses++;

      const fac = cls.faculty.trim() || 'Khác';
      facultyMap.set(fac, (facultyMap.get(fac) ?? 0) + 1);

      const type = cls.classType.trim() || 'Khác';
      classTypeMap.set(type, (classTypeMap.get(type) ?? 0) + 1);

      const prog = cls.programCode.trim() || 'Khác';
      programMap.set(prog, (programMap.get(prog) ?? 0) + 1);

      const status = cls.status.trim() || 'Chưa cập nhật';
      statusMap.set(status, (statusMap.get(status) ?? 0) + 1);

      const isFull = cls.warnings.some((w) => w.kind === 'full');
      const isCancelled = cls.warnings.some((w) => w.kind === 'cancelled');
      if (isFull) {
        fullClasses++;
        courseFull++;
      }
      if (isCancelled) {
        cancelledClasses++;
        courseCancelled++;
      }
    }

    courses.push({
      courseCode: course.courseCode,
      courseName: course.courseName,
      credits: course.credits,
      creditCount: course.creditCount,
      classCount: course.totalClassCount,
      mainOptionCount: course.mainOptions.length,
      tnClassCount: course.tnClasses.length,
      needLab: course.needLab,
      faculties: course.faculties,
      programs: course.programs,
      fullClassCount: courseFull,
      cancelledClassCount: courseCancelled,
    });
  }

  courses.sort((a, b) => a.courseCode.localeCompare(b.courseCode, 'vi'));

  return {
    totalRows: workbook.rowCount,
    totalClasses,
    totalCourses: workbook.courses.length,
    needLabCourses,
    fullClasses,
    cancelledClasses,
    byFaculty: toBreakdown(facultyMap, totalClasses),
    byClassType: toBreakdown(classTypeMap, totalClasses),
    byProgram: toBreakdown(programMap, totalClasses),
    byStatus: toBreakdown(statusMap, totalClasses),
    courses,
  };
}
