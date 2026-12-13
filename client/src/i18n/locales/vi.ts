import { viAuth } from './vi/auth';
import { viCommon } from './vi/common';
import { viLanding } from './vi/landing';
import { viWorkspace } from './vi/workspace';

export const vi = {
  common: viCommon,
  landing: viLanding,
  auth: viAuth,
  workspace: viWorkspace,
};

export type TranslationSchema = typeof vi;
