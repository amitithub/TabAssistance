import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { KnownIssueStatus, TableauKnownIssue, TableauProduct } from './src/types/tableau';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_PRODUCTS: TableauProduct[] = [
  'Tableau Server',
  'Tableau Cloud',
  'Tableau Desktop',
  'Tableau Prep Builder',
  'Tableau Bridge',
  'Tableau Mobile',
  'Tableau Pulse',
  'Tableau Next',
  'Tableau CRM',
];

const VALID_STATUSES: KnownIssueStatus[] = [
  'In Review',
  'Solution in Progress',
  'Solution Scheduled',
  'Solution Deployed',
];

function normalizeProduct(raw: unknown, fallbackProduct: string): TableauProduct {
  const text = `${String(raw ?? '')} ${fallbackProduct}`.toLowerCase();
  if (text.includes('cloud')) return 'Tableau Cloud';
  if (text.includes('desktop')) return 'Tableau Desktop';
  if (text.includes('prep')) return 'Tableau Prep Builder';
  if (text.includes('bridge')) return 'Tableau Bridge';
  if (text.includes('mobile')) return 'Tableau Mobile';
  if (text.includes('pulse')) return 'Tableau Pulse';
  if (text.includes('next') || text.includes('data cloud')) return 'Tableau Next';
  if (text.includes('crm') || text.includes('einstein')) return 'Tableau CRM';
  return 'Tableau Server';
}

function normalizeStatus(raw: unknown): KnownIssueStatus {
  const text = String(raw ?? '').toLowerCase();
  if (text.includes('progress')) return 'Solution in Progress';
  if (text.includes('scheduled') || text.includes('planned') || text.includes('fixed')) {
    return 'Solution Scheduled';
  }
  if (text.includes('deployed') || text.includes('closed') || text.includes('resolved')) {
    return 'Solution Deployed';
  }
  return 'In Review';
}

function sanitizeHttpsUrl(raw: unknown, fallback: string): string {
  if (typeof raw !== 'string') return fallback;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:') return parsed.toString();
  } catch {
    return fallback;
  }
  return fallback;
}

function extractJsonPayload(rawText: string): { issues?: unknown[]; portalSummary?: string } | null {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = (fenced ? fenced[1] : rawText).trim();
  const start = candidate.indexOf('{');
  const end = candidate.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as {
      issues?: unknown[];
      portalSummary?: string;
    };
  } catch {
    return null;
  }
}

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'TabTriage Live' });
  });

  app.post('/api/known-issues/sync', async (req, res) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'Live Salesforce Known Issues sync requires GEMINI_API_KEY in the server Secrets configuration.',
      });
      return;
    }

    const body = (req.body ?? {}) as {
      product?: string;
      status?: string;
      query?: string;
    };
    const requestedProduct =
      typeof body.product === 'string' && body.product !== 'all' ? body.product.trim() : 'Tableau';
    const requestedStatus =
      typeof body.status === 'string' && body.status !== 'all'
        ? body.status.trim()
        : 'In Review, Solution in Progress, Solution Scheduled, Solution Deployed';
    const requestedQuery = typeof body.query === 'string' ? body.query.trim().slice(0, 120) : '';

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const prompt = [
      `Search issues.salesforce.com and help.salesforce.com for real Salesforce Known Issues matching product="${requestedProduct}" and status="${requestedStatus}"${requestedQuery ? ` and keyword="${requestedQuery}"` : ''}.`,
      'Focus especially on real issues with Work Item IDs (W-xxxxxxxx) or Salesforce article/issue IDs in In Review, Solution in Progress, Solution Scheduled, and Solution Deployed statuses.',
      'Return ONLY a JSON object with this exact shape:',
      '{',
      '  "portalSummary": "Brief factual note about matching Salesforce Known Issues found",',
      '  "issues": [',
      '    {',
      '      "id": "W-xxxxxxxx or SF-KB-xxxx",',
      '      "product": "Tableau Server | Tableau Cloud | Tableau Desktop | Tableau Prep Builder | Tableau Bridge | Tableau Mobile | Tableau Pulse | Tableau Next | Tableau CRM",',
      '      "title": "Concise official known issue title",',
      '      "status": "In Review | Solution in Progress | Solution Scheduled | Solution Deployed",',
      '      "affectedVersions": "Affected releases",',
      '      "fixedIn": "Target release or workaround note",',
      '      "summary": "1-2 sentence summary",',
      '      "symptom": "Observed symptom",',
      '      "rootCause": "Verified root cause",',
      '      "workaroundSteps": ["Step 1", "Step 2"],',
      '      "officialHelpUrl": "https://help.salesforce.com/... or https://help.tableau.com/...",',
      '      "officialIssuesPortalUrl": "https://issues.salesforce.com/..."',
      '    }',
      '  ]',
      '}',
      'Do not fabricate Work Item IDs. Return up to 10 verified real entries grounded in search results.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-4-hydrogen',
        input: prompt,
        tools: [{ type: 'google_search' }],
        store: false,
      });

      const citations: Array<{ url: string; title?: string }> = [];
      for (const step of interaction.steps ?? []) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url) {
                  citations.push({ url: ann.url, title: ann.title });
                }
              }
            }
          }
        }
      }

      const rawText = interaction.output_text ?? '';
      const parsed = extractJsonPayload(rawText);
      const rawItems = Array.isArray(parsed?.issues) ? parsed.issues : [];
      const nowIso = new Date().toISOString();

      const syncedIssues: TableauKnownIssue[] = rawItems
        .map((entry): TableauKnownIssue | null => {
          if (!entry || typeof entry !== 'object') return null;
          const rec = entry as Record<string, unknown>;
          const id = String(rec.id ?? '').trim();
          const title = String(rec.title ?? '').trim();
          if (!id || !title) return null;

          const product = VALID_PRODUCTS.includes(rec.product as TableauProduct)
            ? (rec.product as TableauProduct)
            : normalizeProduct(rec.product, requestedProduct);
          const status = VALID_STATUSES.includes(rec.status as KnownIssueStatus)
            ? (rec.status as KnownIssueStatus)
            : normalizeStatus(rec.status);

          const steps = Array.isArray(rec.workaroundSteps)
            ? rec.workaroundSteps.map((s) => String(s).trim()).filter(Boolean)
            : [];

          return {
            id,
            product,
            salesforceCategory:
              product === 'Tableau CRM' ? 'Analytics / CRM Analytics' : `Tableau / ${product}`,
            title,
            status,
            workaroundAvailable: steps.length > 0,
            affectedVersions: String(rec.affectedVersions ?? 'See Salesforce Known Issues').trim(),
            fixedIn: String(rec.fixedIn ?? status).trim(),
            summary: String(rec.summary ?? title).trim(),
            symptom: String(rec.symptom ?? rec.summary ?? title).trim(),
            rootCause: String(
              rec.rootCause ?? 'Tracked on Salesforce Known Issues portal.',
            ).trim(),
            workaroundSteps:
              steps.length >= 2
                ? steps
                : [
                    steps[0] || 'Review reproduction steps and release tags on the Salesforce Known Issues record.',
                    'Verify targeted maintenance version or open a Salesforce Support case referencing the Work Item ID.',
                  ],
            officialHelpUrl: sanitizeHttpsUrl(
              rec.officialHelpUrl,
              'https://help.salesforce.com/s/global-search/%40uri#q=' + encodeURIComponent(id),
            ),
            officialIssuesPortalUrl: sanitizeHttpsUrl(
              rec.officialIssuesPortalUrl,
              `https://issues.salesforce.com/?#q=${encodeURIComponent(id)}&f%5Bsfcategoryfull%5D=Tableau`,
            ),
            officialDocTitle: `Salesforce Known Issue ${id}`,
            keywords: [status, product, id, requestedQuery].filter(Boolean),
            syncSource: 'live-salesforce-sync',
            lastUpdated: nowIso,
          };
        })
        .filter((item): item is TableauKnownIssue => item !== null);

      res.json({
        syncedAt: nowIso,
        portalSummary:
          typeof parsed?.portalSummary === 'string' && parsed.portalSummary.trim()
            ? parsed.portalSummary.trim()
            : `Synced ${syncedIssues.length} grounded Known Issue entries for ${requestedProduct}.`,
        issues: syncedIssues,
        citations: citations.slice(0, 8),
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Live Salesforce Known Issues sync failed.';
      res.status(502).json({ error: message });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`TabTriage Live server listening on http://0.0.0.0:${port}`);
  });
}

if (process.env.NODE_ENV !== 'test') {
  startServer();
}
