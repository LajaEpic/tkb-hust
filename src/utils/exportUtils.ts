import { toPng } from 'html-to-image';
import type { ScheduleOption } from '../types/timetable';

export function formatClassCodeList(schedule: ScheduleOption | null): string[] {
  if (!schedule) return [];
  const codes: string[] = [];
  for (const choice of schedule.orderedChoices) {
    codes.push(choice.mainOption.registrationCode);
    if (choice.tnClass) {
      codes.push(choice.tnClass.classCode);
    }
  }
  return codes;
}

export function generateAutoRegScript(codes: string[]): string {
  const cleanCodes = Array.from(new Set(codes.map((c) => c.trim()).filter(Boolean)));
  const serialized = JSON.stringify(cleanCodes);

  return `// Tự động điền mã lớp trên trang ĐKHP HUST (ctt.hust.edu.vn / dkhp.hust.edu.vn)
// Cách dùng: Mở F12 -> Console -> Dán đoạn mã này -> Enter
(async () => {
  const classCodes = ${serialized};
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const findInput = () =>
    document.querySelector(
      'input[placeholder*="Mã lớp"], input[name*="class"], input[id*="class"], input[type="text"]'
    );

  const findSubmitBtn = () => {
    const buttons = Array.from(document.querySelectorAll('button, input[type="submit"], a.btn'));
    return buttons.find((el) => {
      const txt = (el.textContent || el.value || '').toLowerCase();
      return txt.includes('đăng ký') || txt.includes('dang ky') || txt.includes('thêm lớp') || txt.includes('add');
    });
  };

  let ok = 0;
  for (const code of classCodes) {
    const input = findInput();
    if (!input) {
      console.error('[TKB HUST Pro] Không tìm thấy ô nhập mã lớp trên trang hiện tại.');
      return;
    }

    const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    if (nativeSetter) {
      nativeSetter.call(input, code);
    } else {
      input.value = code;
    }
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
    await sleep(180);

    const btn = findSubmitBtn();
    if (btn) {
      btn.click();
      ok++;
      console.log(\`[TKB HUST Pro] Đã gửi mã lớp: \${code}\`);
      await sleep(550);
    } else {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, bubbles: true }));
      ok++;
      console.log(\`[TKB HUST Pro] Đã nhấn Enter cho mã lớp: \${code}\`);
      await sleep(550);
    }
  }

  console.log(\`[TKB HUST Pro] Hoàn tất gửi \${ok}/\${classCodes.length} mã lớp.\`);
})();`;
}

export async function exportElementToPng(
  el: HTMLElement,
  filename: string,
  options?: { backgroundColor?: string; pixelRatio?: number }
): Promise<void> {
  const isDark = document.documentElement.classList.contains('dark');
  const bgColor = options?.backgroundColor ?? (isDark ? '#0B1120' : '#FFFFFF');
  const dataUrl = await toPng(el, {
    cacheBust: true,
    pixelRatio: options?.pixelRatio ?? 2,
    backgroundColor: bgColor,
    skipFonts: true,
    style: {
      transform: 'scale(1)',
      transformOrigin: 'top left',
    },
  });

  const link = document.createElement('a');
  link.download = filename.endsWith('.png') ? filename : `${filename}.png`;
  link.href = dataUrl;
  link.click();
}

export async function copyToClipboard(text: string): Promise<boolean> {
  if (!text) return false;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    textarea.style.top = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export function formatMinutesToHHMM(min: number | null): string {
  if (min === null || !Number.isFinite(min)) return '--:--';
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDayLabel(day: number | null): string {
  if (day === null) return 'Chưa xếp';
  if (day >= 2 && day <= 7) return `Thứ ${day}`;
  if (day === 8) return 'Chủ nhật';
  return `T${day}`;
}

export function formatDayShort(day: number | null): string {
  if (day === null) return '?';
  if (day >= 2 && day <= 7) return `T${day}`;
  if (day === 8) return 'CN';
  return `T${day}`;
}
