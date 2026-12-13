import type { TranslationSchema } from './vi';
import { jaAuth } from './ja/auth';
import { jaCommon } from './ja/common';
import { jaLanding } from './ja/landing';
import { jaWorkspace } from './ja/workspace';

export const ja: TranslationSchema = {
  common: jaCommon,
  landing: jaLanding,
  auth: jaAuth,
  workspace: jaWorkspace,
};
