import { useTimetableApp } from './hooks/useTimetableApp';
import { AutoRegCodeModal } from './components/AutoRegCodeModal';
import { ClassDetailsModal } from './components/ClassDetailsModal';
import { ClassPickerModal } from './components/ClassPickerModal';
import { Header } from './components/Header';
import { ResultsView } from './components/ResultsView';
import { SetupView } from './components/SetupView';
import { StatsView } from './components/StatsView';

export function App() {
  const app = useTimetableApp();

  const pickerCourse =
    app.classPickerCourseCode && app.workbook
      ? app.workbook.courseMap[app.classPickerCourseCode] ?? null
      : null;

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] transition-colors dark:bg-[#0B1120] dark:text-[#F1F5F9]">
      <Header
        theme={app.theme}
        onToggleTheme={app.toggleTheme}
        activeTab={app.activeTab}
        onChangeTab={app.setActiveTab}
        semesterCode={app.workbook?.semesterCode ?? ''}
        semesterTitle={app.workbook?.semesterTitle ?? ''}
        onUploadFile={(file) => void app.uploadWorkbook(file)}
        workbookLoading={app.workbookLoading}
      />

      <main className="pb-12">
        {app.activeTab === 'stats' ? (
          <StatsView
            workbook={app.workbook}
            stats={app.workbookStats}
            loading={app.workbookLoading}
          />
        ) : app.view === 'results' && app.activeSchedule ? (
          <ResultsView app={app} />
        ) : (
          <SetupView app={app} />
        )}
      </main>

      {/* Reusable Class Picker Modal — works identically from Setup AND Results */}
      <ClassPickerModal
        course={pickerCourse}
        allowed={pickerCourse ? app.allowedByCourse[pickerCourse.courseCode] : undefined}
        isResultsView={app.activeTab === 'scheduler' && app.view === 'results'}
        onClose={app.closeClassPicker}
        onApply={(courseCode, nextAllowed) => {
          if (app.activeTab === 'scheduler' && app.view === 'results') {
            app.applyClassPickerFromResults(courseCode, nextAllowed);
          } else {
            app.setCourseAllowedClasses(courseCode, nextAllowed);
          }
        }}
      />

      <ClassDetailsModal
        open={app.showClassDetails}
        schedule={app.activeSchedule}
        onClose={() => app.setShowClassDetails(false)}
      />

      <AutoRegCodeModal
        open={app.showAutoRegModal}
        schedule={app.activeSchedule}
        onClose={() => app.setShowAutoRegModal(false)}
      />
    </div>
  );
}

export default App;
