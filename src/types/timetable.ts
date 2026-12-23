export type SpecialWarningKind =
  | 'cancelled'
  | 'full'
  | 'elitech'
  | 'sie'
  | 'freshman'
  | 'foreign';

export interface SpecialWarning {
  kind: SpecialWarningKind;
  label: string;
  detail?: string;
}

export type DayNumber = 2 | 3 | 4 | 5 | 6 | 7;
export type SessionShift = 'Sáng' | 'Chiều';
export type OffSessionKey = `${DayNumber}-${SessionShift}`;

export interface ClassSession {
  id: string;
  classCode: string;
  companionCode: string;
  courseCode: string;
  courseName: string;
  courseNameEn: string;
  credits: string;
  creditCount: number;
  faculty: string;
  note: string;
  sessionOrder: string;
  day: number | null;
  dayRaw: string;
  timeRange: string;
  startMin: number | null;
  endMin: number | null;
  periodStart: string;
  periodEnd: string;
  shift: 'Sáng' | 'Chiều' | 'Tối' | '';
  weeksRaw: string;
  weekMask: bigint;
  room: string;
  needLabRaw: string;
  enrolled: number;
  maxCapacity: number;
  status: string;
  classType: string;
  openBatch: string;
  programCode: string;
  teachingType: string;
}

export interface CourseClass {
  classCode: string;
  companionCode: string;
  courseCode: string;
  courseName: string;
  courseNameEn: string;
  credits: string;
  creditCount: number;
  faculty: string;
  classType: string;
  note: string;
  needLab: boolean;
  enrolled: number;
  maxCapacity: number;
  status: string;
  openBatch: string;
  programCode: string;
  teachingType: string;
  sessions: ClassSession[];
  warnings: SpecialWarning[];
  hasScheduledTime: boolean;
}

export type MainOptionKind = 'LT+BT' | 'BT_WITH_LT' | 'LT' | 'OTHER';

export interface MainOption {
  id: string;
  registrationCode: string;
  courseCode: string;
  kind: MainOptionKind;
  primaryClass: CourseClass;
  parentLtClass: CourseClass | null;
  sessions: ClassSession[];
  warnings: SpecialWarning[];
  hasScheduledTime: boolean;
  label: string;
  shortTime: string;
  roomSummary: string;
}

export interface LtOptionGroup {
  ltClass: CourseClass | null;
  children: MainOption[];
}

export interface Course {
  courseCode: string;
  courseName: string;
  courseNameEn: string;
  credits: string;
  creditCount: number;
  faculties: string[];
  programs: string[];
  needLab: boolean;
  mainOptions: MainOption[];
  ltGroups: LtOptionGroup[];
  tnClasses: CourseClass[];
  allClasses: CourseClass[];
  totalClassCount: number;
  warningsSummary: SpecialWarningKind[];
}

export interface ParsedWorkbook {
  semesterTitle: string;
  semesterCode: string;
  fileName: string;
  rowCount: number;
  classCount: number;
  courseCount: number;
  courses: Course[];
  courseMap: Record<string, Course>;
}

export interface ScheduleCourseChoice {
  courseCode: string;
  mainOption: MainOption;
  tnClass: CourseClass | null;
}

export interface ScheduleStats {
  offSessions: number;
  gapMinutes: number;
  morningSessions: number;
  afternoonSessions: number;
  eveningSessions: number;
  maxEndMin: number;
  minStartMin: number;
  totalDays: number;
}

export interface ScheduleConflictPair {
  courseA: string;
  classCodeA: string;
  courseB: string;
  classCodeB: string;
  day: number;
  overlapStartMin: number;
  overlapEndMin: number;
}

export interface ScheduleOption {
  key: string;
  choices: Record<string, ScheduleCourseChoice>;
  orderedChoices: ScheduleCourseChoice[];
  sessions: ClassSession[];
  registrationCodes: string[];
  stats: ScheduleStats;
  conflicts: ScheduleConflictPair[];
}

export type SortCriteria =
  | 'offSessions'
  | 'gapMinutes'
  | 'morning'
  | 'afternoon'
  | 'earlyEnd'
  | 'lateStart';

export interface DisplaySettings {
  showRoom: boolean;
  showType: boolean;
  showTime: boolean;
  showNote: boolean;
  showWeeks: boolean;
  showClassCode: boolean;
  showCourseCode: boolean;
  colorByCourse: boolean;
  scale: number;
}

export interface ConflictDiagnostic {
  severity: 'error' | 'warning' | 'info';
  title: string;
  detail: string;
  courseCodes: string[];
}

export interface CourseLockState {
  mainClassCode: string;
  tnClassCode: string | null;
}

export interface SwitchOptionItem {
  kind: 'main' | 'tn';
  code: string;
  label: string;
  shortTime: string;
  room: string;
  classType: string;
  warnings: SpecialWarning[];
  compatibleWithLocks: boolean;
  compatibleWithAll: boolean;
  conflictsWithLocked: string[];
  conflictsWithOther: string[];
  blockedByOffSession: boolean;
  isAllowed: boolean;
  isCurrent: boolean;
}

export interface CourseSwitchOptions {
  courseCode: string;
  mainOptions: SwitchOptionItem[];
  tnOptions: SwitchOptionItem[];
}

export interface StatBreakdownItem {
  key: string;
  label: string;
  count: number;
  percent: number;
}

export interface StatsCourseRow {
  courseCode: string;
  courseName: string;
  credits: string;
  creditCount: number;
  classCount: number;
  mainOptionCount: number;
  tnClassCount: number;
  needLab: boolean;
  faculties: string[];
  programs: string[];
  fullClassCount: number;
  cancelledClassCount: number;
}

export interface WorkbookStats {
  totalRows: number;
  totalClasses: number;
  totalCourses: number;
  needLabCourses: number;
  fullClasses: number;
  cancelledClasses: number;
  byFaculty: StatBreakdownItem[];
  byClassType: StatBreakdownItem[];
  byProgram: StatBreakdownItem[];
  byStatus: StatBreakdownItem[];
  courses: StatsCourseRow[];
}

export interface CourseAllowedClasses {
  mainIds: Set<string>;
  tnCodes: Set<string>;
}

export interface ClassCodeImportResult {
  appliedCodes: string[];
  addedCourses: string[];
  updatedCourses: string[];
  notFoundCodes: string[];
  notes: string[];
  hasConflict: boolean;
  conflictCount: number;
  mode: 'merge' | 'replace';
}
