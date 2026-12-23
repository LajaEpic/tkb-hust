# Progress Log — TKB HUST Pro

> Tài liệu theo dõi phân tích, thiết kế, các thay đổi đã triển khai và kết quả kiểm thử cho dự án `tkb-hust-pro`.
> **Nguyên tắc bất biến:**
> - Chỉ làm việc trong `tkb-hust-pro` (giữ nguyên `tkb-hust-main` làm bản gốc đối chiếu).
> - Không xóa hoặc làm hỏng các tính năng hiện có (branding `default-logo.svg`, bảng màu Navy `#05369C` / Cyan `#25C5F9`, Light/Dark mode, chọn môn/lọc lớp LT-BT-TN, buổi nghỉ, sắp xếp/phân trang, cột phải Đổi nhanh/Khóa/Random tiếp, xuất PNG/Code ĐK tự động, tab Thống kê mở lớp).
> - Không khởi động lại hay dừng localhost dev server của người dùng.

---

## 1. Tổng quan kiến trúc hiện tại (`tkb-hust-pro`)

- **Tech stack:** Vite 6 + React 19 + TypeScript 5.7 + Tailwind CSS v4 (`@tailwindcss/vite`) + `xlsx` + `lucide-react` + `html-to-image`.
- **Assets (`public/`):** `default-logo.svg`, `TKB.xlsx` (kỳ 20242, 7.789 dòng / 6.550 lớp / 1.708 học phần).
- **Bản đồ file nguồn (`src/`):**
  - `src/types/timetable.ts`: Toàn bộ type/interface cho dữ liệu Excel, phương án TKB, khóa lớp, tùy chỉnh hiển thị, thống kê.
  - `src/engine/excelParser.ts`: Đọc & chuẩn hóa file `.xlsx`, tự dò dòng header, ghép `BT` với `LT` cha theo `Mã_lớp_kèm`, parse khung giờ & bitmask tuần học, nhận diện cảnh báo lớp đặc biệt (`cancelled`, `full`, `elitech`, `sie`, `freshman`, `foreign`).
  - `src/engine/scheduler.ts`: Kiểm tra trùng lịch theo ngày + giờ + bitmask tuần, lọc buổi nghỉ, Backtracking (giới hạn 50.000 phương án), sắp xếp theo 6 tiêu chí, giải thích nguyên nhân khi không xếp được, `pickRandomSchedule`, `getCompatibleOptionsForCourse`, `swapCourseClass`.
  - `src/hooks/useTimetableApp.ts`: Hook trung tâm quản lý theme, workbook, môn học đã chọn, lớp cho phép (`allowedByCourse`), buổi nghỉ, kết quả xếp lịch, khóa lớp (`pinnedLocks`), đổi nhanh, Random tiếp, cài đặt hiển thị, modal.
  - `src/utils/exportUtils.ts` & `src/utils/statsUtils.ts`: Xuất ảnh PNG (`skipFonts: true`), copy mã lớp, tạo script đăng ký tự động, tính toán thống kê.
  - `src/components/`: `Header.tsx`, `SetupView.tsx`, `ResultsView.tsx`, `TimetableGrid.tsx`, `RightClassPanel.tsx`, `ClassPickerModal.tsx`, `ClassDetailsModal.tsx`, `AutoRegCodeModal.tsx`, `StatsView.tsx`, `warningMeta.ts`.

---

## 2. Phân tích yêu cầu & Thiết kế — Đợt cập nhật mới (2026-12-23)

- **Trạng thái:** `[Completed]` — Đã hoàn tất phân tích, triển khai và kiểm thử toàn bộ.

### Cải tiến 1: Khu vực nhập các mã lớp & hiện lên sẵn luôn ở trang TKB
- **Mục tiêu:** Cho phép người dùng dán/nhập trực tiếp các mã lớp (`Mã_lớp`) ngay trên trang TKB (`ResultsView`) để hiển thị ngay lên lưới thời khóa biểu, đồng thời có ô nhập nhanh ở `SetupView` để nhảy thẳng sang trang TKB bằng mã lớp dù chưa bấm "Xếp thời khóa biểu".
- **Thiết kế chi tiết:**
  - Tạo component dùng chung `src/components/ClassCodeInputCard.tsx` (2 biến thể `variant="results"` và `variant="setup"`):
    - Luôn hiển thị sẵn trên `ResultsView` (nằm giữa thanh công cụ và layout 2 cột Lưới TKB + Cột phải).
    - Hỗ trợ nhiều định dạng phân cách: dấu phẩy, khoảng trắng, chấm phẩy, xuống dòng (`158783, 158785, 159508`).
    - Tự động nhận diện `Mã_HP` từ workbook:
      - Mã `LT+BT` / `BT` (tự ghép kèm `LT` cha) / `OTHER` (TT, ĐA, ...)
      - Mã `TN` (tự gắn vào lớp thí nghiệm của học phần)
      - Mã `LT` có lớp `BT` con (tự chọn lớp `BT` con không hủy đầu tiên + ghi chú rõ cho người dùng)
      - Báo rõ các mã không tồn tại (`notFoundCodes`).
    - Hai chế độ áp dụng:
      - **Mặc định (`merge`):** Thêm/cập nhật vào TKB hiện tại & **tự động Khóa (Lock)** các lớp vừa nhập (người dùng vẫn bỏ khóa được bất cứ lúc nào).
      - **Phụ (`replace`):** Thay thế toàn bộ TKB hiện tại bằng đúng danh sách mã lớp vừa nhập.
    - Đồng bộ đầy đủ `selectedCourseCodes`, `allowedByCourse`, `pinnedLocks`, `schedules`, và đặt `overrideSchedule` khi tổ hợp ép chọn có trùng lịch hoặc rơi vào buổi nghỉ để **vẫn hiện ngay lập tức lên lưới TKB** kèm cảnh báo trùng lịch màu đỏ.

### Cải tiến 2: Quay lại & Xếp lại giữ nguyên format trước khi quay lại
- **Nguyên nhân hiện trạng:**
  - Ở `SetupView.tsx`, nút "Xếp thời khóa biểu" gọi `runSchedule()` không truyền `preserveLocks`.
  - Ở `useTimetableApp.ts` (dòng 473 & 493–495), `effectiveLocks` bị reset về `{}`, `pinnedLocks` bị xóa sạch và `currentIndex` quay về `0` theo thứ tự sort thô — làm mất các lớp đang xem/đang khóa trước khi người dùng bấm "Quay lại chọn môn".
- **Thiết kế chi tiết:**
  - Lưu `lastArrangedSchedule` trong `useTimetableApp` mỗi khi có `activeSchedule` hợp lệ (chỉ xóa khi đổi file Excel, nhấn "Xóa tất cả" môn học, hoặc nhấn "Xếp mới từ đầu (bỏ khóa)").
  - Khi bấm **Cập nhật & Xếp lại TKB** (mặc định của `runSchedule()`):
    1. Giữ nguyên `pinnedLocks` hợp lệ (lọc bỏ khóa của môn đã xóa hoặc lớp đã bị bỏ tích trong `ClassPickerModal`).
    2. Giữ nguyên `displaySettings` và `sortCriteria`.
    3. Dùng `scoreScheduleSimilarity` & `prioritizeSimilarSchedules` để đẩy các phương án khớp nhiều nhất với `activeSchedule ?? lastArrangedSchedule` lên đầu (giữ nguyên tương đối thứ tự theo `sortCriteria`). Nhờ đó Trang 1 giữ nguyên các lớp cũ và chỉ ghép thêm/cập nhật môn mới (chỉ đổi môn cũ chưa khóa nếu bắt buộc do trùng lịch hoặc buổi nghỉ mới).
    4. Nếu không tìm thấy phương án do xung đột với lớp khóa cũ, tự kiểm tra khả năng xếp không khóa và thêm chẩn đoán (`ConflictDiagnostic`) rõ ràng gợi ý bỏ khóa hoặc bấm **"Xếp mới từ đầu (bỏ khóa)"**.
  - Thêm nút phụ `resetAndSchedule()` (**"Xếp mới từ đầu (bỏ khóa)"**) trên `SetupView` khi `hasPreviousSchedule === true`.

---

## 3. Các thay đổi đã triển khai

| File | Hành động | Mô tả ngắn |
|---|---|---|
| `src/types/timetable.ts` | Cập nhật | Thêm interface `ClassCodeImportResult` cho phản hồi nhập mã lớp trực tiếp. |
| `src/engine/scheduler.ts` | Cập nhật | Thêm `parseRawClassCodes`, `resolveClassCodesFromWorkbook`, `buildScheduleFromClassCodes`, `scoreScheduleSimilarity`, `prioritizeSimilarSchedules`. Giữ nguyên toàn bộ API cũ. |
| `src/hooks/useTimetableApp.ts` | Cập nhật | Thêm `classCodeInput`, `classCodeImportResult`, `lastArrangedSchedule`, `applyClassCodes`, `clearClassCodeImportResult`, `resetAndSchedule`, `hasPreviousSchedule`. Nâng cấp `runSchedule()` mặc định giữ nguyên `pinnedLocks`, `displaySettings`, `sortCriteria` và ưu tiên bố cục `activeSchedule ?? lastArrangedSchedule`; chống hồi sinh môn đã xóa ở chế độ `merge`; thêm chẩn đoán rõ ràng nếu lớp khóa cũ xung đột thay đổi mới. |
| `src/components/ClassCodeInputCard.tsx` | Tạo mới | Component nhập danh sách mã lớp hỗ trợ 2 chế độ (`results` / `setup`), phím tắt `Enter`, nút **Thêm & Khóa lên TKB** / **Hiện lên TKB** & **Thay thế toàn bộ**, banner phản hồi chi tiết (mã áp dụng, mã không tồn tại, ghi chú tự ghép LT/BT/TN, cảnh báo trùng lịch). |
| `src/components/ResultsView.tsx` | Cập nhật | Hiển thị sẵn `<ClassCodeInputCard variant="results" />` ngay trên trang TKB (giữa thanh công cụ và lưới TKB + cột phải). Giữ nguyên toàn bộ tính năng cũ. |
| `src/components/SetupView.tsx` | Cập nhật | Thêm `<ClassCodeInputCard variant="setup" />` để vào thẳng TKB bằng mã lớp; đổi CTA thành **Cập nhật & Xếp lại TKB** khi đã có TKB trước đó và thêm nút phụ **Xếp mới từ đầu (bỏ khóa)**. |

---

## 4. Kết quả kiểm thử (Verification)

1. **TypeScript & Production Build:**
   - `npx.cmd tsc --noEmit` → exit `0`.
   - `npm.cmd run build` (`tsc -b && vite build`) → exit `0` (`dist/index.html` 1.35 kB, `dist/assets/index-Kx-q6sPz.css` 70.77 kB, `dist/assets/index-RjFpNSnT.js` 745.15 kB, 9.96s).
2. **Kiểm thử logic engine trên `public/TKB.xlsx` (kỳ 20242, 7.789 dòng / 6.550 lớp / 1.708 học phần):**
   - `parseRawClassCodes`: tách đúng dấu phẩy, chấm phẩy, khoảng trắng, xuống dòng và lọc trùng → **PASS**.
   - `buildScheduleFromClassCodes` (`merge`): nhập `158783, 158785, 159508, 999999` → tự nhận `AC2030`, `AC2060`, `PH1110` (tự ghép LT cha `159507`), tự tích Lock cả 3 môn, báo không tìm thấy `999999`, `0` xung đột → **PASS**.
   - `buildScheduleFromClassCodes` (`merge` với mã LT cha & mã TN): nhập `159507, 752475` → tự ghép `PH1110` sang BT `159508` và tự ghép lớp chính `158144` cho `BF2601` kèm ghi chú tiếng Việt rõ ràng → **PASS**.
   - `buildScheduleFromClassCodes` (`replace`): nhập `158784` → thay thế toàn bộ chỉ còn `AC2030` và khóa `AC2030` → **PASS**.
   - `prioritizeSimilarSchedules`: xếp `AC2030 + AC2060` chọn cặp không mặc định (`158784` + `158786`), thêm `PH1110` và xếp lại → Trang 1 giữ nguyên chính xác `158784` & `158786` và ghép thêm `PH1110` (`159508`) (`preservedExactCount: 66`) → **PASS**.
   - Nhập toàn mã sai (`888888, 999999`): trả `schedule: null`, giữ nguyên state hiện tại và báo đầy đủ 2 mã không tìm thấy → **PASS**.
3. **Localhost dev server:** Không dừng/khởi động lại server localhost đang chạy của người dùng (chỉ cần tải lại trang / HMR tự cập nhật).

---

## 5. Ghi chú cho lần cập nhật tiếp theo

- **Điểm mở rộng gợi ý:**
  - Lưu trạng thái (`selectedCourseCodes`, `allowedByCourse`, `offSessions`, `pinnedLocks`, `displaySettings`, `sortCriteria`, `lastArrangedSchedule`) vào `localStorage` nếu muốn F5 vẫn giữ nguyên TKB.
  - Bổ sung kiểm tra `Enter` / paste trực tiếp từ danh sách đăng ký của cổng QLDT HUST (lọc bỏ chữ thừa, chỉ lấy chuỗi số 6 chữ số) trong `parseRawClassCodes`.
  - Code-splitting chunk `xlsx` trong `vite.config.ts` để giảm kích thước bundle chính (>500 kB warning).
- **Quy ước khi tiếp tục phát triển:**
  - Luôn đọc `progress.md` trước, ghi nhận phân tích trước khi sửa code, và cập nhật lại kết quả kiểm thử sau khi hoàn tất.
  - Trên Windows PowerShell dùng `npm.cmd` / `npx.cmd` thay vì `npm` / `npx`.
