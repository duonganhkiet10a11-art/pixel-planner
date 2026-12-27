import type { AppLanguage } from './locales/vi/common';

export interface RetentionCopy {
  checkin: {
    promptTitle: string;
    promptSubtitle: string;
    high: string;
    normal: string;
    tired: string;
    highHint: string;
    normalHint: string;
    tiredHint: string;
    streakLabel: string;
    deepWorkBadge: string;
    changeAria: string;
  };
  quickCapture: {
    title: string;
    placeholder: string;
    hint: string;
    submit: string;
    submitting: string;
    emptyError: string;
    addedToast: string;
    openTooltip: string;
  };
  calendarSync: {
    downloadIcs: string;
    addGoogle: string;
    icsReadyToast: string;
    icsShort: string;
    gcalShort: string;
  };
  weeklyRecap: {
    openBtn: string;
    title: string;
    subtitle: string;
    totalDeepWork: string;
    completedTasks: string;
    peakHour: string;
    focusStreak: string;
    completionRate: string;
    dailyChartTitle: string;
    downloadPng: string;
    downloadingPng: string;
    noPeakYet: string;
    hoursUnit: string;
    minutesUnit: string;
    daysUnit: string;
    sundayNudge: string;
    pngSaved: string;
    brandTagline: string;
  };
  overdueRescue: {
    label: string;
    countLabel: string;
    cta: string;
    working: string;
    doneToday: string;
    doneSplit: string;
    noneLeft: string;
  };
}

const VI: RetentionCopy = {
  checkin: {
    promptTitle: 'Năng lượng ca này thế nào?',
    promptSubtitle: 'Chọn 1 chạm để tự chỉnh khối Deep Work phù hợp nhịp sinh học.',
    high: 'Cao',
    normal: 'Bình thường',
    tired: 'Mệt',
    highHint: '55p Deep Work',
    normalHint: '45p Deep Work',
    tiredHint: '25p Pomodoro',
    streakLabel: '{count} ngày tập trung',
    deepWorkBadge: 'Mặc định {min}p',
    changeAria: 'Đổi mức năng lượng hôm nay',
  },
  quickCapture: {
    title: 'Bắt việc siêu tốc',
    placeholder: 'Ví dụ: Tối 20h nộp bài + họp nhóm 45p...',
    hint: 'Nhấn Enter để AI tách việc & đổ thẳng vào Lịch · Esc để đóng',
    submit: 'Thêm vào lịch',
    submitting: 'Đang xếp...',
    emptyError: 'Nhập ít nhất 1 công việc cần ghi nhanh.',
    addedToast: 'Đã bắt nhanh {count} việc vào lịch hôm nay.',
    openTooltip: 'Bắt việc nhanh (Ctrl+Shift+Space)',
  },
  calendarSync: {
    downloadIcs: 'Tải file .ics',
    addGoogle: 'Google Calendar',
    icsReadyToast: 'Đã xuất tệp lịch .ics ({count} việc).',
    icsShort: '.ics',
    gcalShort: 'GCal',
  },
  weeklyRecap: {
    openBtn: 'Nhìn lại tuần',
    title: 'Nhìn lại 7 ngày tập trung',
    subtitle: 'Bức tranh nhịp làm việc tuần qua của riêng bạn',
    totalDeepWork: 'Tổng giờ Deep Work',
    completedTasks: 'Việc đã hoàn thành',
    peakHour: 'Khung giờ vàng',
    focusStreak: 'Chuỗi tập trung',
    completionRate: 'Tỉ lệ hoàn thành',
    dailyChartTitle: 'Nhịp độ 7 ngày gần nhất',
    downloadPng: 'Tải ảnh chia sẻ (PNG)',
    downloadingPng: 'Đang dựng ảnh...',
    noPeakYet: 'Chưa có dữ liệu',
    hoursUnit: 'giờ',
    minutesUnit: 'phút',
    daysUnit: 'ngày',
    sundayNudge: 'Tổng kết tuần đã sẵn sàng',
    pngSaved: 'Đã tải ảnh Recap PNG.',
    brandTagline: 'Pixel Planner · Weekly Focus Recap',
  },
  overdueRescue: {
    label: 'Còn việc quá giờ trong ngày',
    countLabel: '{count} việc chưa xong',
    cta: 'Xếp lại phần việc còn lại trong ngày',
    working: 'Đang sắp xếp...',
    doneToday: 'Đã dời mượt {count} việc vào khoảng trống còn lại hôm nay.',
    doneSplit: 'Đã xếp {today} việc trong hôm nay và chuyển {tomorrow} việc sang ngày mai.',
    noneLeft: 'Không có việc bị trễ hạn nào cần dời.',
  },
};

const EN: RetentionCopy = {
  checkin: {
    promptTitle: 'How is your energy today?',
    promptSubtitle: 'One tap calibrates your default Deep Work block duration.',
    high: 'High',
    normal: 'Steady',
    tired: 'Low',
    highHint: '55m Deep Work',
    normalHint: '45m Deep Work',
    tiredHint: '25m Pomodoro',
    streakLabel: '{count}-day streak',
    deepWorkBadge: '{min}m default',
    changeAria: 'Change today energy level',
  },
  quickCapture: {
    title: 'Quick Capture',
    placeholder: 'e.g. 20:00 submit report + team sync 45m...',
    hint: 'Press Enter to parse & add to schedule · Esc to close',
    submit: 'Add to schedule',
    submitting: 'Adding...',
    emptyError: 'Type at least one task to capture.',
    addedToast: 'Captured {count} task(s) into today schedule.',
    openTooltip: 'Quick Capture (Ctrl+Shift+Space)',
  },
  calendarSync: {
    downloadIcs: 'Download .ics',
    addGoogle: 'Google Calendar',
    icsReadyToast: 'Exported .ics file ({count} task(s)).',
    icsShort: '.ics',
    gcalShort: 'GCal',
  },
  weeklyRecap: {
    openBtn: 'Weekly Recap',
    title: '7-Day Focus Recap',
    subtitle: 'Your minimalist snapshot of the past week',
    totalDeepWork: 'Total Deep Work',
    completedTasks: 'Completed tasks',
    peakHour: 'Peak hour',
    focusStreak: 'Focus streak',
    completionRate: 'Completion rate',
    dailyChartTitle: 'Last 7 days cadence',
    downloadPng: 'Download share card (PNG)',
    downloadingPng: 'Rendering...',
    noPeakYet: 'Not enough data',
    hoursUnit: 'hr',
    minutesUnit: 'min',
    daysUnit: 'days',
    sundayNudge: 'Your weekly recap is ready',
    pngSaved: 'Weekly Recap PNG saved.',
    brandTagline: 'Pixel Planner · Weekly Focus Recap',
  },
  overdueRescue: {
    label: 'Unfinished tasks past their time',
    countLabel: '{count} remaining',
    cta: 'Reschedule remaining tasks',
    working: 'Rescheduling...',
    doneToday: 'Smoothly moved {count} task(s) into remaining slots today.',
    doneSplit: 'Scheduled {today} task(s) today and moved {tomorrow} to tomorrow.',
    noneLeft: 'No overdue tasks to reschedule.',
  },
};

const JA: RetentionCopy = {
  checkin: {
    promptTitle: '今日のエネルギー状態は？',
    promptSubtitle: '1タップでDeep Workの標準ブロック長を調整します。',
    high: '高い',
    normal: '普通',
    tired: '疲れ気味',
    highHint: '55分集中',
    normalHint: '45分集中',
    tiredHint: '25分ポモドーロ',
    streakLabel: '{count}日連続',
    deepWorkBadge: '標準 {min}分',
    changeAria: '今日のエネルギーを変更',
  },
  quickCapture: {
    title: 'クイックキャプチャ',
    placeholder: '例: 20:00 レポート提出 + チーム会議 45分...',
    hint: 'Enterで予定に追加 · Escで閉じる',
    submit: '予定に追加',
    submitting: '追加中...',
    emptyError: 'タスクを1つ以上入力してください。',
    addedToast: '{count}件のタスクを本日の予定に追加しました。',
    openTooltip: 'クイックキャプチャ (Ctrl+Shift+Space)',
  },
  calendarSync: {
    downloadIcs: '.icsをダウンロード',
    addGoogle: 'Googleカレンダー',
    icsReadyToast: '.icsファイルを出力しました（{count}件）。',
    icsShort: '.ics',
    gcalShort: 'GCal',
  },
  weeklyRecap: {
    openBtn: '週間リキャップ',
    title: '7日間のフォーカス振り返り',
    subtitle: '今週の集中リズムをシンプルに振り返ります',
    totalDeepWork: '合計Deep Work',
    completedTasks: '完了タスク',
    peakHour: 'ピーク時間帯',
    focusStreak: '連続記録',
    completionRate: '達成率',
    dailyChartTitle: '直近7日間の推移',
    downloadPng: '共有画像を保存 (PNG)',
    downloadingPng: '生成中...',
    noPeakYet: 'データなし',
    hoursUnit: '時間',
    minutesUnit: '分',
    daysUnit: '日',
    sundayNudge: '週間レポートの準備ができました',
    pngSaved: '週間リキャップPNGを保存しました。',
    brandTagline: 'Pixel Planner · Weekly Focus Recap',
  },
  overdueRescue: {
    label: '予定時刻を過ぎたタスクがあります',
    countLabel: '残り {count}件',
    cta: '残りのタスクを再配置する',
    working: '再配置中...',
    doneToday: '{count}件を本日の空き時間へスムーズに移動しました。',
    doneSplit: '本日{today}件、翌日{tomorrow}件に再配置しました。',
    noneLeft: '再配置が必要な遅延タスクはありません。',
  },
};

export function getRetentionCopy(lang: AppLanguage): RetentionCopy {
  if (lang === 'en') return EN;
  if (lang === 'ja') return JA;
  return VI;
}
