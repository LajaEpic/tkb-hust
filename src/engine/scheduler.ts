import type {
  ClassCodeImportResult,
  ClassSession,
  ConflictDiagnostic,
  Course,
  CourseAllowedClasses,
  CourseClass,
  CourseLockState,
  CourseSwitchOptions,
  DayNumber,
  MainOption,
  OffSessionKey,
  ParsedWorkbook,
  ScheduleConflictPair,
  ScheduleCourseChoice,
  ScheduleOption,
  ScheduleStats,
  SortCriteria,
  SwitchOptionItem,
} from '../types/timetable';
import { formatDayShort, formatMinutesToHHMM } from '../utils/exportUtils';

export const MAX_SOLUTIONS_CAP = 50000;
const MORNING_END_BOUNDARY = 12 * 60 + 15; // 12:15
const AFTERNOON_END_BOUNDARY = 17 * 60 + 45; // 17:45

export function sessionsConflict(a: ClassSession, b: ClassSession): boolean {
  if (a.day === null || b.day === null) return false;
  if (a.day < 2 || a.day > 7 || b.day < 2 || b.day > 7) return false;
  if (a.day !== b.day) return false;
  if (a.startMin === null || a.endMin === null || b.startMin === null || b.endMin === null) {
    return false;
  }
  if (!(a.startMin < b.endMin && b.startMin < a.endMin)) return false;

  // Week mask overlap: if both have non-empty week masks, require shared week bit
  if (a.weekMask !== 0n && b.weekMask !== 0n) {
    return (a.weekMask & b.weekMask) !== 0n;
  }
  // If either week mask is missing, conservatively treat as overlapping
  return true;
}

export function sessionListsConflict(listA: ClassSession[], listB: ClassSession[]): boolean {
  for (let i = 0; i < listA.length; i++) {
    const a = listA[i];
    if (a.day === null || a.startMin === null || a.endMin === null) continue;
    for (let j = 0; j < listB.length; j++) {
      if (sessionsConflict(a, listB[j])) return true;
    }
  }
  return false;
}

export function getSessionOffKey(s: ClassSession): OffSessionKey | null {
  if (s.day === null || s.day < 2 || s.day > 7 || s.startMin === null || s.endMin === null) {
    return null;
  }
  const day = s.day as DayNumber;
  // Session overlaps morning if starts before 12:15; overlaps afternoon if ends after 12:15 and starts before 17:45
  if (s.startMin < MORNING_END_BOUNDARY) return `${day}-Sáng`;
  if (s.startMin < AFTERNOON_END_BOUNDARY) return `${day}-Chiều`;
  return null;
}

export function sessionHitsOffSession(
  s: ClassSession,
  offSessions: Set<OffSessionKey>
): boolean {
  if (offSessions.size === 0) return false;
  if (s.day === null || s.day < 2 || s.day > 7 || s.startMin === null || s.endMin === null) {
    return false;
  }
  const day = s.day as DayNumber;
  // Check morning overlap (< 12:15)
  if (s.startMin < MORNING_END_BOUNDARY && offSessions.has(`${day}-Sáng`)) {
    return true;
  }
  // Check afternoon overlap (12:15 - 17:45)
  if (
    s.endMin > MORNING_END_BOUNDARY &&
    s.startMin < AFTERNOON_END_BOUNDARY &&
    offSessions.has(`${day}-Chiều`)
  ) {
    return true;
  }
  return false;
}

export function sessionListHitsOffSession(
  sessions: ClassSession[],
  offSessions: Set<OffSessionKey>
): boolean {
  if (offSessions.size === 0) return false;
  for (let i = 0; i < sessions.length; i++) {
    if (sessionHitsOffSession(sessions[i], offSessions)) return true;
  }
  return false;
}

function makeCourseChoiceKey(choices: ScheduleCourseChoice[]): string {
  return [...choices]
    .sort((a, b) => a.courseCode.localeCompare(b.courseCode, 'vi'))
    .map((c) => `${c.courseCode}:${c.mainOption.id}:${c.tnClass?.classCode ?? '-'}`)
    .join('|');
}

export function computeScheduleStats(sessions: ClassSession[]): ScheduleStats {
  const occupiedSlots = new Set<string>();
  const activeDays = new Set<number>();
  const morningSlots = new Set<string>();
  const afternoonSlots = new Set<string>();
  const eveningSlots = new Set<string>();

  let minStartMin = Number.POSITIVE_INFINITY;
  let maxEndMin = 0;

  const byDay = new Map<number, { start: number; end: number }[]>();

  for (const s of sessions) {
    if (s.day === null || s.day < 2 || s.day > 7 || s.startMin === null || s.endMin === null) {
      continue;
    }
    activeDays.add(s.day);
    if (s.startMin < minStartMin) minStartMin = s.startMin;
    if (s.endMin > maxEndMin) maxEndMin = s.endMin;

    if (s.startMin < MORNING_END_BOUNDARY) {
      const k = `${s.day}-Sáng`;
      occupiedSlots.add(k);
      morningSlots.add(k);
    }
    if (s.endMin > MORNING_END_BOUNDARY && s.startMin < AFTERNOON_END_BOUNDARY) {
      const k = `${s.day}-Chiều`;
      occupiedSlots.add(k);
      afternoonSlots.add(k);
    }
    if (s.endMin > AFTERNOON_END_BOUNDARY) {
      eveningSlots.add(`${s.day}-Tối`);
    }

    const list = byDay.get(s.day);
    if (list) list.push({ start: s.startMin, end: s.endMin });
    else byDay.set(s.day, [{ start: s.startMin, end: s.endMin }]);
  }

  let gapMinutes = 0;
  for (const intervals of byDay.values()) {
    intervals.sort((a, b) => a.start - b.start || a.end - b.end);
    let currentEnd = intervals[0].end;
    for (let i = 1; i < intervals.length; i++) {
      const iv = intervals[i];
      if (iv.start > currentEnd) {
        gapMinutes += iv.start - currentEnd;
      }
      if (iv.end > currentEnd) {
        currentEnd = iv.end;
      }
    }
  }

  return {
    offSessions: Math.max(0, 12 - occupiedSlots.size),
    gapMinutes,
    morningSessions: morningSlots.size,
    afternoonSessions: afternoonSlots.size,
    eveningSessions: eveningSlots.size,
    maxEndMin,
    minStartMin: Number.isFinite(minStartMin) ? minStartMin : 0,
    totalDays: activeDays.size,
  };
}

export function findScheduleConflicts(orderedChoices: ScheduleCourseChoice[]): ScheduleConflictPair[] {
  const conflicts: ScheduleConflictPair[] = [];
  for (let i = 0; i < orderedChoices.length; i++) {
    const ca = orderedChoices[i];
    const sessionsA = [
      ...ca.mainOption.sessions,
      ...(ca.tnClass ? ca.tnClass.sessions : []),
    ];
    for (let j = i + 1; j < orderedChoices.length; j++) {
      const cb = orderedChoices[j];
      const sessionsB = [
        ...cb.mainOption.sessions,
        ...(cb.tnClass ? cb.tnClass.sessions : []),
      ];

      for (const a of sessionsA) {
        for (const b of sessionsB) {
          if (sessionsConflict(a, b) && a.day !== null && a.startMin !== null && a.endMin !== null && b.startMin !== null && b.endMin !== null) {
            conflicts.push({
              courseA: ca.courseCode,
              classCodeA: a.classCode,
              courseB: cb.courseCode,
              classCodeB: b.classCode,
              day: a.day,
              overlapStartMin: Math.max(a.startMin, b.startMin),
              overlapEndMin: Math.min(a.endMin, b.endMin),
            });
          }
        }
      }
    }
  }
  return conflicts;
}

export function buildScheduleOption(orderedChoices: ScheduleCourseChoice[]): ScheduleOption {
  const choices: Record<string, ScheduleCourseChoice> = {};
  const sessions: ClassSession[] = [];
  const registrationCodes: string[] = [];

  for (const ch of orderedChoices) {
    choices[ch.courseCode] = ch;
    registrationCodes.push(ch.mainOption.registrationCode);
    for (const s of ch.mainOption.sessions) sessions.push(s);
    if (ch.tnClass) {
      registrationCodes.push(ch.tnClass.classCode);
      for (const s of ch.tnClass.sessions) sessions.push(s);
    }
  }

  return {
    key: makeCourseChoiceKey(orderedChoices),
    choices,
    orderedChoices: [...orderedChoices],
    sessions,
    registrationCodes,
    stats: computeScheduleStats(sessions),
    conflicts: findScheduleConflicts(orderedChoices),
  };
}

interface CourseCombo {
  mainOption: MainOption;
  tnClass: CourseClass | null;
  sessions: ClassSession[];
}

function buildCombosForCourse(
  course: Course,
  allowed: CourseAllowedClasses | undefined,
  offSessions: Set<OffSessionKey>,
  lock?: CourseLockState
): CourseCombo[] {
  const needsTn = course.tnClasses.length > 0;

  let mainList: MainOption[];
  if (lock) {
    mainList = course.mainOptions.filter((m) => m.id === lock.mainClassCode);
  } else if (allowed) {
    mainList = course.mainOptions.filter((m) => allowed.mainIds.has(m.id));
  } else {
    mainList = course.mainOptions;
  }

  const validMains = mainList.filter((m) =>
    lock ? true : !sessionListHitsOffSession(m.sessions, offSessions)
  );

  if (!needsTn) {
    return validMains.map((m) => ({
      mainOption: m,
      tnClass: null,
      sessions: m.sessions,
    }));
  }

  let tnList: CourseClass[];
  if (lock && lock.tnClassCode) {
    tnList = course.tnClasses.filter((t) => t.classCode === lock.tnClassCode);
  } else if (allowed) {
    tnList = course.tnClasses.filter((t) => allowed.tnCodes.has(t.classCode));
  } else {
    tnList = course.tnClasses;
  }

  const validTns = tnList.filter((t) =>
    lock ? true : !sessionListHitsOffSession(t.sessions, offSessions)
  );

  const combos: CourseCombo[] = [];
  for (const m of validMains) {
    for (const t of validTns) {
      // Main and TN of the SAME course must not conflict with each other
      if (sessionListsConflict(m.sessions, t.sessions)) continue;
      combos.push({
        mainOption: m,
        tnClass: t,
        sessions: [...m.sessions, ...t.sessions],
      });
    }
  }
  return combos;
}

export interface ScheduleRunParams {
  courses: Course[];
  allowedByCourse: Record<string, CourseAllowedClasses>;
  offSessions: Set<OffSessionKey>;
  pinnedLocks?: Record<string, CourseLockState>;
  maxSolutions?: number;
}

export interface ScheduleRunResult {
  schedules: ScheduleOption[];
  searchSpace: bigint;
  truncated: boolean;
  diagnostics: ConflictDiagnostic[];
}

export function formatBigIntCount(n: bigint): string {
  return n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

export function runScheduler(params: ScheduleRunParams): ScheduleRunResult {
  const {
    courses,
    allowedByCourse,
    offSessions,
    pinnedLocks = {},
    maxSolutions = MAX_SOLUTIONS_CAP,
  } = params;

  if (courses.length === 0) {
    return {
      schedules: [],
      searchSpace: 0n,
      truncated: false,
      diagnostics: [
        {
          severity: 'info',
          title: 'Chưa chọn học phần nào',
          detail: 'Hãy tìm kiếm và thêm ít nhất 1 học phần để bắt đầu xếp thời khóa biểu.',
          courseCodes: [],
        },
      ],
    };
  }

  const courseEntries = courses.map((course) => {
    const lock = pinnedLocks[course.courseCode];
    const allowed = allowedByCourse[course.courseCode];
    const combos = buildCombosForCourse(course, allowed, offSessions, lock);
    return { course, combos, isLocked: Boolean(lock) };
  });

  // Total search space across filtered combinations
  let searchSpace = 1n;
  for (const entry of courseEntries) {
    searchSpace *= BigInt(entry.combos.length);
  }

  // If any course has 0 valid combinations, diagnose immediately
  if (searchSpace === 0n) {
    return {
      schedules: [],
      searchSpace: 0n,
      truncated: false,
      diagnostics: explainNoSchedule({
        courses,
        allowedByCourse,
        offSessions,
        pinnedLocks,
      }),
    };
  }

  // Sort courses with fewest combos first (MRV heuristic) for super fast pruning!
  const originalOrder = new Map<string, number>();
  courses.forEach((c, idx) => originalOrder.set(c.courseCode, idx));

  const sortedEntries = [...courseEntries].sort((a, b) => {
    if (a.isLocked !== b.isLocked) return a.isLocked ? -1 : 1;
    return a.combos.length - b.combos.length;
  });

  const solutions: ScheduleOption[] = [];
  let truncated = false;

  const chosen: ScheduleCourseChoice[] = new Array(sortedEntries.length);
  const chosenSessions: ClassSession[][] = new Array(sortedEntries.length);

  function backtrack(depth: number): void {
    if (solutions.length >= maxSolutions) {
      truncated = true;
      return;
    }

    if (depth === sortedEntries.length) {
      const ordered = [...chosen].sort(
        (a, b) => (originalOrder.get(a.courseCode) ?? 0) - (originalOrder.get(b.courseCode) ?? 0)
      );
      solutions.push(buildScheduleOptionFast(ordered));
      return;
    }

    const entry = sortedEntries[depth];
    const combos = entry.combos;

    for (let i = 0; i < combos.length; i++) {
      const combo = combos[i];
      let hasConflict = false;
      for (let prev = 0; prev < depth; prev++) {
        if (sessionListsConflict(combo.sessions, chosenSessions[prev])) {
          hasConflict = true;
          break;
        }
      }
      if (hasConflict) continue;

      chosen[depth] = {
        courseCode: entry.course.courseCode,
        mainOption: combo.mainOption,
        tnClass: combo.tnClass,
      };
      chosenSessions[depth] = combo.sessions;

      backtrack(depth + 1);
      if (truncated) return;
    }
  }

  backtrack(0);

  const diagnostics =
    solutions.length === 0
      ? explainNoSchedule({ courses, allowedByCourse, offSessions, pinnedLocks })
      : [];

  return {
    schedules: solutions,
    searchSpace,
    truncated,
    diagnostics,
  };
}

// Fast builder inside backtracking loop (no O(n^2) conflict re-scan since backtracking guarantees 0 conflicts)
function buildScheduleOptionFast(orderedChoices: ScheduleCourseChoice[]): ScheduleOption {
  const choices: Record<string, ScheduleCourseChoice> = {};
  const sessions: ClassSession[] = [];
  const registrationCodes: string[] = [];

  for (const ch of orderedChoices) {
    choices[ch.courseCode] = ch;
    registrationCodes.push(ch.mainOption.registrationCode);
    for (const s of ch.mainOption.sessions) sessions.push(s);
    if (ch.tnClass) {
      registrationCodes.push(ch.tnClass.classCode);
      for (const s of ch.tnClass.sessions) sessions.push(s);
    }
  }

  return {
    key: makeCourseChoiceKey(orderedChoices),
    choices,
    orderedChoices,
    sessions,
    registrationCodes,
    stats: computeScheduleStats(sessions),
    conflicts: [],
  };
}

export function sortSchedules(
  schedules: ScheduleOption[],
  criteria: SortCriteria
): ScheduleOption[] {
  const copy = [...schedules];
  copy.sort((a, b) => {
    const sa = a.stats;
    const sb = b.stats;
    switch (criteria) {
      case 'offSessions':
        return (
          sb.offSessions - sa.offSessions ||
          sa.gapMinutes - sb.gapMinutes ||
          sa.totalDays - sb.totalDays
        );
      case 'gapMinutes':
        return (
          sa.gapMinutes - sb.gapMinutes ||
          sb.offSessions - sa.offSessions ||
          sa.totalDays - sb.totalDays
        );
      case 'morning':
        return (
          sb.morningSessions - sa.morningSessions ||
          sa.afternoonSessions - sb.afternoonSessions ||
          sa.gapMinutes - sb.gapMinutes
        );
      case 'afternoon':
        return (
          sb.afternoonSessions - sa.afternoonSessions ||
          sa.morningSessions - sb.morningSessions ||
          sa.gapMinutes - sb.gapMinutes
        );
      case 'earlyEnd':
        return (
          sa.maxEndMin - sb.maxEndMin ||
          sa.gapMinutes - sb.gapMinutes ||
          sb.offSessions - sa.offSessions
        );
      case 'lateStart':
        return (
          sb.minStartMin - sa.minStartMin ||
          sa.gapMinutes - sb.gapMinutes ||
          sb.offSessions - sa.offSessions
        );
      default:
        return 0;
    }
  });
  return copy;
}

export function explainNoSchedule(params: {
  courses: Course[];
  allowedByCourse: Record<string, CourseAllowedClasses>;
  offSessions: Set<OffSessionKey>;
  pinnedLocks?: Record<string, CourseLockState>;
}): ConflictDiagnostic[] {
  const { courses, allowedByCourse, offSessions, pinnedLocks = {} } = params;
  const diagnostics: ConflictDiagnostic[] = [];

  // 1. Check per-course availability
  for (const course of courses) {
    const allowed = allowedByCourse[course.courseCode];
    const lock = pinnedLocks[course.courseCode];
    const needsTn = course.tnClasses.length > 0;

    if (lock) {
      const mainExists = course.mainOptions.some((m) => m.id === lock.mainClassCode);
      const tnExists = !needsTn || !lock.tnClassCode || course.tnClasses.some((t) => t.classCode === lock.tnClassCode);
      if (!mainExists || !tnExists) {
        diagnostics.push({
          severity: 'error',
          title: `Lớp đã khóa của ${course.courseCode} không hợp lệ`,
          detail: `Mã lớp đang khóa (${lock.mainClassCode}${lock.tnClassCode ? ` / TN ${lock.tnClassCode}` : ''}) không còn tồn tại trong học phần.`,
          courseCodes: [course.courseCode],
        });
      }
      continue;
    }

    const selectedMain = allowed
      ? course.mainOptions.filter((m) => allowed.mainIds.has(m.id))
      : course.mainOptions;
    const selectedTn = allowed
      ? course.tnClasses.filter((t) => allowed.tnCodes.has(t.classCode))
      : course.tnClasses;

    if (selectedMain.length === 0) {
      diagnostics.push({
        severity: 'error',
        title: `${course.courseCode} chưa chọn lớp LT/BT`,
        detail: `Môn ${course.courseName} không có lớp chính nào được chọn. Hãy bấm "Chọn lớp" để tick ít nhất 1 lớp.`,
        courseCodes: [course.courseCode],
      });
      continue;
    }

    if (needsTn && selectedTn.length === 0) {
      diagnostics.push({
        severity: 'error',
        title: `${course.courseCode} chưa chọn lớp TN`,
        detail: `Môn ${course.courseName} yêu cầu đăng ký kèm lớp thí nghiệm (TN), nhưng bạn chưa chọn lớp TN nào.`,
        courseCodes: [course.courseCode],
      });
      continue;
    }

    const afterOffMain = selectedMain.filter((m) => !sessionListHitsOffSession(m.sessions, offSessions));
    if (afterOffMain.length === 0) {
      diagnostics.push({
        severity: 'error',
        title: `Buổi nghỉ đã chặn toàn bộ lớp của ${course.courseCode}`,
        detail: `Tất cả ${selectedMain.length} lớp LT/BT đã chọn của môn ${course.courseName} đều rơi vào các buổi nghỉ bạn đã đánh dấu.`,
        courseCodes: [course.courseCode],
      });
      continue;
    }

    if (needsTn) {
      const afterOffTn = selectedTn.filter((t) => !sessionListHitsOffSession(t.sessions, offSessions));
      if (afterOffTn.length === 0) {
        diagnostics.push({
          severity: 'error',
          title: `Buổi nghỉ đã chặn toàn bộ lớp TN của ${course.courseCode}`,
          detail: `Tất cả ${selectedTn.length} lớp thí nghiệm (TN) đã chọn của môn ${course.courseName} đều rơi vào buổi nghỉ.`,
          courseCodes: [course.courseCode],
        });
        continue;
      }

      const selfCompatible = afterOffMain.some((m) =>
        afterOffTn.some((t) => !sessionListsConflict(m.sessions, t.sessions))
      );
      if (!selfCompatible) {
        diagnostics.push({
          severity: 'error',
          title: `Lớp LT/BT và TN của ${course.courseCode} luôn trùng nhau`,
          detail: `Mọi cặp lớp LT/BT và TN khả dụng của môn ${course.courseName} đều bị trùng giờ học. Hãy mở rộng thêm lựa chọn lớp.`,
          courseCodes: [course.courseCode],
        });
      }
    }
  }

  // 2. Check locked pairs conflict
  const lockedCodes = Object.keys(pinnedLocks);
  for (let i = 0; i < lockedCodes.length; i++) {
    const codeA = lockedCodes[i];
    const courseA = courses.find((c) => c.courseCode === codeA);
    if (!courseA) continue;
    const combosA = buildCombosForCourse(courseA, allowedByCourse[codeA], offSessions, pinnedLocks[codeA]);
    if (combosA.length === 0) continue;

    for (let j = i + 1; j < lockedCodes.length; j++) {
      const codeB = lockedCodes[j];
      const courseB = courses.find((c) => c.courseCode === codeB);
      if (!courseB) continue;
      const combosB = buildCombosForCourse(courseB, allowedByCourse[codeB], offSessions, pinnedLocks[codeB]);
      if (combosB.length === 0) continue;

      if (sessionListsConflict(combosA[0].sessions, combosB[0].sessions)) {
        diagnostics.push({
          severity: 'error',
          title: `Hai môn đang khóa bị trùng lịch: ${codeA} ↔ ${codeB}`,
          detail: `Lớp đang khóa của ${codeA} (${pinnedLocks[codeA].mainClassCode}) và ${codeB} (${pinnedLocks[codeB].mainClassCode}) bị trùng giờ học.`,
          courseCodes: [codeA, codeB],
        });
      }
    }
  }

  // 3. Pairwise incompatibility diagnostics
  const validEntries = courses.map((course) => ({
    course,
    combos: buildCombosForCourse(course, allowedByCourse[course.courseCode], offSessions, pinnedLocks[course.courseCode]),
  }));

  for (let i = 0; i < validEntries.length; i++) {
    const ea = validEntries[i];
    if (ea.combos.length === 0) continue;
    for (let j = i + 1; j < validEntries.length; j++) {
      const eb = validEntries[j];
      if (eb.combos.length === 0) continue;

      let hasCompatiblePair = false;
      for (let a = 0; a < ea.combos.length && !hasCompatiblePair; a++) {
        for (let b = 0; b < eb.combos.length; b++) {
          if (!sessionListsConflict(ea.combos[a].sessions, eb.combos[b].sessions)) {
            hasCompatiblePair = true;
            break;
          }
        }
      }

      if (!hasCompatiblePair) {
        diagnostics.push({
          severity: 'error',
          title: `Xung đột cặp môn: ${ea.course.courseCode} ↔ ${eb.course.courseCode}`,
          detail: `Không có cặp lớp nào giữa ${ea.course.courseName} và ${eb.course.courseName} tránh được trùng lịch học.`,
          courseCodes: [ea.course.courseCode, eb.course.courseCode],
        });
      }
    }
  }

  // 4. General fallback if every pair works but triple/higher combination conflicts
  if (diagnostics.length === 0) {
    diagnostics.push({
      severity: 'warning',
      title: 'Tổ hợp từ 3 môn trở lên bị trùng lịch',
      detail:
        'Từng cặp môn riêng lẻ vẫn có thể xếp được, nhưng không tồn tại lịch học thỏa mãn đồng thời tất cả các môn và buổi nghỉ hiện tại. Hãy bớt buổi nghỉ, bỏ khóa bớt lớp hoặc mở thêm lựa chọn lớp.',
      courseCodes: courses.map((c) => c.courseCode),
    });
  }

  return diagnostics;
}

export function scheduleMatchesLocks(
  schedule: ScheduleOption,
  locks: Record<string, CourseLockState>
): boolean {
  for (const [courseCode, lock] of Object.entries(locks)) {
    const ch = schedule.choices[courseCode];
    if (!ch) return false;
    if (ch.mainOption.id !== lock.mainClassCode) return false;
    if (lock.tnClassCode !== null && ch.tnClass?.classCode !== lock.tnClassCode) return false;
  }
  return true;
}

export function filterSchedulesByLocks(
  schedules: ScheduleOption[],
  locks: Record<string, CourseLockState>
): ScheduleOption[] {
  if (Object.keys(locks).length === 0) return schedules;
  return schedules.filter((s) => scheduleMatchesLocks(s, locks));
}

export function pickRandomSchedule(
  schedules: ScheduleOption[],
  currentKey: string | null,
  locks: Record<string, CourseLockState>
): { schedule: ScheduleOption | null; indexInSchedules: number; poolSize: number } {
  const candidates: { schedule: ScheduleOption; idx: number }[] = [];
  for (let i = 0; i < schedules.length; i++) {
    const s = schedules[i];
    if (scheduleMatchesLocks(s, locks)) {
      candidates.push({ schedule: s, idx: i });
    }
  }

  if (candidates.length === 0) {
    return { schedule: null, indexInSchedules: -1, poolSize: 0 };
  }
  if (candidates.length === 1) {
    return { schedule: candidates[0].schedule, indexInSchedules: candidates[0].idx, poolSize: 1 };
  }

  const others = currentKey ? candidates.filter((c) => c.schedule.key !== currentKey) : candidates;
  const pickPool = others.length > 0 ? others : candidates;
  const chosen = pickPool[Math.floor(Math.random() * pickPool.length)];
  return {
    schedule: chosen.schedule,
    indexInSchedules: chosen.idx,
    poolSize: candidates.length,
  };
}

export function getCompatibleOptionsForCourse(params: {
  course: Course;
  currentSchedule: ScheduleOption;
  allowed?: CourseAllowedClasses;
  offSessions: Set<OffSessionKey>;
  pinnedLocks: Record<string, CourseLockState>;
}): CourseSwitchOptions {
  const { course, currentSchedule, allowed, offSessions, pinnedLocks } = params;
  const currentChoice = currentSchedule.choices[course.courseCode];

  // Build session maps for locked other courses & all other courses
  const lockedOtherCourses: { courseCode: string; sessions: ClassSession[] }[] = [];
  const allOtherCourses: { courseCode: string; sessions: ClassSession[] }[] = [];

  for (const ch of currentSchedule.orderedChoices) {
    if (ch.courseCode === course.courseCode) continue;
    const combined = [
      ...ch.mainOption.sessions,
      ...(ch.tnClass ? ch.tnClass.sessions : []),
    ];
    allOtherCourses.push({ courseCode: ch.courseCode, sessions: combined });
    if (pinnedLocks[ch.courseCode]) {
      lockedOtherCourses.push({ courseCode: ch.courseCode, sessions: combined });
    }
  }

  const ownTnSessions = currentChoice?.tnClass?.sessions ?? [];
  const ownMainSessions = currentChoice?.mainOption.sessions ?? [];

  const mainOptions: SwitchOptionItem[] = course.mainOptions.map((opt) => {
    const conflictsWithLocked = lockedOtherCourses
      .filter((o) => sessionListsConflict(opt.sessions, o.sessions))
      .map((o) => o.courseCode);
    const conflictsWithOther = allOtherCourses
      .filter((o) => sessionListsConflict(opt.sessions, o.sessions))
      .map((o) => o.courseCode);
    if (ownTnSessions.length > 0 && sessionListsConflict(opt.sessions, ownTnSessions)) {
      if (!conflictsWithOther.includes(`${course.courseCode} (TN)`)) {
        conflictsWithOther.push(`${course.courseCode} (TN)`);
      }
    }

    return {
      kind: 'main',
      code: opt.registrationCode,
      label: opt.label,
      shortTime: opt.shortTime,
      room: opt.roomSummary,
      classType: opt.kind === 'BT_WITH_LT' ? 'BT+LT' : opt.primaryClass.classType,
      warnings: opt.warnings,
      compatibleWithLocks: conflictsWithLocked.length === 0,
      compatibleWithAll: conflictsWithOther.length === 0,
      conflictsWithLocked,
      conflictsWithOther,
      blockedByOffSession: sessionListHitsOffSession(opt.sessions, offSessions),
      isAllowed: allowed ? allowed.mainIds.has(opt.id) : true,
      isCurrent: currentChoice?.mainOption.id === opt.id,
    };
  });

  const tnOptions: SwitchOptionItem[] = course.tnClasses.map((tn) => {
    const shortTime = tn.sessions
      .filter((s) => s.day !== null && s.startMin !== null && s.endMin !== null)
      .map((s) => `${formatDayShort(s.day)} ${formatMinutesToHHMM(s.startMin)}-${formatMinutesToHHMM(s.endMin)}`)
      .join(', ') || 'Chưa xếp lịch';
    const room = Array.from(new Set(tn.sessions.map((s) => s.room).filter(Boolean))).join(', ');

    const conflictsWithLocked = lockedOtherCourses
      .filter((o) => sessionListsConflict(tn.sessions, o.sessions))
      .map((o) => o.courseCode);
    const conflictsWithOther = allOtherCourses
      .filter((o) => sessionListsConflict(tn.sessions, o.sessions))
      .map((o) => o.courseCode);
    if (ownMainSessions.length > 0 && sessionListsConflict(tn.sessions, ownMainSessions)) {
      if (!conflictsWithOther.includes(`${course.courseCode} (LT/BT)`)) {
        conflictsWithOther.push(`${course.courseCode} (LT/BT)`);
      }
    }

    return {
      kind: 'tn',
      code: tn.classCode,
      label: `${tn.classCode} (TN) · ${shortTime}`,
      shortTime,
      room,
      classType: 'TN',
      warnings: tn.warnings,
      compatibleWithLocks: conflictsWithLocked.length === 0,
      compatibleWithAll: conflictsWithOther.length === 0,
      conflictsWithLocked,
      conflictsWithOther,
      blockedByOffSession: sessionListHitsOffSession(tn.sessions, offSessions),
      isAllowed: allowed ? allowed.tnCodes.has(tn.classCode) : true,
      isCurrent: currentChoice?.tnClass?.classCode === tn.classCode,
    };
  });

  return {
    courseCode: course.courseCode,
    mainOptions,
    tnOptions,
  };
}

export function swapCourseClass(params: {
  courseCode: string;
  kind: 'main' | 'tn';
  classCode: string;
  currentSchedule: ScheduleOption;
  courses: Course[];
  allowedByCourse: Record<string, CourseAllowedClasses>;
  offSessions: Set<OffSessionKey>;
  pinnedLocks: Record<string, CourseLockState>;
}): {
  updatedSchedule: ScheduleOption;
  autoAdjusted: boolean;
  hasConflict: boolean;
  note: string | null;
} {
  const {
    courseCode,
    kind,
    classCode,
    currentSchedule,
    courses,
    allowedByCourse,
    offSessions,
    pinnedLocks,
  } = params;

  const targetCourse = courses.find((c) => c.courseCode === courseCode);
  if (!targetCourse) {
    return {
      updatedSchedule: currentSchedule,
      autoAdjusted: false,
      hasConflict: false,
      note: 'Không tìm thấy học phần cần đổi lớp.',
    };
  }

  const prevChoice = currentSchedule.choices[courseCode];
  if (!prevChoice) {
    return {
      updatedSchedule: currentSchedule,
      autoAdjusted: false,
      hasConflict: false,
      note: 'Học phần không có trong thời khóa biểu hiện tại.',
    };
  }

  const newMain =
    kind === 'main'
      ? targetCourse.mainOptions.find((m) => m.id === classCode) ?? prevChoice.mainOption
      : prevChoice.mainOption;
  const newTn =
    kind === 'tn'
      ? targetCourse.tnClasses.find((t) => t.classCode === classCode) ?? prevChoice.tnClass
      : prevChoice.tnClass;

  // 1. Try direct swap keeping all other courses unchanged
  const directChoices = currentSchedule.orderedChoices.map((ch) =>
    ch.courseCode === courseCode
      ? { courseCode, mainOption: newMain, tnClass: newTn }
      : ch
  );
  const directSchedule = buildScheduleOption(directChoices);
  if (directSchedule.conflicts.length === 0) {
    return {
      updatedSchedule: directSchedule,
      autoAdjusted: false,
      hasConflict: false,
      note: null,
    };
  }

  // 2. If direct swap conflicts, try re-solving unlocked courses keeping this new choice & all other locks pinned
  const tempLocks: Record<string, CourseLockState> = {
    ...pinnedLocks,
    [courseCode]: {
      mainClassCode: newMain.id,
      tnClassCode: newTn?.classCode ?? null,
    },
  };

  // Try keeping allowed classes first, with maxSolutions=100 for instant response
  const resolved = runScheduler({
    courses,
    allowedByCourse,
    offSessions,
    pinnedLocks: tempLocks,
    maxSolutions: 100,
  });

  if (resolved.schedules.length > 0) {
    return {
      updatedSchedule: resolved.schedules[0],
      autoAdjusted: true,
      hasConflict: false,
      note: `Đã tự động điều chỉnh các môn chưa khóa để khớp với lớp ${classCode} (${courseCode}).`,
    };
  }

  // 3. Otherwise force-apply direct schedule and flag conflict clearly so user sees exactly what overlaps
  return {
    updatedSchedule: directSchedule,
    autoAdjusted: false,
    hasConflict: true,
    note: `Lớp ${classCode} (${courseCode}) bị trùng lịch với lớp khác đang có/đang khóa (${directSchedule.conflicts.length} xung đột).`,
  };
}

export function parseRawClassCodes(rawInput: string): string[] {
  const tokens = rawInput.split(/[\s,;|\n\r]+/);
  const seen = new Set<string>();
  const result: string[] = [];
  for (const token of tokens) {
    const cleaned = token.trim();
    if (!cleaned || seen.has(cleaned)) continue;
    seen.add(cleaned);
    result.push(cleaned);
  }
  return result;
}

export interface ResolvedClassCodeEntry {
  inputCode: string;
  course: Course;
  kind: 'main' | 'tn';
  mainOption?: MainOption;
  tnClass?: CourseClass;
  note?: string;
}

export function resolveClassCodesFromWorkbook(
  workbook: ParsedWorkbook,
  rawInput: string
): {
  resolved: ResolvedClassCodeEntry[];
  notFoundCodes: string[];
  notes: string[];
} {
  const tokens = parseRawClassCodes(rawInput);
  if (tokens.length === 0) {
    return { resolved: [], notFoundCodes: [], notes: [] };
  }

  const mainIndex = new Map<string, { course: Course; mainOption: MainOption }>();
  const tnIndex = new Map<string, { course: Course; tnClass: CourseClass }>();
  const parentLtIndex = new Map<
    string,
    { course: Course; ltClass: CourseClass; children: MainOption[] }
  >();

  for (const course of workbook.courses) {
    for (const opt of course.mainOptions) {
      mainIndex.set(opt.id, { course, mainOption: opt });
      if (opt.registrationCode !== opt.id) {
        mainIndex.set(opt.registrationCode, { course, mainOption: opt });
      }
    }
    for (const tn of course.tnClasses) {
      tnIndex.set(tn.classCode, { course, tnClass: tn });
    }
    for (const grp of course.ltGroups) {
      if (grp.ltClass && grp.children.length > 0 && !mainIndex.has(grp.ltClass.classCode)) {
        parentLtIndex.set(grp.ltClass.classCode, {
          course,
          ltClass: grp.ltClass,
          children: grp.children,
        });
      }
    }
  }

  const resolved: ResolvedClassCodeEntry[] = [];
  const notFoundCodes: string[] = [];
  const notes: string[] = [];

  for (const code of tokens) {
    const mainMatch = mainIndex.get(code);
    if (mainMatch) {
      resolved.push({
        inputCode: code,
        course: mainMatch.course,
        kind: 'main',
        mainOption: mainMatch.mainOption,
      });
      continue;
    }

    const tnMatch = tnIndex.get(code);
    if (tnMatch) {
      resolved.push({
        inputCode: code,
        course: tnMatch.course,
        kind: 'tn',
        tnClass: tnMatch.tnClass,
      });
      continue;
    }

    const ltMatch = parentLtIndex.get(code);
    if (ltMatch) {
      const preferred =
        ltMatch.children.find((c) => !c.warnings.some((w) => w.kind === 'cancelled')) ??
        ltMatch.children[0];
      const note = `Mã LT ${code} (${ltMatch.course.courseCode}) cần kèm lớp BT — đã tự ghép với BT ${preferred.registrationCode}.`;
      notes.push(note);
      resolved.push({
        inputCode: code,
        course: ltMatch.course,
        kind: 'main',
        mainOption: preferred,
        note,
      });
      continue;
    }

    notFoundCodes.push(code);
  }

  return { resolved, notFoundCodes, notes };
}

function buildDefaultAllowedForCourse(course: Course): CourseAllowedClasses {
  const nonCancelledMain = course.mainOptions
    .filter((m) => !m.warnings.some((w) => w.kind === 'cancelled'))
    .map((m) => m.id);
  const mainIds = new Set(
    nonCancelledMain.length > 0 ? nonCancelledMain : course.mainOptions.map((m) => m.id)
  );
  const nonCancelledTn = course.tnClasses
    .filter((t) => !t.warnings.some((w) => w.kind === 'cancelled'))
    .map((t) => t.classCode);
  const tnCodes = new Set(
    nonCancelledTn.length > 0 ? nonCancelledTn : course.tnClasses.map((t) => t.classCode)
  );
  return { mainIds, tnCodes };
}

export function buildScheduleFromClassCodes(params: {
  workbook: ParsedWorkbook;
  rawInput: string;
  mode: 'merge' | 'replace';
  currentSchedule: ScheduleOption | null;
  selectedCourseCodes: string[];
  allowedByCourse: Record<string, CourseAllowedClasses>;
  pinnedLocks: Record<string, CourseLockState>;
  offSessions: Set<OffSessionKey>;
}): {
  schedule: ScheduleOption | null;
  nextSelectedCourseCodes: string[];
  nextAllowedByCourse: Record<string, CourseAllowedClasses>;
  nextPinnedLocks: Record<string, CourseLockState>;
  result: ClassCodeImportResult;
} {
  const {
    workbook,
    rawInput,
    mode,
    currentSchedule,
    allowedByCourse,
    pinnedLocks,
    offSessions,
  } = params;

  const { resolved, notFoundCodes, notes } = resolveClassCodesFromWorkbook(workbook, rawInput);
  if (resolved.length === 0) {
    return {
      schedule: null,
      nextSelectedCourseCodes: params.selectedCourseCodes,
      nextAllowedByCourse: allowedByCourse,
      nextPinnedLocks: pinnedLocks,
      result: {
        appliedCodes: [],
        addedCourses: [],
        updatedCourses: [],
        notFoundCodes,
        notes:
          notFoundCodes.length > 0
            ? [`Không tìm thấy mã lớp nào khớp trong dữ liệu học kỳ hiện tại.`]
            : ['Hãy nhập ít nhất 1 mã lớp (cách nhau bằng dấu phẩy, khoảng trắng hoặc xuống dòng).'],
        hasConflict: false,
        conflictCount: 0,
        mode,
      },
    };
  }

  // Group resolved codes by courseCode (last entered wins if user specifies duplicates for same course)
  const grouped = new Map<
    string,
    { course: Course; mainOption?: MainOption; tnClass?: CourseClass }
  >();
  const courseOrderFromInput: string[] = [];

  for (const entry of resolved) {
    const code = entry.course.courseCode;
    let bucket = grouped.get(code);
    if (!bucket) {
      bucket = { course: entry.course };
      grouped.set(code, bucket);
      courseOrderFromInput.push(code);
    }
    if (entry.kind === 'main' && entry.mainOption) {
      if (bucket.mainOption && bucket.mainOption.id !== entry.mainOption.id) {
        notes.push(
          `Học phần ${code} có nhiều mã lớp chính — ưu tiên mã nhập sau: ${entry.mainOption.registrationCode}.`
        );
      }
      bucket.mainOption = entry.mainOption;
    }
    if (entry.kind === 'tn' && entry.tnClass) {
      if (bucket.tnClass && bucket.tnClass.classCode !== entry.tnClass.classCode) {
        notes.push(
          `Học phần ${code} có nhiều mã TN — ưu tiên mã nhập sau: ${entry.tnClass.classCode}.`
        );
      }
      bucket.tnClass = entry.tnClass;
    }
  }

  const nextChoiceMap = new Map<string, ScheduleCourseChoice>();
  const nextOrder: string[] = [];

  const prevExistingSet = new Set<string>();
  if (mode === 'merge' && currentSchedule) {
    for (const ch of currentSchedule.orderedChoices) {
      nextChoiceMap.set(ch.courseCode, ch);
      nextOrder.push(ch.courseCode);
      prevExistingSet.add(ch.courseCode);
    }
  }

  // Helper to collect already committed sessions (excluding a given courseCode)
  const getCommittedSessions = (excludeCourse: string): ClassSession[] => {
    const list: ClassSession[] = [];
    for (const [cCode, ch] of nextChoiceMap.entries()) {
      if (cCode === excludeCourse) continue;
      for (const s of ch.mainOption.sessions) list.push(s);
      if (ch.tnClass) {
        for (const s of ch.tnClass.sessions) list.push(s);
      }
    }
    return list;
  };

  const addedCourses: string[] = [];
  const updatedCourses: string[] = [];
  const appliedCodes: string[] = [];
  const nextAllowedByCourse: Record<string, CourseAllowedClasses> =
    mode === 'merge' ? { ...allowedByCourse } : {};
  const nextPinnedLocks: Record<string, CourseLockState> =
    mode === 'merge' ? { ...pinnedLocks } : {};

  // Clean up locks in merge mode for courses that aren't in currentSchedule
  if (mode === 'merge') {
    for (const lockedCode of Object.keys(nextPinnedLocks)) {
      if (!nextChoiceMap.has(lockedCode) && !grouped.has(lockedCode)) {
        delete nextPinnedLocks[lockedCode];
      }
    }
  }

  for (const courseCode of courseOrderFromInput) {
    const bucket = grouped.get(courseCode)!;
    const { course } = bucket;
    const existingChoice = mode === 'merge' ? nextChoiceMap.get(courseCode) : undefined;
    const otherSessions = getCommittedSessions(courseCode);

    // Determine main option
    let mainOption = bucket.mainOption ?? existingChoice?.mainOption;
    if (!mainOption) {
      const refSessions = bucket.tnClass
        ? [...otherSessions, ...bucket.tnClass.sessions]
        : otherSessions;
      const candidates = course.mainOptions.filter(
        (m) => !m.warnings.some((w) => w.kind === 'cancelled')
      );
      const pool = candidates.length > 0 ? candidates : course.mainOptions;
      mainOption =
        pool.find(
          (m) =>
            !sessionListsConflict(m.sessions, refSessions) &&
            !sessionListHitsOffSession(m.sessions, offSessions)
        ) ??
        pool.find((m) => !sessionListsConflict(m.sessions, refSessions)) ??
        pool[0];

      if (mainOption) {
        notes.push(
          `Môn ${courseCode} mới nhập mã TN — đã tự ghép lớp chính ${mainOption.registrationCode}.`
        );
      }
    }

    if (!mainOption) continue;

    // Determine TN class if course has TN classes
    let tnClass: CourseClass | null = bucket.tnClass ?? existingChoice?.tnClass ?? null;
    if (course.tnClasses.length > 0 && !tnClass) {
      const refSessions = [...otherSessions, ...mainOption.sessions];
      const candidates = course.tnClasses.filter(
        (t) => !t.warnings.some((w) => w.kind === 'cancelled')
      );
      const pool = candidates.length > 0 ? candidates : course.tnClasses;
      tnClass =
        pool.find(
          (t) =>
            !sessionListsConflict(t.sessions, refSessions) &&
            !sessionListHitsOffSession(t.sessions, offSessions)
        ) ??
        pool.find((t) => !sessionListsConflict(t.sessions, refSessions)) ??
        pool[0];

      if (tnClass) {
        notes.push(
          `Môn ${courseCode} cần thí nghiệm — đã tự ghép lớp TN ${tnClass.classCode}.`
        );
      }
    }

    const choice: ScheduleCourseChoice = { courseCode, mainOption, tnClass };
    nextChoiceMap.set(courseCode, choice);
    if (!nextOrder.includes(courseCode)) {
      nextOrder.push(courseCode);
    }

    if (prevExistingSet.has(courseCode)) {
      updatedCourses.push(courseCode);
    } else {
      addedCourses.push(courseCode);
    }

    if (bucket.mainOption) appliedCodes.push(bucket.mainOption.registrationCode);
    if (bucket.tnClass) appliedCodes.push(bucket.tnClass.classCode);

    // Ensure entered classes exist inside allowedByCourse so ClassPicker & Random stay consistent
    const prevAllowed = nextAllowedByCourse[courseCode];
    const allowed: CourseAllowedClasses = prevAllowed
      ? {
          mainIds: new Set(prevAllowed.mainIds),
          tnCodes: new Set(prevAllowed.tnCodes),
        }
      : buildDefaultAllowedForCourse(course);
    allowed.mainIds.add(mainOption.id);
    if (tnClass) allowed.tnCodes.add(tnClass.classCode);
    nextAllowedByCourse[courseCode] = allowed;

    // Auto-lock entered courses with their active choice
    nextPinnedLocks[courseCode] = {
      mainClassCode: mainOption.id,
      tnClassCode: tnClass?.classCode ?? null,
    };
  }

  const orderedChoices: ScheduleCourseChoice[] = [];
  for (const code of nextOrder) {
    const ch = nextChoiceMap.get(code);
    if (ch) orderedChoices.push(ch);
  }

  const schedule = buildScheduleOption(orderedChoices);

  return {
    schedule,
    nextSelectedCourseCodes: orderedChoices.map((c) => c.courseCode),
    nextAllowedByCourse,
    nextPinnedLocks,
    result: {
      appliedCodes: Array.from(new Set(appliedCodes)),
      addedCourses,
      updatedCourses,
      notFoundCodes,
      notes,
      hasConflict: schedule.conflicts.length > 0,
      conflictCount: schedule.conflicts.length,
      mode,
    },
  };
}

export function scoreScheduleSimilarity(
  schedule: ScheduleOption,
  prevChoices: Record<string, ScheduleCourseChoice>
): number {
  let score = 0;
  for (const courseCode of Object.keys(prevChoices)) {
    const prev = prevChoices[courseCode];
    const cur = schedule.choices[courseCode];
    if (!cur) continue;
    if (cur.mainOption.id === prev.mainOption.id) {
      score += 2;
    }
    if ((cur.tnClass?.classCode ?? null) === (prev.tnClass?.classCode ?? null)) {
      score += 1;
    }
  }
  return score;
}

export function prioritizeSimilarSchedules(
  schedules: ScheduleOption[],
  prevSchedule: ScheduleOption | null
): { schedules: ScheduleOption[]; preservedExactCount: number } {
  if (!prevSchedule || schedules.length <= 1) {
    return { schedules, preservedExactCount: 0 };
  }

  const prevChoices = prevSchedule.choices;
  let maxScore = 0;
  const scores = new Array<number>(schedules.length);

  for (let i = 0; i < schedules.length; i++) {
    const s = scoreScheduleSimilarity(schedules[i], prevChoices);
    scores[i] = s;
    if (s > maxScore) maxScore = s;
  }

  if (maxScore === 0) {
    return { schedules, preservedExactCount: 0 };
  }

  const topMatches: ScheduleOption[] = [];
  const rest: ScheduleOption[] = [];

  for (let i = 0; i < schedules.length; i++) {
    if (scores[i] === maxScore) {
      topMatches.push(schedules[i]);
    } else {
      rest.push(schedules[i]);
    }
  }

  return {
    schedules: [...topMatches, ...rest],
    preservedExactCount: topMatches.length,
  };
}
