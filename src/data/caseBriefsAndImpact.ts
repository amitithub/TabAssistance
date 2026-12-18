import {
  CaseBriefTopic,
  ConfigImpactScenario,
  SupportDomainId,
  TsmCommandImpactAdvisory,
} from '../types/tableau';

export const SUPPORT_DOMAINS: { id: SupportDomainId; label: string; shortLabel: string }[] = [
  { id: 'tsm', label: 'Server TSM & Views', shortLabel: 'Server TSM' },
  { id: 'auth', label: 'Authentication & SSL', shortLabel: 'Auth & SSL' },
  { id: 'extracts', label: 'Extracts & Hyper', shortLabel: 'Extracts & Hyper' },
  { id: 'ha-disk', label: 'HA, Repo & Disk', shortLabel: 'HA & Disk' },
  { id: 'cloud-next-crm', label: 'Cloud, Next & CRM', shortLabel: 'Cloud / Next / CRM' },
];

export const CASE_BRIEF_TOPICS: CaseBriefTopic[] = [
  {
    id: 'brief-view-vizql',
    domain: 'tsm',
    title: 'Interactive View Load & VizQL Latency',
    shortLabel: 'Views & VizQL',
    thirtySecondSummary:
      'Interactive views pass Gateway -> VizPortal -> VizQL Server -> Hyper/Data Server -> Cache Server. Most "dashboard is stuck" cases are either query execution timeouts, missing VizQL/Cache capacity, or client-side browser rendering differences.',
    mustKnowFirst: [
      'A dashboard can time out at TWO independent layers: load balancer / Gateway (`gateway.timeout`) OR query engine (`vizqlserver.querylimit`). Raising only one still fails.',
      'Append `?:render=false` to any view URL to immediately isolate whether an axis, font, or layout bug comes from browser client-side Canvas rendering vs. server-side VizQL.',
      'VizQL is stateful and memory-heavy; Cache Server (Redis) stores query results, while Hyper loads `.hyper` extracts into shared memory.',
      'Live vs. Extract distinction comes first: slow Live DB queries point to upstream warehouse SQL, whereas slow Extracts point to complex LOD/filter cardinality or Hyper memory pressure.',
    ],
    commonTraps: [
      'Restarting VizQL before running `tsm maintenance ziplogs` erases in-memory session diagnostic clues and drops all active users.',
      'Adding more VizQL processes on a RAM-starved node causes OS swapping and makes every dashboard slower.',
    ],
    firstChecks: [
      {
        step: 'Inspect Gateway proxy timeouts and 502/504 codes matching user timestamps.',
        commandOrLog: {
          linux: '/var/opt/tableau/tableau_server/data/tabsvc/logs/httpd/access.*.log',
          windows: 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\httpd\\access.*.log',
        },
      },
      {
        step: 'Check VizQL native_api exceptions, session expirations, and Performance Recording.',
        commandOrLog: {
          linux: '/var/opt/tableau/tableau_server/data/tabsvc/logs/vizqlserver/vizqlserver_*.log',
          windows: 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\vizqlserver\\vizqlserver_*.log',
        },
      },
    ],
    relatedProcessIds: ['gateway', 'vizqlserver', 'cacheserver', 'hyper'],
    relatedKnownIssueIds: ['W-15675287', 'W-15289550'],
    relatedImpactIds: ['impact-gateway-timeout', 'impact-vizql-querylimit', 'impact-session-expiry'],
  },
  {
    id: 'brief-auth-saml',
    domain: 'auth',
    title: 'Authentication, SAML SSO, Trusted Proxies & SSL',
    shortLabel: 'Auth & SAML',
    thirtySecondSummary:
      'Every login request lands at Gateway first and delegates session creation and SAML/OIDC assertion validation to Application Server (VizPortal). Redirect loops happen when TLS offload headers or IdP certificates drift.',
    mustKnowFirst: [
      'Behind an SSL-offloading load balancer (AWS ALB, Azure AppGW, F5), Gateway sees HTTP port 80 internally unless `gateway.public.host`, `gateway.public.port`, and `gateway.trusted` CIDRs are all configured together.',
      'Never troubleshoot SAML/OIDC loops without capturing a browser HAR trace alongside `vizportal` logs from the exact authentication timestamp.',
      'Windows Error 1069 on startup means the Run-As service account password expired or lost "Log on as a service" rights in AD.',
      'Multi-site SAML uses distinct Entity IDs and Assertion Consumer Service (ACS) URLs; mismatches silently throw generic "Sign in failed" errors.',
    ],
    commonTraps: [
      'Forgetting to add ALL NAT/load balancer CIDR IPs to `gateway.trusted`, causing Tableau to strip `X-Forwarded-Proto: https` and generate HTTP redirect URLs.',
      'Updating SAML certificates only on the IdP side without re-importing the IdP metadata XML and running `tsm pending-changes apply`.',
    ],
    firstChecks: [
      {
        step: 'Check current external host, trusted proxies, and SSL certificate chain.',
        commandOrLog: {
          linux: 'tsm configuration get -k gateway.public.host && tsm security external-ssl list',
          windows: 'tsm configuration get -k gateway.public.host && tsm security external-ssl list',
        },
      },
      {
        step: 'Inspect SAML RelayState, signature, and attribute claim errors in VizPortal.',
        commandOrLog: {
          linux: '/var/opt/tableau/tableau_server/data/tabsvc/logs/vizportal/vizportal_*.log',
          windows: 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\vizportal\\vizportal_*.log',
        },
      },
    ],
    relatedProcessIds: ['gateway', 'vizportal'],
    relatedKnownIssueIds: ['SF-KB-SAML-PROXY', 'SF-KB-DESKTOP-SAML', 'SF-KB-MOBILE-IOS'],
    relatedImpactIds: ['impact-gateway-trusted', 'impact-external-ssl', 'impact-runas-rotation'],
  },
  {
    id: 'brief-extracts-hyper',
    domain: 'extracts',
    title: 'Extracts, Backgrounder Queues & Hyper Memory',
    shortLabel: 'Extracts & Hyper',
    thirtySecondSummary:
      'Backgrounder executes scheduled extract refreshes, Prep flows, and subscriptions sequentially per instance (1 thread = 1 job), then ships resulting `.hyper` files to File Store across nodes.',
    mustKnowFirst: [
      'Each Backgrounder instance runs strictly ONE job at a time: 4 Backgrounder processes = max 4 concurrent refreshes.',
      'Default `backgrounder.querylimit` is 7,200 seconds (2 hours). On Tableau Cloud, that 120-minute ceiling is fixed and cannot be overridden.',
      'Hyper processes can consume up to 80% of host RAM (`hyper.memory_limit`). Sharing Backgrounder and VizQL on one node lets heavy extracts trigger VizQL OOMs.',
      'Increasing Backgrounder counts does not speed up a single slow SQL source query—it increases database concurrency and can saturate the source DB.',
    ],
    commonTraps: [
      'Blaming Backgrounder for "Pending" queues when low-priority full refreshes at 8:00 AM fill every slot ahead of priority jobs.',
      'Raising `backgrounder.querylimit` to 14,400s+ without checking Hyper memory pressure or isolating dedicated extract nodes.',
    ],
    firstChecks: [
      {
        step: 'Check active Backgrounder job durations, WDC exceptions, and query timeouts.',
        commandOrLog: {
          linux: '/var/opt/tableau/tableau_server/data/tabsvc/logs/backgrounder/backgrounder_*.log',
          windows: 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\backgrounder\\backgrounder_*.log',
        },
      },
      {
        step: 'Inspect Hyper OOM kills and memory limit enforcement.',
        commandOrLog: {
          linux: '/var/opt/tableau/tableau_server/data/tabsvc/logs/hyper/hyperd.log',
          windows: 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\hyper\\hyperd.log',
        },
      },
    ],
    relatedProcessIds: ['backgrounder', 'hyper', 'filestore', 'prepconductor'],
    relatedKnownIssueIds: ['W-14139863', 'SF-KB-001458737', 'SF-KB-CLOUD-7200'],
    relatedImpactIds: ['impact-backgrounder-limit', 'impact-hyper-memory', 'impact-scale-backgrounder'],
  },
  {
    id: 'brief-ha-disk',
    domain: 'ha-disk',
    title: 'PostgreSQL Repository, pg_wal & Disk Exhaustion',
    shortLabel: 'Repo & Disk Full',
    thirtySecondSummary:
      'PostgreSQL Repository holds all workbook metadata, permissions, schedules, and users. When free disk falls under 5%–10% or `pg_wal` fills up, PostgreSQL halts writes and Elastic Server locks search read-only.',
    mustKnowFirst: [
      'NEVER manually delete files inside `pgsql/data` or `pg_wal`—doing so permanently corrupts the Repository database and forces a `.tsbak` restore.',
      'Above 85% disk usage triggers Elasticsearch Lucene read-only locks (`ClusterBlockException`), breaking Search and Ask Data even after minor space returns.',
      'High-Availability clusters require an ODD-numbered Coordination Service (ZooKeeper) quorum (1, 3, or 5 nodes). Losing 2 of 3 ZooKeeper nodes puts the entire cluster offline.',
      'Verify disk usage and run `tsm maintenance cleanup -a` first, then restart Elastic/Tableau only after free disk is safely > 20%.',
    ],
    commonTraps: [
      'Moving `.tsbak` or `ziplogs` archives onto the same data volume where Tableau lives, triggering a secondary outage during backup creation.',
      'Trying `tsm topology failover-repository` without confirming Passive Repository replication lag is zero and ZooKeeper quorum is healthy.',
    ],
    firstChecks: [
      {
        step: 'Check free disk space across all nodes and inspect cluster status.',
        commandOrLog: {
          linux: 'df -h /var/opt/tableau && tsm status -v',
          windows: 'tsm status -v',
        },
      },
      {
        step: 'Inspect PostgreSQL WAL write errors and Elastic watermark blocks.',
        commandOrLog: {
          linux: '/var/opt/tableau/tableau_server/data/tabsvc/logs/pgsql/postgresql-*.log',
          windows: 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\pgsql\\postgresql-*.log',
        },
      },
    ],
    relatedProcessIds: ['pgsql', 'coordination', 'askdata', 'filestore'],
    relatedKnownIssueIds: ['SF-KB-ELASTIC-85'],
    relatedImpactIds: ['impact-cleanup-disk', 'impact-repo-failover', 'impact-coord-quorum'],
  },
  {
    id: 'brief-tsm-config',
    domain: 'tsm',
    title: 'TSM Configuration, Staged Changes & Backups',
    shortLabel: 'TSM & Backups',
    thirtySecondSummary:
      'TSM separates staging (`tsm configuration set` / `tsm settings import`) from activation (`tsm pending-changes apply`). Every production engineer must know which keys apply live vs. force a full cluster restart.',
    mustKnowFirst: [
      'Run `tsm configuration list-dynamic-keys` on the customer version before promising zero downtime—only dynamic keys apply without restarting Tableau Server.',
      'Always run `tsm settings export -f pre_change_backup.json` and `tsm pending-changes list` BEFORE executing `tsm pending-changes apply`.',
      'Configuration edits are replicated cluster-wide by Client File Service (CFS) and coordinated via TabAdminController on Node 1.',
      '`tsm maintenance restore` requires the server to be stopped (`tsm stop`), whereas `tsm maintenance backup` and `reindex-search` run online.',
    ],
    commonTraps: [
      'Running `tsm configuration set` mid-day assuming it took effect, leaving the change stuck in `pending-changes` until the next maintenance window.',
      'Importing a `tsm settings import` JSON exported from a different topology without `--config-only`, overwriting node process placement.',
    ],
    firstChecks: [
      {
        step: 'Inspect queued configuration changes and check whether keys support dynamic hot-reload.',
        commandOrLog: {
          linux: 'tsm pending-changes list && tsm configuration list-dynamic-keys',
          windows: 'tsm pending-changes list && tsm configuration list-dynamic-keys',
        },
      },
      {
        step: 'Snapshot existing settings and collect multi-node logs prior to restarts.',
        commandOrLog: {
          linux: 'tsm settings export -f backup_cfg.json && tsm maintenance ziplogs -a -f pre_change.zip',
          windows: 'tsm settings export -f backup_cfg.json && tsm maintenance ziplogs -a -f pre_change.zip',
        },
      },
    ],
    relatedProcessIds: ['tabadmincontroller', 'clientfileservice', 'coordination'],
    relatedKnownIssueIds: ['W-14139863', 'SF-KB-SAML-PROXY'],
    relatedImpactIds: ['impact-gateway-timeout', 'impact-scale-backgrounder', 'impact-settings-import'],
  },
  {
    id: 'brief-cloud-bridge',
    domain: 'cloud-next-crm',
    title: 'Tableau Cloud & Tableau Bridge Pools',
    shortLabel: 'Cloud & Bridge',
    thirtySecondSummary:
      'Tableau Cloud removes OS/TSM management; customer-managed infrastructure narrows to IdP SSO, Site Roles/Connected Apps, and Tableau Bridge agents reaching private VPC/on-prem data sources.',
    mustKnowFirst: [
      'Check `status.salesforce.com/products/tableau` (pod health) FIRST before debugging a single site—never waste 20 minutes on Bridge if the Cloud pod has an active incident.',
      'Named Bridge Pools mapped explicitly to private network domains outperform legacy Default Pool routing and prevent jobs from hanging on misconfigured agents.',
      'Bridge clients running as a Windows Service store OAuth tokens under the Windows Service account Credential Manager (`TABLEAU_LOGIN_online.tableau.com`), not the logged-in admin desktop profile.',
      'Tableau Cloud enforces a strict 120-minute extract timeout; large unpartitioned refreshes must switch to Incremental Refresh or DB pre-aggregation.',
    ],
    commonTraps: [
      'Forgetting to enable `Connected Clients` in Cloud Site Settings > Authentication, causing new Bridge agents to loop or show Disconnected.',
      'Allowlisting outbound Bridge traffic by IP instead of wildcard pod FQDNs (`*.online.tableau.com`) during Cloud pod migrations.',
    ],
    firstChecks: [
      {
        step: 'Verify Site Settings > Bridge Pool status, domain mapping, and Connected Clients auth toggle.',
        commandOrLog: {
          linux: 'Cloud Site > Settings > Bridge > Pool Agent Health & Domain Allowlist',
          windows: 'C:\\Users\\<ServiceAccount>\\Documents\\My Tableau Bridge Repository\\Logs',
        },
      },
      {
        step: 'Review Job ID failure details on Cloud > Jobs for 7,200s limit or pool assignment mismatch.',
        commandOrLog: {
          linux: 'Cloud Site > Jobs > Filter Failed Extracts / Bridge Tasks',
          windows: 'Cloud Site > Jobs > Filter Failed Extracts / Bridge Tasks',
        },
      },
    ],
    relatedProcessIds: ['backgrounder', 'gateway'],
    relatedKnownIssueIds: ['W-15289550', 'SF-KB-CLOUD-7200', 'SF-KB-BRIDGE-LOOP'],
    relatedImpactIds: ['impact-bridge-pool', 'impact-cloud-incremental'],
  },
  {
    id: 'brief-next-crm',
    domain: 'cloud-next-crm',
    title: 'Tableau Next (Data Cloud) & Tableau CRM',
    shortLabel: 'Next & CRM',
    thirtySecondSummary:
      'Tableau Next runs natively on Salesforce Hyperforce + Data Cloud (Data 360) + Tableau Semantics + Agentforce, whereas Tableau CRM (CRM Analytics) relies on Salesforce Data Sync, Recipes, and Security Predicates.',
    mustKnowFirst: [
      'For Tableau Next: data access, latency, and "missing field" errors usually stem from Data Cloud DLO -> DMO harmonization mappings or Tableau Semantics metric definitions—not traditional Tableau extracts.',
      'For Tableau Next permissions: verify Data Space assignment + Permission Set Licenses (`Data Cloud` + `Tableau Next`) before checking chart widgets.',
      'For Tableau CRM (CRM Analytics): row visibility issues are almost always caused by Dataset **Security Predicates** or Sharing Inheritance limits (`>3,000` sharing rows or unsupported objects).',
      'For CRM Analytics: failing Recipes check Data Manager > Monitor Jobs for upstream Salesforce object/field-level security changes on the `Analytics Integration User`.',
    ],
    commonTraps: [
      'Searching for Tableau Server `.hyper` or TSM logs when troubleshooting Tableau Next or CRM Analytics—diagnostics live in Salesforce Setup, Data Cloud Data Explorer, and Data Manager.',
      'Using an overly broad Security Predicate (`false` fallback or wrong OwnerId field name) that silently hides 100% of dataset rows for non-admins.',
    ],
    firstChecks: [
      {
        step: 'Tableau Next: Validate DMO ingestion freshness in Data Cloud Explorer & Semantic Model calculated measures.',
        commandOrLog: {
          linux: 'Salesforce Setup > Data Cloud > Data Streams & Data Explorer',
          windows: 'Salesforce Setup > Data Cloud > Data Streams & Data Explorer',
        },
      },
      {
        step: 'Tableau CRM: Inspect Data Manager Job logs, Analytics Integration User FLS, and Dataset Security Predicates.',
        commandOrLog: {
          linux: 'Analytics Studio > Data Manager > Monitor Jobs & Dataset Edit > Security Predicate',
          windows: 'Analytics Studio > Data Manager > Monitor Jobs & Dataset Edit > Security Predicate',
        },
      },
    ],
    relatedProcessIds: ['dataserver', 'hyper'],
    relatedKnownIssueIds: ['SF-KB-NEXT-DMO', 'SF-KB-CRMA-PREDICATE'],
    relatedImpactIds: ['impact-next-zerocopy', 'impact-crma-predicate'],
  },
  {
    id: 'brief-upgrade-ha',
    domain: 'ha-disk',
    title: 'Upgrades, Node Replacement & Backup/Restore',
    shortLabel: 'Upgrades & DR',
    thirtySecondSummary:
      'Production upgrades and DR restores rely on valid `.tsbak` snapshots, matching `tsm settings export` JSON, valid Server ATR or FlexNet licenses, and synchronized worker node versions.',
    mustKnowFirst: [
      'Always capture BOTH `tsm maintenance backup -f prod -d` AND `tsm settings export -f settings.json` BEFORE starting an upgrade—`.tsbak` alone does not restore topology or TSM SSL settings.',
      'On cloud VMs (AWS/Azure/GCP/vMotion), Server ATR licensing avoids FlexNet hardware-UUID binding failures after host reboots or IP changes.',
      'Greenfield / Blue-Green upgrades reduce rollback risk from hours to minutes compared to in-place multi-node upgrades.',
      'Check OS kernel, PostgreSQL space requirements (2.5x existing data volume free for migration), and External SSL certs before maintenance windows.',
    ],
    commonTraps: [
      'Running an in-place upgrade with only 15% free disk space, causing Repository schema upgrade failure mid-way.',
      'Adding a worker node running a slightly different build number than Node 1.',
    ],
    firstChecks: [
      {
        step: 'Verify exact build parity, license expiration, and free disk margin across nodes.',
        commandOrLog: {
          linux: 'tsm version && tsm licenses list && tsm topology list-nodes -v',
          windows: 'tsm version && tsm licenses list && tsm topology list-nodes -v',
        },
      },
      {
        step: 'Review upgrade / app-upgrade script logs if initialization pauses.',
        commandOrLog: {
          linux: '/var/opt/tableau/tableau_server/data/tabsvc/logs/app-upgrade.log',
          windows: 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\app-upgrade.log',
        },
      },
    ],
    relatedProcessIds: ['tabadmincontroller', 'licenseservice', 'pgsql'],
    relatedKnownIssueIds: ['W-14139863', 'SF-KB-SERVER-UPGRADE'],
    relatedImpactIds: ['impact-settings-import', 'impact-repo-failover'],
  },
];

export const CONFIG_IMPACT_SCENARIOS: ConfigImpactScenario[] = [
  {
    id: 'impact-gateway-timeout',
    domain: 'tsm',
    scenarioTitle: 'Raise HTTP Proxy Timeout Behind Load Balancer',
    useCaseTrigger:
      'Long-running dashboards or workbook exports fail at 30 minutes with HTTP 504 Gateway Timeout despite SQL still executing.',
    configTarget: 'gateway.timeout',
    recommendedChange: 'tsm configuration set -k gateway.timeout -v 2400 && tsm pending-changes apply',
    beforeBaseline: 'Default 1800s (30 min)',
    afterChange: '2400s (40 min) — must stay <= external ALB / NGINX idle timeout',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'Active VizQL sessions drop and Running Backgrounder jobs pause/abort during `tsm pending-changes apply` cluster restart (typically 5–12 min downtime).',
    affectedProcesses: ['gateway', 'vizportal', 'vizqlserver'],
    resourceTradeoff:
      'Holds open Apache worker connections and VizQL threads longer for slow views; if abused globally, concurrent slow users can exhaust Gateway worker slots.',
    verificationCheck: 'tsm configuration get -k gateway.timeout',
    rollbackAction: 'tsm configuration set -k gateway.timeout -v 1800 && tsm pending-changes apply',
    simulatorCommand: 'tsm configuration set -k gateway.timeout -v 2400',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_configuration-set_tsm.htm',
  },
  {
    id: 'impact-vizql-querylimit',
    domain: 'tsm',
    scenarioTitle: 'Extend VizQL Query Execution Ceiling',
    useCaseTrigger:
      'Heavy live-connection views abort with "Query canceled / exceeded 1800 seconds" while users slice multi-year datasets.',
    configTarget: 'vizqlserver.querylimit',
    recommendedChange: 'tsm configuration set -k vizqlserver.querylimit -v 2400 && tsm pending-changes apply',
    beforeBaseline: 'Default 1800s (30 min)',
    afterChange: '2400s (40 min) — align `gateway.timeout` >= `vizqlserver.querylimit`',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'Drops all interactive user sessions during the restart window. Schedule outside peak business hours.',
    affectedProcesses: ['vizqlserver', 'hyper', 'dataserver'],
    resourceTradeoff:
      'Longer queries keep VizQL memory and Hyper CPU pinned longer, reducing throughput for fast dashboards during peak traffic.',
    verificationCheck: 'tsm configuration get -k vizqlserver.querylimit',
    rollbackAction: 'tsm configuration set -k vizqlserver.querylimit -v 1800 && tsm pending-changes apply',
    simulatorCommand: 'tsm configuration set -k vizqlserver.querylimit -v 2400',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_configuration-set_tsm.htm',
  },
  {
    id: 'impact-session-expiry',
    domain: 'tsm',
    scenarioTitle: 'Reduce VizQL Session Idle Timeout to Reclaim RAM',
    useCaseTrigger:
      'VizQL Server memory climbs steadily to OS swap limits because users leave dashboard tabs open all afternoon.',
    configTarget: 'vizqlserver.session.expiry.timeout',
    recommendedChange:
      'tsm configuration set -k vizqlserver.session.expiry.timeout -v 15 && tsm pending-changes apply',
    beforeBaseline: 'Default 30 min idle expiry',
    afterChange: '15 min idle expiry (frees cached VizQL session state sooner)',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'After restart, users idle > 15 min trigger a fresh bootstrap reload when interacting again (minor wait on next click, prevents OOM crashes for everyone).',
    affectedProcesses: ['vizqlserver', 'cacheserver'],
    resourceTradeoff:
      'Lowers peak VizQL RAM consumption by 20%–35%, at the trade-off of slightly more frequent session re-initialization for infrequent viewers.',
    verificationCheck: 'tsm configuration get -k vizqlserver.session.expiry.timeout',
    rollbackAction:
      'tsm configuration set -k vizqlserver.session.expiry.timeout -v 30 && tsm pending-changes apply',
    simulatorCommand: 'tsm configuration set -k vizqlserver.session.expiry.timeout -v 15',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_configuration-set_tsm.htm',
  },
  {
    id: 'impact-gateway-trusted',
    domain: 'auth',
    scenarioTitle: 'Configure Reverse Proxy Host & Trusted CIDRs for SAML Loop',
    useCaseTrigger:
      'Users hit endless SAML / OIDC login redirect loops behind an SSL-terminating AWS ALB, Azure AppGW, or NGINX reverse proxy.',
    configTarget: 'gateway.public.host + gateway.trusted',
    recommendedChange:
      'tsm configuration set -k gateway.public.host -v analytics.corp.com && tsm configuration set -k gateway.trusted -v "10.0.0.0/16" && tsm pending-changes apply',
    beforeBaseline: 'Internal node hostname / untrusted proxy IPs',
    afterChange: 'Trusts `X-Forwarded-Host` & `X-Forwarded-Proto: https` from LB CIDRs',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'All users disconnect during restart. Mis-typing `gateway.trusted` (leaving out an LB subnet) keeps redirect loops failing, while trusting `0.0.0.0/0` creates header-spoofing risk.',
    affectedProcesses: ['gateway', 'vizportal'],
    resourceTradeoff:
      'Zero CPU/RAM overhead; fixes SAML ACS URL mismatch immediately once every proxy CIDR is listed.',
    verificationCheck: 'tsm configuration get -k gateway.public.host && tsm configuration get -k gateway.trusted',
    rollbackAction: 'tsm settings import -f pre_change_backup.json --config-only && tsm pending-changes apply',
    simulatorCommand: 'tsm configuration set -k gateway.public.host -v analytics.corp.com',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/proxy.htm',
  },
  {
    id: 'impact-external-ssl',
    domain: 'auth',
    scenarioTitle: 'Enable or Rotate External TLS / SSL Certificate on Gateway',
    useCaseTrigger:
      'Renewing expiring public HTTPS certificate or moving from plain HTTP to TLS 1.2/1.3 termination on Gateway.',
    configTarget: 'tsm security external-ssl enable',
    recommendedChange:
      'tsm security external-ssl enable --cert-file server.crt --key-file server.key --chain-file chain.crt',
    beforeBaseline: 'HTTP 80 or expiring TLS cert',
    afterChange: 'HTTPS 443 enforced via CFS-replicated certs across Gateway nodes',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'Interrupts all web traffic during restart; if intermediate chain is incomplete, Tableau Desktop, Bridge, and Mobile clients reject TLS connections immediately.',
    affectedProcesses: ['gateway', 'clientfileservice', 'vizportal'],
    resourceTradeoff:
      'Negligible TLS handshake CPU overhead; test chain completeness with `openssl s_client` right after restart.',
    verificationCheck: 'tsm security external-ssl list',
    rollbackAction: 'tsm security external-ssl disable (or re-apply prior cert bundle)',
    simulatorCommand: 'tsm security external-ssl list',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/ssl_config.htm',
  },
  {
    id: 'impact-runas-rotation',
    domain: 'auth',
    scenarioTitle: 'Rotate Active Directory Run-As Service Account Password',
    useCaseTrigger:
      'Scheduled AD credential rotation or outage recovery from Windows Error 1069 / "service failed to start due to logon failure".',
    configTarget: 'tsm security run-as-user set',
    recommendedChange: 'tsm security run-as-user set -u CORP\\svc_tableau && tsm pending-changes apply',
    beforeBaseline: 'Stale cached Run-As credential',
    afterChange: 'Updated logon token across every node service wrapper',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'Full cluster stop/start while Windows/Linux services re-register credentials; UNC network share access for extracts validates immediately afterward.',
    affectedProcesses: ['vizportal', 'vizqlserver', 'backgrounder', 'dataserver', 'pgsql'],
    resourceTradeoff:
      'Zero runtime overhead; prevents AD account lockouts caused by services retrying stale passwords.',
    verificationCheck: 'tsm status -v',
    rollbackAction: 'Re-run `tsm security run-as-user set` with verified working credential.',
    simulatorCommand: 'tsm security run-as-user set -u CORP\\svc_tableau',
    officialDocUrl: 'https://help.tableau.com/current/server/en-us/runas_user.htm',
  },
  {
    id: 'impact-backgrounder-limit',
    domain: 'extracts',
    scenarioTitle: 'Increase Backgrounder Extract Timeout Ceiling',
    useCaseTrigger:
      'Large initial extracts fail right at 7,200 seconds (`Query timeout`) on Tableau Server during end-of-month close.',
    configTarget: 'backgrounder.querylimit',
    recommendedChange:
      'tsm configuration set -k backgrounder.querylimit -v 10800 && tsm pending-changes apply',
    beforeBaseline: 'Default 7200s (2 hours)',
    afterChange: '10800s (3 hours) max job duration',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'Restarts cluster; once active, single runaway extracts occupy a Backgrounder slot up to 3 hours—delaying smaller scheduled jobs queued behind them.',
    affectedProcesses: ['backgrounder', 'hyper', 'filestore'],
    resourceTradeoff:
      'Higher risk of morning extract queue backlog and prolonged source DB locks unless paired with Incremental Extracts or dedicated Backgrounder nodes.',
    verificationCheck: 'tsm configuration get -k backgrounder.querylimit',
    rollbackAction:
      'tsm configuration set -k backgrounder.querylimit -v 7200 && tsm pending-changes apply',
    simulatorCommand: 'tsm configuration set -k backgrounder.querylimit -v 10800',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_configuration-set_tsm.htm',
  },
  {
    id: 'impact-hyper-memory',
    domain: 'extracts',
    scenarioTitle: 'Tune Hyper Data Engine Memory Ceiling',
    useCaseTrigger:
      'Hyper kills queries with OOM / memory limit exceeded errors, OR Hyper consumes too much RAM and starves VizQL on shared nodes.',
    configTarget: 'hyper.memory_limit',
    recommendedChange: 'tsm configuration set -k hyper.memory_limit -v 75% && tsm pending-changes apply',
    beforeBaseline: 'Default 80% of system RAM',
    afterChange: '75% hard ceiling (or fixed GB cap on multi-role nodes)',
    restartImpact: 'full-restart',
    restartLabel: 'Full Server Restart Required',
    userSessionImpact:
      'Full restart required because `hyperd` reads memory bounds on startup. Setting too low causes early query spills/failures; setting > 85% triggers Linux OOM killer.',
    affectedProcesses: ['hyper', 'vizqlserver', 'backgrounder'],
    resourceTradeoff:
      'Lower ceiling protects OS & VizQL stability on shared nodes at the cost of increased disk spill I/O for massive joins.',
    verificationCheck: 'tsm configuration get -k hyper.memory_limit',
    rollbackAction: 'tsm configuration set -k hyper.memory_limit -v 80% && tsm pending-changes apply',
    simulatorCommand: 'tsm configuration set -k hyper.memory_limit -v 75%',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_configuration-set_tsm.htm',
  },
  {
    id: 'impact-scale-backgrounder',
    domain: 'extracts',
    scenarioTitle: 'Scale Backgrounder Process Count on Node',
    useCaseTrigger:
      'Extract refresh backlog builds up during 6 AM–9 AM morning batch schedules on a dedicated worker node.',
    configTarget: 'tsm topology set-process',
    recommendedChange:
      'tsm topology set-process -n node3 -pr backgrounder -c 4 && tsm pending-changes apply',
    beforeBaseline: '2 Backgrounder instances on node3',
    afterChange: '4 concurrent Backgrounder slots on node3',
    restartImpact: 'service-restart',
    restartLabel: 'Topology Apply (Service / Cluster Restart)',
    userSessionImpact:
      'Running `tsm pending-changes apply` after topology edits restarts affected Tableau services and drops active sessions unless drained.',
    affectedProcesses: ['backgrounder', 'hyper', 'filestore', 'pgsql'],
    resourceTradeoff:
      'Doubles extract concurrency, but each Backgrounder can spike CPU/RAM and PostgreSQL connections. Never exceed `(CPU cores / 2)` on an extract node.',
    verificationCheck: 'tsm topology list-nodes -v',
    rollbackAction:
      'tsm topology set-process -n node3 -pr backgrounder -c 2 && tsm pending-changes apply',
    simulatorCommand: 'tsm topology set-process -n node3 -pr backgrounder -c 4',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_topology_tsm.htm',
  },
  {
    id: 'impact-cleanup-disk',
    domain: 'ha-disk',
    scenarioTitle: 'Run Safe Log & Temp Cleanup to Recover Disk Pressure',
    useCaseTrigger:
      'Data volume climbs above 85%, triggering Elasticsearch read-only locks or risking PostgreSQL `pg_wal` halt.',
    configTarget: 'tsm maintenance cleanup -a',
    recommendedChange: 'tsm maintenance cleanup -a --log-files-retention 7',
    beforeBaseline: 'Disk > 85% full with aged logs & temp files',
    afterChange: 'Purges expired logs, temp files, and old `http_requests` rows safely',
    restartImpact: 'dynamic-online',
    restartLabel: 'Online / Non-Disruptive',
    userSessionImpact:
      'Runs live without stopping Tableau Server or dropping active users. Note: if Elastic Server already entered read-only mode, schedule a brief restart afterward to clear index locks.',
    affectedProcesses: ['tabadmincontroller', 'pgsql', 'askdata'],
    resourceTradeoff:
      'Slight background disk I/O during purge and reduces local log history to 7 days (collect `tsm maintenance ziplogs` first if debugging an older incident).',
    verificationCheck: 'tsm status -v',
    rollbackAction: 'N/A (destructive purge of aged logs only; run ziplogs beforehand if needed).',
    simulatorCommand: 'tsm maintenance cleanup -a --log-files-retention 7',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_maintenance_tsm.htm',
  },
  {
    id: 'impact-repo-failover',
    domain: 'ha-disk',
    scenarioTitle: 'Fail Over Active PostgreSQL Repository Before Node Patching',
    useCaseTrigger:
      'Planned OS patching or hardware maintenance on Node 1 hosting the Active PostgreSQL Repository in a 3-node HA cluster.',
    configTarget: 'tsm topology failover-repository',
    recommendedChange: 'tsm topology failover-repository --node node2 && tsm pending-changes apply',
    beforeBaseline: 'Active Repo on node1, Passive Repo on node2',
    afterChange: 'Promotes node2 to Active PostgreSQL Repository',
    restartImpact: 'service-restart',
    restartLabel: 'Brief Write Pause & Service Rebind',
    userSessionImpact:
      'Brief 30–90 second metadata write/login disruption while VizPortal, Backgrounder, and Data Server rebind to the new Active Repository.',
    affectedProcesses: ['pgsql', 'coordination', 'vizportal', 'backgrounder', 'dataserver'],
    resourceTradeoff:
      'Requires healthy 3-node ZooKeeper quorum and synchronized Passive Repository before starting, or failover aborts.',
    verificationCheck: 'tsm status -v',
    rollbackAction: 'tsm topology failover-repository --node node1 && tsm pending-changes apply',
    simulatorCommand: 'tsm topology failover-repository --node node2',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/server_high_availability_overview.htm',
  },
  {
    id: 'impact-settings-import',
    domain: 'tsm',
    scenarioTitle: 'Import Gold/Staging Settings JSON Into Production',
    useCaseTrigger:
      'Standardizing timeouts, SMTP, or authentication config across clusters using `tsm settings import`.',
    configTarget: 'tsm settings import -f <config.json> --config-only',
    recommendedChange:
      'tsm settings export -f rollback.json && tsm settings import -f prod_server_config.json --config-only',
    beforeBaseline: 'Manual per-key edits across nodes',
    afterChange: 'Stages entire JSON config bundle cleanly into pending queue',
    restartImpact: 'full-restart',
    restartLabel: 'Restart Required on Pending Apply',
    userSessionImpact:
      'Importing without `--config-only` overwrites cluster topology! Always use `--config-only` when promoting settings between differently sized clusters.',
    affectedProcesses: ['tabadmincontroller', 'clientfileservice', 'gateway', 'vizqlserver'],
    resourceTradeoff:
      'Eliminates config drift across dev/stage/prod; verify diffs with `tsm pending-changes list` before applying.',
    verificationCheck: 'tsm pending-changes list',
    rollbackAction: 'tsm pending-changes discard (before apply) OR tsm settings import -f rollback.json --config-only',
    simulatorCommand: 'tsm settings import -f prod_server_config.json --config-only',
    officialDocUrl: 'https://help.tableau.com/current/server-linux/en-us/cli_settings_tsm.htm',
  },
  {
    id: 'impact-bridge-pool',
    domain: 'cloud-next-crm',
    scenarioTitle: 'Isolate Tableau Bridge Clients Into Named Network Pools',
    useCaseTrigger:
      'Private VPC extract refreshes fail intermittently because one Bridge agent lacks VPN routing to a subset of on-prem databases.',
    configTarget: 'Tableau Cloud > Settings > Bridge > Named Pool & Domain Mapping',
    recommendedChange:
      'Create dedicated Named Pool per VPC/subnet, assign healthy Windows Service agents, and map private hostnames/domains',
    beforeBaseline: 'Unpooled / Legacy Default Pool routing across all agents',
    afterChange: 'Deterministic routing only to agents inside the matching private network',
    restartImpact: 'cloud-tenant-live',
    restartLabel: 'Cloud Tenant Live (No Server Downtime)',
    userSessionImpact:
      'Takes effect immediately without dropping Tableau Cloud viewer sessions; any in-flight scheduled job completes on its assigned agent.',
    affectedProcesses: ['backgrounder'],
    resourceTradeoff:
      'Prevents cross-subnet timeouts, though each Named Pool should run >= 2 Windows Service Bridge machines for agent HA.',
    verificationCheck: 'Tableau Cloud > Settings > Bridge (confirm green Connected agent count >= 2)',
    rollbackAction: 'Reassign domain mapping back to prior Bridge Pool in Site Settings.',
    officialDocUrl: 'https://help.tableau.com/current/online/en-us/to_bridge_deploy_plan.htm',
  },
  {
    id: 'impact-next-zerocopy',
    domain: 'cloud-next-crm',
    scenarioTitle: 'Switch Tableau Next / Data Cloud From Scheduled Ingestion to Zero-Copy',
    useCaseTrigger:
      'Customers want real-time Snowflake/BigQuery federation in Tableau Next without duplicating petabytes into Data Cloud storage.',
    configTarget: 'Salesforce Data Cloud > Zero-Copy Data Federation + Tableau Semantics',
    recommendedChange:
      'Bind External Data Lake Object via Zero-Copy and govern joins/metrics inside Tableau Semantics',
    beforeBaseline: 'Scheduled batch DLO ingestion',
    afterChange: 'Live federated queries pushed directly to Snowflake/BigQuery/Databricks',
    restartImpact: 'cloud-tenant-live',
    restartLabel: 'Cloud Tenant Live (No Server Downtime)',
    userSessionImpact:
      'Zero downtime to existing semantic models; interactive dashboards immediately reflect source data freshness.',
    affectedProcesses: ['dataserver'],
    resourceTradeoff:
      'Eliminates storage duplication & ingestion lag, but query speed and warehouse credit consumption move directly onto the customer external cloud DW.',
    verificationCheck: 'Data Cloud Query Editor latency check + Tableau Next Semantic validation',
    rollbackAction: 'Switch DLO connector back to incremental batch sync schedule.',
    officialDocUrl: 'https://help.salesforce.com/s/articleView?id=data.cdp_data_federation.htm&type=5',
  },
  {
    id: 'impact-crma-predicate',
    domain: 'cloud-next-crm',
    scenarioTitle: 'Modify CRM Analytics Dataset Security Predicate vs. Sharing Inheritance',
    useCaseTrigger:
      'End users either see zero rows in Tableau CRM dashboards or bypass Salesforce record sharing restrictions.',
    configTarget: 'CRM Analytics Dataset > Edit > Security Predicate',
    recommendedChange:
      "Validate row-level filter syntax (e.g. 'OwnerId' == \"$User.Id\") alongside Sharing Inheritance limits",
    beforeBaseline: 'Sharing Inheritance enabled alone (fails silently > 3,000 shares)',
    afterChange: 'Deterministic SAQL predicate enforces record visibility on every query',
    restartImpact: 'cloud-tenant-live',
    restartLabel: 'Live on Dataset Save (Instant Enforcement)',
    userSessionImpact:
      'Takes effect immediately for all dashboard viewers on next widget query—an invalid or typoed predicate locks out 100% of non-admin users instantly.',
    affectedProcesses: ['dataserver'],
    resourceTradeoff:
      'No batch Recipe re-run needed for simple predicate fixes, though complex multi-role flattening in Recipes may require 1 Recipe run.',
    verificationCheck: 'Preview dashboard using "Login As" target standard user profile.',
    rollbackAction: 'Restore prior tested Security Predicate string on the dataset.',
    officialDocUrl: 'https://help.salesforce.com/s/articleView?id=sf.bi_security_datasets_predicates.htm&type=5',
  },
];

export function resolveTsmCommandImpact(rawCommand: string): TsmCommandImpactAdvisory | null {
  const cmd = rawCommand.trim().toLowerCase();
  if (!cmd) return null;

  if (cmd.includes('tsm stop') || cmd.includes('tsm restart') || cmd.includes('tsm maintenance restore')) {
    return {
      level: 'critical',
      headline: 'Full Cluster Outage / Service Downtime',
      restartBehavior: 'Stops all application, VizQL, Backgrounder, and Repository processes.',
      sessionImpact: 'All live viewer sessions terminate and active Backgrounder jobs abort.',
      affectedScope: 'Entire Tableau Server cluster (all nodes)',
      preChangeTip: 'Warn users, confirm running jobs finished, and run `tsm maintenance ziplogs` first.',
      rollbackTip: 'Run `tsm start` (or restore prior `.tsbak` + `tsm settings export` if restoring).',
    };
  }

  if (cmd.includes('tsm pending-changes apply')) {
    return {
      level: 'critical',
      headline: 'Commits Staged Changes (May Trigger Full Cluster Restart)',
      restartBehavior:
        'Restarts Tableau Server automatically if any queued key is non-dynamic or topology changed.',
      sessionImpact:
        'Active user sessions drop when non-dynamic keys (e.g., `gateway.timeout`, `hyper.memory_limit`, SSL, or `set-process`) are applied.',
      affectedScope: 'Cluster-wide via TabAdminController & CFS',
      preChangeTip: 'Run `tsm pending-changes list` and `tsm configuration list-dynamic-keys` before applying.',
      rollbackTip: 'Keep `tsm settings export -f backup.json` ready to restore prior values.',
    };
  }

  if (
    cmd.includes('tsm configuration set') ||
    cmd.includes('tsm settings import') ||
    cmd.includes('tsm security') ||
    cmd.includes('tsm topology set-process') ||
    cmd.includes('tsm topology deploy-coordination-service') ||
    cmd.includes('tsm data-access repository-access')
  ) {
    return {
      level: 'caution',
      headline: 'Staged Mutation — Check Dynamic vs. Restart Requirement',
      restartBehavior:
        'Stages pending changes immediately; committing via `tsm pending-changes apply` usually triggers a restart unless the key appears in `tsm configuration list-dynamic-keys`.',
      sessionImpact:
        'No immediate impact until `tsm pending-changes apply`, at which point user sessions drop if a restart occurs.',
      affectedScope: cmd.includes('topology')
        ? 'Target Node & Cluster Coordination Service'
        : 'Server Configuration & Replicated CFS Services',
      preChangeTip: 'Export gold baseline first: `tsm settings export -f pre_change.json`.',
      rollbackTip: 'Run `tsm pending-changes discard` prior to apply, or re-import exported JSON.',
    };
  }

  if (cmd.includes('tsm topology failover-repository')) {
    return {
      level: 'caution',
      headline: 'Repository HA Role Switch',
      restartBehavior: 'Promotes Passive PostgreSQL Repository to Active on target node.',
      sessionImpact: 'Brief 30–90s write/login interruption while services rebind to new Active node.',
      affectedScope: 'PostgreSQL Repository, ZooKeeper, VizPortal, Backgrounder, Data Server',
      preChangeTip: 'Verify 3-node ZooKeeper quorum and synchronized Passive Repo via `tsm status -v`.',
      rollbackTip: 'Run `tsm topology failover-repository --node <original_node>` once healthy.',
    };
  }

  if (
    cmd.includes('tsm status') ||
    cmd.includes('tsm version') ||
    cmd.includes('tsm configuration get') ||
    cmd.includes('tsm configuration list') ||
    cmd.includes('tsm pending-changes list') ||
    cmd.includes('tsm settings export') ||
    cmd.includes('tsm topology list-nodes') ||
    cmd.includes('tsm maintenance cleanup') ||
    cmd.includes('tsm maintenance ziplogs') ||
    cmd.includes('tsm maintenance backup') ||
    cmd.includes('tsm maintenance reindex-search') ||
    cmd.includes('tsm licenses list') ||
    cmd.includes('tsm security external-ssl list')
  ) {
    return {
      level: 'safe',
      headline: 'Online / Non-Disruptive Operation',
      restartBehavior: 'Zero server restart required; executes safely while users are online.',
      sessionImpact: 'No user session drops. Cleanup/backup/ziplogs generate moderate background disk I/O.',
      affectedScope: 'Read-only inspection or background maintenance task',
      preChangeTip: 'Safe during live P1 calls; ensure target backup/ziplogs volume has >= 2x free space.',
      rollbackTip: 'No rollback needed.',
    };
  }

  return null;
}
