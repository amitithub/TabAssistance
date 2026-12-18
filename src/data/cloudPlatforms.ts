import { CloudPlatformGuide, CloudProductId } from '../types/tableau';

export const CLOUD_PLATFORM_ORDER: CloudProductId[] = [
  'tableau-cloud',
  'tableau-next',
  'tableau-crm',
];

export const CLOUD_PLATFORM_GUIDES: Record<CloudProductId, CloudPlatformGuide> = {
  'tableau-cloud': {
    id: 'tableau-cloud',
    name: 'Tableau Cloud',
    tagline: 'Fully managed multi-tenant SaaS analytics platform hosted on Salesforce Hyperforce / AWS.',
    overview:
      'Tableau Cloud eliminates server infrastructure management (no TSM CLI, PostgreSQL maintenance, or node sizing). Customer admins manage Sites, Users/MFA, Published Data Sources, Extracts, Tableau Pulse metrics, Private Connect, and Tableau Bridge agents for behind-the-firewall data.',
    whenToUse:
      'Use when diagnosing SaaS pod performance, Tableau Bridge connectivity, SAML/OIDC/MFA sign-in loops, Private Network Allowlists, or 120-minute extract execution ceilings.',
    architectureLayers: [
      {
        layer: '1. Identity, Pod Routing & Security',
        components: 'Salesforce MFA / SAML / OIDC Federation, Pod URLs (prod-useast-a.online.tableau.com), PATs',
        purpose: 'Authenticates Creators, Explorers, and Viewers and routes site traffic to the assigned Hyperforce/AWS pod.',
      },
      {
        layer: '2. SaaS VizQL, Hyper & Backgrounder Pools',
        components: 'Multi-tenant VizQL renderers, Hyper Extract Engine, Backgrounder job queues, Tableau Pulse',
        purpose: 'Renders dashboards, computes Pulse metric digests, and enforces shared multi-tenant concurrency limits (7,200s extract timeout).',
      },
      {
        layer: '3. Hybrid Private Data Connectivity',
        components: 'Tableau Bridge (Pooled Windows/Linux Agents), Private Connect (AWS PrivateLink)',
        purpose: 'Tunnels outbound encrypted WebSocket/TLS 443 queries from on-prem SQL/Oracle/Snowflake VPCs without opening inbound firewall ports.',
      },
    ],
    liveCallScenarios: [
      {
        issue: 'Tableau Bridge Permanently Shows "Disconnected" or Restart Loops',
        symptom:
          'Site Settings > Bridge shows agents Disconnected or Bridge worker logs "Unexpected Problem" / DPAPI credential errors.',
        rootCause:
          'Either Connected Clients is unchecked in Site Authentication settings, cached TABLEAU_LOGIN_online.tableau.com tokens in Windows Credential Manager expired, or an SSL-inspecting proxy breaks WebSockets.',
        liveCallSteps: [
          'Ask the customer to check Tableau Cloud Settings > Authentication and verify "Connected Clients" is enabled.',
          'On the Windows Bridge host, open Credential Manager under the service account and clear stale TABLEAU_LOGIN_online.tableau.com entries.',
          'Verify outbound TCP 443 proxy bypass for *.online.tableau.com and *.bridge.tableau.com and raise connectTimeout in TabBridgeClientConfiguration.txt if needed.',
        ],
        searchQuery: 'Tableau Cloud Bridge Disconnected Connected Clients',
      },
      {
        issue: 'Extract Refresh Fails at Exactly 120 Minutes (7,200 Seconds)',
        symptom:
          'Background job fails with DataSourceException: Query timeout at 2 hours even though database query runs longer locally.',
        rootCause:
          'Tableau Cloud enforces a strict 120-minute ceiling on extract refresh jobs across shared cloud and Bridge pools.',
        liveCallSteps: [
          'Confirm total job runtime in Tableau Cloud Jobs page (7,200s confirms platform ceiling).',
          'Switch full refreshes to Incremental Refresh keyed on an UpdatedAt timestamp or sequential primary key.',
          'Push heavy multi-table joins into an upstream materialized view or split wide workbooks into separate published data sources.',
        ],
        searchQuery: 'Tableau Cloud extract refresh 120 minute 7200 timeout',
      },
      {
        issue: 'Live Query Fails Despite Online Bridge Pool ("No Bridge Agent Available")',
        symptom:
          'Scheduled extracts succeed via Bridge, but live dashboard queries fail immediately with no agent available.',
        rootCause:
          'Private Network Allowlist entry uses short NetBIOS hostname while workbook uses FQDN (or domain rule is not mapped to the active Bridge Pool).',
        liveCallSteps: [
          'Open Tableau Cloud Settings > Bridge > Private Network Allowlist and inspect exact host/domain strings.',
          'Add both short hostname and FQDN (or wildcard *.corp.local) and bind the rule to the target Bridge Pool.',
        ],
        searchQuery: 'Tableau Bridge no agent available live query allowlist',
      },
    ],
    quickChecklist: [
      'Check trust.tableau.com for active pod incidents before deep-diving customer network logs.',
      'Confirm Site Role, MFA enrollment, and whether authentication uses Tableau MFA, SAML, or OIDC.',
      'Verify Private Network Allowlist + Bridge Pool assignment for all on-prem live and extract connections.',
      'Confirm extract durations stay well under 120 minutes via incremental refreshes or pre-aggregation.',
    ],
    officialDocs: [
      {
        title: 'Tableau Cloud Administrator Guide',
        url: 'https://help.tableau.com/current/online/en-us/adm_overview.htm',
      },
      {
        title: 'Plan & Troubleshoot Tableau Bridge',
        url: 'https://help.tableau.com/current/online/en-us/to_bridge_deploy_plan.htm',
      },
      {
        title: 'Tableau Cloud Authentication & MFA',
        url: 'https://help.tableau.com/current/online/en-us/security_mfa.htm',
      },
    ],
  },
  'tableau-next': {
    id: 'tableau-next',
    name: 'Tableau Next',
    tagline: 'Composable, API-first AI analytics built natively on Salesforce Data Cloud (Data 360) and Tableau Semantics.',
    overview:
      'Tableau Next moves beyond isolated workbook silos into a composable three-layer architecture: Data Cloud (Data 360) provides the unified lakehouse, Tableau Semantics governs shared business definitions and Metrics, and Workspaces / Agentforce / Slack deliver AI-ready analytics in the flow of work.',
    whenToUse:
      'Use when troubleshooting Data Cloud DMO/DLO visibility, Semantic Model relationships, reusable Metric mismatches, Workspace permissions, or Agentforce / MCP analytical answers.',
    architectureLayers: [
      {
        layer: '1. Data Layer (Salesforce Data Cloud / Data 360)',
        components: 'Data Model Objects (DMOs), Data Lake Objects (DLOs), Calculated Insights (CIOs), Data Spaces',
        purpose: 'Required lakehouse foundation that ingests, harmonizes, and governs all unified customer and enterprise data.',
      },
      {
        layer: '2. Semantic Layer (Tableau Semantics)',
        components: 'Semantic Model Builder, Metrics Store, Governance & Row-Level Policies',
        purpose: 'Translates raw DMOs/DLOs into governed business terms, joins, calculated fields, and KPIs consumed identically by humans and AI.',
      },
      {
        layer: '3. Experience & Agentic Consumption Layer',
        components: 'Tableau Next Workspaces, Viz/Dashboard Builders, Agentforce & MCP, Slack Embeds',
        purpose: 'Renders composable dashboards and feeds governed semantic context to Agentforce so AI answers do not hallucinate.',
      },
    ],
    liveCallScenarios: [
      {
        issue: 'Data Cloud Objects (DMO / DLO) Missing in Semantic Model Builder',
        symptom:
          'Author opens Tableau Next Semantic Model Builder and cannot locate expected Data Cloud objects or Calculated Insights.',
        rootCause:
          'User lacks Data Cloud Data Space access or Data Cloud permission sets, or objects reside in a different Data Space than the active Tableau Next Workspace.',
        liveCallSteps: [
          'Verify the Tableau Next Workspace is bound to the expected Data Cloud Data Space.',
          'Check Salesforce Setup > Permission Sets to confirm the user holds both Tableau Next and Data Cloud Data Aware Specialist / Viewer permissions.',
          'Confirm Data Stream ingestion and identity resolution jobs completed without error in Data Cloud.',
        ],
        searchQuery: 'Tableau Next Semantic Model Data Cloud DMO DLO permissions',
      },
      {
        issue: 'Metric KPI Differs Between Dashboard and Agentforce / Slack Response',
        symptom:
          'Executive asks Agentforce a metric question and gets a different number than a Tableau Next dashboard.',
        rootCause:
          'Dashboard uses an ad-hoc visualization calculation instead of the governed Metrics Store definition, or Semantic Model filters differ from Workspace filters.',
        liveCallSteps: [
          'Inspect the dashboard widget lineage to confirm it binds directly to the published Metric in Tableau Semantics.',
          'Review Semantic Model time-grain and filter defaults exposed to Agentforce / MCP skills.',
        ],
        searchQuery: 'Tableau Next Tableau Semantics Metrics Store Agentforce',
      },
      {
        issue: 'Workspace Assets Fail to Load for External or Slack Consumers',
        symptom:
          'Shared link or Slack unfurl renders an authorization error or empty visualization container.',
        rootCause:
          'Workspace sharing role was granted without underlying Data Space or Semantic Model read access.',
        liveCallSteps: [
          'Audit asset lineage: Data Space -> Semantic Model -> Metric -> Workspace Dashboard.',
          'Ensure viewer permission sets grant read access across every layer of the lineage chain.',
        ],
        searchQuery: 'Tableau Next Workspace sharing permissions lineage',
      },
    ],
    quickChecklist: [
      'Confirm Salesforce Data Cloud (Data 360) is provisioned and Data Streams are actively synced.',
      'Check Data Space alignment between Data Cloud objects and the Tableau Next Workspace.',
      'Trace asset lineage: Data (DMO/DLO) -> Semantic Model -> Metric -> Dashboard -> Agentforce/Slack.',
      'Verify both Tableau Next and Data Cloud permission sets are assigned to affected users.',
    ],
    officialDocs: [
      {
        title: 'Tableau Next Overview & Architecture',
        url: 'https://help.salesforce.com/s/articleView?id=analytics.tableau_next_overview.htm&type=5',
      },
      {
        title: 'Tableau Semantics & Semantic Models',
        url: 'https://help.salesforce.com/s/articleView?id=analytics.tableau_semantics.htm&type=5',
      },
      {
        title: 'Tableau Next Workspaces & Metrics',
        url: 'https://www.tableau.com/products/tableau-next',
      },
    ],
  },
  'tableau-crm': {
    id: 'tableau-crm',
    name: 'Tableau CRM (CRM Analytics)',
    formerName: 'Formerly Einstein Analytics · Now Salesforce CRM Analytics',
    tagline: 'Native Salesforce platform analytics combining Data Manager Sync/Recipes, Datasets, Security Predicates, and Einstein Discovery.',
    overview:
      'Tableau CRM (CRM Analytics) runs directly inside the Salesforce Org runtime. Instead of Tableau Server processes or external Hyper extracts, it relies on Salesforce Data Sync, Dataflows/Recipes, JSON Dashboard steps, Security Predicates, and internal Analytics Integration/Security system users.',
    whenToUse:
      'Use when customers hit Org enablement errors, Templated App creation failures, Recipe/Dataflow "broken pipe" or inactivity errors, or Security Predicate / Dashboard lens permission errors.',
    architectureLayers: [
      {
        layer: '1. Salesforce Org Data Sync & Connectors',
        components: 'Data Manager Sync (SFDC_LOCAL), External Connectors, Analytics Cloud Integration User',
        purpose: 'Extracts Salesforce objects and external data into the analytics staging layer under Integration User FLS permissions.',
      },
      {
        layer: '2. Dataflows, Recipes & Dataset Store',
        components: 'Data Prep Recipes, Legacy Dataflows, JSON Schema Metadata, Row-Level Security Predicates',
        purpose: 'Joins, transforms, and indexes datasets while enforcing record visibility via Security Predicates.',
      },
      {
        layer: '3. Dashboards, Lenses & Templated Apps',
        components: 'Lightning Analytics Studio, SAQL/SQL Queries, Templated App Wizards, Einstein Discovery',
        purpose: 'Executes interactive SAQL/SQL dashboard queries inside Salesforce Lightning pages and prebuilt industry apps.',
      },
    ],
    liveCallScenarios: [
      {
        issue: 'Enabling CRM Analytics Throws "Internal Server Error"',
        symptom:
          'Admin clicks Enable CRM Analytics in Setup and immediately receives Internal Server Error without provisioning system users.',
        rootCause:
          'Salesforce cannot auto-create Analytics Cloud Integration User / Security User because Allowed Email Domains blocks the org domain or custom required/unique User fields exist.',
        liveCallSteps: [
          'Check Setup > Manage Users > Allowed Email Domains and append your 18-character OrgId.com (e.g., 00D00000000AaaaHHH.com).',
          'Check Setup > Object Manager > User for custom Required or Unique fields and temporarily relax them during enablement.',
          'Confirm the admin holds "Manage Analytics" or "Customize Application" permission.',
        ],
        searchQuery: 'CRM Analytics Internal Server Error Integration User Allowed Email Domains',
      },
      {
        issue: 'Templated App Creation Fails at Dataflow / Recipe Stage',
        symptom:
          'Creating a Sales/Service Analytics templated app fails mid-wizard or dashboards show missing fields.',
        rootCause:
          'Underlying template dataflow was edited prematurely before first successful run, or Analytics Cloud Integration User lacks Field-Level Security on referenced Salesforce objects.',
        liveCallSteps: [
          'Verify Analytics Cloud Integration User has Read + Field-Level Security on every object/field used by the template.',
          'Run Data Sync first in Data Manager so SFDC_LOCAL objects populate cleanly.',
          'Use the App Wizard Reset button (without editing the template dataflow prior to its first clean completion).',
        ],
        searchQuery: 'CRM Analytics templated app creation failure reset dataflow',
      },
      {
        issue: 'External Data Upload or Recipe Fails With "signal: broken pipe" or Inactivity',
        symptom:
          'Data Manager monitor reports job failure with broken pipe or killed due to inactivity.',
        rootCause:
          'External CSV/API upload violates a unique dimension or data-type rule in metadata JSON, or Recipe/Dataflow exceeded concurrency or inactivity window.',
        liveCallSteps: [
          'Check source payload for duplicate keys or nulls on columns marked unique in the metadata JSON schema.',
          'Verify Field API names match dataset schema exactly and re-run Data Sync before triggering the Recipe.',
        ],
        searchQuery: 'CRM Analytics signal broken pipe recipe job failed',
      },
    ],
    quickChecklist: [
      'Confirm user holds CRM Analytics Growth/Plus permission set license and App folder sharing.',
      'Check Analytics Cloud Integration User Field-Level Security whenever fields vanish in Data Sync.',
      'Inspect Data Manager > Monitor for Data Sync, Recipe, and Dataflow failure stack traces.',
      'Review Security Predicates on datasets if dashboard queries return zero rows or Access Denied.',
    ],
    officialDocs: [
      {
        title: 'CRM Analytics (Tableau CRM) Help Hub',
        url: 'https://help.salesforce.com/s/articleView?id=analytics.bi_overview.htm&type=5',
      },
      {
        title: 'Troubleshoot Data Manager, Sync & Recipes',
        url: 'https://help.salesforce.com/s/articleView?id=analytics.bi_integrate_connectors.htm&type=5',
      },
      {
        title: 'CRM Analytics Trailblazer Community',
        url: 'https://trailblazers.salesforce.com/',
      },
    ],
  },
};
