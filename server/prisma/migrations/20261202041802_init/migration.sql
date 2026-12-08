-- CreateTable
CREATE TABLE "Task" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT NOT NULL DEFAULT 'PERSONAL',
    "priority" TEXT NOT NULL DEFAULT 'MEDIUM',
    "dueDate" TEXT NOT NULL,
    "dueTime" TEXT,
    "reminderAt" DATETIME,
    "isNotified" BOOLEAN NOT NULL DEFAULT false,
    "isCompleted" BOOLEAN NOT NULL DEFAULT false,
    "completedAt" DATETIME,
    "isImportantDay" BOOLEAN NOT NULL DEFAULT false,
    "repeatType" TEXT NOT NULL DEFAULT 'NONE',
    "orderIndex" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "ChatMessage" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "role" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "vibe" TEXT NOT NULL DEFAULT 'IT_CODER',
    "triggerType" TEXT NOT NULL DEFAULT 'CHAT',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "MotivationQuote" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "content" TEXT NOT NULL,
    "vibe" TEXT NOT NULL,
    "context" TEXT NOT NULL
);

-- CreateTable
CREATE TABLE "PushSubscription" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "endpoint" TEXT NOT NULL,
    "p256dh" TEXT NOT NULL,
    "auth" TEXT NOT NULL,
    "deviceType" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "UserSetting" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "sfxEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sfxVolume" REAL NOT NULL DEFAULT 0.6,
    "bgmEnabled" BOOLEAN NOT NULL DEFAULT false,
    "bgmVolume" REAL NOT NULL DEFAULT 0.3,
    "currentBgmTrack" TEXT NOT NULL DEFAULT 'bgm-coder-1',
    "motivationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "aiVibe" TEXT NOT NULL DEFAULT 'IT_CODER',
    "theme" TEXT NOT NULL DEFAULT 'PASTEL_CREAM',
    "morningBriefTime" TEXT NOT NULL DEFAULT '07:30',
    "eveningReviewTime" TEXT NOT NULL DEFAULT '21:30'
);

-- CreateIndex
CREATE UNIQUE INDEX "PushSubscription_endpoint_key" ON "PushSubscription"("endpoint");
