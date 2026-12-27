export type TaskCategory = 'WORK' | 'STUDY' | 'HEALTH' | 'PERSONAL';
export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH';
export type RepeatType = 'NONE' | 'DAILY' | 'WEEKLY' | 'MONTHLY';
export type AIVibe = 'CALM_FOCUS' | 'WARM_COACH';
export type AIProvider = 'gemini' | 'freellmapi' | 'ollama';
export type EnergyPeak = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT_OWL';
export type BreakPreference = 'POMODORO_25_5' | 'DEEP_50_10' | 'FLEXIBLE';
export type PlanningStyle = 'STRICT_TIMEBLOCK' | 'TOP_3_PRIORITY' | 'GENTLE_REMINDER';
export type Profession =
  | 'IT_DEV'
  | 'BUSINESS_BA'
  | 'STUDENT'
  | 'CREATIVE'
  | 'FITNESS_LIFESTYLE'
  | 'HEALTHCARE'
  | 'CUSTOM';
export type PastelTheme =
  | 'PASTEL_CREAM'
  | 'PASTEL_MATCHA'
  | 'PASTEL_SAKURA'
  | 'PASTEL_SKY'
  | 'PASTEL_LAVENDER'
  | 'OBSIDIAN_DARK';

export interface Task {
  id: string;
  title: string;
  description: string | null;
  category: TaskCategory;
  priority: TaskPriority;
  dueDate: string;
  dueTime: string | null;
  reminderAt: string | null;
  isNotified: boolean;
  isCompleted: boolean;
  completedAt: string | null;
  isImportantDay: boolean;
  repeatType: RepeatType;
  orderIndex: number;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSession {
  id: string;
  title: string;
  userId?: string | null;
  createdAt: string;
  updatedAt: string;
  messageCount?: number;
  lastMessagePreview?: string;
}

export type AttachmentFileType = 'word' | 'excel' | 'csv' | 'image';

export interface AttachmentMetadata {
  fileName: string;
  fileType: AttachmentFileType;
  fileSize?: number;
  sheetCount?: number;
  previewSummary: string;
}

export interface ParsedAttachment extends AttachmentMetadata {
  extractedContext: string;
}

export interface ChatMessage {
  id: string;
  sessionId?: string | null;
  role: 'user' | 'assistant';
  content: string;
  actionReceiptJson?: string | null;
  attachmentMetaJson?: string | null;
  vibe: AIVibe;
  triggerType: 'CHAT' | 'TASK_PRAISE' | 'DAILY_BRIEF';
  isPinned?: boolean;
  pinnedAt?: string | null;
  createdAt: string;
}

export interface PinnedMessageItem extends ChatMessage {
  session?: { id: string; title: string } | null;
}

export interface UserSetting {
  id: number;
  sfxEnabled: boolean;
  sfxVolume: number;
  bgmEnabled: boolean;
  bgmVolume: number;
  currentBgmTrack: string;
  motivationEnabled: boolean;
  aiVibe: AIVibe;
  displayName?: string;
  profession: Profession;
  customRoleTitle: string | null;
  companionName: string;
  companionPersona: string;
  userAddressing: string;
  energyPeak: EnergyPeak;
  breakPreference: BreakPreference;
  planningStyle: PlanningStyle;
  topPriorities: string[];
  dailyBriefingNote: string;
  aiProvider: AIProvider;
  localAiUrl: string;
  localAiModel: string;
  fastLocalModel?: string;
  deepLocalModel?: string;
  localOnlyLock?: boolean;
  ragFolderPath?: string;
  workStartHour: string;
  workEndHour: string;
  dailyFocusGoal: number;
  onboardingCompleted: boolean;
  theme: PastelTheme;
  language?: 'vi' | 'en' | 'ja';
  morningBriefTime: string;
  eveningReviewTime: string;
  updatedAt?: string;
}

export interface TasksSyncPayload {
  action: 'created' | 'updated' | 'toggled' | 'reordered' | 'deleted';
  taskId?: string;
  timestamp: string;
}

export interface ExecutedAction {
  tool: string;
  summary: string;
  affectedTaskIds: string[];
  details?: Record<string, unknown>;
}

export interface AgentTraceStep {
  step: number;
  phase: 'route' | 'llm' | 'tool' | 'fallback' | 'undo';
  detail: string;
  durationMs?: number;
}

export interface TasksMutatedPayload {
  action: string;
  executedActions: ExecutedAction[];
  agentTrace: AgentTraceStep[];
  undoAvailable: boolean;
  timestamp: string;
}

export interface WebSourceMeta {
  url: string;
  domain: string;
  title: string;
  via: 'firecrawl' | 'builtin' | 'local-rag' | 'error';
  snippet?: string;
}

export interface LocalModelEntry {
  id: string;
  name: string;
  provider: 'ollama' | 'lmstudio' | 'freellmapi';
  parameterSize?: string;
  tier: 'fast' | 'deep' | 'vision' | 'auto';
}

export interface LocalModelsDiscoveryResponse {
  providers: {
    ollama: { connected: boolean; count: number };
    lmstudio: { connected: boolean; count: number };
    freellmapi: { connected: boolean; count: number };
  };
  models: LocalModelEntry[];
  visionModels: LocalModelEntry[];
}

export interface RagDocumentSummary {
  id: string;
  fileName: string;
  fileType: string;
  chunkCount: number;
  sizeBytes: number;
  updatedAt: string;
}

export interface ProposedPlanTask {
  title: string;
  scheduledTime?: string;
  durationMinutes?: number;
  priority?: TaskPriority;
  category?: TaskCategory;
  fixed?: boolean;
  action?: 'create' | 'reschedule';
}

export interface AgentReceipt {
  id: string;
  intent?: 'general_chat' | 'schedule_action';
  proposedTasks?: ProposedPlanTask[];
  isApplied?: boolean;
  executedActions: ExecutedAction[];
  agentTrace: AgentTraceStep[];
  undoAvailable: boolean;
  providerUsed?: string;
  modelUsed?: string;
  sources?: WebSourceMeta[];
  timestamp: string;
}

export interface AiProviderStatusMap {
  gemini: { connected: boolean };
  freellmapi: { connected: boolean; url?: string };
  ollama: { connected: boolean };
}

export interface AuthSessionItem {
  id: string;
  deviceLabel: string;
  browserInfo: string;
  sessionVersion: number;
  isCurrent: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export type ExecutionStepKey =
  | 'intent_analysis'
  | 'schedule_context'
  | 'web_fetch'
  | 'memory_lookup'
  | 'synthesizing';

export interface ExecutionStepItem {
  key: ExecutionStepKey;
  status: 'running' | 'done';
  durationMs?: number;
  detail?: string;
}

export interface AccountSecurityStatus {
  accountKey: string;
  twoFactorEnabled: boolean;
  remainingBackupCodes: number;
  sessionVersion: number;
  sessions: AuthSessionItem[];
}

export type PlanTier = 'FREE' | 'PRO' | 'ULTRA_PRO';
export type BillingCycle = 'MONTHLY' | 'YEARLY' | 'STUDENT_6M';
export type PaymentMethod = 'VIETQR' | 'DEMO_INSTANT' | 'STUDENT_PASS' | 'SEPAY' | 'ADMIN_MANUAL';

export interface PlanEntitlements {
  dailyAiLimit: number | null;
  aiModelTier: 'standard' | 'pro' | 'ultra_deep';
  maxActiveTasks: number | null;
  canWebScan: boolean;
  canMultiDayAutoSchedule: boolean;
  canAdvancedAnalytics: boolean;
  canExportReport: boolean;
  maxDevices: number | null;
}

export interface PlanCatalogItem {
  id: PlanTier;
  name: string;
  badge: string | null;
  monthlyVnd: number;
  yearlyVnd: number;
  entitlements: PlanEntitlements;
  unlockedLabelsVi: string[];
}

export interface BillingSummary {
  currentPlan: PlanTier;
  planCycle: BillingCycle | null;
  planExpiresAt: string | null;
  isStudentVerified?: boolean;
  studentEmail?: string | null;
  studentFreeClaimedAt?: string | null;
  usedToday: number;
  dailyAiLimit: number | null;
  entitlements: PlanEntitlements;
  plans: PlanCatalogItem[];
}

export interface BillingTransactionItem {
  id: string;
  orderCode: string;
  plan: PlanTier;
  billingCycle: BillingCycle;
  planDurationDays?: number;
  amountVnd: number;
  paymentMethod: PaymentMethod;
  activatedBy?: string | null;
  status: string;
  userEmailSnapshot?: string | null;
  paidAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface PaymentReceipt {
  orderCode: string;
  plan: PlanTier;
  planName: string;
  billingCycle: BillingCycle;
  planDurationDays?: number;
  amountVnd: number;
  paymentMethod: PaymentMethod;
  status: string;
  paidAt: string;
  expiresAt: string;
  unlockedFeatures: string[];
  emailSent?: boolean;
}

export type PlanGateErrorCode =
  | 'PLAN_LIMIT_REACHED'
  | 'TASK_LIMIT_REACHED'
  | 'FEATURE_REQUIRES_PRO'
  | 'FEATURE_REQUIRES_ULTRA'
  | 'QUOTA_WINDOW_EXHAUSTED'
  | 'MODE_LOCKED';

export type ReasoningModeId = 'LOW' | 'MEDIUM' | 'HIGH' | 'DEEP';

export interface ReasoningModeOption {
  id: ReasoningModeId;
  name: string;
  shortName: string;
  levelLabel: 'Low' | 'Medium' | 'High' | 'Deep';
  descriptionVi: string;
  pointCost: number;
  requiredPlan: PlanTier;
  aiModelTier: 'standard' | 'pro' | 'ultra_deep';
  isNew?: boolean;
  unlocked: boolean;
}

export interface QuotaWindowStatus {
  remainingPercent: number;
  used: number;
  limit: number | null;
  remaining: number | null;
  resetsInMs: number;
  resetsInText: string;
  isUnlimited?: boolean;
}

export interface AiUsageSnapshot {
  plan: PlanTier;
  fiveHour: QuotaWindowStatus;
  weekly: QuotaWindowStatus;
  modes: ReasoningModeOption[];
}

export interface QuotaExhaustedNotice {
  limitType: '5H' | 'WEEKLY' | 'MODE';
  resetsInText: string;
  requiredPlan: PlanTier;
  canFallbackLow: boolean;
  message: string;
}

export interface OrderTimelineEvent {
  step: string;
  at: string;
  detail: string;
}

export interface AdminOverviewData {
  totalUsers: number;
  newUsersToday: number;
  users7d: Array<{ date: string; label: string; count: number }>;
  planBreakdown: { FREE: number; PRO: number; ULTRA_PRO: number };
  conversionRatePct: number;
  aiUsageToday: number;
  aiUsage7d: Array<{ date: string; label: string; count: number }>;
  totalRevenueVnd: number;
  revenue7dTotalVnd: number;
  revenueDeltaPct: number;
  revenue7d: Array<{ date: string; label: string; amountVnd: number }>;
  pendingTransactions: number;
  unresolvedErrors: number;
  securityAlerts: number;
}

export interface AdminTransactionItem {
  id: string;
  orderCode: string;
  userId: string;
  userEmail: string | null;
  userPlan: string;
  plan: PlanTier;
  billingCycle: BillingCycle;
  amountVnd: number;
  paymentMethod: PaymentMethod;
  status: string;
  gatewayReference: string | null;
  rawWebhookPayload: Record<string, unknown> | null;
  activatedBy: string | null;
  adminNote: string | null;
  timelineEvents: OrderTimelineEvent[];
  paidAt: string | null;
  expiresAt: string | null;
  createdAt: string;
}

export interface SystemErrorLogItem {
  id: string;
  fingerprint: string;
  source: 'CLIENT' | 'SERVER' | 'SECURITY' | string;
  level: string;
  message: string;
  stackTrace: string | null;
  route: string | null;
  userId: string | null;
  userEmail: string | null;
  occurrenceCount: number;
  resolved: boolean;
  lastSeenAt: string;
  createdAt: string;
}

export type FeedbackCategory = 'FEATURE' | 'BUG' | 'UX' | 'OTHER';
export type DailyEnergyLevel = 'HIGH' | 'NORMAL' | 'TIRED';

export interface DailyCheckinState {
  focusStreak: number;
  lastCheckinDate: string | null;
  dailyEnergyLevel: DailyEnergyLevel | null;
  checkedInToday: boolean;
  recommendedDeepWorkMinutes: number;
  today: string;
}

export interface WeeklyRecapDay {
  date: string;
  label: string;
  completed: number;
  total: number;
  minutes: number;
}

export interface WeeklyRecapData {
  rangeStart: string;
  rangeEnd: string;
  totalDeepWorkMinutes: number;
  completedTasksCount: number;
  totalTasksCount: number;
  completionRatePct: number;
  peakProductivityHour: string | null;
  focusStreak: number;
  dailyBreakdown: WeeklyRecapDay[];
}

export interface ProductFeedbackItem {
  id: string;
  userId: string;
  userEmail: string | null;
  userPlan: string;
  category: FeedbackCategory | string;
  rating: number;
  message: string;
  createdAt: string;
}
