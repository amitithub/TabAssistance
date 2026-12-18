import { PlatformId, ProcessState, ProcessTier, TableauProcess } from '../types/tableau';

// Verbatim constraints aligned with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  ID_PATTERN: /^[a-zA-Z0-9_-]+$/,
  MAX_ID_LENGTH: 128,
  MAX_TARGET_ID_LENGTH: 64,
  MAX_NOTE_TITLE_LENGTH: 120,
  MAX_NOTE_BODY_LENGTH: 4000,
  MAX_BOOKMARKS: 30,
  MAX_CHECKLIST_ITEMS: 200,
} as const;

export const ALLOWED_ENVIRONMENTS: readonly ('all' | PlatformId)[] = [
  'all',
  'on-prem',
  'aws',
  'azure',
  'gcp',
  'vmware',
];

export const ALLOWED_TARGET_TYPES = ['process', 'topology', 'platform', 'general'] as const;

export function isValidBlueprintId(value: string, maxLength: number = BLUEPRINT_LIMITS.MAX_ID_LENGTH): boolean {
  return value.length >= 1 && value.length <= maxLength && BLUEPRINT_LIMITS.ID_PATTERN.test(value);
}

export function generateNoteId(): string {
  const randomPart = Math.random().toString(36).slice(2, 10);
  return `note_${Date.now()}_${randomPart}`;
}

export interface RawNoteInput {
  title: string;
  body: string;
  targetType: 'process' | 'topology' | 'platform' | 'general';
  targetId: string;
  environment: 'all' | PlatformId;
}

export interface SanitizedNoteResult {
  valid: boolean;
  error?: string;
  data?: RawNoteInput;
}

export function sanitizeNoteInput(input: RawNoteInput): SanitizedNoteResult {
  const title = input.title.trim().slice(0, BLUEPRINT_LIMITS.MAX_NOTE_TITLE_LENGTH);
  const body = input.body.trim().slice(0, BLUEPRINT_LIMITS.MAX_NOTE_BODY_LENGTH);
  const targetId = input.targetId.trim().slice(0, BLUEPRINT_LIMITS.MAX_TARGET_ID_LENGTH);

  if (!title) {
    return { valid: false, error: 'Note title is required.' };
  }
  if (!body) {
    return { valid: false, error: 'Note details are required.' };
  }
  if (!isValidBlueprintId(targetId, BLUEPRINT_LIMITS.MAX_TARGET_ID_LENGTH)) {
    return { valid: false, error: 'Invalid target reference identifier.' };
  }
  if (!ALLOWED_TARGET_TYPES.includes(input.targetType)) {
    return { valid: false, error: 'Invalid note category.' };
  }
  if (!ALLOWED_ENVIRONMENTS.includes(input.environment)) {
    return { valid: false, error: 'Invalid environment selection.' };
  }

  return {
    valid: true,
    data: {
      title,
      body,
      targetType: input.targetType,
      targetId,
      environment: input.environment,
    },
  };
}

export function sanitizeBoundedIds(ids: string[], maxItems: number, maxItemLen: number): string[] {
  const unique = new Set<string>();
  for (const raw of ids) {
    if (typeof raw !== 'string') continue;
    const trimmed = raw.trim();
    if (trimmed.length >= 1 && trimmed.length <= maxItemLen && BLUEPRINT_LIMITS.ID_PATTERN.test(trimmed)) {
      unique.add(trimmed);
      if (unique.size >= maxItems) break;
    }
  }
  return Array.from(unique);
}

export interface ProcessSearchOptions {
  query: string;
  tier: ProcessTier | 'all';
  failureState: Exclude<ProcessState, 'healthy'> | 'all';
  onlyBookmarked?: boolean;
  bookmarkedIds?: string[];
}

export function filterProcesses(
  processes: TableauProcess[],
  options: ProcessSearchOptions,
): TableauProcess[] {
  const q = options.query.trim().toLowerCase();

  return processes.filter((proc) => {
    if (options.tier !== 'all' && proc.tier !== options.tier) {
      return false;
    }
    if (options.onlyBookmarked && options.bookmarkedIds && !options.bookmarkedIds.includes(proc.id)) {
      return false;
    }
    if (!q) {
      return true;
    }

    const failureText =
      options.failureState === 'all'
        ? [
            proc.failureModes.error.symptom,
            proc.failureModes.error.immediateAction,
            ...proc.failureModes.error.likelyCauses,
            proc.failureModes.unavailable.symptom,
            proc.failureModes.unavailable.immediateAction,
            ...proc.failureModes.unavailable.likelyCauses,
            proc.failureModes.down.symptom,
            proc.failureModes.down.immediateAction,
            ...proc.failureModes.down.likelyCauses,
          ].join(' ')
        : [
            proc.failureModes[options.failureState].symptom,
            proc.failureModes[options.failureState].immediateAction,
            ...proc.failureModes[options.failureState].likelyCauses,
          ].join(' ');

    const haystack = [
      proc.name,
      proc.shortName,
      proc.serviceName,
      proc.simpleSummary,
      proc.architectureRole,
      proc.defaultPorts,
      ...proc.keyResponsibilities,
      ...proc.logs.linux,
      ...proc.logs.windows,
      ...proc.logs.primaryFiles,
      ...proc.keywords.map((k) => `${k.term} ${k.meaning}`),
      ...proc.tsmCommands.map((c) => `${c.cmd} ${c.description}`),
      failureText,
    ]
      .join(' ')
      .toLowerCase();

    return haystack.includes(q);
  });
}
