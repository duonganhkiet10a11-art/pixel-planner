import type { Task } from '../types/models';

export const SAMPLE_DISMISSED_KEY = 'pp_samples_dismissed_v1';

export function areSamplesDismissed(): boolean {
  if (typeof window === 'undefined') return false;
  return window.localStorage.getItem(SAMPLE_DISMISSED_KEY) === '1';
}

export function dismissSampleTasks(): void {
  if (typeof window !== 'undefined') {
    window.localStorage.setItem(SAMPLE_DISMISSED_KEY, '1');
  }
}

/** 4 default sample tasks aligned with the flagship design reference so new/guest workspaces start alive. */
export function buildSampleTasks(todayDate: string): Task[] {
  const nowIso = new Date().toISOString();
  return [
    {
      id: 'sample-deep-work',
      title: 'Deep Work: Kiến trúc hệ thống',
      description: '[180p] [Deep Work · Quan trọng · Dự án]',
      category: 'WORK',
      priority: 'HIGH',
      dueDate: todayDate,
      dueTime: '09:00',
      isCompleted: false,
      completedAt: null,
      reminderAt: null,
      isNotified: false,
      isImportantDay: true,
      repeatType: 'NONE',
      orderIndex: 0,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-team-sync',
      title: 'Họp team',
      description: '[60p] [Cuộc họp · Team]',
      category: 'WORK',
      priority: 'MEDIUM',
      dueDate: todayDate,
      dueTime: '14:00',
      isCompleted: false,
      completedAt: null,
      reminderAt: null,
      isNotified: false,
      isImportantDay: false,
      repeatType: 'NONE',
      orderIndex: 1,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-gym',
      title: 'Tập gym',
      description: '[60p] [Sức khỏe · Cá nhân]',
      category: 'HEALTH',
      priority: 'MEDIUM',
      dueDate: todayDate,
      dueTime: '16:00',
      isCompleted: false,
      completedAt: null,
      reminderAt: null,
      isNotified: false,
      isImportantDay: false,
      repeatType: 'NONE',
      orderIndex: 2,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'sample-ai-study',
      title: 'Ôn tài liệu AI',
      description: '[30p] [Học tập · Phát triển]',
      category: 'STUDY',
      priority: 'LOW',
      dueDate: todayDate,
      dueTime: '19:30',
      isCompleted: false,
      completedAt: null,
      reminderAt: null,
      isNotified: false,
      isImportantDay: false,
      repeatType: 'NONE',
      orderIndex: 3,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}
