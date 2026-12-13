import type { TranslationSchema } from './vi';
import { enAuth } from './en/auth';
import { enCommon } from './en/common';
import { enLanding } from './en/landing';
import { enWorkspace } from './en/workspace';

export const en: TranslationSchema = {
  common: enCommon,
  landing: enLanding,
  auth: enAuth,
  workspace: enWorkspace,
};
