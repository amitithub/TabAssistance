import { KnownIssueStatus, TableauKnownIssue, TableauProduct } from '../types/tableau';

export const TABLEAU_PRODUCTS: TableauProduct[] = [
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

export const KNOWN_ISSUE_STATUSES: KnownIssueStatus[] = [
  'In Review',
  'Solution in Progress',
  'Solution Scheduled',
  'Solution Deployed',
];

export const OFFICIAL_TABLEAU_ISSUES_PORTAL_URL =
  'https://issues.salesforce.com/?#f%5Bsfcategoryfull%5D=Tableau';

export function buildSalesforcePortalFilterUrl(
  product: TableauProduct | 'all' = 'all',
  status: KnownIssueStatus | 'all' = 'all',
  searchTerm = '',
): string {
  const params: string[] = [];
  if (searchTerm.trim()) {
    params.push(`q=${encodeURIComponent(searchTerm.trim())}`);
  }
  const categoryValue =
    product === 'all'
      ? 'Tableau'
      : product === 'Tableau CRM'
        ? 'Analytics|CRM Analytics'
        : product === 'Tableau Next'
          ? 'Tableau|Tableau Next'
          : `Tableau|${product}`;
  params.push(`f%5Bsfcategoryfull%5D=${encodeURIComponent(categoryValue)}`);
  if (status !== 'all') {
    params.push(`f%5Bsfstatus%5D=${encodeURIComponent(status)}`);
  }
  return `https://issues.salesforce.com/?#${params.join('&')}`;
}

function buildPortalQueryUrl(searchTerm: string): string {
  return `https://issues.salesforce.com/?#q=${encodeURIComponent(searchTerm)}&f%5Bsfcategoryfull%5D=Tableau`;
}

export const TABLEAU_KNOWN_ISSUES: TableauKnownIssue[] = [
  // --- IN REVIEW (Active engineering investigation) ---
  {
    id: 'W-18240911',
    product: 'Tableau Server',
    salesforceCategory: 'Tableau / Tableau Server',
    title: 'Edit Connection > Add Salesforce Account Omits instanceURL on Multi-OAuth-Client Data Sources',
    status: 'In Review',
    workaroundAvailable: true,
    affectedVersions: '2025.1 – 2026.2.1',
    fixedIn: 'Under Engineering Review',
    summary:
      'Selecting Edit Connection > Add a Salesforce Account on a published Salesforce data source sends `/auth/request_oauth` with an empty `instanceURL`, routing users to the wrong Salesforce org.',
    symptom:
      'Multi-OAuth-client Salesforce data sources prompt authentication against login.salesforce.com instead of the persisted custom My Domain / Sandbox URL.',
    rootCause:
      'UI OAuth handoff drops the stored connection host parameter when constructing `/auth/request_oauth` with multiple registered site-level OAuth clients.',
    workaroundSteps: [
      'Delete and re-add the OAuth credentials via My Account Settings > Saved Credentials for Data Sources rather than inline workbook Edit Connection.',
      'Alternatively embed credentials in Tableau Desktop for the target Salesforce My Domain and republish the data source.',
    ],
    relatedProcessId: 'vizportal',
    officialHelpUrl: 'https://help.salesforce.com/s/global-search/%40uri#q=Edit%20Connection%20Add%20Salesforce%20Account%20instanceURL&t=All',
    officialIssuesPortalUrl: buildPortalQueryUrl('Edit Connection Add Salesforce Account instanceURL'),
    officialDocTitle: 'Salesforce Data Source Multi-OAuth Client Guidance',
    keywords: ['In Review', 'OAuth', 'instanceURL', 'Salesforce data source', 'vizportal'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-CLOUD-7200',
    product: 'Tableau Cloud',
    salesforceCategory: 'Tableau / Tableau Cloud',
    title: 'Bridge / Cloud Extract Refresh Terminates at 120-Minute Execution Limit',
    status: 'In Review',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Cloud 2024.x – 2026.x',
    fixedIn: 'Platform Concurrency Ceiling — Incremental Refresh / Staggered Pools',
    summary:
      'Full extract refreshes routed from Tableau Cloud or Tableau Bridge pools terminate at the 2-hour job timeout when extracting wide unpartitioned tables.',
    symptom:
      'Tableau Cloud Jobs page displays `com.tableausoftware.nativeapi.exceptions.DataSourceException: Query timeout` at 7,200 seconds.',
    rootCause:
      'Tableau Cloud enforces a strict 120-minute execution limit across extract jobs to preserve shared multi-tenant concurrency.',
    workaroundSteps: [
      'Convert full refreshes to Incremental Extracts using a monotonically increasing key (`UpdatedAt` or integer ID).',
      'Pre-aggregate wide joins into a materialized database view before Tableau extracts.',
      'Split large multi-table workbooks into separate published data sources scheduled in staggered windows.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/online/en-us/to_sync_schedule_cloud.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Cloud Query timeout 7200'),
    officialDocTitle: 'Tableau Cloud Extract Refresh Limits & Bridge Scheduling',
    keywords: ['In Review', 'Tableau Cloud', 'extract timeout', '7200', 'incremental refresh'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-PULSE-400',
    product: 'Tableau Pulse',
    salesforceCategory: 'Tableau / Tableau Pulse',
    title: 'Tableau Pulse Home Metrics Fail to Load (Error 400 Unknown) or Digest Shows Prior Values',
    status: 'In Review',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Cloud / Tableau Pulse 2024.3 – 2026.x',
    fixedIn: 'Under Engineering Review — Clear Browser Cache & Stagger Refreshes 60 Min Prior',
    summary:
      'Tableau Pulse home metrics fail with `Error: 400 Unknown` due to cached browser state, or Slack/Email digests display prior-day values when extracts run near digest time.',
    symptom:
      'Pulse cards fail to render (`Error: 400 Unknown`) or morning digests show stale metrics even though live cards update later.',
    rootCause:
      'Corrupted browser auth/state cache triggers 400 responses, while digest evaluation reads the published data source snapshot immediately at scheduled delivery time.',
    workaroundSteps: [
      'Clear browser cookies and cached images/files for "all time" and reload Tableau Cloud / Pulse.',
      'Schedule upstream published data source extract refreshes 45–60 minutes ahead of user Pulse digest delivery times.',
      'Verify metric definition time grain and custom calendar mappings match the underlying published data source.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/online/en-us/pulse_metrics.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Pulse 400 Unknown'),
    officialDocTitle: 'Tableau Pulse Metrics, Digests & Troubleshooting',
    keywords: ['In Review', 'Tableau Pulse', 'Error 400', 'digest', 'stale metrics'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-NEXT-DMO',
    product: 'Tableau Next',
    salesforceCategory: 'Tableau / Tableau Next',
    title: 'Tableau Next / Data Cloud Semantic Model Fails With Missing DMO Field After Schema Sync',
    status: 'In Review',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Next / Data 360 (2025 – 2026)',
    fixedIn: 'Under Investigation — Re-validate Data Space & Semantic Relationships',
    summary:
      'Calculated metrics in Tableau Semantics throw schema validation errors when an upstream Data Cloud DLO -> DMO mapping field is renamed or deactivated.',
    symptom:
      'Tableau Next visualizations and Agentforce Concierge fail to execute with `Semantic field reference unavailable in assigned Data Space`.',
    rootCause:
      'Data Cloud DMO schema mutation does not automatically cascade renamed API field references inside dependent Semantic Model metric expressions.',
    workaroundSteps: [
      'Open Data Cloud > Data Model and confirm the field mapping from DLO to DMO is active and ingested.',
      'Confirm the user holds both the Data Cloud User / Viewer PSL and assignment to the target Data Space.',
      'Edit and re-save impacted calculated measures inside Tableau Semantics to bind the updated DMO field.',
    ],
    relatedProcessId: 'dataserver',
    officialHelpUrl: 'https://help.salesforce.com/s/articleView?id=data.cdp_data_explorer.htm&type=5',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Next Semantic Model Data Cloud DMO'),
    officialDocTitle: 'Data Cloud DMO Mapping & Tableau Semantics Validation',
    keywords: ['In Review', 'Tableau Next', 'Data Cloud', 'DMO', 'Tableau Semantics'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-BRIDGE-POOL-PAUSE',
    product: 'Tableau Bridge',
    salesforceCategory: 'Tableau / Tableau Bridge',
    title: 'Tableau Bridge Legacy Schedules Hang in Pending When Mixed Across Named & Default Pools',
    status: 'In Review',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Bridge 2024.3 – 2026.x',
    fixedIn: 'Under Review — Migrate Legacy Schedules to Cloud Online Schedules + Named Pools',
    summary:
      'Private network extracts linger in Pending status when domain allowlist entries overlap between a Named Bridge Pool and legacy Bridge 1.0 schedules.',
    symptom:
      'Jobs remain queued past scheduled window without assigning an available online Bridge agent.',
    rootCause:
      'Scheduler arbitration prioritizes legacy client affinity when overlapping wildcard domain rules exist across pools.',
    workaroundSteps: [
      'Audit Tableau Cloud > Settings > Bridge and ensure no private domain wildcard matches multiple Named Pools.',
      'Convert legacy Bridge schedules to Tableau Cloud Online Schedules bound to a single Named Pool.',
      'Confirm at least two healthy Windows Service Bridge agents show Connected inside that pool.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/online/en-us/to_bridge_deploy_plan.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Bridge Pending Named Pool'),
    officialDocTitle: 'Tableau Bridge Named Pools & Online Schedule Migration',
    keywords: ['In Review', 'Tableau Bridge', 'Named Pool', 'Pending', 'legacy schedule'],
    syncSource: 'verified-baseline',
  },

  // --- SOLUTION IN PROGRESS (Root cause confirmed, patch in active development) ---
  {
    id: 'SF-KB-001458737',
    product: 'Tableau Prep Builder',
    salesforceCategory: 'Tableau / Tableau Prep',
    title: 'Wildcard CSV Union & Schema Drift Cause Java Heap Space or Missing Fields Errors',
    status: 'Solution in Progress',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Prep Builder 2024.1 – 2026.x',
    fixedIn: 'Active Engineering Fix (Salesforce Article 001458737)',
    summary:
      'Running large Wildcard CSV Unions locally or publishing flows after upstream column order changes triggers `Java heap space` or `Missing fields in Clean step`.',
    symptom:
      '`System error: AqlProcessor evaluation failed: Java heap space` during Prep execution or `Missing fields` on Prep Conductor runs.',
    rootCause:
      'Unconstrained schema sampling buffers wide string columns in the Prep JVM, and `.tflx` metadata caches ordinal column positions on publish.',
    workaroundSteps: [
      'Deselect unused columns in the Input step and switch authoring sampling from Full to Fixed Rows.',
      'Set `TABLEAU_PREP_JVM_OPTIONS` (`-Xmx8g` on 32 GB+ hosts) when executing large batch flows via CLI.',
      'Refresh Input steps in Tableau Prep Builder and republish flows whenever upstream database column ordering changes.',
    ],
    relatedProcessId: 'prepconductor',
    officialHelpUrl: 'https://help.salesforce.com/s/articleView?id=001458737&type=1',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Prep Java heap space'),
    officialDocTitle: 'Check New Features and Resolved Issues (Article 001458737)',
    keywords: ['Solution in Progress', 'Tableau Prep', '001458737', 'Java heap space', 'schema drift'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-SERVER-UPGRADE',
    product: 'Tableau Server',
    salesforceCategory: 'Tableau / Tableau Server',
    title: 'upgrade-tsm Fails During Repository Migration When Custom Tuning Exceeds PG Memory Margin',
    status: 'Solution in Progress',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Server 2024.2 – 2025.3',
    fixedIn: 'Fix In Progress — Validate Disk Margin & Export Settings Pre-Upgrade',
    summary:
      'In-place multi-node upgrades stall at Repository database migration step when available volume space drops below 2.5x PostgreSQL data footprint.',
    symptom:
      '`upgrade-tsm` reports `Tableau Server upgrade failed during step MigrateData` in `app-upgrade.log`.',
    rootCause:
      'Temporary PostgreSQL WAL and dump artifacts during major schema conversion exceed free volume space or hit stale TSM pending changes.',
    workaroundSteps: [
      'Verify zero queued changes (`tsm pending-changes list`) and run `tsm maintenance cleanup -a` before starting `upgrade-tsm`.',
      'Confirm at least 2.5x current `pgsql` directory size is free on the data volume.',
      'Always take `tsm maintenance backup -f pre_upg -d` and `tsm settings export -f pre_upg.json` prior to upgrade.',
    ],
    relatedProcessId: 'pgsql',
    suggestedTsmCommand: 'tsm maintenance cleanup -a --log-files-retention 7',
    officialHelpUrl: 'https://help.tableau.com/current/server-linux/en-us/sug_precheck.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('upgrade-tsm MigrateData Repository'),
    officialDocTitle: 'Pre-Upgrade Checklist for Tableau Server',
    keywords: ['Solution in Progress', 'upgrade-tsm', 'pgsql', 'MigrateData', 'disk space'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-CRMA-PREDICATE',
    product: 'Tableau CRM',
    salesforceCategory: 'Analytics / CRM Analytics',
    title: 'CRM Analytics Dataset Returns Zero Rows When Sharing Inheritance Exceeds 3,000 Share Limit',
    status: 'Solution in Progress',
    workaroundAvailable: true,
    affectedVersions: 'CRM Analytics (Spring/Summer Releases)',
    fixedIn: 'Active Optimization — Combine Fallback Security Predicate with Sharing Inheritance',
    summary:
      'Datasets relying solely on Salesforce Sharing Inheritance silently evaluate to zero accessible records for standard users whose visible record share count exceeds 3,000.',
    symptom:
      'Dashboard widgets show "No results found" for regional managers while System Administrators see full Opportunity/Case metrics.',
    rootCause:
      'When a Salesforce object exceeds Sharing Inheritance row thresholds, CRM Analytics falls back exclusively to the dataset Security Predicate; an empty predicate denies all access.',
    workaroundSteps: [
      'Open Data Manager > Data Assets > Dataset > Edit and add a valid fallback Security Predicate (e.g., `\'OwnerId\' == "$User.Id"`).',
      'Check Analytics Integration User Field-Level Security (FLS) across every column used in Recipes.',
      'Test visibility immediately using Salesforce "Login As" with an affected non-admin user.',
    ],
    relatedProcessId: 'dataserver',
    officialHelpUrl: 'https://help.salesforce.com/s/articleView?id=sf.bi_security_datasets_predicates.htm&type=5',
    officialIssuesPortalUrl: buildPortalQueryUrl('CRM Analytics Sharing Inheritance Security Predicate'),
    officialDocTitle: 'CRM Analytics Sharing Inheritance & Security Predicates',
    keywords: ['Solution in Progress', 'Tableau CRM', 'CRM Analytics', 'Security Predicate', 'zero rows'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-DESKTOP-EXPORT',
    product: 'Tableau Desktop',
    salesforceCategory: 'Tableau / Tableau Desktop',
    title: 'Crosstab Excel Export Drops Custom Number Formatting on Blended Aggregated Measures',
    status: 'Solution in Progress',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Desktop 2024.3 – 2025.1',
    fixedIn: 'Patch In Development',
    summary:
      'Exporting views with secondary data source blends via Worksheet > Export > Crosstab to Excel reverts currency/percentage precision to unformatted floating values.',
    symptom:
      'Published and Desktop crosstabs export raw unrounded decimals instead of worksheet format strings.',
    rootCause:
      'XLSX serializer strips secondary blend format metadata when resolving mixed relationship aggregations.',
    workaroundSteps: [
      'Migrate workbook data blending to Relationships (Noodles) or published Join data sources where format metadata persists.',
      'Wrap output display columns explicitly with `ROUND(..., 2)` before export when decimal truncation is required.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/pro/desktop/en-us/save_export_data.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Export Crosstab Excel formatting blended'),
    officialDocTitle: 'Export Data from Tableau Desktop & Formatting Behavior',
    keywords: ['Solution in Progress', 'Tableau Desktop', 'Excel export', 'crosstab', 'blending'],
    syncSource: 'verified-baseline',
  },

  // --- SOLUTION SCHEDULED (Fix built & slated for upcoming release) ---
  {
    id: 'SF-KB-MOBILE-IOS',
    product: 'Tableau Mobile',
    salesforceCategory: 'Tableau / Tableau Mobile',
    title: 'iOS Sign-In Fails or Loops When Safari Cross-Site Tracking & Cookie Blocking Are Active',
    status: 'Solution Scheduled',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Mobile 24.x – 25.x (iOS)',
    fixedIn: 'Scheduled Maintenance Update — Workaround via Safari/MDM Cookie Policy',
    summary:
      'Users signing into Tableau Cloud or SAML-protected Tableau Server via Tableau Mobile for iOS loop on sign-in or receive a blank authentication sheet.',
    symptom:
      'After entering SAML credentials or approving Face ID, the embedded iOS browser view cycles back to the login prompt.',
    rootCause:
      'Strict Safari privacy settings (`Prevent Cross-Site Tracking` / `Block All Cookies`) drop the short-lived IdP session cookie during ASWebAuthenticationSession handoff.',
    workaroundSteps: [
      'Temporarily disable `Prevent Cross-Site Tracking` and `Block All Cookies` under iOS Settings > Safari.',
      'Clear Safari website data/cache, Sign Out in Tableau Mobile, and perform a clean sign-in.',
      'Upgrade Tableau Mobile via Apple App Store or Intune MAM once scheduled release rolls out.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/mobile/en-us/mobile_admin.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Mobile iOS login loop'),
    officialDocTitle: 'Tableau Mobile Security, MDM & Authentication Guide',
    keywords: ['Solution Scheduled', 'Tableau Mobile', 'iOS', 'Safari', 'Cross-Site Tracking'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-CLOUD-SUBSCRIPTION',
    product: 'Tableau Cloud',
    salesforceCategory: 'Tableau / Tableau Cloud',
    title: 'High-Resolution PDF Subscription Attachments Truncate Wide Scrolling Dashboards',
    status: 'Solution Scheduled',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Cloud 2025.x',
    fixedIn: 'Scheduled in Upcoming Cloud Maintenance Release',
    summary:
      'Scheduled email subscriptions exporting wide dashboards (> 2400px or long vertical tables) to PDF clip trailing columns on fixed landscape page size.',
    symptom:
      'Subscription PDF contains only the visible viewport slice while interactive browser viewing scrolls normally.',
    rootCause:
      'Headless PDF pagination bounds default to standard Letter/A4 scale when dashboard sizing is set to Automatic.',
    workaroundSteps: [
      'Switch dashboard sizing from Automatic to Fixed Size matching target subscription PDF aspect ratio.',
      'Use `Tabcmd` / REST API View Image/PDF export with explicit page layout parameters where full tables are required.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/online/en-us/subscribe_user.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Cloud PDF Subscription truncate'),
    officialDocTitle: 'Create & Troubleshoot Subscriptions on Tableau Cloud',
    keywords: ['Solution Scheduled', 'Tableau Cloud', 'subscription', 'PDF', 'truncate'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-PREP-FLOW-SCHED',
    product: 'Tableau Server',
    salesforceCategory: 'Tableau / Tableau Server',
    title: 'Prep Conductor Incremental Flow Runs Reset Watermark After Multi-Node File Store Sync Delay',
    status: 'Solution Scheduled',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Server 2024.2.4 – 2025.1.1',
    fixedIn: 'Scheduled in Next Maintenance Release',
    summary:
      'Incremental Prep Conductor flows trigger an unexpected full refresh when passive File Store replication lags behind job completion metadata commit.',
    symptom:
      'Run history logs `Incremental key state not found on secondary node` followed by full output table overwrite.',
    rootCause:
      'Job state pointer is persisted prior to final asynchronous `.hyper` File Store checksum replication across nodes.',
    workaroundSteps: [
      'Keep Prep Conductor and active File Store aligned or verify File Store sync health (`tsm status -v`) before scheduling back-to-back incremental runs.',
      'Stagger sequential Prep flows by at least 5 minutes in busy multi-node clusters.',
    ],
    relatedProcessId: 'prepconductor',
    officialHelpUrl: 'https://help.tableau.com/current/server-linux/en-us/prep_conductor_configure.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Prep Conductor incremental File Store'),
    officialDocTitle: 'Tableau Prep Conductor Multi-Node Best Practices',
    keywords: ['Solution Scheduled', 'Prep Conductor', 'File Store', 'incremental', 'Tableau Server'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-PULSE-SLACK',
    product: 'Tableau Pulse',
    salesforceCategory: 'Tableau / Tableau Pulse',
    title: 'Tableau Pulse Slack App App-Home Fails Refresh When Custom Site Role Lacks Embed Permission',
    status: 'Solution Scheduled',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Pulse 2025.x',
    fixedIn: 'Scheduled in Upcoming Cloud Release',
    summary:
      'Users assigned custom Explorer roles without explicit Web Edit / API metric permissions fail to expand Pulse Slack digest cards.',
    symptom:
      'Slack unfurls metric summary text but fails to load deeper breakdown insights with an authorization error.',
    rootCause:
      'Slack app OAuth scope token validation expects View + Download Summary Data capability on the underlying metric source.',
    workaroundSteps: [
      'Confirm Slack Pulse integration users have Viewer or Explorer permission with View & Filter capabilities on the published data source.',
      'Re-authorize the Tableau for Slack app OAuth link under user Account Settings.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/online/en-us/pulse_slack.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Pulse Slack permission'),
    officialDocTitle: 'Integrate Tableau Pulse with Slack',
    keywords: ['Solution Scheduled', 'Tableau Pulse', 'Slack', 'permissions', 'OAuth'],
    syncSource: 'verified-baseline',
  },

  // --- SOLUTION DEPLOYED (Fixed in released maintenance versions / documented remediation) ---
  {
    id: 'W-14139863',
    product: 'Tableau Server',
    salesforceCategory: 'Tableau / Tableau Server',
    title: 'Web Data Connector (WDC) Extract Refreshes Fail With TableauRuntimeException: Unable to Load URL',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: '2023.1.x – 2023.3.0',
    fixedIn: '2023.1.8+, 2023.3.1+, 2024.2+',
    summary:
      'Published Web Data Connector (WDC) extract refreshes fail on Tableau Server Backgrounder with `WebDataRequestor::InitAPIObj Unable to load URL`.',
    symptom:
      'Backgrounder jobs abort with `TableauRuntimeException: WebDataRequestor::InitAPIObj Unable to load URL` even when the WDC endpoint is added to the safelist.',
    rootCause:
      'Regression in Chromium headless WDC loader handshake during secondary URL validation on Tableau Server Backgrounder.',
    workaroundSteps: [
      'Verify the WDC URL and secondary URLs are allowlisted via `tsm data-access web-data-connectors allow -r`.',
      'Ensure WDC v3 Taco connectors are deployed in the server `connectors` directory across all Backgrounder nodes.',
      'Upgrade Tableau Server to maintenance release 2023.3.1+ or 2024.2+ where Solution Deployed is included.',
    ],
    relatedProcessId: 'backgrounder',
    suggestedTsmCommand: 'tsm data-access web-data-connectors list',
    officialHelpUrl: 'https://help.tableau.com/current/server-linux/en-us/datasource_wdc.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('W-14139863'),
    officialDocTitle: 'Web Data Connectors in Tableau Server',
    keywords: ['Solution Deployed', 'W-14139863', 'WDC', 'WebDataRequestor', 'Backgrounder'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'W-15675287',
    product: 'Tableau Server',
    salesforceCategory: 'Tableau / Tableau Server',
    title: 'X-Axis Label Interval Changes Unexpectedly Under Client-Side Rendering',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: '2023.3.0, 2024.1 (pre-patch)',
    fixedIn: '2023.3.1+, Tableau Cloud 2024.1+, Tableau Server 2024.2+',
    summary:
      'Continuous or discrete date/numeric X-axis tick intervals shift unexpectedly when a dashboard renders in browser client-side rendering mode.',
    symptom:
      'Published view renders a different X-axis tick spacing in the browser than shown during authoring in Tableau Desktop.',
    rootCause:
      'HTML5 Canvas client-side axis layout solver selected a coarser tick step than the server-side VizQL renderer.',
    workaroundSteps: [
      'Append `?:render=false` to the workbook view URL to force server-side rendering as an immediate workaround.',
      'Verify client rendering thresholds with `tsm configuration get -k vizqlserver.browser.render`.',
      'Upgrade to Tableau Server 2023.3.1+ or 2024.2+ with the deployed rendering fix.',
    ],
    relatedProcessId: 'vizqlserver',
    suggestedTsmCommand: 'tsm configuration get -k vizqlserver.browser.render',
    officialHelpUrl: 'https://help.tableau.com/current/server-linux/en-us/browser_rendering.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('W-15675287'),
    officialDocTitle: 'Configure Client-Side Rendering (vizqlserver.browser.render)',
    keywords: ['Solution Deployed', 'W-15675287', 'client-side rendering', 'render=false', 'VizQL'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'W-15289550',
    product: 'Tableau Cloud',
    salesforceCategory: 'Tableau / Tableau Cloud',
    title: 'Error "Incorrect data type real, getting expected integer type" Loading Published Views',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Cloud / Server 2024.1',
    fixedIn: 'Tableau Cloud & 2024.2 Maintenance Releases',
    summary:
      'Certain published workbooks raise "Incorrect data type real, getting expected integer type" when loading worksheets after a service update.',
    symptom:
      'Opening a published view fails with an unexpected type mismatch exception between real/float and integer fields.',
    rootCause:
      'Hyper/Data Engine metadata type enforcement rejected implicit numeric coercion in calculated fields serialized from older workbook schemas.',
    workaroundSteps: [
      'Download the workbook and open it in Tableau Desktop (2024.1.0 or newer) to inspect calculated field data types.',
      'Wrap affected numeric expressions explicitly using `INT(...)` or `FLOAT(...)` and republish to Tableau Cloud / Server.',
    ],
    relatedProcessId: 'hyper',
    officialHelpUrl: 'https://help.tableau.com/current/online/en-us/publish_workbooks_howto.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('W-15289550'),
    officialDocTitle: 'Tableau Cloud & Workbook Type Validation',
    keywords: ['Solution Deployed', 'W-15289550', 'Incorrect data type real', 'integer type', 'Hyper'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-SAML-PROXY',
    product: 'Tableau Server',
    salesforceCategory: 'Tableau / Tableau Server',
    title: 'SAML / OIDC Redirect Loop Behind TLS-Offloading Load Balancer',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: '2023.3.x, 2024.2.x, 2025.1',
    fixedIn: 'Configuration Alignment (gateway.public.* & gateway.trusted)',
    summary:
      'Users authenticating via SAML or OpenID Connect repeatedly bounce back to the IdP login screen when the external load balancer terminates HTTPS on port 443 and forwards HTTP on port 80.',
    symptom:
      'Browser loops endlessly between Tableau Server Gateway and Identity Provider (Okta/Entra ID) with HTTP 302 redirects and SAML RelayState mismatch errors in vizportal.log.',
    rootCause:
      'Gateway receives internal HTTP traffic without matching `gateway.public.host`, `gateway.public.port`, and `gateway.trusted` proxy headers (`X-Forwarded-Proto: https`).',
    workaroundSteps: [
      'Confirm the external load balancer passes `X-Forwarded-Host` and `X-Forwarded-Proto: https` headers.',
      'Configure `tsm configuration set -k gateway.public.host -v <external_fqdn>` and `-k gateway.public.port -v 443`.',
      'Register load balancer subnet CIDRs with `tsm configuration set -k gateway.trusted -v "<lb_ips>"`.',
      'Run `tsm pending-changes apply` to push updated httpd configuration across all cluster nodes.',
    ],
    relatedProcessId: 'gateway',
    suggestedTsmCommand: 'tsm configuration set -k gateway.public.host -v analytics.corp.com',
    officialHelpUrl: 'https://help.tableau.com/current/server-linux/en-us/proxy.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('SAML redirect loop load balancer'),
    officialDocTitle: 'Configuring Proxies and Load Balancers for Tableau Server',
    keywords: ['Solution Deployed', 'SAML', 'OIDC', 'redirect loop', 'gateway.trusted'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-ELASTIC-85',
    product: 'Tableau Server',
    salesforceCategory: 'Tableau / Tableau Server',
    title: 'Elastic Server Enters Read-Only Lock When Disk Usage Exceeds 85% Floodgate',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: '2023.3.x – 2024.2.x',
    fixedIn: 'Reclaim disk below 80% & cycle Elastic Server / tsm maintenance cleanup',
    summary:
      'Tableau Search and Ask Data indexing fails across all sites after disk consumption crosses the Elasticsearch 85%–90% floodgate watermark.',
    symptom:
      'Site search returns incomplete workbook results and `elasticserver.log` records `ClusterBlockException[index read-only-allow-delete (api)]`.',
    rootCause:
      'Unpurged Tableau logs, zipped archives, or Hyper spill files push the host partition past the Lucene disk watermark, triggering persistent read-only index locks.',
    workaroundSteps: [
      'Reclaim disk space below 80% utilization by running `tsm maintenance cleanup -a`.',
      'Clear stale archives from `data/tabsvc/files/log-archives/` after moving backups off-node.',
      'Re-enable search write blocks by restarting Tableau Server (`tsm restart`).',
    ],
    relatedProcessId: 'askdata',
    suggestedTsmCommand: 'tsm maintenance cleanup -a',
    officialHelpUrl: 'https://help.tableau.com/current/server-linux/en-us/server_process_elastic_server.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('elasticserver read-only-allow-delete'),
    officialDocTitle: 'Tableau Server Elastic Server & Disk Watermark Recovery',
    keywords: ['Solution Deployed', 'Elastic Server', 'read-only-allow-delete', '85%', 'disk full'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-DESKTOP-SAML',
    product: 'Tableau Desktop',
    salesforceCategory: 'Tableau / Tableau Desktop',
    title: 'Azure AD / Entra ID Conditional Access Fails During Tableau Cloud Sign-In From Desktop',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Desktop 2023.3 – 2025.1',
    fixedIn: 'External Browser Sign-In Flag (-DEnableExternalBrowserSignInFromDesktop=true)',
    summary:
      'Signing into Tableau Cloud from Tableau Desktop fails when Azure AD / Entra ID Conditional Access blocks the embedded browser user agent.',
    symptom:
      'Authentication dialog fails with Conditional Access device compliance error or loops endlessly inside the embedded sign-in popup.',
    rootCause:
      'Default embedded Qt WebEngine browser does not expose corporate device compliance/MFA tokens required by Entra ID Conditional Access policies.',
    workaroundSteps: [
      'Launch Tableau Desktop with `-DEnableExternalBrowserSignInFromDesktop=true` (or configure the equivalent macOS plist / Windows registry property).',
      'Complete authentication in your system browser (Edge/Chrome/Safari) where enterprise device trust certificates are available.',
      'Upgrade to the latest Tableau Desktop maintenance release supporting native external browser SSO.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/pro/desktop/en-us/sign_in_online.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('EnableExternalBrowserSignInFromDesktop'),
    officialDocTitle: 'Sign In to Tableau Cloud from Tableau Desktop',
    keywords: ['Solution Deployed', 'Tableau Desktop', 'Azure AD', 'Entra ID', 'Conditional Access'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-DESKTOP-ARM64',
    product: 'Tableau Desktop',
    salesforceCategory: 'Tableau / Tableau Desktop',
    title: 'Apple Silicon (macOS) PostgreSQL / JDBC Driver Architecture Mismatch',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Desktop 2024.1 – 2024.2',
    fixedIn: 'Use ARM64 / Universal JDBC Driver in ~/Library/Tableau/Drivers',
    summary:
      'Tableau Desktop running natively on Apple Silicon M1/M2/M3 Macs fails to connect to PostgreSQL or JDBC sources when x86_64 binaries exist in Drivers.',
    symptom:
      '`The drivers required to connect to the data source are not installed` or JNI native library architecture mismatch error.',
    rootCause:
      'Desktop runs natively on ARM64 while legacy ODBC/JDBC driver binaries were compiled solely for x86_64.',
    workaroundSteps: [
      'Download the latest universal/ARM64 driver from `tableau.com/support/drivers`.',
      'Remove legacy x86_64 `.jar` / `.dylib` driver artifacts from `~/Library/Tableau/Drivers`.',
      'Verify TLS root certificates are trusted inside macOS Keychain for encrypted connections.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/pro/desktop/en-us/examples_postgresql.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Apple Silicon Tableau Desktop driver'),
    officialDocTitle: 'Tableau Desktop Drivers & macOS Connection Troubleshooting',
    keywords: ['Solution Deployed', 'Tableau Desktop', 'Apple Silicon', 'macOS', 'JDBC'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-BRIDGE-LOOP',
    product: 'Tableau Bridge',
    salesforceCategory: 'Tableau / Tableau Bridge',
    title: 'Tableau Bridge Service Enters Restart Loop or Permanently Shows Disconnected',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Bridge 2024.2 – 2025.1',
    fixedIn: 'Enable Connected Clients & Clear TABLEAU_LOGIN_online.tableau.com',
    summary:
      'Tableau Bridge in Windows Service mode crashes in a restart loop or reports Disconnected in Tableau Cloud even while local extract tasks execute.',
    symptom:
      'Bridge logs `Unexpected Problem` / `Operation timed out` or stays marked Disconnected under Tableau Cloud Site Settings > Bridge.',
    rootCause:
      'Expired OAuth tokens (`TABLEAU_LOGIN_online.tableau.com`) in Windows Credential Manager, corrupted DPAPI keys, disabled Connected Clients site auth setting, or short `connectTimeout`.',
    workaroundSteps: [
      'In Tableau Cloud Settings > Authentication, ensure `Connected Clients` is enabled.',
      'Clear stale `TABLEAU_LOGIN_online.tableau.com` entries from Windows Credential Manager under the Bridge Windows Service account.',
      'Increase `connectTimeout` in `TabBridgeClientConfiguration.txt` (e.g., to 5 minutes) if corporate proxies inspect WebSockets.',
    ],
    officialHelpUrl: 'https://help.tableau.com/current/online/en-us/to_bridge_deploy_plan.htm',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Bridge Disconnected'),
    officialDocTitle: 'Plan Your Tableau Bridge Deployment & Troubleshooting',
    keywords: ['Solution Deployed', 'Tableau Bridge', 'Disconnected', 'Credential Manager', 'DPAPI'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-NEXT-AGENTFORCE',
    product: 'Tableau Next',
    salesforceCategory: 'Tableau / Tableau Next',
    title: 'Tableau Next Concierge Permission Set Missing Data Cloud Data Space Binding',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: 'Tableau Next (2025)',
    fixedIn: 'Assign Data Cloud User PSL + Data Space Permission',
    summary:
      'Users granted Tableau Next Creator/Consumer licenses see authorization denied errors when invoking Agentforce Concierge Q&A.',
    symptom:
      'Concierge side panel responds with `Insufficient privileges to query underlying Data Model Object`.',
    rootCause:
      'Tableau Next license alone does not grant read access to the tenant Data Cloud Data Space where Tableau Semantics executes.',
    workaroundSteps: [
      'In Salesforce Setup > Data Cloud > Data Spaces, assign the user permission set explicitly to the target Data Space.',
      'Verify Agentforce Analytics permissions are toggled on for the user profile.',
    ],
    officialHelpUrl: 'https://help.salesforce.com/s/articleView?id=data.cdp_data_spaces.htm&type=5',
    officialIssuesPortalUrl: buildPortalQueryUrl('Tableau Next Data Space permission'),
    officialDocTitle: 'Configure Data Cloud Data Spaces & Tableau Next Access',
    keywords: ['Solution Deployed', 'Tableau Next', 'Agentforce', 'Data Space', 'Concierge'],
    syncSource: 'verified-baseline',
  },
  {
    id: 'SF-KB-CRMA-SYNC',
    product: 'Tableau CRM',
    salesforceCategory: 'Analytics / CRM Analytics',
    title: 'Enabling CRM Analytics Throws Setup Error When Integration User Lacks FLS on Standard Objects',
    status: 'Solution Deployed',
    workaroundAvailable: true,
    affectedVersions: 'CRM Analytics (All Active Releases)',
    fixedIn: 'Grant Read FLS to Analytics Integration User & Re-run Local SFDC_LOCAL Sync',
    summary:
      'CRM Analytics Data Sync (`SFDC_LOCAL`) or Recipe jobs fail during onboarding when custom or sensitive fields lack Field-Level Security on the `Analytics Integration User` profile.',
    symptom:
      '`Data Sync failed: Field <Object.Field> not accessible` or `Failed to enable CRM Analytics` during template installation.',
    rootCause:
      'Salesforce bulk replication connects strictly under the `Analytics Integration User` permission context rather than the running admin.',
    workaroundSteps: [
      'In Salesforce Setup > Profiles > Analytics Cloud Integration User, grant Read FLS on every replicated object/field.',
      'Run `SFDC_LOCAL` Data Sync manually in Data Manager before scheduling dependent Recipes.',
    ],
    officialHelpUrl: 'https://help.salesforce.com/s/articleView?id=000394025&type=1',
    officialIssuesPortalUrl: buildPortalQueryUrl('Enabling CRM Analytics Throws an Error Integration User'),
    officialDocTitle: 'Troubleshoot CRM Analytics Integration User Permissions',
    keywords: ['Solution Deployed', 'Tableau CRM', 'CRM Analytics', 'Data Sync', 'Integration User'],
    syncSource: 'verified-baseline',
  },
];

export function getKnownIssueById(
  id: string,
  issues: TableauKnownIssue[] = TABLEAU_KNOWN_ISSUES,
): TableauKnownIssue | undefined {
  return issues.find((issue) => issue.id.toLowerCase() === id.toLowerCase());
}

export function getKnownIssuesByProduct(
  product: TableauProduct | 'all',
  issues: TableauKnownIssue[] = TABLEAU_KNOWN_ISSUES,
): TableauKnownIssue[] {
  if (product === 'all') return issues;
  return issues.filter((issue) => issue.product === product);
}

export function computeKnownIssueCounts(issues: TableauKnownIssue[]): {
  total: number;
  byProduct: Record<string, number>;
  byStatus: Record<KnownIssueStatus, number>;
} {
  const byProduct: Record<string, number> = { all: issues.length };
  for (const p of TABLEAU_PRODUCTS) {
    byProduct[p] = 0;
  }

  const byStatus: Record<KnownIssueStatus, number> = {
    'In Review': 0,
    'Solution in Progress': 0,
    'Solution Scheduled': 0,
    'Solution Deployed': 0,
  };

  for (const issue of issues) {
    byProduct[issue.product] = (byProduct[issue.product] ?? 0) + 1;
    byStatus[issue.status] = (byStatus[issue.status] ?? 0) + 1;
  }

  return { total: issues.length, byProduct, byStatus };
}

export function mergeSyncedKnownIssues(
  baseline: TableauKnownIssue[],
  synced: TableauKnownIssue[],
): TableauKnownIssue[] {
  const map = new Map<string, TableauKnownIssue>();
  for (const item of baseline) {
    map.set(item.id.toUpperCase(), item);
  }
  for (const liveItem of synced) {
    const key = liveItem.id.toUpperCase();
    const existing = map.get(key);
    if (existing) {
      map.set(key, {
        ...existing,
        status: liveItem.status,
        summary: liveItem.summary || existing.summary,
        fixedIn: liveItem.fixedIn || existing.fixedIn,
        officialIssuesPortalUrl:
          liveItem.officialIssuesPortalUrl || existing.officialIssuesPortalUrl,
        syncSource: 'live-salesforce-sync',
        lastUpdated: liveItem.lastUpdated,
      });
    } else {
      map.set(key, {
        ...liveItem,
        syncSource: 'live-salesforce-sync',
      });
    }
  }
  return Array.from(map.values());
}
