import * as XLSX from 'xlsx';
import type {
  ClassSession,
  Course,
  CourseClass,
  LtOptionGroup,
  MainOption,
  MainOptionKind,
  ParsedWorkbook,
  SpecialWarning,
  SpecialWarningKind,
} from '../types/timetable';
import { formatDayShort, formatMinutesToHHMM } from '../utils/exportUtils';

function cleanStr(val: unknown): string {
  if (val === null || val === undefined) return '';
  const s = String(val).replace(/\u00a0/g, ' ').trim();
  if (!s || s.toUpperCase() === 'NULL' || s.toUpperCase() === 'NAN') return '';
  return s;
}

function parseIntSafe(val: unknown, fallback = 0): number {
  const s = cleanStr(val);
  if (!s) return fallback;
  const n = parseInt(s, 10);
  return Number.isFinite(n) ? n : fallback;
}

function parseCreditCount(credits: string): number {
  const match = credits.match(/^(\d+(?:\.\d+)?)/);
  return match ? parseFloat(match[1]) : 0;
}

export function parseTimeRange(raw: string): { startMin: number | null; endMin: number | null } {
  const s = cleanStr(raw).replace(/\s+/g, '');
  if (!s) return { startMin: null, endMin: null };

  // Support "0645-0910" and "06:45-09:10"
  const m = s.match(/^(\d{1,2}):?(\d{2})-(\d{1,2}):?(\d{2})$/);
  if (!m) return { startMin: null, endMin: null };

  const startMin = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
  const endMin = parseInt(m[3], 10) * 60 + parseInt(m[4], 10);
  if (!Number.isFinite(startMin) || !Number.isFinite(endMin) || endMin <= startMin) {
    return { startMin: null, endMin: null };
  }
  return { startMin, endMin };
}

export function parseWeekMask(raw: string): bigint {
  const s = cleanStr(raw);
  if (!s) return 0n;

  let mask = 0n;
  const parts = s.split(/[;,]+/);
  for (const part of parts) {
    const token = part.trim();
    if (!token) continue;
    const rangeMatch = token.match(/^(\d+)\s*[-–]\s*(\d+)$/);
    if (rangeMatch) {
      let a = parseInt(rangeMatch[1], 10);
      let b = parseInt(rangeMatch[2], 10);
      if (!Number.isFinite(a) || !Number.isFinite(b)) continue;
      if (a > b) [a, b] = [b, a];
      const lo = Math.max(0, a);
      const hi = Math.min(120, b);
      for (let w = lo; w <= hi; w++) {
        mask |= 1n << BigInt(w);
      }
    } else {
      const single = parseInt(token, 10);
      if (Number.isFinite(single) && single >= 0 && single <= 120) {
        mask |= 1n << BigInt(single);
      }
    }
  }
  return mask;
}

function inferShift(shiftRaw: string, startMin: number | null): 'Sáng' | 'Chiều' | 'Tối' | '' {
  const s = shiftRaw.toLowerCase();
  if (s.includes('sáng') || s.includes('sang')) return 'Sáng';
  if (s.includes('chiều') || s.includes('chieu')) return 'Chiều';
  if (s.includes('tối') || s.includes('toi')) return 'Tối';
  if (startMin === null) return '';
  if (startMin < 12 * 60 + 15) return 'Sáng';
  if (startMin < 17 * 60 + 45) return 'Chiều';
  return 'Tối';
}

function detectWarnings(params: {
  status: string;
  enrolled: number;
  maxCapacity: number;
  programCode: string;
  note: string;
  courseName: string;
  courseCode: string;
}): SpecialWarning[] {
  const warnings: SpecialWarning[] = [];
  const statusLower = params.status.toLowerCase();
  const progUpper = params.programCode.toUpperCase();
  const combined = `${params.note} ${params.courseName}`.toLowerCase();

  if (statusLower.includes('huỷ') || statusLower.includes('hủy') || statusLower.includes('huy')) {
    warnings.push({ kind: 'cancelled', label: 'Huỷ lớp', detail: params.status });
  }

  if (params.maxCapacity > 0 && params.enrolled >= params.maxCapacity) {
    warnings.push({
      kind: 'full',
      label: 'Đã đầy',
      detail: `${params.enrolled}/${params.maxCapacity}`,
    });
  }

  if (progUpper.includes('ELITECH')) {
    warnings.push({ kind: 'elitech', label: 'ELITECH', detail: params.programCode });
  }

  if (progUpper.includes('SIE')) {
    warnings.push({ kind: 'sie', label: 'SIE', detail: params.programCode });
  }

  if (
    /\bk69\b|\bk70\b|\bk71\b|năm nhất|nam nhat|sv năm 1/i.test(params.note) ||
    /\bk69s\b|\bk70s\b|\bk71s\b/i.test(params.note)
  ) {
    warnings.push({ kind: 'freshman', label: 'Năm nhất', detail: params.note || undefined });
  }

  if (
    /\bcttt\b|tiếng anh|tieng anh|english|việt[\s-]*nhật|viet[\s-]*nhat|hedspi|việt[\s-]*pháp|viet[\s-]*phap|pfiev/i.test(
      combined
    ) ||
    /E$/i.test(params.courseCode)
  ) {
    warnings.push({ kind: 'foreign', label: 'NN/CTTT', detail: params.note || undefined });
  }

  return warnings;
}

function mergeWarnings(...lists: SpecialWarning[][]): SpecialWarning[] {
  const seen = new Set<SpecialWarningKind>();
  const out: SpecialWarning[] = [];
  for (const list of lists) {
    for (const w of list) {
      if (!seen.has(w.kind)) {
        seen.add(w.kind);
        out.push(w);
      }
    }
  }
  return out;
}

function buildShortTimeSummary(sessions: ClassSession[]): string {
  const timed = sessions.filter((s) => s.day !== null && s.startMin !== null && s.endMin !== null);
  if (timed.length === 0) return 'Chưa xếp lịch';
  const sorted = [...timed].sort((a, b) => (a.day ?? 99) - (b.day ?? 99) || (a.startMin ?? 0) - (b.startMin ?? 0));
  const seen = new Set<string>();
  const parts: string[] = [];
  for (const s of sorted) {
    const part = `${formatDayShort(s.day)} ${formatMinutesToHHMM(s.startMin)}-${formatMinutesToHHMM(s.endMin)}`;
    if (!seen.has(part)) {
      seen.add(part);
      parts.push(part);
    }
  }
  return parts.join(', ');
}

function buildRoomSummary(sessions: ClassSession[]): string {
  const rooms = Array.from(new Set(sessions.map((s) => s.room).filter(Boolean)));
  return rooms.join(', ');
}

function buildMainOptionLabel(
  kind: MainOptionKind,
  primary: CourseClass,
  parentLt: CourseClass | null,
  shortTime: string
): string {
  if (kind === 'BT_WITH_LT' && parentLt) {
    return `${primary.classCode} (BT kèm LT ${parentLt.classCode}) · ${shortTime}`;
  }
  return `${primary.classCode} (${primary.classType || kind}) · ${shortTime}`;
}

export function parseWorkbookBuffer(buffer: ArrayBuffer, fileName = 'TKB.xlsx'): ParsedWorkbook {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('File Excel không có sheet dữ liệu nào.');
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' });
  if (rows.length < 3) {
    throw new Error('File Excel không đúng định dạng thời khóa biểu HUST (quá ít dòng).');
  }

  // Row 0 usually holds semester title
  const semesterTitle =
    cleanStr(rows[0]?.[0]) || cleanStr(rows[1]?.[0]) || 'THỜI KHÓA BIỂU HUST';

  // Detect header row dynamically (row 2 in HUST exports, row 1 in some trimmed files)
  let headerRowIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 10); i++) {
    const r = rows[i];
    if (Array.isArray(r) && r.some((cell) => cleanStr(cell) === 'Mã_lớp')) {
      headerRowIdx = i;
      break;
    }
  }
  if (headerRowIdx === -1) {
    throw new Error('Không tìm thấy dòng tiêu đề chứa cột "Mã_lớp" trong file Excel.');
  }

  const headers = (rows[headerRowIdx] as unknown[]).map((h) => cleanStr(h));
  const colIndex = (name: string): number => headers.indexOf(name);

  const cKy = colIndex('Kỳ');
  const cFaculty = colIndex('Trường_Viện_Khoa');
  const cClassCode = colIndex('Mã_lớp');
  const cCompanion = colIndex('Mã_lớp_kèm');
  const cCourseCode = colIndex('Mã_HP');
  const cCourseName = colIndex('Tên_HP');
  const cCourseNameEn = colIndex('Tên_HP_Tiếng_Anh');
  const cCredits = colIndex('Khối_lượng');
  const cNote = colIndex('Ghi_chú');
  const cOrder = colIndex('Buổi_số');
  const cDay = colIndex('Thứ');
  const cTime = colIndex('Thời_gian');
  const cStart = colIndex('BĐ');
  const cEnd = colIndex('KT');
  const cShift = colIndex('Kíp');
  const cWeeks = colIndex('Tuần');
  const cRoom = colIndex('Phòng');
  const cNeedLab = colIndex('Cần_TN');
  const cEnrolled = colIndex('SLĐK');
  const cMax = colIndex('SL_Max');
  const cStatus = colIndex('Trạng_thái');
  const cType = colIndex('Loại_lớp');
  const cBatch = colIndex('Đợt_mở');
  const cProgram = colIndex('Mã_QL');
  const cTeachingType = colIndex('TeachingType');

  const classMap = new Map<string, CourseClass>();
  let semesterCode = '';
  let rowCount = 0;

  for (let i = headerRowIdx + 1; i < rows.length; i++) {
    const row = rows[i];
    if (!Array.isArray(row)) continue;

    const classCode = cleanStr(row[cClassCode]);
    const courseCode = cleanStr(row[cCourseCode]);
    if (!classCode || !courseCode) continue;

    rowCount++;
    if (!semesterCode && cKy >= 0) {
      semesterCode = cleanStr(row[cKy]);
    }

    const companionCode = cCompanion >= 0 ? cleanStr(row[cCompanion]) : '';
    const courseName = cCourseName >= 0 ? cleanStr(row[cCourseName]) : courseCode;
    const courseNameEn = cCourseNameEn >= 0 ? cleanStr(row[cCourseNameEn]) : '';
    const credits = cCredits >= 0 ? cleanStr(row[cCredits]) : '';
    const creditCount = parseCreditCount(credits);
    const faculty = cFaculty >= 0 ? cleanStr(row[cFaculty]) : '';
    const note = cNote >= 0 ? cleanStr(row[cNote]) : '';
    const sessionOrder = cOrder >= 0 ? cleanStr(row[cOrder]) : '';
    const dayRaw = cDay >= 0 ? cleanStr(row[cDay]) : '';
    const dayNum = parseInt(dayRaw, 10);
    const day = Number.isFinite(dayNum) && dayNum >= 2 && dayNum <= 8 ? dayNum : null;
    const timeRange = cTime >= 0 ? cleanStr(row[cTime]) : '';
    const { startMin, endMin } = parseTimeRange(timeRange);
    const periodStart = cStart >= 0 ? cleanStr(row[cStart]) : '';
    const periodEnd = cEnd >= 0 ? cleanStr(row[cEnd]) : '';
    const shiftRaw = cShift >= 0 ? cleanStr(row[cShift]) : '';
    const shift = inferShift(shiftRaw, startMin);
    const weeksRaw = cWeeks >= 0 ? cleanStr(row[cWeeks]) : '';
    const weekMask = parseWeekMask(weeksRaw);
    const room = cRoom >= 0 ? cleanStr(row[cRoom]) : '';
    const needLabRaw = cNeedLab >= 0 ? cleanStr(row[cNeedLab]) : '';
    const enrolled = cEnrolled >= 0 ? parseIntSafe(row[cEnrolled], 0) : 0;
    const maxCapacity = cMax >= 0 ? parseIntSafe(row[cMax], 0) : 0;
    const status = cStatus >= 0 ? cleanStr(row[cStatus]) : '';
    const classType = cType >= 0 ? cleanStr(row[cType]).toUpperCase() : '';
    const openBatch = cBatch >= 0 ? cleanStr(row[cBatch]) : '';
    const programCode = cProgram >= 0 ? cleanStr(row[cProgram]) : '';
    const teachingType = cTeachingType >= 0 ? cleanStr(row[cTeachingType]) : '';

    const session: ClassSession = {
      id: `${classCode}-${sessionOrder || rowCount}-${i}`,
      classCode,
      companionCode,
      courseCode,
      courseName,
      courseNameEn,
      credits,
      creditCount,
      faculty,
      note,
      sessionOrder,
      day,
      dayRaw,
      timeRange,
      startMin,
      endMin,
      periodStart,
      periodEnd,
      shift,
      weeksRaw,
      weekMask,
      room,
      needLabRaw,
      enrolled,
      maxCapacity,
      status,
      classType,
      openBatch,
      programCode,
      teachingType,
    };

    const existing = classMap.get(classCode);
    if (existing) {
      existing.sessions.push(session);
      if (needLabRaw.toUpperCase() === 'TN') existing.needLab = true;
      if (enrolled > existing.enrolled) existing.enrolled = enrolled;
      if (maxCapacity > existing.maxCapacity) existing.maxCapacity = maxCapacity;
      if (!existing.note && note) existing.note = note;
      if (day !== null && day >= 2 && day <= 7 && startMin !== null && endMin !== null) {
        existing.hasScheduledTime = true;
      }
    } else {
      const warnings = detectWarnings({
        status,
        enrolled,
        maxCapacity,
        programCode,
        note,
        courseName,
        courseCode,
      });

      classMap.set(classCode, {
        classCode,
        companionCode,
        courseCode,
        courseName,
        courseNameEn,
        credits,
        creditCount,
        faculty,
        classType,
        note,
        needLab: needLabRaw.toUpperCase() === 'TN',
        enrolled,
        maxCapacity,
        status,
        openBatch,
        programCode,
        teachingType,
        sessions: [session],
        warnings,
        hasScheduledTime:
          day !== null && day >= 2 && day <= 7 && startMin !== null && endMin !== null,
      });
    }
  }

  // Group classes by courseCode
  const classesByCourse = new Map<string, CourseClass[]>();
  for (const cls of classMap.values()) {
    // Re-evaluate warnings after all sessions merged (in case max/enrolled updated)
    cls.warnings = detectWarnings({
      status: cls.status,
      enrolled: cls.enrolled,
      maxCapacity: cls.maxCapacity,
      programCode: cls.programCode,
      note: cls.note,
      courseName: cls.courseName,
      courseCode: cls.courseCode,
    });

    const list = classesByCourse.get(cls.courseCode);
    if (list) list.push(cls);
    else classesByCourse.set(cls.courseCode, [cls]);
  }

  const courses: Course[] = [];
  const courseMapObj: Record<string, Course> = {};

  for (const [courseCode, clsList] of classesByCourse.entries()) {
    clsList.sort((a, b) => a.classCode.localeCompare(b.classCode, 'vi'));

    const localClassByCode = new Map<string, CourseClass>();
    for (const c of clsList) localClassByCode.set(c.classCode, c);

    const ltClasses = clsList.filter((c) => c.classType === 'LT');
    const btClasses = clsList.filter((c) => c.classType === 'BT');
    const tnClasses = clsList.filter((c) => c.classType === 'TN');
    const otherClasses = clsList.filter(
      (c) => c.classType !== 'LT' && c.classType !== 'BT' && c.classType !== 'TN'
    );

    const parentLtHasChild = new Set<string>();
    const mainOptions: MainOption[] = [];
    const groupMap = new Map<string, LtOptionGroup>();

    // Pair BT with parent LT via companionCode
    for (const bt of btClasses) {
      const parent =
        bt.companionCode && bt.companionCode !== bt.classCode
          ? localClassByCode.get(bt.companionCode) ?? classMap.get(bt.companionCode) ?? null
          : null;

      if (parent && parent.classType === 'LT') {
        parentLtHasChild.add(parent.classCode);
        const mergedSessions = [...parent.sessions, ...bt.sessions];
        const shortTime = buildShortTimeSummary(mergedSessions);
        const opt: MainOption = {
          id: bt.classCode,
          registrationCode: bt.classCode,
          courseCode,
          kind: 'BT_WITH_LT',
          primaryClass: bt,
          parentLtClass: parent,
          sessions: mergedSessions,
          warnings: mergeWarnings(parent.warnings, bt.warnings),
          hasScheduledTime: parent.hasScheduledTime || bt.hasScheduledTime,
          label: buildMainOptionLabel('BT_WITH_LT', bt, parent, shortTime),
          shortTime,
          roomSummary: buildRoomSummary(mergedSessions),
        };
        mainOptions.push(opt);

        let group = groupMap.get(parent.classCode);
        if (!group) {
          group = { ltClass: parent, children: [] };
          groupMap.set(parent.classCode, group);
        }
        group.children.push(opt);
      } else {
        // Standalone BT class (no separate LT parent in workbook)
        const shortTime = buildShortTimeSummary(bt.sessions);
        const opt: MainOption = {
          id: bt.classCode,
          registrationCode: bt.classCode,
          courseCode,
          kind: 'OTHER',
          primaryClass: bt,
          parentLtClass: null,
          sessions: [...bt.sessions],
          warnings: [...bt.warnings],
          hasScheduledTime: bt.hasScheduledTime,
          label: buildMainOptionLabel('OTHER', bt, null, shortTime),
          shortTime,
          roomSummary: buildRoomSummary(bt.sessions),
        };
        mainOptions.push(opt);
        let group = groupMap.get('__standalone__');
        if (!group) {
          group = { ltClass: null, children: [] };
          groupMap.set('__standalone__', group);
        }
        group.children.push(opt);
      }
    }

    // Standalone LT classes without BT children
    for (const lt of ltClasses) {
      if (parentLtHasChild.has(lt.classCode)) continue;
      const shortTime = buildShortTimeSummary(lt.sessions);
      const opt: MainOption = {
        id: lt.classCode,
        registrationCode: lt.classCode,
        courseCode,
        kind: 'LT',
        primaryClass: lt,
        parentLtClass: null,
        sessions: [...lt.sessions],
        warnings: [...lt.warnings],
        hasScheduledTime: lt.hasScheduledTime,
        label: buildMainOptionLabel('LT', lt, null, shortTime),
        shortTime,
        roomSummary: buildRoomSummary(lt.sessions),
      };
      mainOptions.push(opt);
      let group = groupMap.get('__standalone__');
      if (!group) {
        group = { ltClass: null, children: [] };
        groupMap.set('__standalone__', group);
      }
      group.children.push(opt);
    }

    // LT+BT, TT, ĐA, ĐATN, TTTN, KLTN, etc.
    for (const cls of otherClasses) {
      const kind: MainOptionKind = cls.classType === 'LT+BT' ? 'LT+BT' : 'OTHER';
      const shortTime = buildShortTimeSummary(cls.sessions);
      const opt: MainOption = {
        id: cls.classCode,
        registrationCode: cls.classCode,
        courseCode,
        kind,
        primaryClass: cls,
        parentLtClass: null,
        sessions: [...cls.sessions],
        warnings: [...cls.warnings],
        hasScheduledTime: cls.hasScheduledTime,
        label: buildMainOptionLabel(kind, cls, null, shortTime),
        shortTime,
        roomSummary: buildRoomSummary(cls.sessions),
      };
      mainOptions.push(opt);
      let group = groupMap.get('__standalone__');
      if (!group) {
        group = { ltClass: null, children: [] };
        groupMap.set('__standalone__', group);
      }
      group.children.push(opt);
    }

    // Handle edge case where a course ONLY has TN classes
    let finalTnClasses = tnClasses;
    if (mainOptions.length === 0 && tnClasses.length > 0) {
      for (const cls of tnClasses) {
        const shortTime = buildShortTimeSummary(cls.sessions);
        const opt: MainOption = {
          id: cls.classCode,
          registrationCode: cls.classCode,
          courseCode,
          kind: 'OTHER',
          primaryClass: cls,
          parentLtClass: null,
          sessions: [...cls.sessions],
          warnings: [...cls.warnings],
          hasScheduledTime: cls.hasScheduledTime,
          label: buildMainOptionLabel('OTHER', cls, null, shortTime),
          shortTime,
          roomSummary: buildRoomSummary(cls.sessions),
        };
        mainOptions.push(opt);
      }
      groupMap.set('__standalone__', { ltClass: null, children: [...mainOptions] });
      finalTnClasses = [];
    }

    mainOptions.sort((a, b) => a.registrationCode.localeCompare(b.registrationCode, 'vi'));

    const ltGroups: LtOptionGroup[] = [];
    const sortedGroupEntries = Array.from(groupMap.entries()).sort(([ka], [kb]) => {
      if (ka === '__standalone__') return 1;
      if (kb === '__standalone__') return -1;
      return ka.localeCompare(kb, 'vi');
    });
    for (const [, grp] of sortedGroupEntries) {
      grp.children.sort((a, b) => a.registrationCode.localeCompare(b.registrationCode, 'vi'));
      ltGroups.push(grp);
    }

    const first = clsList[0];
    const faculties = Array.from(new Set(clsList.map((c) => c.faculty).filter(Boolean)));
    const programs = Array.from(new Set(clsList.map((c) => c.programCode).filter(Boolean)));
    const needLab = clsList.some((c) => c.needLab) || tnClasses.length > 0;
    const warningsSummary = Array.from(
      new Set(clsList.flatMap((c) => c.warnings.map((w) => w.kind)))
    );

    const course: Course = {
      courseCode,
      courseName: first.courseName,
      courseNameEn: first.courseNameEn,
      credits: first.credits,
      creditCount: first.creditCount,
      faculties,
      programs,
      needLab,
      mainOptions,
      ltGroups,
      tnClasses: finalTnClasses,
      allClasses: clsList,
      totalClassCount: clsList.length,
      warningsSummary,
    };

    courses.push(course);
    courseMapObj[courseCode] = course;
  }

  courses.sort((a, b) => a.courseCode.localeCompare(b.courseCode, 'vi'));

  return {
    semesterTitle,
    semesterCode: semesterCode || (semesterTitle.match(/\b(20\d{3})\b/)?.[1] ?? ''),
    fileName,
    rowCount,
    classCount: classMap.size,
    courseCount: courses.length,
    courses,
    courseMap: courseMapObj,
  };
}

export async function loadDefaultWorkbook(): Promise<ParsedWorkbook> {
  const response = await fetch('./TKB.xlsx');
  if (!response.ok) {
    throw new Error(`Không thể tải file thời khóa biểu mặc định (${response.status}).`);
  }
  const buffer = await response.arrayBuffer();
  return parseWorkbookBuffer(buffer, 'TKB.xlsx');
}

export async function parseUploadedFile(file: File): Promise<ParsedWorkbook> {
  const buffer = await file.arrayBuffer();
  return parseWorkbookBuffer(buffer, file.name);
}
