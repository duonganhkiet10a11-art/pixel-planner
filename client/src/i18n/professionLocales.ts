import type { Profession, TaskCategory, TaskPriority } from '../types/models';

export interface LocalizedProfessionMeta {
  shortLabel: string;
  description: string;
  greeting: string;
  promptChips: [string, string, string];
  quickTemplates: { title: string; category: TaskCategory; priority: TaskPriority; dueTime?: string }[];
}

export const EN_PROFESSIONS: Record<Profession, LocalizedProfessionMeta> = {
  IT_DEV: {
    shortLabel: 'IT / Dev',
    description: 'Prioritize Deep Work, Sprints, PR reviews & smooth deployments',
    greeting: "Let's protect deep-work focus blocks and ship today's top sprint priorities.",
    promptChips: [
      "Prioritize & time-block today's sprint tasks",
      'Which task risks becoming a blocker I should debug first?',
      'Split deep coding blocks & PR review windows evenly',
    ],
    quickTemplates: [
      { title: 'Standup & Pull Request Review', category: 'WORK', priority: 'HIGH', dueTime: '09:15' },
      { title: 'Deep Work: Core Feature Coding', category: 'WORK', priority: 'HIGH', dueTime: '10:00' },
      { title: 'CI/CD Checks & Tech Debt Cleanup', category: 'WORK', priority: 'MEDIUM', dueTime: '16:00' },
    ],
  },
  BUSINESS_BA: {
    shortLabel: 'BA / PM',
    description: 'Optimize SRS writing, stakeholder syncs & KPI tracking',
    greeting: 'Welcome back! Your SRS docs, stakeholder syncs & KPI milestones are ready.',
    promptChips: [
      'Allocate SRS writing & stakeholder meetings cleanly today',
      'Rank pending tasks by KPI delivery impact',
      'Review blockers & suggest an end-of-shift handoff plan',
    ],
    quickTemplates: [
      { title: 'Draft & Update SRS Specification', category: 'WORK', priority: 'HIGH', dueTime: '09:30' },
      { title: 'Stakeholder Sync & Scope Alignment', category: 'WORK', priority: 'HIGH', dueTime: '14:00' },
      { title: 'UAT Check & Daily Action Items', category: 'WORK', priority: 'MEDIUM', dueTime: '16:30' },
    ],
  },
  STUDENT: {
    shortLabel: 'Student',
    description: 'Pomodoro study flow, deadlines & exam prep',
    greeting: 'Break large assignments into calm Pomodoro blocks and build momentum.',
    promptChips: [
      'Build a Pomodoro & exam-prep schedule for today',
      'Which upcoming deadline or subject needs priority first?',
      'Suggest a balanced study cadence without burnout',
    ],
    quickTemplates: [
      { title: '2 Pomodoro blocks for core exam topic', category: 'STUDY', priority: 'HIGH', dueTime: '09:00' },
      { title: 'Complete upcoming lab / assignment', category: 'STUDY', priority: 'HIGH', dueTime: '14:30' },
      { title: 'Synthesize study notes & flashcards', category: 'STUDY', priority: 'LOW', dueTime: '20:00' },
    ],
  },
  CREATIVE: {
    shortLabel: 'Creative',
    description: 'Protect Flow State from Moodboard to Final Polish',
    greeting: 'Guard your Flow State for concepts, visual craft & final delivery.',
    promptChips: [
      'Protect continuous Flow State blocks for concept work',
      'Order tasks cleanly from Moodboard to Polish',
      'Suggest a light warm-up prompt to beat creative block',
    ],
    quickTemplates: [
      { title: 'Review Brief & Curate Moodboard', category: 'WORK', priority: 'MEDIUM', dueTime: '09:30' },
      { title: 'Concept Sketching & Primary Design', category: 'WORK', priority: 'HIGH', dueTime: '10:30' },
      { title: 'Detail Polish & Export Deliverables', category: 'WORK', priority: 'MEDIUM', dueTime: '16:00' },
    ],
  },
  FITNESS_LIFESTYLE: {
    shortLabel: 'Health',
    description: 'Balance work output, workouts, nutrition & streaks',
    greeting: 'Keep your circadian rhythm steady across work, training & recovery.',
    promptChips: [
      'Schedule training, meals & core work blocks together',
      'Which task protects my discipline streak today?',
      'Design a light wind-down routine after my shift',
    ],
    quickTemplates: [
      { title: 'Prep high-protein balanced meal', category: 'HEALTH', priority: 'MEDIUM', dueTime: '08:00' },
      { title: 'Strength session + 20m Cardio', category: 'HEALTH', priority: 'HIGH', dueTime: '17:30' },
      { title: '2L Hydration & Mobility Stretching', category: 'HEALTH', priority: 'LOW', dueTime: '21:00' },
    ],
  },
  HEALTHCARE: {
    shortLabel: 'Medical',
    description: 'Coordinate rounds, handoffs, consultations & charts',
    greeting: 'Coordinate patient rounds, consults & medical charts with calm clarity.',
    promptChips: [
      'Organize clinical rounds, consults & chart updates',
      'Which patient case or clinical order needs priority now?',
      'Balance on-call shift windows with recovery rest',
    ],
    quickTemplates: [
      { title: 'Department Handoff & Inpatient Charts', category: 'WORK', priority: 'HIGH', dueTime: '07:30' },
      { title: 'Outpatient Clinic & Lab Reviews', category: 'WORK', priority: 'HIGH', dueTime: '09:00' },
      { title: 'Inter-department Consult & Orders', category: 'HEALTH', priority: 'MEDIUM', dueTime: '14:30' },
    ],
  },
  CUSTOM: {
    shortLabel: 'Custom',
    description: 'Personalized role title & custom focus cadence',
    greeting: "Welcome back! Let's structure calm focus blocks around your key goals.",
    promptChips: [
      "Analyze & time-block today's task list cleanly",
      'Highlight the top 3 high-leverage tasks to tackle first',
      'Review progress & rebalance remaining hours',
    ],
    quickTemplates: [
      { title: 'Complete High-Leverage Priority #1', category: 'WORK', priority: 'HIGH', dueTime: '09:00' },
      { title: 'Handle Communications & Reviews', category: 'WORK', priority: 'MEDIUM', dueTime: '14:00' },
      { title: 'Daily Review & Plan Tomorrow', category: 'PERSONAL', priority: 'LOW', dueTime: '17:30' },
    ],
  },
};

export const JA_PROFESSIONS: Record<Profession, LocalizedProfessionMeta> = {
  IT_DEV: {
    shortLabel: 'IT / 開発',
    description: 'ディープワーク・スプリント・PRレビュー・デプロイに最適化',
    greeting: '深い集中時間を確保して、本日の開発タスクを着実に進めましょう。',
    promptChips: [
      '本日のスプリントタスクを優先度順に時間割配置して',
      'ボトルネックになりやすい調査・デバッグ項目はどれ？',
      '実装とPRレビューの集中ブロックをバランスよく組んで',
    ],
    quickTemplates: [
      { title: '朝会・Pull Request レビュー', category: 'WORK', priority: 'HIGH', dueTime: '09:15' },
      { title: 'Deep Work: コア機能実装', category: 'WORK', priority: 'HIGH', dueTime: '10:00' },
      { title: 'CI/CD 確認・技術的負債整理', category: 'WORK', priority: 'MEDIUM', dueTime: '16:00' },
    ],
  },
  BUSINESS_BA: {
    shortLabel: 'BA / PM',
    description: 'SRS設計・関係者調整・KPI推進をスマートに整理',
    greeting: '仕様整理、関係者ミーティング、KPI確認の準備が整っています。',
    promptChips: [
      'SRS作成と打ち合わせ枠をバランスよく配置して',
      'KPIインパクト順に未完了タスクを並べ替えて',
      'リスク確認と本日の引き継ぎ計画を作成して',
    ],
    quickTemplates: [
      { title: 'SRS要件定義書の作成・更新', category: 'WORK', priority: 'HIGH', dueTime: '09:30' },
      { title: 'ステークホルダー同期ミーティング', category: 'WORK', priority: 'HIGH', dueTime: '14:00' },
      { title: 'UAT確認と本日のネクストアクション整理', category: 'WORK', priority: 'MEDIUM', dueTime: '16:30' },
    ],
  },
  STUDENT: {
    shortLabel: '学生・研究',
    description: 'ポモドーロ学習・締切管理・試験対策を無理なく両立',
    greeting: '大きな課題もポモドーロ単位に分解して、着実に一歩ずつ進めましょう。',
    promptChips: [
      '今日の試験対策ポモドーロ予定を作成して',
      '締切や配点から最優先すべき科目はどれ？',
      '負担になりすぎない学習ペースを提案して',
    ],
    quickTemplates: [
      { title: '重点科目のポモドーロ復習 2セット', category: 'STUDY', priority: 'HIGH', dueTime: '09:00' },
      { title: '締切間近の課題・実験レポート', category: 'STUDY', priority: 'HIGH', dueTime: '14:30' },
      { title: 'ノートまとめ・フラッシュカード作成', category: 'STUDY', priority: 'LOW', dueTime: '20:00' },
    ],
  },
  CREATIVE: {
    shortLabel: 'クリエイティブ',
    description: 'ムードボードからコンセプト設計・仕上げまでフロー維持',
    greeting: '創造的なフロー状態を守りながら、納得のいく表現を形にしましょう。',
    promptChips: [
      'コンセプト制作のための連続フロー時間を確保して',
      'リサーチから仕上げまでの工程順に並べ替えて',
      'アイデアが詰まった時の軽いウォームアップを提案して',
    ],
    quickTemplates: [
      { title: '要件確認・ムードボード作成', category: 'WORK', priority: 'MEDIUM', dueTime: '09:30' },
      { title: 'コンセプト設計・メインデザイン制作', category: 'WORK', priority: 'HIGH', dueTime: '10:30' },
      { title: 'ディテール調整・納品データ書き出し', category: 'WORK', priority: 'MEDIUM', dueTime: '16:00' },
    ],
  },
  FITNESS_LIFESTYLE: {
    shortLabel: '健康・習慣',
    description: '仕事・運動・食事バランス・継続ストリークを最適化',
    greeting: '生体リズムを大切に、仕事・トレーニング・回復を心地よく整えましょう。',
    promptChips: [
      '運動・食事・主要タスクのスケジュールを統合して',
      '今日の習慣ストリークを守る必須項目はどれ？',
      'シフト後の穏やかなリカバリー予定を組んで',
    ],
    quickTemplates: [
      { title: '高タンパクな食事準備', category: 'HEALTH', priority: 'MEDIUM', dueTime: '08:00' },
      { title: 'メイン筋トレ + 有酸素 20分', category: 'HEALTH', priority: 'HIGH', dueTime: '17:30' },
      { title: '水分補給 2L & ストレッチ', category: 'HEALTH', priority: 'LOW', dueTime: '21:00' },
    ],
  },
  HEALTHCARE: {
    shortLabel: '医療・看護',
    description: 'シフト引き継ぎ・診察・カンファレンス・カルテ記録を整理',
    greeting: '回診・外来対応・カルテ記録を落ち着いて効率よく進めましょう。',
    promptChips: [
      '回診・診察・カルテ整理の時間配分を作成して',
      '最優先で対応すべき処置・オーダーを確認して',
      '当直シフトと休息時間のバランスを調整して',
    ],
    quickTemplates: [
      { title: '申し送り・入院カルテ確認', category: 'WORK', priority: 'HIGH', dueTime: '07:30' },
      { title: '外来対応・検査結果フォロー', category: 'WORK', priority: 'HIGH', dueTime: '09:00' },
      { title: '他科カンファレンス・記録完了', category: 'HEALTH', priority: 'MEDIUM', dueTime: '14:30' },
    ],
  },
  CUSTOM: {
    shortLabel: 'カスタム',
    description: 'あなた専用の職種と集中リズムに合わせて調整',
    greeting: 'おかえりなさい！重要目標に向けた集中ブロックを組み立てましょう。',
    promptChips: [
      '今日のタスクを分析して時間割に配置して',
      '今すぐ取り組むべき最重要タスクを3つ選んで',
      '進捗を振り返って残り時間の予定を再調整して',
    ],
    quickTemplates: [
      { title: '最優先インパクトタスク #1', category: 'WORK', priority: 'HIGH', dueTime: '09:00' },
      { title: '連絡対応・レビュー作業', category: 'WORK', priority: 'MEDIUM', dueTime: '14:00' },
      { title: '本日の振り返り・明日の下準備', category: 'PERSONAL', priority: 'LOW', dueTime: '17:30' },
    ],
  },
};
