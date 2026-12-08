-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_UserSetting" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "sfxEnabled" BOOLEAN NOT NULL DEFAULT true,
    "sfxVolume" REAL NOT NULL DEFAULT 0.35,
    "bgmEnabled" BOOLEAN NOT NULL DEFAULT false,
    "bgmVolume" REAL NOT NULL DEFAULT 0.3,
    "currentBgmTrack" TEXT NOT NULL DEFAULT 'bgm-coder-1',
    "motivationEnabled" BOOLEAN NOT NULL DEFAULT true,
    "aiVibe" TEXT NOT NULL DEFAULT 'IT_CODER',
    "theme" TEXT NOT NULL DEFAULT 'PASTEL_CREAM',
    "morningBriefTime" TEXT NOT NULL DEFAULT '07:30',
    "eveningReviewTime" TEXT NOT NULL DEFAULT '21:30',
    "lastMorningBriefDate" TEXT,
    "lastEveningReviewDate" TEXT
);
INSERT INTO "new_UserSetting" ("aiVibe", "bgmEnabled", "bgmVolume", "currentBgmTrack", "eveningReviewTime", "id", "morningBriefTime", "motivationEnabled", "sfxEnabled", "sfxVolume", "theme") SELECT "aiVibe", "bgmEnabled", "bgmVolume", "currentBgmTrack", "eveningReviewTime", "id", "morningBriefTime", "motivationEnabled", "sfxEnabled", "sfxVolume", "theme" FROM "UserSetting";
DROP TABLE "UserSetting";
ALTER TABLE "new_UserSetting" RENAME TO "UserSetting";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
