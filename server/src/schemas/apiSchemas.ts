import { z } from 'zod';

export const CategoryEnum = z.enum(['WORK', 'STUDY', 'HEALTH', 'PERSONAL']);
export const PriorityEnum = z.enum(['LOW', 'MEDIUM', 'HIGH']);
export const RepeatTypeEnum = z.enum(['NONE', 'DAILY', 'WEEKLY', 'MONTHLY']);
export const AIVibeEnum = z.preprocess(
  (v) => (typeof v === 'string' ? (/GYM|WARM/i.test(v) ? 'WARM_COACH' : 'CALM_FOCUS') : v),
  z.enum(['CALM_FOCUS', 'WARM_COACH'])
);
export const ProfessionEnum = z.enum([
  'IT_DEV',
  'BUSINESS_BA',
  'STUDENT',
  'CREATIVE',
  'FITNESS_LIFESTYLE',
  'HEALTHCARE',
  'CUSTOM',
]);
export const AiProviderEnum = z.enum(['gemini', 'freellmapi', 'ollama']);
export const EnergyPeakEnum = z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT_OWL']);
export const BreakPreferenceEnum = z.enum(['POMODORO_25_5', 'DEEP_50_10', 'FLEXIBLE']);
export const PlanningStyleEnum = z.enum(['STRICT_TIMEBLOCK', 'TOP_3_PRIORITY', 'GENTLE_REMINDER']);
export const ThemeEnum = z.enum([
  'PASTEL_CREAM',
  'PASTEL_MATCHA',
  'PASTEL_SAKURA',
  'PASTEL_SKY',
  'PASTEL_LAVENDER',
  'OBSIDIAN_DARK',
]);

export type AIVibe = z.infer<typeof AIVibeEnum>;
export type Profession = z.infer<typeof ProfessionEnum>;
export type AiProvider = z.infer<typeof AiProviderEnum>;
export type EnergyPeak = z.infer<typeof EnergyPeakEnum>;
export type BreakPreference = z.infer<typeof BreakPreferenceEnum>;
export type PlanningStyle = z.infer<typeof PlanningStyleEnum>;

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidCalendarDate(val: string): boolean {
  if (!dateRegex.test(val)) return false;
  const [y, m, d] = val.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

const validDateSchema = z.string().regex(dateRegex, 'Expected YYYY-MM-DD').refine(isValidCalendarDate, 'Ngày lịch không hợp lệ.');

export const createTaskSchema = z.object({
  title: z.string().trim().min(1, 'Title is required').max(255),
  description: z.string().trim().max(2000).nullable().optional(),
  category: CategoryEnum.default('PERSONAL'),
  priority: PriorityEnum.default('MEDIUM'),
  dueDate: validDateSchema,
  dueTime: z.string().regex(timeRegex, 'Expected HH:mm').nullable().optional(),
  reminderAt: z.string().datetime({ offset: true }).or(z.string().datetime()).nullable().optional(),
  isImportantDay: z.boolean().default(false),
  repeatType: RepeatTypeEnum.default('NONE'),
  orderIndex: z.number().int().min(0).optional(),
});

export const updateTaskSchema = createTaskSchema.partial().extend({
  isCompleted: z.boolean().optional(),
  isNotified: z.boolean().optional(),
  startTime: z.string().regex(timeRegex, 'Expected HH:mm').nullable().optional(),
  endTime: z.string().regex(timeRegex, 'Expected HH:mm').nullable().optional(),
  durationMinutes: z.number().int().min(15).max(360).optional(),
});

export const reorderTasksSchema = z.union([
  z.object({
    orderedIds: z.array(z.string().min(1)).min(1),
  }),
  z.object({
    tasks: z
      .array(
        z.object({
          id: z.string().min(1),
          orderIndex: z.number().int().min(0),
        })
      )
      .min(1),
  }),
]);

export const chatRequestSchema = z
  .object({
    message: z.string().trim().min(1).max(2000).optional(),
    content: z.string().trim().min(1).max(2000).optional(),
    vibe: AIVibeEnum.optional(),
    profession: ProfessionEnum.optional(),
    customRoleTitle: z.string().trim().max(80).nullable().optional(),
    companionName: z.string().trim().min(1).max(40).optional(),
    companionPersona: z.string().trim().min(1).max(120).optional(),
    userAddressing: z.string().trim().min(1).max(40).optional(),
    energyPeak: EnergyPeakEnum.optional(),
    breakPreference: BreakPreferenceEnum.optional(),
    planningStyle: PlanningStyleEnum.optional(),
    topPriorities: z.array(z.string().trim().min(1).max(80)).max(8).optional(),
    dailyBriefingNote: z.string().trim().max(400).optional(),
    aiProvider: AiProviderEnum.optional(),
    localAiUrl: z.string().trim().url().max(300).optional(),
    localAiModel: z.string().trim().min(1).max(120).optional(),
    fastLocalModel: z.string().trim().min(1).max(120).optional(),
    deepLocalModel: z.string().trim().min(1).max(120).optional(),
    localOnlyLock: z.boolean().optional(),
    language: z.enum(['vi', 'en', 'ja']).optional(),
    voiceMode: z.boolean().optional(),
    streamSteps: z.boolean().optional(),
    reasoningMode: z.enum(['LOW', 'MEDIUM', 'HIGH', 'DEEP']).optional(),
    requestId: z.string().trim().max(80).optional(),
    sessionId: z.string().trim().max(80).optional(),
    regenerate: z.boolean().optional(),
    replaceMessageId: z.string().trim().max(80).optional(),
    replaceFromMessageId: z.string().trim().max(80).optional(),
    attachmentContext: z.string().trim().max(8000).optional(),
    attachmentMeta: z
      .object({
        fileName: z.string().trim().min(1).max(200),
        fileType: z.enum(['word', 'excel', 'csv', 'image']),
        fileSize: z.number().int().min(0).max(10_000_000).optional(),
        sheetCount: z.number().int().min(0).max(50).optional(),
        previewSummary: z.string().trim().max(300),
      })
      .optional(),
    workStartHour: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
    workEndHour: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
    dailyFocusGoal: z.number().int().min(1).max(20).optional(),
    styleProfile: z.string().trim().max(900).optional(),
    tasksSnapshot: z
      .array(
        z.object({
          title: z.string().max(255),
          category: CategoryEnum.default('WORK'),
          priority: PriorityEnum.default('MEDIUM'),
          isCompleted: z.boolean().default(false),
          dueTime: z.string().regex(timeRegex, 'Expected HH:mm').nullable().optional(),
        })
      )
      .max(40)
      .optional(),
  })
  .refine((data) => Boolean(data.message || data.content || data.attachmentContext), {
    message: 'Message content or file attachment is required',
  });

export const updateSettingsSchema = z.object({
  sfxEnabled: z.boolean().optional(),
  sfxVolume: z.number().min(0).max(1).optional(),
  bgmEnabled: z.boolean().optional(),
  bgmVolume: z.number().min(0).max(1).optional(),
  currentBgmTrack: z.string().trim().min(1).max(100).optional(),
  motivationEnabled: z.boolean().optional(),
  aiVibe: AIVibeEnum.optional(),
  displayName: z.string().trim().max(80).optional(),
  profession: ProfessionEnum.optional(),
  customRoleTitle: z.string().trim().max(80).nullable().optional(),
  companionName: z.string().trim().min(1).max(40).optional(),
  companionPersona: z.string().trim().min(1).max(120).optional(),
  userAddressing: z.string().trim().min(1).max(40).optional(),
  energyPeak: EnergyPeakEnum.optional(),
  breakPreference: BreakPreferenceEnum.optional(),
  planningStyle: PlanningStyleEnum.optional(),
  topPriorities: z.array(z.string().trim().min(1).max(80)).max(8).optional(),
  dailyBriefingNote: z.string().trim().max(400).optional(),
  aiProvider: AiProviderEnum.optional(),
  localAiUrl: z.string().trim().url().max(300).optional(),
  localAiModel: z.string().trim().min(1).max(120).optional(),
  fastLocalModel: z.string().trim().min(1).max(120).optional(),
  deepLocalModel: z.string().trim().min(1).max(120).optional(),
  localOnlyLock: z.boolean().optional(),
  ragFolderPath: z.string().trim().max(400).optional(),
  workStartHour: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
  workEndHour: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
  dailyFocusGoal: z.number().int().min(1).max(20).optional(),
  onboardingCompleted: z.boolean().optional(),
  theme: ThemeEnum.optional(),
  morningBriefTime: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
  eveningReviewTime: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
}).refine(
  (d) => !(d.workStartHour && d.workEndHour && d.workStartHour === d.workEndHour),
  { message: 'Giờ bắt đầu và kết thúc ca không được trùng nhau.', path: ['workEndHour'] }
);

export const pushSubscribeSchema = z.union([
  z.object({
    endpoint: z.string().url(),
    keys: z.object({
      p256dh: z.string().min(1),
      auth: z.string().min(1),
    }),
    deviceType: z.string().trim().max(50).optional(),
  }),
  z.object({
    endpoint: z.string().url(),
    p256dh: z.string().min(1),
    auth: z.string().min(1),
    deviceType: z.string().trim().max(50).optional(),
  }),
]);

export const pushUnsubscribeSchema = z.object({
  endpoint: z.string().url(),
});

export const updateApiKeySchema = z.object({
  apiKey: z.string().trim().max(300),
});

export const autoScheduleSchema = z.object({
  dueDate: z.string().regex(dateRegex, 'Expected YYYY-MM-DD').optional(),
  profession: ProfessionEnum.optional(),
  customRoleTitle: z.string().trim().max(80).nullable().optional(),
  workStartHour: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
  workEndHour: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
  dailyFocusGoal: z.number().int().min(1).max(20).optional(),
  energyPeak: EnergyPeakEnum.optional(),
  breakPreference: BreakPreferenceEnum.optional(),
  planningStyle: PlanningStyleEnum.optional(),
  dailyBriefingNote: z.string().trim().max(400).optional(),
});

export const abortRequestSchema = z.object({
  requestId: z.string().trim().min(1).max(80),
});

export const addPlanTasksSchema = z.object({
  dueDate: validDateSchema.optional(),
  tasks: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(255),
        description: z.string().trim().max(500).optional(),
        scheduledTime: z.string().regex(timeRegex, 'Expected HH:mm').optional(),
        durationMinutes: z.number().int().min(5).max(720).optional(),
        priority: PriorityEnum.optional(),
        category: CategoryEnum.optional(),
        fixed: z.boolean().optional(),
        action: z.enum(['create', 'reschedule']).optional(),
      })
    )
    .min(1)
    .max(15),
});

export const backupImportSchema = z.object({
  settings: updateSettingsSchema.optional(),
  tasks: z
    .array(
      createTaskSchema.extend({
        id: z.string().optional(),
        isCompleted: z.boolean().optional(),
        isNotified: z.boolean().optional(),
        completedAt: z.string().nullable().optional(),
        createdAt: z.string().optional(),
        updatedAt: z.string().optional(),
      })
    )
    .optional(),
  chatMessages: z
    .array(
      z.object({
        id: z.string().optional(),
        role: z.enum(['user', 'assistant']),
        content: z.string(),
        vibe: AIVibeEnum.default('CALM_FOCUS'),
        triggerType: z.string().default('CHAT'),
        createdAt: z.string().optional(),
      })
    )
    .optional(),
});
