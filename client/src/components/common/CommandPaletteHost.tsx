import { useEffect, useMemo, useState } from 'react';
import { Award, CalendarCheck2, Moon, Plus, Settings2, Sparkles, Sun, Timer, Zap } from 'lucide-react';
import { CommandPalette, type PaletteCommand } from './CommandPalette';

export interface PaletteActions {
  onCreateTask: () => void;
  onOpenQuickCapture?: () => void;
  onOpenWeeklyRecap?: () => void;
  onOpenAi: () => void;
  onOpenToday: () => void;
  onOpenDeepWork: () => void;
  onOpenSettings: () => void;
  onSetTheme: (mode: 'light' | 'dark') => void;
}

/** Global Ctrl/Cmd + K command palette (works from any focus target). */
export function CommandPaletteHost({
  actions,
  openSignal = 0,
}: {
  actions: PaletteActions;
  openSignal?: number;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (openSignal > 0) setOpen(true);
  }, [openSignal]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const commands = useMemo<PaletteCommand[]>(() => {
    const ic = 'h-4 w-4';
    return [
      { id: 'create-task', label: 'Tạo việc mới', hint: 'Thêm công việc vào kế hoạch hôm nay', keywords: 'them task cong viec new', icon: <Plus className={ic} />, run: actions.onCreateTask },
      ...(actions.onOpenQuickCapture
        ? [{ id: 'quick-capture', label: 'Bắt việc siêu tốc (Ctrl+Shift+Space)', hint: 'Ghi nhanh bằng ngôn ngữ tự nhiên', keywords: 'quick capture spotlight bat viec nhanh', icon: <Zap className={ic} />, run: actions.onOpenQuickCapture }]
        : []),
      ...(actions.onOpenWeeklyRecap
        ? [{ id: 'weekly-recap', label: 'Nhìn lại tuần (Weekly Recap)', hint: 'Xem tổng kết 7 ngày & tải ảnh chia sẻ PNG', keywords: 'recap tuan wrapped analytics png', icon: <Award className={ic} />, run: actions.onOpenWeeklyRecap }]
        : []),
      { id: 'tab-ai', label: 'Trợ lý AI', hint: 'Chuyển sang khung chat với trợ lý', keywords: 'chat ai tro ly', icon: <Sparkles className={ic} />, run: actions.onOpenAi },
      { id: 'tab-today', label: 'Kế hoạch hôm nay', hint: 'Xem lịch và việc cần làm', keywords: 'lich schedule today', icon: <CalendarCheck2 className={ic} />, run: actions.onOpenToday },
      { id: 'tab-deepwork', label: 'Deep Work', hint: 'Bắt đầu phiên tập trung với việc kế tiếp', keywords: 'focus tap trung timer pomodoro', icon: <Timer className={ic} />, run: actions.onOpenDeepWork },
      { id: 'tab-settings', label: 'Cài đặt', hint: 'Giao diện, bảo mật, thông báo', keywords: 'settings tuy chon', icon: <Settings2 className={ic} />, run: actions.onOpenSettings },
      { id: 'theme-light', label: 'Giao diện Sáng (Kem Ấm)', hint: 'Đổi sang nền kem sáng', keywords: 'theme light sang mau', icon: <Sun className={ic} />, run: () => actions.onSetTheme('light') },
      { id: 'theme-dark', label: 'Giao diện Tối (Obsidian)', hint: 'Đổi sang nền tối dịu mắt', keywords: 'theme dark toi dem mau', icon: <Moon className={ic} />, run: () => actions.onSetTheme('dark') },
    ];
  }, [actions]);

  return <CommandPalette open={open} commands={commands} onClose={() => setOpen(false)} />;
}
