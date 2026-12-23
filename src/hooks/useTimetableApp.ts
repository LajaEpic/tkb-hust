import { useCallback, useEffect, useMemo, useState } from 'react';
import { loadDefaultWorkbook, parseUploadedFile } from '../engine/excelParser';
import {
  buildScheduleFromClassCodes,
  filterSchedulesByLocks,
  formatBigIntCount,
  getCompatibleOptionsForCourse,
  pickRandomSchedule,
  prioritizeSimilarSchedules,
  runScheduler,
  scheduleMatchesLocks,
  sortSchedules,
  swapCourseClass,
} from '../engine/scheduler';
import type {
  ClassCodeImportResult,
  ConflictDiagnostic,
  Course,
  CourseAllowedClasses,
  CourseLockState,
  CourseSwitchOptions,
  DayNumber,
  DisplaySettings,
  OffSessionKey,
  ParsedWorkbook,
  ScheduleOption,
  SortCriteria,
  WorkbookStats,
} from '../types/timetable';
import { computeWorkbookStats } from '../utils/statsUtils';

export type ThemeMode = 'light' | 'dark';
export type AppTab = 'scheduler' | 'stats';
export type AppView = 'setup' | 'results';

const THEME_STORAGE_KEY = 'tkb-hust-pro-theme';

const DEFAULT_DISPLAY_SETTINGS: DisplaySettings = {
  showRoom: true,
  showType: true,
  showTime: true,
  showNote: false,
  showWeeks: false,
  showClassCode: true,
  showCourseCode: true,
  colorByCourse: true,
  scale: 1,
};

function normalizeVi(input: string): string {
  return input
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .trim();
}

function buildInitialAllowed(course: Course): CourseAllowedClasses {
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

function readInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'light';
  try {
    const saved = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage errors
  }
  return 'light';
}

export function useTimetableApp() {
  // Theme
  const [theme, setTheme] = useState<ThemeMode>(readInitialTheme);
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Workbook loading
  const [workbook, setWorkbook] = useState<ParsedWorkbook | null>(null);
  const [workbookLoading, setWorkbookLoading] = useState<boolean>(true);
  const [workbookError, setWorkbookError] = useState<string | null>(null);

  // Navigation
  const [activeTab, setActiveTab] = useState<AppTab>('scheduler');
  const [view, setView] = useState<AppView>('setup');

  // Selected courses & search
  const [selectedCourseCodes, setSelectedCourseCodes] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [allowedByCourse, setAllowedByCourse] = useState<Record<string, CourseAllowedClasses>>({});

  // Off-session picker
  const [offSessions, setOffSessionsSet] = useState<Set<OffSessionKey>>(() => new Set());

  // Scheduling results
  const [scheduling, setScheduling] = useState<boolean>(false);
  const [schedules, setSchedules] = useState<ScheduleOption[]>([]);
  const [overrideSchedule, setOverrideSchedule] = useState<ScheduleOption | null>(null);
  const [searchSpace, setSearchSpace] = useState<bigint>(0n);
  const [truncated, setTruncated] = useState<boolean>(false);
  const [diagnostics, setDiagnostics] = useState<ConflictDiagnostic[]>([]);
  const [sortCriteria, setSortCriteria] = useState<SortCriteria>('offSessions');
  const [currentIndex, setCurrentIndex] = useState<number>(0);

  // Right-column lock & random state
  const [pinnedLocks, setPinnedLocks] = useState<Record<string, CourseLockState>>({});
  const [randomNotice, setRandomNotice] = useState<string | null>(null);

  // Direct class-code input & preserved pre-return schedule format
  const [classCodeInput, setClassCodeInput] = useState<string>('');
  const [classCodeImportResult, setClassCodeImportResult] =
    useState<ClassCodeImportResult | null>(null);
  const [lastArrangedSchedule, setLastArrangedSchedule] = useState<ScheduleOption | null>(null);

  // Display settings
  const [displaySettings, setDisplaySettings] = useState<DisplaySettings>(DEFAULT_DISPLAY_SETTINGS);

  // Modals
  const [classPickerCourseCode, setClassPickerCourseCode] = useState<string | null>(null);
  const [showClassDetails, setShowClassDetails] = useState<boolean>(false);
  const [showAutoRegModal, setShowAutoRegModal] = useState<boolean>(false);

  const applyNewWorkbook = useCallback((wb: ParsedWorkbook) => {
    setWorkbook(wb);
    setWorkbookError(null);
    setSelectedCourseCodes([]);
    setAllowedByCourse({});
    setSearchQuery('');
    setSchedules([]);
    setOverrideSchedule(null);
    setSearchSpace(0n);
    setTruncated(false);
    setDiagnostics([]);
    setCurrentIndex(0);
    setPinnedLocks({});
    setRandomNotice(null);
    setClassCodeInput('');
    setClassCodeImportResult(null);
    setLastArrangedSchedule(null);
    setView('setup');
    setClassPickerCourseCode(null);
  }, []);

  const reloadDefaultWorkbook = useCallback(async () => {
    setWorkbookLoading(true);
    setWorkbookError(null);
    try {
      const wb = await loadDefaultWorkbook();
      applyNewWorkbook(wb);
    } catch (err) {
      setWorkbookError(
        err instanceof Error ? err.message : 'Không thể tải dữ liệu thời khóa biểu mặc định.'
      );
    } finally {
      setWorkbookLoading(false);
    }
  }, [applyNewWorkbook]);

  useEffect(() => {
    void reloadDefaultWorkbook();
  }, [reloadDefaultWorkbook]);

  const uploadWorkbook = useCallback(
    async (file: File) => {
      setWorkbookLoading(true);
      setWorkbookError(null);
      try {
        const wb = await parseUploadedFile(file);
        applyNewWorkbook(wb);
      } catch (err) {
        setWorkbookError(
          err instanceof Error ? err.message : 'Không thể đọc file Excel. Hãy kiểm tra định dạng.'
        );
      } finally {
        setWorkbookLoading(false);
      }
    },
    [applyNewWorkbook]
  );

  // Derived workbook stats (lazy memo)
  const workbookStats: WorkbookStats | null = useMemo(() => {
    if (!workbook) return null;
    return computeWorkbookStats(workbook);
  }, [workbook]);

  // Selected course objects
  const selectedCourses: Course[] = useMemo(() => {
    if (!workbook) return [];
    return selectedCourseCodes
      .map((code) => workbook.courseMap[code])
      .filter((c): c is Course => Boolean(c));
  }, [workbook, selectedCourseCodes]);

  const totalCredits = useMemo(
    () => selectedCourses.reduce((sum, c) => sum + c.creditCount, 0),
    [selectedCourses]
  );

  // Course search results
  const searchResults: Course[] = useMemo(() => {
    if (!workbook) return [];
    const q = normalizeVi(searchQuery);
    if (!q) return workbook.courses.slice(0, 12);

    const selectedSet = new Set(selectedCourseCodes);
    const exactOrPrefix: Course[] = [];
    const partial: Course[] = [];

    for (const c of workbook.courses) {
      const codeNorm = normalizeVi(c.courseCode);
      const nameNorm = normalizeVi(c.courseName);
      const nameEnNorm = normalizeVi(c.courseNameEn);

      if (codeNorm.startsWith(q)) {
        exactOrPrefix.push(c);
      } else if (codeNorm.includes(q) || nameNorm.includes(q) || nameEnNorm.includes(q)) {
        partial.push(c);
      }
      if (exactOrPrefix.length + partial.length >= 40) break;
    }

    return [...exactOrPrefix, ...partial]
      .sort((a, b) => Number(selectedSet.has(a.courseCode)) - Number(selectedSet.has(b.courseCode)))
      .slice(0, 30);
  }, [workbook, searchQuery, selectedCourseCodes]);

  const addCourse = useCallback(
    (courseCode: string) => {
      if (!workbook) return;
      const course = workbook.courseMap[courseCode];
      if (!course) return;

      setSelectedCourseCodes((prev) => (prev.includes(courseCode) ? prev : [...prev, courseCode]));
      setAllowedByCourse((prev) =>
        prev[courseCode] ? prev : { ...prev, [courseCode]: buildInitialAllowed(course) }
      );
      setSearchQuery('');
      setDiagnostics([]);
    },
    [workbook]
  );

  const removeCourse = useCallback((courseCode: string) => {
    setSelectedCourseCodes((prev) => prev.filter((c) => c !== courseCode));
    setAllowedByCourse((prev) => {
      if (!prev[courseCode]) return prev;
      const next = { ...prev };
      delete next[courseCode];
      return next;
    });
    setPinnedLocks((prev) => {
      if (!prev[courseCode]) return prev;
      const next = { ...prev };
      delete next[courseCode];
      return next;
    });
    setDiagnostics([]);
  }, []);

  const clearCourses = useCallback(() => {
    setSelectedCourseCodes([]);
    setAllowedByCourse({});
    setPinnedLocks({});
    setDiagnostics([]);
    setSchedules([]);
    setOverrideSchedule(null);
    setLastArrangedSchedule(null);
    setClassCodeImportResult(null);
    setView('setup');
  }, []);

  // Allowed class toggles
  const ensureAllowed = useCallback(
    (prev: Record<string, CourseAllowedClasses>, courseCode: string): CourseAllowedClasses => {
      const existing = prev[courseCode];
      if (existing) {
        return {
          mainIds: new Set(existing.mainIds),
          tnCodes: new Set(existing.tnCodes),
        };
      }
      const course = workbook?.courseMap[courseCode];
      return course
        ? buildInitialAllowed(course)
        : { mainIds: new Set<string>(), tnCodes: new Set<string>() };
    },
    [workbook]
  );

  const toggleMainOption = useCallback(
    (courseCode: string, mainId: string) => {
      setAllowedByCourse((prev) => {
        const current = ensureAllowed(prev, courseCode);
        if (current.mainIds.has(mainId)) current.mainIds.delete(mainId);
        else current.mainIds.add(mainId);
        return { ...prev, [courseCode]: current };
      });
    },
    [ensureAllowed]
  );

  const toggleParentLtGroup = useCallback(
    (courseCode: string, parentLtClassCode: string) => {
      const course = workbook?.courseMap[courseCode];
      if (!course) return;
      const group = course.ltGroups.find((g) => g.ltClass?.classCode === parentLtClassCode);
      if (!group) return;

      setAllowedByCourse((prev) => {
        const current = ensureAllowed(prev, courseCode);
        const childIds = group.children.map((c) => c.id);
        const allSelected = childIds.every((id) => current.mainIds.has(id));
        if (allSelected) {
          for (const id of childIds) current.mainIds.delete(id);
        } else {
          for (const id of childIds) current.mainIds.add(id);
        }
        return { ...prev, [courseCode]: current };
      });
    },
    [workbook, ensureAllowed]
  );

  const toggleTnClass = useCallback(
    (courseCode: string, tnClassCode: string) => {
      setAllowedByCourse((prev) => {
        const current = ensureAllowed(prev, courseCode);
        if (current.tnCodes.has(tnClassCode)) current.tnCodes.delete(tnClassCode);
        else current.tnCodes.add(tnClassCode);
        return { ...prev, [courseCode]: current };
      });
    },
    [ensureAllowed]
  );

  const selectAllMain = useCallback(
    (courseCode: string) => {
      const course = workbook?.courseMap[courseCode];
      if (!course) return;
      setAllowedByCourse((prev) => {
        const current = ensureAllowed(prev, courseCode);
        current.mainIds = new Set(course.mainOptions.map((m) => m.id));
        return { ...prev, [courseCode]: current };
      });
    },
    [workbook, ensureAllowed]
  );

  const clearAllMain = useCallback(
    (courseCode: string) => {
      setAllowedByCourse((prev) => {
        const current = ensureAllowed(prev, courseCode);
        current.mainIds = new Set();
        return { ...prev, [courseCode]: current };
      });
    },
    [ensureAllowed]
  );

  const selectAllTn = useCallback(
    (courseCode: string) => {
      const course = workbook?.courseMap[courseCode];
      if (!course) return;
      setAllowedByCourse((prev) => {
        const current = ensureAllowed(prev, courseCode);
        current.tnCodes = new Set(course.tnClasses.map((t) => t.classCode));
        return { ...prev, [courseCode]: current };
      });
    },
    [workbook, ensureAllowed]
  );

  const clearAllTn = useCallback(
    (courseCode: string) => {
      setAllowedByCourse((prev) => {
        const current = ensureAllowed(prev, courseCode);
        current.tnCodes = new Set();
        return { ...prev, [courseCode]: current };
      });
    },
    [ensureAllowed]
  );

  const setCourseAllowedClasses = useCallback(
    (courseCode: string, nextAllowed: CourseAllowedClasses) => {
      setAllowedByCourse((prev) => ({
        ...prev,
        [courseCode]: {
          mainIds: new Set(nextAllowed.mainIds),
          tnCodes: new Set(nextAllowed.tnCodes),
        },
      }));
    },
    []
  );

  // Off-session toggles
  const toggleOffSession = useCallback((key: OffSessionKey) => {
    setOffSessionsSet((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const toggleOffDay = useCallback((day: DayNumber) => {
    setOffSessionsSet((prev) => {
      const next = new Set(prev);
      const morning: OffSessionKey = `${day}-Sáng`;
      const afternoon: OffSessionKey = `${day}-Chiều`;
      const bothOff = next.has(morning) && next.has(afternoon);
      if (bothOff) {
        next.delete(morning);
        next.delete(afternoon);
      } else {
        next.add(morning);
        next.add(afternoon);
      }
      return next;
    });
  }, []);

  const clearOffSessions = useCallback(() => {
    setOffSessionsSet(new Set());
  }, []);

  // Active schedule (override takes precedence after manual quick-switch outside original array)
  const activeSchedule: ScheduleOption | null = useMemo(() => {
    if (overrideSchedule) return overrideSchedule;
    return schedules[currentIndex] ?? null;
  }, [overrideSchedule, schedules, currentIndex]);

  // Remember the latest displayed arrangement so Back -> Re-schedule preserves format
  useEffect(() => {
    if (activeSchedule) {
      setLastArrangedSchedule(activeSchedule);
    }
  }, [activeSchedule]);

  // Run backtracking scheduler (preserves locks, format, displaySettings & sortCriteria by default)
  const runSchedule = useCallback(
    (options?: {
      nextAllowedByCourse?: Record<string, CourseAllowedClasses>;
      nextLocks?: Record<string, CourseLockState>;
      preserveLocks?: boolean;
      resetLocks?: boolean;
      stayOnResultsIfEmpty?: boolean;
    }) => {
      if (selectedCourses.length === 0) {
        setDiagnostics([
          {
            severity: 'info',
            title: 'Chưa chọn học phần nào',
            detail: 'Hãy tìm kiếm và thêm ít nhất 1 học phần để xếp thời khóa biểu.',
            courseCodes: [],
          },
        ]);
        return false;
      }

      setScheduling(true);
      const effectiveAllowed = options?.nextAllowedByCourse ?? allowedByCourse;
      const isReset = Boolean(options?.resetLocks);
      const rawLocks = isReset ? {} : options?.nextLocks ?? pinnedLocks;

      // Keep only locks that still belong to selected courses & allowed classes
      const selectedSet = new Set(selectedCourses.map((c) => c.courseCode));
      const prunedLocks: Record<string, CourseLockState> = {};
      if (!isReset) {
        for (const [code, lock] of Object.entries(rawLocks)) {
          if (!selectedSet.has(code)) continue;
          const courseAllowed = effectiveAllowed[code];
          if (courseAllowed) {
            if (!courseAllowed.mainIds.has(lock.mainClassCode)) continue;
            if (lock.tnClassCode && !courseAllowed.tnCodes.has(lock.tnClassCode)) continue;
          }
          prunedLocks[code] = lock;
        }
      }

      const referenceSchedule = isReset ? null : activeSchedule ?? lastArrangedSchedule;

      // Defer slightly so React paints loading spinner cleanly
      window.setTimeout(() => {
        try {
          const result = runScheduler({
            courses: selectedCourses,
            allowedByCourse: effectiveAllowed,
            offSessions,
            pinnedLocks: prunedLocks,
          });

          const sorted = sortSchedules(result.schedules, sortCriteria);
          const finalSchedules =
            sorted.length > 0 && referenceSchedule
              ? prioritizeSimilarSchedules(sorted, referenceSchedule).schedules
              : sorted;

          let finalDiagnostics = result.diagnostics;
          if (finalSchedules.length === 0 && Object.keys(prunedLocks).length > 0) {
            const withoutLocks = runScheduler({
              courses: selectedCourses,
              allowedByCourse: effectiveAllowed,
              offSessions,
              pinnedLocks: {},
              maxSolutions: 5,
            });
            if (withoutLocks.schedules.length > 0) {
              const lockedCodes = Object.keys(prunedLocks);
              finalDiagnostics = [
                {
                  severity: 'warning',
                  title: 'Các lớp đang khóa trước đó xung đột với thay đổi mới',
                  detail: `Các lớp đang khóa (${lockedCodes.join(', ')}) không thể ghép với môn mới hoặc buổi nghỉ hiện tại. Hãy bỏ bớt khóa ở trang TKB hoặc nhấn "Xếp mới từ đầu (bỏ khóa)".`,
                  courseCodes: lockedCodes,
                },
                ...result.diagnostics,
              ];
            }
          }

          setSchedules(finalSchedules);
          setOverrideSchedule(null);
          setSearchSpace(result.searchSpace);
          setTruncated(result.truncated);
          setDiagnostics(finalDiagnostics);
          setCurrentIndex(0);
          setPinnedLocks(prunedLocks);

          if (isReset) {
            setLastArrangedSchedule(finalSchedules[0] ?? null);
          } else if (finalSchedules.length > 0) {
            setLastArrangedSchedule(finalSchedules[0]);
          }

          if (finalSchedules.length > 0) {
            setRandomNotice(null);
            setView('results');
          } else if (!options?.stayOnResultsIfEmpty) {
            setView('setup');
          } else {
            setRandomNotice(
              finalDiagnostics[0]?.title ??
                'Không tìm thấy thời khóa biểu nào với các lớp vừa chọn.'
            );
          }
        } finally {
          setScheduling(false);
        }
      }, 10);

      return true;
    },
    [
      selectedCourses,
      allowedByCourse,
      offSessions,
      pinnedLocks,
      sortCriteria,
      activeSchedule,
      lastArrangedSchedule,
    ]
  );

  const resetAndSchedule = useCallback(() => {
    return runSchedule({ resetLocks: true });
  }, [runSchedule]);

  const applyClassCodes = useCallback(
    (rawInput: string, mode: 'merge' | 'replace' = 'merge') => {
      if (!workbook) return false;

      // Filter currentSchedule in merge mode so courses explicitly removed on Setup are not resurrected
      const rawRefSchedule = activeSchedule ?? lastArrangedSchedule;
      const selectedSet = new Set(selectedCourseCodes);
      const filteredRefSchedule: ScheduleOption | null =
        mode === 'merge' && rawRefSchedule
          ? {
              ...rawRefSchedule,
              orderedChoices: rawRefSchedule.orderedChoices.filter((ch) =>
                selectedSet.has(ch.courseCode)
              ),
            }
          : rawRefSchedule;

      const built = buildScheduleFromClassCodes({
        workbook,
        rawInput,
        mode,
        currentSchedule: filteredRefSchedule,
        selectedCourseCodes,
        allowedByCourse,
        pinnedLocks,
        offSessions,
      });

      setClassCodeImportResult(built.result);

      if (!built.schedule) {
        return false;
      }

      const nextCourses = built.nextSelectedCourseCodes
        .map((code) => workbook.courseMap[code])
        .filter((c): c is Course => Boolean(c));

      setSelectedCourseCodes(built.nextSelectedCourseCodes);
      setAllowedByCourse(built.nextAllowedByCourse);
      setPinnedLocks(built.nextPinnedLocks);
      setDiagnostics([]);
      setRandomNotice(null);

      // Refresh feasible schedules list around the updated courses & locks
      const resolved = runScheduler({
        courses: nextCourses,
        allowedByCourse: built.nextAllowedByCourse,
        offSessions,
        pinnedLocks: built.nextPinnedLocks,
      });
      const sorted = sortSchedules(resolved.schedules, sortCriteria);

      setSchedules(sorted);
      setSearchSpace(resolved.searchSpace);
      setTruncated(resolved.truncated);

      const matchIdx = sorted.findIndex((s) => s.key === built.schedule!.key);
      if (matchIdx >= 0) {
        setOverrideSchedule(null);
        setCurrentIndex(matchIdx);
      } else {
        // Always show entered classes immediately on the timetable grid even if conflicting/off-session
        setOverrideSchedule(built.schedule);
        setCurrentIndex(0);
      }

      setLastArrangedSchedule(built.schedule);
      setView('results');
      setActiveTab('scheduler');

      if (built.result.notFoundCodes.length === 0) {
        setClassCodeInput('');
      }

      return true;
    },
    [
      workbook,
      activeSchedule,
      lastArrangedSchedule,
      selectedCourseCodes,
      allowedByCourse,
      pinnedLocks,
      offSessions,
      sortCriteria,
    ]
  );

  const clearClassCodeImportResult = useCallback(() => setClassCodeImportResult(null), []);

  // Sync allowed classes from ClassPickerModal when opened from Results view
  const applyClassPickerFromResults = useCallback(
    (courseCode: string, nextAllowed?: CourseAllowedClasses) => {
      const updatedMap = nextAllowed
        ? {
            ...allowedByCourse,
            [courseCode]: {
              mainIds: new Set(nextAllowed.mainIds),
              tnCodes: new Set(nextAllowed.tnCodes),
            },
          }
        : allowedByCourse;

      if (nextAllowed) {
        setAllowedByCourse(updatedMap);
      }

      // Drop lock on this course only if its locked class was deselected
      const nextLocks = { ...pinnedLocks };
      const existingLock = nextLocks[courseCode];
      const courseAllowed = updatedMap[courseCode];
      if (existingLock && courseAllowed) {
        const mainOk = courseAllowed.mainIds.has(existingLock.mainClassCode);
        const tnOk = !existingLock.tnClassCode || courseAllowed.tnCodes.has(existingLock.tnClassCode);
        if (!mainOk || !tnOk) {
          delete nextLocks[courseCode];
          setPinnedLocks(nextLocks);
        }
      }

      runSchedule({
        nextAllowedByCourse: updatedMap,
        nextLocks,
        preserveLocks: true,
        stayOnResultsIfEmpty: true,
      });
    },
    [allowedByCourse, pinnedLocks, runSchedule]
  );

  // Sorting
  const applySort = useCallback(
    (criteria?: SortCriteria) => {
      const target = criteria ?? sortCriteria;
      if (criteria) setSortCriteria(criteria);
      setSchedules((prev) => {
        if (prev.length === 0) return prev;
        return sortSchedules(prev, target);
      });
      setOverrideSchedule(null);
      setCurrentIndex(0);
      setRandomNotice(null);
    },
    [sortCriteria]
  );

  // Pagination helpers
  const totalResults = schedules.length;

  const goPrev = useCallback(() => {
    setOverrideSchedule(null);
    setRandomNotice(null);
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const goNext = useCallback(() => {
    setOverrideSchedule(null);
    setRandomNotice(null);
    setCurrentIndex((prev) => Math.min(Math.max(0, schedules.length - 1), prev + 1));
  }, [schedules.length]);

  const goFirst = useCallback(() => {
    setOverrideSchedule(null);
    setRandomNotice(null);
    setCurrentIndex(0);
  }, []);

  const goToPage = useCallback(
    (pageOneBased: number) => {
      if (schedules.length === 0) return;
      const clamped = Math.min(Math.max(1, Math.floor(pageOneBased)), schedules.length);
      setOverrideSchedule(null);
      setRandomNotice(null);
      setCurrentIndex(clamped - 1);
    },
    [schedules.length]
  );

  // Display settings
  const updateDisplaySettings = useCallback((patch: Partial<DisplaySettings>) => {
    setDisplaySettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetDisplaySettings = useCallback(() => {
    setDisplaySettings(DEFAULT_DISPLAY_SETTINGS);
  }, []);

  // Derived boolean lock map for easy checkbox binding
  const locks: Record<string, boolean> = useMemo(() => {
    const map: Record<string, boolean> = {};
    for (const code of Object.keys(pinnedLocks)) {
      map[code] = true;
    }
    return map;
  }, [pinnedLocks]);

  const lockedCount = useMemo(() => Object.keys(pinnedLocks).length, [pinnedLocks]);
  const hasLocks = lockedCount > 0;

  // Toggle lock for one course (pins the ACTIVE schedule's main + TN class)
  const toggleLock = useCallback(
    (courseCode: string) => {
      setRandomNotice(null);
      setPinnedLocks((prev) => {
        if (prev[courseCode]) {
          const next = { ...prev };
          delete next[courseCode];
          return next;
        }
        const ch = activeSchedule?.choices[courseCode];
        if (!ch) return prev;
        return {
          ...prev,
          [courseCode]: {
            mainClassCode: ch.mainOption.id,
            tnClassCode: ch.tnClass?.classCode ?? null,
          },
        };
      });
    },
    [activeSchedule]
  );

  const unlockAll = useCallback(() => {
    setPinnedLocks({});
    setRandomNotice(null);
  }, []);

  // Pool of feasible schedules matching current locks
  const randomPoolCount = useMemo(() => {
    if (schedules.length === 0) return 0;
    return filterSchedulesByLocks(schedules, pinnedLocks).length;
  }, [schedules, pinnedLocks]);

  // Random Next preserving all locked courses strictly
  const randomNext = useCallback(() => {
    if (!activeSchedule) return;

    const currentKey = activeSchedule.key;
    const picked = pickRandomSchedule(schedules, currentKey, pinnedLocks);

    if (picked.schedule && (picked.poolSize > 1 || picked.schedule.key !== currentKey)) {
      setOverrideSchedule(null);
      setCurrentIndex(picked.indexInSchedules);
      setRandomNotice(null);
      return;
    }

    // Fallback: if filtered pool has <=1 match (e.g. schedule list was truncated or user swapped outside offSessions),
    // re-solve with current locks to discover more feasible combinations!
    const resolved = runScheduler({
      courses: selectedCourses,
      allowedByCourse,
      offSessions,
      pinnedLocks,
      maxSolutions: 200,
    });

    if (resolved.schedules.length > 1) {
      const others = resolved.schedules.filter((s) => s.key !== currentKey);
      const choice = others[Math.floor(Math.random() * others.length)] ?? resolved.schedules[0];
      const existingIdx = schedules.findIndex((s) => s.key === choice.key);
      if (existingIdx >= 0) {
        setOverrideSchedule(null);
        setCurrentIndex(existingIdx);
      } else {
        setOverrideSchedule(choice);
      }
      setRandomNotice(null);
      return;
    }

    if (resolved.schedules.length === 1 && resolved.schedules[0].key !== currentKey) {
      setOverrideSchedule(resolved.schedules[0]);
      setRandomNotice(null);
      return;
    }

    if (picked.poolSize === 1 || resolved.schedules.length === 1) {
      setRandomNotice('Chỉ có duy nhất 1 phương án khả thi với các lớp đang khóa hiện tại.');
    } else {
      setRandomNotice('Không tìm thấy phương án khả thi nào khác phù hợp với các lớp đang khóa.');
    }
  }, [activeSchedule, schedules, pinnedLocks, selectedCourses, allowedByCourse, offSessions]);

  // Quick-switch a course's main or TN class from the sticky right column
  const quickSwitchClass = useCallback(
    (courseCode: string, kind: 'main' | 'tn', classCode: string) => {
      if (!activeSchedule) return;

      const swap = swapCourseClass({
        courseCode,
        kind,
        classCode,
        currentSchedule: activeSchedule,
        courses: selectedCourses,
        allowedByCourse,
        offSessions,
        pinnedLocks,
      });

      const matchIdx = schedules.findIndex((s) => s.key === swap.updatedSchedule.key);
      if (matchIdx >= 0) {
        setOverrideSchedule(null);
        setCurrentIndex(matchIdx);
      } else {
        setOverrideSchedule(swap.updatedSchedule);
      }

      // If this course is currently locked, update its pinned lock to the new choice
      if (pinnedLocks[courseCode]) {
        const updatedChoice = swap.updatedSchedule.choices[courseCode];
        if (updatedChoice) {
          setPinnedLocks((prev) => ({
            ...prev,
            [courseCode]: {
              mainClassCode: updatedChoice.mainOption.id,
              tnClassCode: updatedChoice.tnClass?.classCode ?? null,
            },
          }));
        }
      }

      setRandomNotice(swap.note);
    },
    [activeSchedule, selectedCourses, allowedByCourse, offSessions, pinnedLocks, schedules]
  );

  // Get annotated switch options for right-column dropdowns
  const getCourseSwitchOptions = useCallback(
    (courseCode: string): CourseSwitchOptions | null => {
      if (!workbook || !activeSchedule) return null;
      const course = workbook.courseMap[courseCode];
      if (!course) return null;

      return getCompatibleOptionsForCourse({
        course,
        currentSchedule: activeSchedule,
        allowed: allowedByCourse[courseCode],
        offSessions,
        pinnedLocks,
      });
    },
    [workbook, activeSchedule, allowedByCourse, offSessions, pinnedLocks]
  );

  const clearRandomNotice = useCallback(() => setRandomNotice(null), []);

  const searchSpaceFormatted = useMemo(() => formatBigIntCount(searchSpace), [searchSpace]);

  return {
    // Theme
    theme,
    setTheme,
    toggleTheme,

    // Workbook
    workbook,
    workbookLoading,
    workbookError,
    workbookStats,
    reloadDefaultWorkbook,
    uploadWorkbook,

    // Navigation
    activeTab,
    setActiveTab,
    view,
    setView,

    // Courses & search
    selectedCourseCodes,
    selectedCourses,
    totalCredits,
    searchQuery,
    setSearchQuery,
    searchResults,
    addCourse,
    removeCourse,
    clearCourses,

    // Allowed classes
    allowedByCourse,
    toggleMainOption,
    toggleParentLtGroup,
    toggleTnClass,
    selectAllMain,
    clearAllMain,
    selectAllTn,
    clearAllTn,
    setCourseAllowedClasses,

    // Off-session grid
    offSessions,
    toggleOffSession,
    toggleOffDay,
    clearOffSessions,

    // Scheduler results & pagination
    scheduling,
    runSchedule,
    resetAndSchedule,
    hasPreviousSchedule: Boolean(activeSchedule || lastArrangedSchedule || schedules.length > 0),
    schedules,
    activeSchedule,
    searchSpace,
    searchSpaceFormatted,
    truncated,
    diagnostics,
    sortCriteria,
    setSortCriteria,
    applySort,
    currentIndex,
    totalResults,
    goPrev,
    goNext,
    goFirst,
    goToPage,

    // Direct class-code input
    classCodeInput,
    setClassCodeInput,
    classCodeImportResult,
    clearClassCodeImportResult,
    applyClassCodes,

    // Display settings
    displaySettings,
    updateDisplaySettings,
    resetDisplaySettings,

    // Modals
    classPickerCourseCode,
    openClassPicker: setClassPickerCourseCode,
    closeClassPicker: () => setClassPickerCourseCode(null),
    showClassDetails,
    setShowClassDetails,
    showAutoRegModal,
    setShowAutoRegModal,

    // Signature right-column lock, quick-switch & random
    locks,
    pinnedLocks,
    hasLocks,
    lockedCount,
    randomPoolCount,
    randomNotice,
    clearRandomNotice,
    toggleLock,
    unlockAll,
    randomNext,
    quickSwitchClass,
    getCourseSwitchOptions,
    applyClassPickerFromResults,
    updateAllowedClassesFromResults: applyClassPickerFromResults,
    isCurrentOverridden: Boolean(overrideSchedule),
    currentScheduleHasConflicts: Boolean(activeSchedule && activeSchedule.conflicts.length > 0),
    currentScheduleMatchesLocks: activeSchedule
      ? scheduleMatchesLocks(activeSchedule, pinnedLocks)
      : true,
  };
}

export type TimetableAppState = ReturnType<typeof useTimetableApp>;
