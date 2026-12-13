import {
  AlertCircle,
  BookOpen,
  Briefcase,
  Calendar,
  CalendarClock,
  Cloud,
  Cpu,
  Flame,
  HeartPulse,
  MessageSquareHeart,
  RefreshCw,
  Route,
  Sparkles,
  User,
} from 'lucide-react';
import type { AIProvider, RepeatType, TaskCategory, TaskPriority } from '../types/models';
import type { LuxurySelectOption } from '../components/ui/LuxurySelect';
import type { AppLanguage } from '../i18n/locales/vi/common';
import { getActiveLanguage } from '../i18n/I18nContext';
import { USER_ADDRESSING_PRESETS } from './companionPresets';

export const TASK_CATEGORY_OPTIONS: LuxurySelectOption<TaskCategory>[] = [
  { value: 'WORK', label: 'Công việc', description: 'Tác vụ chuyên môn & họp nhóm', icon: <Briefcase className="h-3.5 w-3.5" /> },
  { value: 'STUDY', label: 'Học tập', description: 'Nghiên cứu, đọc tài liệu, ôn thi', icon: <BookOpen className="h-3.5 w-3.5" /> },
  { value: 'HEALTH', label: 'Sức khỏe', description: 'Vận động, nghỉ ngơi & tái tạo', icon: <HeartPulse className="h-3.5 w-3.5" /> },
  { value: 'PERSONAL', label: 'Cá nhân', description: 'Việc gia đình & sinh hoạt riêng', icon: <User className="h-3.5 w-3.5" /> },
];

export const TASK_PRIORITY_OPTIONS: LuxurySelectOption<TaskPriority>[] = [
  { value: 'HIGH', label: 'Cao', description: 'Ưu tiên vào khung giờ vàng', icon: <Flame className="h-3.5 w-3.5" /> },
  { value: 'MEDIUM', label: 'Trung bình', description: 'Xếp đều theo nhịp trong ngày', icon: <AlertCircle className="h-3.5 w-3.5" /> },
  { value: 'LOW', label: 'Thấp', description: 'Linh hoạt khi còn thời gian', icon: <Sparkles className="h-3.5 w-3.5" /> },
];

export const TASK_REPEAT_OPTIONS: LuxurySelectOption<RepeatType>[] = [
  { value: 'NONE', label: 'Không lặp', description: 'Chỉ thực hiện một lần', icon: <Calendar className="h-3.5 w-3.5" /> },
  { value: 'DAILY', label: 'Hàng ngày', description: 'Tự tạo lại cho ngày kế tiếp', icon: <RefreshCw className="h-3.5 w-3.5" /> },
  { value: 'WEEKLY', label: 'Hàng tuần', description: 'Lặp định kỳ mỗi 7 ngày', icon: <CalendarClock className="h-3.5 w-3.5" /> },
  { value: 'MONTHLY', label: 'Hàng tháng', description: 'Lặp cố định theo ngày tháng', icon: <CalendarClock className="h-3.5 w-3.5" /> },
];

export function getTaskCategoryOptions(lang: AppLanguage = getActiveLanguage()): LuxurySelectOption<TaskCategory>[] {
  if (lang === 'en') {
    return [
      { value: 'WORK', label: 'Work', description: 'Core projects & meetings', icon: <Briefcase className="h-3.5 w-3.5" /> },
      { value: 'STUDY', label: 'Study', description: 'Research, reading & exam prep', icon: <BookOpen className="h-3.5 w-3.5" /> },
      { value: 'HEALTH', label: 'Health', description: 'Fitness, sleep & recovery', icon: <HeartPulse className="h-3.5 w-3.5" /> },
      { value: 'PERSONAL', label: 'Personal', description: 'Home & personal errands', icon: <User className="h-3.5 w-3.5" /> },
    ];
  }
  if (lang === 'ja') {
    return [
      { value: 'WORK', label: '仕事', description: '業務タスク・会議', icon: <Briefcase className="h-3.5 w-3.5" /> },
      { value: 'STUDY', label: '学習', description: 'リサーチ・読書・試験対策', icon: <BookOpen className="h-3.5 w-3.5" /> },
      { value: 'HEALTH', label: '健康', description: '運動・休息・リカバリー', icon: <HeartPulse className="h-3.5 w-3.5" /> },
      { value: 'PERSONAL', label: '個人', description: '家事・プライベートの用事', icon: <User className="h-3.5 w-3.5" /> },
    ];
  }
  return TASK_CATEGORY_OPTIONS;
}

export function getTaskPriorityOptions(lang: AppLanguage = getActiveLanguage()): LuxurySelectOption<TaskPriority>[] {
  if (lang === 'en') {
    return [
      { value: 'HIGH', label: 'High', description: 'Place in Peak Focus window', icon: <Flame className="h-3.5 w-3.5" /> },
      { value: 'MEDIUM', label: 'Medium', description: 'Balance across active shift', icon: <AlertCircle className="h-3.5 w-3.5" /> },
      { value: 'LOW', label: 'Low', description: 'Flexible filler task', icon: <Sparkles className="h-3.5 w-3.5" /> },
    ];
  }
  if (lang === 'ja') {
    return [
      { value: 'HIGH', label: '高', description: 'ゴールデンタイム優先配置', icon: <Flame className="h-3.5 w-3.5" /> },
      { value: 'MEDIUM', label: '中', description: 'シフト内にバランス配置', icon: <AlertCircle className="h-3.5 w-3.5" /> },
      { value: 'LOW', label: '低', description: '空き時間に柔軟配置', icon: <Sparkles className="h-3.5 w-3.5" /> },
    ];
  }
  return TASK_PRIORITY_OPTIONS;
}

export function getTaskRepeatOptions(lang: AppLanguage = getActiveLanguage()): LuxurySelectOption<RepeatType>[] {
  if (lang === 'en') {
    return [
      { value: 'NONE', label: 'One-time', description: 'Run once only', icon: <Calendar className="h-3.5 w-3.5" /> },
      { value: 'DAILY', label: 'Daily', description: 'Repeat next shift', icon: <RefreshCw className="h-3.5 w-3.5" /> },
      { value: 'WEEKLY', label: 'Weekly', description: 'Repeat every 7 days', icon: <CalendarClock className="h-3.5 w-3.5" /> },
      { value: 'MONTHLY', label: 'Monthly', description: 'Repeat on same day monthly', icon: <CalendarClock className="h-3.5 w-3.5" /> },
    ];
  }
  if (lang === 'ja') {
    return [
      { value: 'NONE', label: '繰り返しなし', description: '1回のみ実行', icon: <Calendar className="h-3.5 w-3.5" /> },
      { value: 'DAILY', label: '毎日', description: '次の日に自動複製', icon: <RefreshCw className="h-3.5 w-3.5" /> },
      { value: 'WEEKLY', label: '毎週', description: '7日ごとに繰り返し', icon: <CalendarClock className="h-3.5 w-3.5" /> },
      { value: 'MONTHLY', label: '毎月', description: '毎月同じ日に繰り返し', icon: <CalendarClock className="h-3.5 w-3.5" /> },
    ];
  }
  return TASK_REPEAT_OPTIONS;
}

export const AI_PROVIDER_OPTIONS: LuxurySelectOption<AIProvider>[] = [
  { value: 'freellmapi', label: 'FreeLLMAPI', description: 'Tự xoay vòng proxy miễn phí :3002', icon: <Route className="h-3.5 w-3.5" /> },
  { value: 'gemini', label: 'Gemini Cloud', description: 'Google Gemini 2.5 Flash trực tiếp', icon: <Cloud className="h-3.5 w-3.5" /> },
  { value: 'ollama', label: 'Local Ollama', description: 'Chạy mô hình offline trên máy', icon: <Cpu className="h-3.5 w-3.5" /> },
];

export const USER_ADDRESSING_OPTIONS: LuxurySelectOption<string>[] = USER_ADDRESSING_PRESETS.map((p) => ({
  value: p,
  label: p,
  description: `Xưng hô tự nhiên kiểu "${p}"`,
  icon: <MessageSquareHeart className="h-3.5 w-3.5" />,
}));
