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

export const AI_PROVIDER_OPTIONS: LuxurySelectOption<AIProvider>[] = [
  { value: 'freellmapi', label: 'FreeLLMAPI Router', description: 'Tự xoay vòng proxy miễn phí :3002', icon: <Route className="h-3.5 w-3.5" /> },
  { value: 'gemini', label: 'Gemini Cloud', description: 'Google Gemini 2.5 Flash trực tiếp', icon: <Cloud className="h-3.5 w-3.5" /> },
  { value: 'ollama', label: 'Local Ollama', description: 'Chạy mô hình offline trên máy', icon: <Cpu className="h-3.5 w-3.5" /> },
];

export const USER_ADDRESSING_OPTIONS: LuxurySelectOption<string>[] = USER_ADDRESSING_PRESETS.map((p) => ({
  value: p,
  label: p,
  description: `Xưng hô tự nhiên kiểu "${p}"`,
  icon: <MessageSquareHeart className="h-3.5 w-3.5" />,
}));
