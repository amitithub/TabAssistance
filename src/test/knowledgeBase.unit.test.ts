import { describe, expect, it } from 'vitest';
import {
  CASE_BRIEF_TOPICS,
  CONFIG_IMPACT_SCENARIOS,
  resolveTsmCommandImpact,
  SUPPORT_DOMAINS,
} from '../data/caseBriefsAndImpact';
import { CLOUD_PLATFORM_GUIDES, CLOUD_PLATFORM_ORDER } from '../data/cloudPlatforms';
import {
  getKbArticlesForProcess,
  getKbUrl,
  KNOWLEDGE_BASE_ARTICLES,
} from '../data/knowledgeBase';
import {
  buildSalesforcePortalFilterUrl,
  computeKnownIssueCounts,
  getKnownIssueById,
  getKnownIssuesByProduct,
  KNOWN_ISSUE_STATUSES,
  mergeSyncedKnownIssues,
  TABLEAU_KNOWN_ISSUES,
  TABLEAU_PRODUCTS,
} from '../data/knownIssues';
import {
  CORE_OFFICIAL_DOCS,
  getDocUrl,
  PLATFORM_OFFICIAL_DOCS,
  PROCESS_OFFICIAL_DOCS,
  TOPOLOGY_OFFICIAL_DOCS,
} from '../data/officialDocs';
import { PLATFORM_GUIDES, PLATFORM_ORDER } from '../data/platforms';
import { OFFICIAL_PROCESS_FLOWS } from '../data/processFlows';
import {
  getBlastRadiusIds,
  getDirectDependents,
  getProcessById,
  TABLEAU_PROCESSES,
} from '../data/processes';
import { TOPOLOGY_GUIDES } from '../data/topologies';
import {
  buildTsmCommand,
  CLUSTER_PRESETS,
  createPresetClusterState,
  executeTsmCommand,
  getTsmDocUrl,
  PRODUCTION_TSM_COMMANDS,
  TSM_AUTOCOMPLETE_COMMANDS,
  TSM_COMMAND_TEMPLATES,
} from '../data/tsmSimulator';
import {
  BLUEPRINT_LIMITS,
  filterProcesses,
  isValidBlueprintId,
  sanitizeBoundedIds,
  sanitizeNoteInput,
} from '../lib/validation';

describe('Official Tableau Documentation Knowledge Base — Unit Tests', () => {
  it('ensures every process has valid upstream dependencies, log paths, keywords, TSM commands, and triage steps', () => {
    const allIds = new Set(TABLEAU_PROCESSES.map((p) => p.id));
    expect(TABLEAU_PROCESSES.length).toBeGreaterThanOrEqual(15);

    for (const proc of TABLEAU_PROCESSES) {
      expect(proc.simpleSummary.length).toBeGreaterThan(20);
      expect(proc.logs.linux.length).toBeGreaterThan(0);
      expect(proc.logs.windows.length).toBeGreaterThan(0);
      expect(proc.logs.primaryFiles.length).toBeGreaterThan(0);
      expect(proc.keywords.length).toBeGreaterThan(0);
      expect(proc.tsmCommands.length).toBeGreaterThan(0);
      expect(proc.triageSteps.length).toBeGreaterThan(0);

      for (const depId of proc.dependsOn) {
        expect(allIds.has(depId)).toBe(true);
      }
    }
  });

  it('enforces 100% official help.tableau.com documentation citations across processes, flows, topologies, and platforms', () => {
    const assertOfficialUrls = (linuxUrl: string, windowsUrl: string) => {
      expect(linuxUrl.startsWith('https://help.tableau.com/current/server-linux/en-us/')).toBe(true);
      expect(windowsUrl.startsWith('https://help.tableau.com/current/server/en-us/')).toBe(true);
    };

    for (const ref of CORE_OFFICIAL_DOCS) {
      assertOfficialUrls(ref.linuxUrl, ref.windowsUrl);
      expect(getDocUrl(ref, 'linux')).toBe(ref.linuxUrl);
      expect(getDocUrl(ref, 'windows')).toBe(ref.windowsUrl);
    }

    for (const proc of TABLEAU_PROCESSES) {
      const refs = PROCESS_OFFICIAL_DOCS[proc.id];
      expect(refs).toBeDefined();
      expect(refs.length).toBeGreaterThan(0);
      for (const ref of refs) {
        assertOfficialUrls(ref.linuxUrl, ref.windowsUrl);
      }
    }

    for (const flow of OFFICIAL_PROCESS_FLOWS) {
      expect(flow.officialDocs.length).toBeGreaterThan(0);
      for (const ref of flow.officialDocs) {
        assertOfficialUrls(ref.linuxUrl, ref.windowsUrl);
      }
    }

    for (const mode of ['single-node', 'multi-node'] as const) {
      expect(TOPOLOGY_GUIDES[mode]).toBeDefined();
      for (const ref of TOPOLOGY_OFFICIAL_DOCS[mode]) {
        assertOfficialUrls(ref.linuxUrl, ref.windowsUrl);
      }
    }

    for (const platformId of PLATFORM_ORDER) {
      expect(PLATFORM_GUIDES[platformId]).toBeDefined();
      for (const ref of PLATFORM_OFFICIAL_DOCS[platformId]) {
        assertOfficialUrls(ref.linuxUrl, ref.windowsUrl);
      }
    }
  });

  it('validates all 4 core official Tableau Server process flows and their step references', () => {
    const flowIds = OFFICIAL_PROCESS_FLOWS.map((f) => f.id);
    expect(flowIds).toEqual(['view-load', 'extract-refresh', 'auth-browse', 'tsm-failover']);

    for (const flow of OFFICIAL_PROCESS_FLOWS) {
      expect(flow.hops.length).toBeGreaterThanOrEqual(5);
      flow.hops.forEach((hop, idx) => {
        expect(hop.stepNumber).toBe(idx + 1);
        if (hop.processId) {
          expect(getProcessById(hop.processId)).toBeDefined();
        }
      });
    }
  });

  it('validates curated Knowledge Base articles, process links, and OS-specific URLs', () => {
    expect(KNOWLEDGE_BASE_ARTICLES.length).toBeGreaterThanOrEqual(10);

    for (const article of KNOWLEDGE_BASE_ARTICLES) {
      expect(article.symptom.length).toBeGreaterThan(15);
      expect(article.rootCause.length).toBeGreaterThan(15);
      expect(article.resolutionSteps.length).toBeGreaterThanOrEqual(3);
      expect(article.keywords.length).toBeGreaterThan(0);
      expect(article.linuxUrl.startsWith('https://help.tableau.com/current/server-linux/en-us/')).toBe(true);
      expect(article.windowsUrl.startsWith('https://help.tableau.com/current/server/en-us/')).toBe(true);
      expect(getKbUrl(article, 'linux')).toBe(article.linuxUrl);
      expect(getKbUrl(article, 'windows')).toBe(article.windowsUrl);

      for (const pid of article.affectedProcessIds) {
        expect(getProcessById(pid)).toBeDefined();
      }
    }

    const pgsqlKbs = getKbArticlesForProcess('pgsql');
    expect(pgsqlKbs.map((k) => k.id)).toContain('kb-pgwal-disk-full');
    expect(pgsqlKbs.map((k) => k.id)).toContain('kb-runas-down');
  });

  it('validates Known Issues across all 9 Tableau products and all 4 Salesforce statuses with accurate counts', () => {
    expect(TABLEAU_KNOWN_ISSUES.length).toBeGreaterThanOrEqual(21);
    expect(TABLEAU_PRODUCTS.length).toBe(9);
    expect(TABLEAU_PRODUCTS).toContain('Tableau Next');
    expect(TABLEAU_PRODUCTS).toContain('Tableau CRM');

    const validStatuses = new Set(KNOWN_ISSUE_STATUSES);
    expect(KNOWN_ISSUE_STATUSES).toEqual([
      'In Review',
      'Solution in Progress',
      'Solution Scheduled',
      'Solution Deployed',
    ]);

    for (const product of TABLEAU_PRODUCTS) {
      expect(getKnownIssuesByProduct(product).length).toBeGreaterThanOrEqual(1);
    }

    const counts = computeKnownIssueCounts(TABLEAU_KNOWN_ISSUES);
    expect(counts.total).toBe(TABLEAU_KNOWN_ISSUES.length);
    for (const status of KNOWN_ISSUE_STATUSES) {
      expect(counts.byStatus[status]).toBeGreaterThanOrEqual(4);
    }
    const statusSum = KNOWN_ISSUE_STATUSES.reduce((acc, s) => acc + counts.byStatus[s], 0);
    expect(statusSum).toBe(counts.total);

    for (const issue of TABLEAU_KNOWN_ISSUES) {
      expect(issue.id).toMatch(/^(W-\d+|SF-KB-[A-Z0-9-]+)$/);
      expect(validStatuses.has(issue.status)).toBe(true);
      expect(
        issue.salesforceCategory.startsWith('Tableau / ') ||
          issue.salesforceCategory.startsWith('Analytics / '),
      ).toBe(true);
      expect(issue.symptom.length).toBeGreaterThan(15);
      expect(issue.rootCause.length).toBeGreaterThan(15);
      expect(issue.workaroundSteps.length).toBeGreaterThanOrEqual(2);
      expect(issue.officialHelpUrl).toMatch(/^https:\/\/help\.(tableau|salesforce)\.com\//);
      expect(issue.officialIssuesPortalUrl.startsWith('https://issues.salesforce.com/?#')).toBe(true);
      if (issue.relatedProcessId) {
        expect(getProcessById(issue.relatedProcessId)).toBeDefined();
      }
    }

    expect(getKnownIssueById('W-14139863')?.product).toBe('Tableau Server');
    expect(getKnownIssueById('W-15289550')?.product).toBe('Tableau Cloud');
    expect(getKnownIssueById('SF-KB-NEXT-DMO')?.product).toBe('Tableau Next');
    expect(getKnownIssueById('SF-KB-CRMA-PREDICATE')?.product).toBe('Tableau CRM');

    // Salesforce portal filter URL and merge deduplication
    const filterUrl = buildSalesforcePortalFilterUrl('Tableau Next', 'In Review', 'DMO');
    expect(filterUrl).toContain('https://issues.salesforce.com/?#');
    expect(filterUrl).toContain('In%20Review');

    const incoming = [
      {
        ...TABLEAU_KNOWN_ISSUES[0],
        summary: 'Updated Synced Summary',
        syncSource: 'live-salesforce-sync' as const,
      },
      {
        ...TABLEAU_KNOWN_ISSUES[0],
        id: 'W-19999999',
        title: 'Newly Synced Salesforce Issue',
        status: 'In Review' as const,
        syncSource: 'live-salesforce-sync' as const,
      },
    ];
    const merged = mergeSyncedKnownIssues(TABLEAU_KNOWN_ISSUES, incoming);
    expect(merged.length).toBe(TABLEAU_KNOWN_ISSUES.length + 1);
    expect(getKnownIssueById(TABLEAU_KNOWN_ISSUES[0].id, merged)?.summary).toBe(
      'Updated Synced Summary',
    );
    expect(getKnownIssueById('W-19999999', merged)?.status).toBe('In Review');
  });

  it('validates Quick Case Briefs, Config Impact Scenarios, and live TSM Command Impact advisories', () => {
    expect(SUPPORT_DOMAINS.length).toBe(5);
    expect(CASE_BRIEF_TOPICS.length).toBeGreaterThanOrEqual(8);
    expect(CONFIG_IMPACT_SCENARIOS.length).toBeGreaterThanOrEqual(15);

    const domainIds = new Set(SUPPORT_DOMAINS.map((d) => d.id));
    for (const brief of CASE_BRIEF_TOPICS) {
      expect(domainIds.has(brief.domain)).toBe(true);
      expect(brief.mustKnowFirst.length).toBeGreaterThanOrEqual(3);
      expect(brief.commonTraps.length).toBeGreaterThanOrEqual(1);
      expect(brief.firstChecks.length).toBeGreaterThanOrEqual(1);
      for (const pid of brief.relatedProcessIds) {
        expect(getProcessById(pid)).toBeDefined();
      }
    }

    for (const scenario of CONFIG_IMPACT_SCENARIOS) {
      expect(domainIds.has(scenario.domain)).toBe(true);
      expect(scenario.rollbackAction.length).toBeGreaterThan(5);
      expect(scenario.verificationCheck.length).toBeGreaterThan(5);
      expect(scenario.affectedProcesses.length).toBeGreaterThanOrEqual(1);
      for (const pid of scenario.affectedProcesses) {
        expect(getProcessById(pid)).toBeDefined();
      }
    }

    const stopImpact = resolveTsmCommandImpact('tsm stop');
    expect(stopImpact).not.toBeNull();
    expect(stopImpact!.level).toBe('critical');
    expect(stopImpact!.restartBehavior).toContain('Stops all');

    const configImpact = resolveTsmCommandImpact('tsm configuration set -k gateway.timeout -v 2400');
    expect(configImpact).not.toBeNull();
    expect(configImpact!.level).toBe('caution');
    expect(configImpact!.headline).toContain('Staged Mutation');

    const statusImpact = resolveTsmCommandImpact('tsm status -v');
    expect(statusImpact).not.toBeNull();
    expect(statusImpact!.level).toBe('safe');
  });

  it('validates separate Tableau Cloud, Tableau Next, and Tableau CRM platform guides', () => {
    expect(CLOUD_PLATFORM_ORDER).toEqual(['tableau-cloud', 'tableau-next', 'tableau-crm']);
    for (const id of CLOUD_PLATFORM_ORDER) {
      const guide = CLOUD_PLATFORM_GUIDES[id];
      expect(guide.architectureLayers.length).toBeGreaterThanOrEqual(3);
      expect(guide.liveCallScenarios.length).toBeGreaterThanOrEqual(3);
      expect(guide.quickChecklist.length).toBeGreaterThanOrEqual(3);
      expect(guide.officialDocs.length).toBeGreaterThanOrEqual(3);
      for (const doc of guide.officialDocs) {
        expect(doc.url).toMatch(/^https:\/\//);
      }
    }
  });

  it('builds TSM CLI commands and simulates cluster state transitions accurately', () => {
    expect(CLUSTER_PRESETS.length).toBe(4);
    const configTpl = TSM_COMMAND_TEMPLATES.find((t) => t.id === 'tsm-config-set');
    expect(configTpl).toBeDefined();
    expect(
      buildTsmCommand(configTpl!, {
        configKey: 'gateway.timeout',
        configValue: '2400',
      }),
    ).toBe('tsm configuration set -k gateway.timeout -v 2400');

    expect(getTsmDocUrl('cli_status_tsm.htm', 'linux')).toBe(
      'https://help.tableau.com/current/server-linux/en-us/cli_status_tsm.htm',
    );

    // Stage and apply pending configuration change
    let state = createPresetClusterState('healthy-ha');
    const stageRes = executeTsmCommand(
      'tsm configuration set -k gateway.timeout -v 2400',
      state,
      'linux',
    );
    expect(stageRes.severity).toBe('ok');
    expect(stageRes.nextState.pendingChanges['gateway.timeout']).toBe('2400');
    expect(stageRes.nextState.appliedConfig['gateway.timeout']).toBe('1800');

    const applyRes = executeTsmCommand('tsm pending-changes apply', stageRes.nextState, 'linux');
    expect(applyRes.severity).toBe('ok');
    expect(applyRes.nextState.pendingChanges).toEqual({});
    expect(applyRes.nextState.appliedConfig['gateway.timeout']).toBe('2400');

    // Disk-full outage blocks `tsm start` until `tsm maintenance cleanup -a` reclaims space
    state = createPresetClusterState('repo-disk-full');
    const blockedStart = executeTsmCommand('tsm start', state, 'linux');
    expect(blockedStart.severity).toBe('error');
    expect(blockedStart.outputLines.join(' ')).toContain('pg_wal');

    const cleanupRes = executeTsmCommand('tsm maintenance cleanup -a', state, 'linux');
    expect(cleanupRes.severity).toBe('ok');
    expect(cleanupRes.nextState.diskFreePct).toBeGreaterThanOrEqual(15);

    const recoveredStart = executeTsmCommand('tsm start', cleanupRes.nextState, 'linux');
    expect(recoveredStart.severity).toBe('ok');
    expect(recoveredStart.nextState.serverRunning).toBe(true);
    expect(recoveredStart.nextState.degradedServices).toEqual([]);

    // Repository failover switches active node
    const failoverRes = executeTsmCommand(
      'tsm topology failover-repository --node node2',
      recoveredStart.nextState,
      'windows',
    );
    expect(failoverRes.severity).toBe('ok');
    expect(failoverRes.nextState.activeRepoNode).toBe('node2');
  });

  it('validates the production TSM & import/export command reference and executes import/restore/runas flows', () => {
    expect(PRODUCTION_TSM_COMMANDS.length).toBeGreaterThanOrEqual(20);
    expect(TSM_AUTOCOMPLETE_COMMANDS.length).toBeGreaterThan(20);

    const categories = new Set(PRODUCTION_TSM_COMMANDS.map((c) => c.category));
    expect(categories.has('import-export')).toBe(true);
    expect(categories.has('status')).toBe(true);
    expect(categories.has('maintenance')).toBe(true);
    expect(categories.has('configuration')).toBe(true);
    expect(categories.has('topology')).toBe(true);
    expect(categories.has('security-licensing')).toBe(true);

    for (const cmd of PRODUCTION_TSM_COMMANDS) {
      expect(cmd.syntax.startsWith('tsm ')).toBe(true);
      expect(cmd.example.startsWith('tsm ')).toBe(true);
      expect(cmd.purpose.length).toBeGreaterThan(10);
      expect(cmd.productionNote.length).toBeGreaterThan(10);
      expect(getTsmDocUrl(cmd.officialDocSlug, 'linux')).toContain('help.tableau.com');
    }

    // Settings export/import and Site export/import
    const baseState = createPresetClusterState('healthy-ha');
    const settingsExp = executeTsmCommand(
      'tsm settings export -f prod_settings.json',
      baseState,
      'linux',
    );
    expect(settingsExp.severity).toBe('ok');
    expect(settingsExp.outputLines.join(' ')).toContain('prod_settings.json');

    const settingsImp = executeTsmCommand(
      'tsm settings import -f prod_settings.json',
      settingsExp.nextState,
      'linux',
    );
    expect(settingsImp.severity).toBe('ok');
    expect(Object.keys(settingsImp.nextState.pendingChanges).length).toBeGreaterThan(0);

    const siteExp = executeTsmCommand('tsm sites export --site-id Finance -f finance.zip', baseState, 'linux');
    expect(siteExp.severity).toBe('ok');
    const siteImp = executeTsmCommand('tsm sites import --site-id Finance -f finance.zip', baseState, 'linux');
    expect(siteImp.severity).toBe('ok');

    // tsm version & configuration list-keys
    expect(executeTsmCommand('tsm version', baseState, 'linux').outputLines.join(' ')).toContain(
      'Tableau Server',
    );
    expect(
      executeTsmCommand('tsm configuration list-keys', baseState, 'linux').outputLines.join(' '),
    ).toContain('gateway.timeout');

    // tsm maintenance restore requires stopped server
    const blockedRestore = executeTsmCommand(
      'tsm maintenance restore -f prod.tsbak',
      baseState,
      'windows',
    );
    expect(blockedRestore.severity).toBe('error');
    const stoppedState = executeTsmCommand('tsm stop', baseState, 'windows').nextState;
    const okRestore = executeTsmCommand('tsm maintenance restore -f prod.tsbak', stoppedState, 'windows');
    expect(okRestore.severity).toBe('ok');

    // tsm topology set-process stages process count
    const scaled = executeTsmCommand(
      'tsm topology set-process -n node2 -pr backgrounder -c 4',
      baseState,
      'linux',
    );
    expect(scaled.severity).toBe('ok');
    expect(scaled.nextState.pendingChanges['topology.node2.backgrounder']).toBe('4');

    // Run-As credential recovery flow
    const runAsDown = createPresetClusterState('runas-expired');
    const setRunAs = executeTsmCommand(
      'tsm security run-as-user set -u CORP\\svc_tableau',
      runAsDown,
      'windows',
    );
    expect(setRunAs.severity).toBe('ok');
    const applyRunAs = executeTsmCommand('tsm pending-changes apply', setRunAs.nextState, 'windows');
    expect(applyRunAs.severity).toBe('ok');
    const startRunAs = executeTsmCommand('tsm start', applyRunAs.nextState, 'windows');
    expect(startRunAs.severity).toBe('ok');
    expect(startRunAs.nextState.degradedServices).toEqual([]);
  });

  it('computes accurate direct dependents and transitive failure blast radius', () => {
    const pgsqlDependents = getDirectDependents('pgsql').map((p) => p.id);
    expect(pgsqlDependents).toContain('vizportal');
    expect(pgsqlDependents).toContain('vizqlserver');
    expect(pgsqlDependents).toContain('backgrounder');

    const zkBlast = getBlastRadiusIds('coordination');
    expect(zkBlast).toContain('pgsql');
    expect(zkBlast).toContain('vizportal');
    expect(zkBlast).toContain('gateway');
    expect(zkBlast).not.toContain('coordination');

    const fileStoreBlast = getBlastRadiusIds('filestore');
    expect(fileStoreBlast).toContain('hyper');
    expect(fileStoreBlast).toContain('vizqlserver');
  });

  it('filters processes accurately by error keywords, log files, tier, and bookmarks', () => {
    const pgWalMatches = filterProcesses(TABLEAU_PROCESSES, {
      query: 'pg_wal',
      tier: 'all',
      failureState: 'all',
    });
    expect(pgWalMatches.map((p) => p.id)).toContain('pgsql');

    const licenseMatches = filterProcesses(TABLEAU_PROCESSES, {
      query: 'Trusted Storage',
      tier: 'control-plane',
      failureState: 'error',
    });
    expect(licenseMatches.map((p) => p.id)).toEqual(['licenseservice']);

    const bookmarkedOnly = filterProcesses(TABLEAU_PROCESSES, {
      query: '',
      tier: 'all',
      failureState: 'all',
      onlyBookmarked: true,
      bookmarkedIds: ['gateway', 'backgrounder'],
    });
    expect(bookmarkedOnly.map((p) => p.id).sort()).toEqual(['backgrounder', 'gateway']);
  });

  it('enforces firebase-blueprint.json validation limits and sanitization rules', () => {
    expect(isValidBlueprintId('note_1700000_abc')).toBe(true);
    expect(isValidBlueprintId('bad..id$space')).toBe(false);
    expect(isValidBlueprintId('')).toBe(false);

    const rejected = sanitizeNoteInput({
      title: '   ',
      body: 'Details',
      targetType: 'process',
      targetId: 'pgsql',
      environment: 'aws',
    });
    expect(rejected.valid).toBe(false);

    const longTitle = 'A'.repeat(200);
    const validNote = sanitizeNoteInput({
      title: longTitle,
      body: 'Checked pg_wal disk full on RDS',
      targetType: 'process',
      targetId: 'pgsql',
      environment: 'aws',
    });
    expect(validNote.valid).toBe(true);
    expect(validNote.data?.title.length).toBe(BLUEPRINT_LIMITS.MAX_NOTE_TITLE_LENGTH);

    const bounded = sanitizeBoundedIds(
      ['vizqlserver', 'bad id!', 'vizqlserver', 'pgsql'],
      BLUEPRINT_LIMITS.MAX_BOOKMARKS,
      64,
    );
    expect(bounded).toEqual(['vizqlserver', 'pgsql']);
  });
});
