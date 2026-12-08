import { Router, type Request, type Response } from 'express';
import { prisma } from '../lib/prisma';
import { generatePersonalizedDocxBuffer } from '../services/docxGuideGenerator';
import type { GuideProfileInput } from '../services/docxPromptLibrary';

export const guideRouter = Router();

const readQueryString = (value: unknown): string | undefined => {
  if (typeof value === 'string') return value.trim() || undefined;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0].trim() || undefined;
  return undefined;
};

const readTopPrioritiesQuery = (value: unknown): string | string[] | undefined => {
  if (Array.isArray(value)) {
    const items = value.map((item) => String(item).trim()).filter(Boolean);
    return items.length > 0 ? items : undefined;
  }
  if (typeof value === 'string') {
    return value.trim() || undefined;
  }
  return undefined;
};

guideRouter.get('/docx', async (req: Request, res: Response) => {
  try {
    const saved = await prisma.userSetting.findUnique({ where: { id: 1 } });

    const focusRaw = readQueryString(req.query.dailyFocusGoal);
    const parsedFocus = focusRaw ? Number(focusRaw) : undefined;

    const input: GuideProfileInput = {
      companionName: readQueryString(req.query.companionName) ?? saved?.companionName,
      companionPersona: readQueryString(req.query.companionPersona) ?? saved?.companionPersona,
      userAddressing: readQueryString(req.query.userAddressing) ?? saved?.userAddressing,
      profession: readQueryString(req.query.profession) ?? saved?.profession,
      customRole:
        readQueryString(req.query.customRole) ??
        readQueryString(req.query.customRoleTitle) ??
        saved?.customRoleTitle,
      energyPeak: readQueryString(req.query.energyPeak) ?? saved?.energyPeak,
      breakPreference: readQueryString(req.query.breakPreference) ?? saved?.breakPreference,
      planningStyle: readQueryString(req.query.planningStyle) ?? saved?.planningStyle,
      topPriorities: readTopPrioritiesQuery(req.query.topPriorities) ?? saved?.topPriorities,
      dailyBriefingNote: readQueryString(req.query.dailyBriefingNote) ?? saved?.dailyBriefingNote,
      workStartHour: readQueryString(req.query.workStartHour) ?? saved?.workStartHour,
      workEndHour: readQueryString(req.query.workEndHour) ?? saved?.workEndHour,
      dailyFocusGoal: Number.isFinite(parsedFocus) ? parsedFocus : saved?.dailyFocusGoal,
    };

    const { buffer, filename } = await generatePersonalizedDocxBuffer(input);

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${filename}"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    );
    res.setHeader('Content-Length', String(buffer.length));
    res.send(buffer);
  } catch (error) {
    console.error('[Guide DOCX] Failed to generate personalized DOCX:', error);
    res.status(500).json({ error: 'Không thể tạo Cẩm nang DOCX lúc này.' });
  }
});
