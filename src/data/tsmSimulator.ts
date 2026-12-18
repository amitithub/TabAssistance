import {
  ClusterPresetId,
  OsType,
  ProductionTsmCommand,
  SimulatedClusterState,
  TsmCategory,
  TsmCommandTemplate,
} from '../types/tableau';

export const TSM_CATEGORIES: { id: TsmCategory; label: string }[] = [
  { id: 'status', label: 'Lifecycle & Status' },
  { id: 'import-export', label: 'Import & Export' },
  { id: 'configuration', label: 'Configuration Keys' },
  { id: 'maintenance', label: 'Backup, Logs & Cleanup' },
  { id: 'topology', label: 'Topology & HA Failover' },
  { id: 'security-licensing', label: 'Security, Auth & Licenses' },
];

export const TSM_COMMAND_TEMPLATES: TsmCommandTemplate[] = [
  {
    id: 'tsm-status',
    category: 'status',
    name: 'Inspect Cluster & Process Status',
    baseCommand: 'tsm status',
    summary: 'Displays overall Tableau Server state and individual process health across every node.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_status_tsm.htm',
    params: [
      {
        key: 'verbosity',
        label: 'Detail Level',
        flag: '',
        type: 'select',
        defaultValue: '-v',
        options: [
          { value: '-v', label: 'Verbose per-node breakdown (-v)' },
          { value: '', label: 'Summary status only' },
        ],
      },
    ],
  },
  {
    id: 'tsm-start-stop',
    category: 'status',
    name: 'Start, Stop, or Restart Server',
    baseCommand: 'tsm',
    summary: 'Starts, gracefully stops, or restarts all Tableau Server application services across the cluster.',
    requiresPendingApply: false,
    requiresRestart: true,
    officialDocSlug: 'cli_start_tsm.htm',
    params: [
      {
        key: 'action',
        label: 'Lifecycle Action',
        flag: '',
        type: 'select',
        defaultValue: 'start',
        options: [
          { value: 'start', label: 'start (Bring Tableau Server online)' },
          { value: 'stop', label: 'stop (Graceful cluster shutdown)' },
          { value: 'restart', label: 'restart (Stop then start services)' },
        ],
      },
    ],
  },
  {
    id: 'tsm-version',
    category: 'status',
    name: 'Check Server & TSM Version',
    baseCommand: 'tsm version',
    summary: 'Displays installed Tableau Server build and TSM CLI/Controller version.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_version_tsm.htm',
    params: [],
  },
  {
    id: 'tsm-settings-import',
    category: 'import-export',
    name: 'Import Server Settings & Topology JSON',
    baseCommand: 'tsm settings import',
    summary: 'Imports production server configuration keys and topology JSON exported from a gold/staging environment.',
    requiresPendingApply: true,
    requiresRestart: true,
    officialDocSlug: 'cli_settings_tsm.htm',
    params: [
      {
        key: 'file',
        label: 'Settings JSON File (-f)',
        flag: '-f',
        type: 'text',
        defaultValue: 'prod_server_config.json',
        placeholder: 'prod_server_config.json',
      },
      {
        key: 'scope',
        label: 'Import Scope',
        flag: '',
        type: 'select',
        defaultValue: '--config-only',
        options: [
          { value: '--config-only', label: 'Configuration keys only (--config-only)' },
          { value: '--topology-only', label: 'Topology only (--topology-only)' },
          { value: '', label: 'Full configuration + topology' },
        ],
      },
    ],
  },
  {
    id: 'tsm-settings-export',
    category: 'import-export',
    name: 'Export Server Settings & Topology JSON',
    baseCommand: 'tsm settings export',
    summary: 'Exports active configuration keys and node topology to JSON for version control or DR rebuilds.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_settings_tsm.htm',
    params: [
      {
        key: 'file',
        label: 'Output JSON File (-f)',
        flag: '-f',
        type: 'text',
        defaultValue: 'tableau_settings_export.json',
        placeholder: 'tableau_settings_export.json',
      },
    ],
  },
  {
    id: 'tsm-sites-import',
    category: 'import-export',
    name: 'Import Tableau Site Archive (.zip)',
    baseCommand: 'tsm sites import',
    summary: 'Imports an exported Tableau site (workbooks, extracts, schedules, users, permissions) into a target site.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_sites_tsm.htm',
    params: [
      {
        key: 'siteId',
        label: 'Target Site ID (--site-id)',
        flag: '--site-id',
        type: 'text',
        defaultValue: 'finance_prod',
        placeholder: 'site_url_namespace',
      },
      {
        key: 'file',
        label: 'Site Export Zip (--file)',
        flag: '--file',
        type: 'text',
        defaultValue: 'finance_site_export.zip',
        placeholder: 'site_export.zip',
      },
    ],
  },
  {
    id: 'tsm-sites-export',
    category: 'import-export',
    name: 'Export Tableau Site Archive (.zip)',
    baseCommand: 'tsm sites export',
    summary: 'Exports a single Tableau site into a portable archive for cross-cluster migration or tenant split.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_sites_tsm.htm',
    params: [
      {
        key: 'siteId',
        label: 'Source Site ID (--site-id)',
        flag: '--site-id',
        type: 'text',
        defaultValue: 'finance_prod',
        placeholder: 'site_url_namespace',
      },
      {
        key: 'file',
        label: 'Archive Filename (--file)',
        flag: '--file',
        type: 'text',
        defaultValue: 'finance_site_export.zip',
        placeholder: 'site_export.zip',
      },
    ],
  },
  {
    id: 'tsm-config-set',
    category: 'configuration',
    name: 'Set Server Configuration Key',
    baseCommand: 'tsm configuration set',
    summary: 'Stages a Tableau Server configuration key update (requires `tsm pending-changes apply`).',
    requiresPendingApply: true,
    requiresRestart: true,
    officialDocSlug: 'cli_configuration_tsm.htm',
    params: [
      {
        key: 'configKey',
        label: 'Configuration Key (-k)',
        flag: '-k',
        type: 'select',
        defaultValue: 'gateway.timeout',
        options: [
          { value: 'gateway.timeout', label: 'gateway.timeout (HTTP proxy timeout, sec)' },
          { value: 'vizqlserver.querylimit', label: 'vizqlserver.querylimit (View query limit, sec)' },
          { value: 'backgrounder.querylimit', label: 'backgrounder.querylimit (Extract timeout, sec)' },
          { value: 'hyper.memory_limit', label: 'hyper.memory_limit (e.g. 80% or 64g)' },
          { value: 'vizqlserver.session.expiry.timeout', label: 'vizqlserver.session.expiry.timeout (min)' },
          { value: 'gateway.public.host', label: 'gateway.public.host (External LB hostname)' },
          { value: 'gateway.trusted', label: 'gateway.trusted (Trusted proxy/LB CIDRs)' },
        ],
      },
      {
        key: 'configValue',
        label: 'Value (-v)',
        flag: '-v',
        type: 'text',
        defaultValue: '1800',
        placeholder: 'Enter value (e.g., 1800, 80%, analytics.corp.com)',
      },
    ],
  },
  {
    id: 'tsm-config-get',
    category: 'configuration',
    name: 'Get Current Configuration Value',
    baseCommand: 'tsm configuration get',
    summary: 'Reads the currently active value of a Tableau Server configuration key.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_configuration_tsm.htm',
    params: [
      {
        key: 'configKey',
        label: 'Configuration Key (-k)',
        flag: '-k',
        type: 'select',
        defaultValue: 'gateway.timeout',
        options: [
          { value: 'gateway.timeout', label: 'gateway.timeout' },
          { value: 'vizqlserver.querylimit', label: 'vizqlserver.querylimit' },
          { value: 'backgrounder.querylimit', label: 'backgrounder.querylimit' },
          { value: 'hyper.memory_limit', label: 'hyper.memory_limit' },
          { value: 'gateway.public.host', label: 'gateway.public.host' },
          { value: 'gateway.trusted', label: 'gateway.trusted' },
        ],
      },
    ],
  },
  {
    id: 'tsm-pending-apply',
    category: 'configuration',
    name: 'List, Apply, or Discard Pending Changes',
    baseCommand: 'tsm pending-changes',
    summary: 'Reviews staged configuration/topology changes or applies them (restarts services if needed).',
    requiresPendingApply: false,
    requiresRestart: true,
    officialDocSlug: 'cli_pending-changes_tsm.htm',
    params: [
      {
        key: 'subcmd',
        label: 'Action',
        flag: '',
        type: 'select',
        defaultValue: 'apply',
        options: [
          { value: 'list', label: 'list (Inspect staged changes safely)' },
          { value: 'apply', label: 'apply (Commit changes & restart if required)' },
          { value: 'discard', label: 'discard (Cancel all staged changes)' },
        ],
      },
    ],
  },
  {
    id: 'tsm-ziplogs',
    category: 'maintenance',
    name: 'Collect Multi-Node Log Archive',
    baseCommand: 'tsm maintenance ziplogs',
    summary: 'Gathers synchronized logs across all active cluster nodes into a single zip archive.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'logs_archive.htm',
    params: [
      {
        key: 'filename',
        label: 'Archive Filename (-f)',
        flag: '-f',
        type: 'text',
        defaultValue: 'incident_logs.zip',
        placeholder: 'logs.zip',
      },
      {
        key: 'scope',
        label: 'Include Extras',
        flag: '',
        type: 'select',
        defaultValue: '-a',
        options: [
          { value: '-a', label: 'All logs + PostgreSQL + Crash dumps (-a)' },
          { value: '-d', label: 'Append today date stamp (-d)' },
          { value: '', label: 'Standard service logs only' },
        ],
      },
    ],
  },
  {
    id: 'tsm-backup',
    category: 'maintenance',
    name: 'Create Repository & File Store Backup',
    baseCommand: 'tsm maintenance backup',
    summary: 'Creates a `.tsbak` snapshot of PostgreSQL metadata and local `.hyper` extracts.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_maintenance_tsm.htm',
    params: [
      {
        key: 'filename',
        label: 'Backup Name (-f)',
        flag: '-f',
        type: 'text',
        defaultValue: 'tableau_prod_backup',
        placeholder: 'tableau_backup',
      },
      {
        key: 'appendDate',
        label: 'Timestamp Option',
        flag: '',
        type: 'select',
        defaultValue: '-d',
        options: [
          { value: '-d', label: 'Append current date (-d)' },
          { value: '', label: 'Overwrite exact filename' },
        ],
      },
    ],
  },
  {
    id: 'tsm-restore',
    category: 'maintenance',
    name: 'Restore Cluster from .tsbak Backup',
    baseCommand: 'tsm maintenance restore',
    summary: 'Restores PostgreSQL Repository and File Store extracts from a `.tsbak` archive (requires server stopped).',
    requiresPendingApply: false,
    requiresRestart: true,
    officialDocSlug: 'cli_maintenance_tsm.htm',
    params: [
      {
        key: 'file',
        label: 'Backup File (--file)',
        flag: '--file',
        type: 'text',
        defaultValue: 'tableau_prod_backup-2026-12-16.tsbak',
        placeholder: 'backup.tsbak',
      },
    ],
  },
  {
    id: 'tsm-cleanup',
    category: 'maintenance',
    name: 'Reclaim Disk Space (Safe Cleanup)',
    baseCommand: 'tsm maintenance cleanup',
    summary: 'Safely removes expired temp files, aged logs, and bloated http_requests rows without harming pg_wal.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_maintenance_tsm.htm',
    params: [
      {
        key: 'scope',
        label: 'Cleanup Target',
        flag: '',
        type: 'select',
        defaultValue: '-a',
        options: [
          { value: '-a', label: 'All logs, temp files & http_requests (-a)' },
          { value: '-l', label: 'Log files only (-l)' },
          { value: '-t', label: 'Temp files only (-t)' },
        ],
      },
      {
        key: 'retention',
        label: 'Log Retention Days (--log-files-retention)',
        flag: '--log-files-retention',
        type: 'number',
        defaultValue: '7',
      },
    ],
  },
  {
    id: 'tsm-reindex',
    category: 'maintenance',
    name: 'Rebuild Search & Browse Index',
    baseCommand: 'tsm maintenance reindex-search',
    summary: 'Rebuilds Apache Solr search index online from PostgreSQL metadata when Explore misses content.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_maintenance_tsm.htm',
    params: [],
  },
  {
    id: 'tsm-topology-nodes',
    category: 'topology',
    name: 'List Cluster Nodes & Process Placement',
    baseCommand: 'tsm topology list-nodes',
    summary: 'Lists every node ID, hostname, and process role assignment across the cluster.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_topology_tsm.htm',
    params: [
      {
        key: 'verbosity',
        label: 'Verbosity',
        flag: '',
        type: 'select',
        defaultValue: '-v',
        options: [
          { value: '-v', label: 'Include process breakdown (-v)' },
          { value: '', label: 'Node list only' },
        ],
      },
    ],
  },
  {
    id: 'tsm-set-process',
    category: 'topology',
    name: 'Scale Process Count on a Node',
    baseCommand: 'tsm topology set-process',
    summary: 'Adjusts the number of instances of a Tableau process (VizQL, Backgrounder, Data Server, Cache) on a node.',
    requiresPendingApply: true,
    requiresRestart: true,
    officialDocSlug: 'cli_topology_tsm.htm',
    params: [
      {
        key: 'node',
        label: 'Target Node (-n)',
        flag: '-n',
        type: 'select',
        defaultValue: 'node2',
        options: [
          { value: 'node1', label: 'node1' },
          { value: 'node2', label: 'node2' },
          { value: 'node3', label: 'node3' },
        ],
      },
      {
        key: 'process',
        label: 'Process (-pr)',
        flag: '-pr',
        type: 'select',
        defaultValue: 'vizqlserver',
        options: [
          { value: 'vizqlserver', label: 'vizqlserver (VizQL Server)' },
          { value: 'backgrounder', label: 'backgrounder (Backgrounder)' },
          { value: 'vizportal', label: 'vizportal (Application Server)' },
          { value: 'dataserver', label: 'dataserver (Data Server)' },
          { value: 'cacheserver', label: 'cacheserver (Cache Server)' },
        ],
      },
      {
        key: 'count',
        label: 'Instance Count (-c)',
        flag: '-c',
        type: 'number',
        defaultValue: '4',
      },
    ],
  },
  {
    id: 'tsm-failover-repo',
    category: 'topology',
    name: 'Fail Over Active PostgreSQL Repository',
    baseCommand: 'tsm topology failover-repository',
    summary: 'Promotes the Passive PostgreSQL Repository to Active in a multi-node HA deployment.',
    requiresPendingApply: true,
    requiresRestart: false,
    officialDocSlug: 'server_high_availability_overview.htm',
    params: [
      {
        key: 'node',
        label: 'Target Passive Node (--node)',
        flag: '--node',
        type: 'select',
        defaultValue: 'node2',
        options: [
          { value: 'node2', label: 'node2' },
          { value: 'node1', label: 'node1' },
        ],
      },
    ],
  },
  {
    id: 'tsm-deploy-coord',
    category: 'topology',
    name: 'Deploy HA Coordination Service Ensemble',
    baseCommand: 'tsm topology deploy-coordination-service',
    summary: 'Deploys an odd-number ZooKeeper ensemble (3 or 5 nodes) for cluster consensus and HA.',
    requiresPendingApply: false,
    requiresRestart: true,
    officialDocSlug: 'server_process_coordination_service.htm',
    params: [
      {
        key: 'nodes',
        label: 'Ensemble Nodes (-n)',
        flag: '-n',
        type: 'select',
        defaultValue: 'node1,node2,node3',
        options: [
          { value: 'node1,node2,node3', label: '3-Node HA Quorum (node1,node2,node3)' },
          { value: 'node1,node2,node3,node4,node5', label: '5-Node HA Quorum (node1..node5)' },
        ],
      },
    ],
  },
  {
    id: 'tsm-licenses',
    category: 'security-licensing',
    name: 'Inspect or Refresh Server Licenses',
    baseCommand: 'tsm licenses',
    summary: 'Checks active product keys, Creator/Explorer/Viewer seats, or refreshes Server ATR leases.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_licenses_tsm.htm',
    params: [
      {
        key: 'action',
        label: 'License Command',
        flag: '',
        type: 'select',
        defaultValue: 'list',
        options: [
          { value: 'list', label: 'list (Show active keys & expiration)' },
          { value: 'refresh', label: 'refresh (Renew ATR / subscription entitlement)' },
        ],
      },
    ],
  },
  {
    id: 'tsm-runas-set',
    category: 'security-licensing',
    name: 'Update Run-As Service Account',
    baseCommand: 'tsm security run-as-user set',
    summary: 'Updates the Run-As service account credentials after AD password rotation (fixes Windows Error 1069).',
    requiresPendingApply: true,
    requiresRestart: true,
    officialDocSlug: 'runas_user.htm',
    params: [
      {
        key: 'username',
        label: 'Service Account (-u)',
        flag: '-u',
        type: 'text',
        defaultValue: 'CORP\\svc_tableau',
        placeholder: 'DOMAIN\\svc_tableau',
      },
    ],
  },
  {
    id: 'tsm-ssl-list',
    category: 'security-licensing',
    name: 'Inspect External SSL Configuration',
    baseCommand: 'tsm security external-ssl list',
    summary: 'Verifies whether Gateway HTTPS TLS termination is enabled and inspects certificate status.',
    requiresPendingApply: false,
    requiresRestart: false,
    officialDocSlug: 'cli_security_tsm.htm',
    params: [],
  },
  {
    id: 'tsm-repo-readonly',
    category: 'security-licensing',
    name: 'Enable PostgreSQL Read-Only Access (Admin Views)',
    baseCommand: 'tsm data-access repository-access enable',
    summary: 'Enables the `readonly` PostgreSQL user on port 8060 for custom admin views and monitoring tools.',
    requiresPendingApply: false,
    requiresRestart: true,
    officialDocSlug: 'perf_collect_server_data.htm',
    params: [
      {
        key: 'user',
        label: 'Repository User (--repository-username)',
        flag: '--repository-username',
        type: 'select',
        defaultValue: 'readonly',
        options: [{ value: 'readonly', label: 'readonly (Standard audit & monitoring user)' }],
      },
    ],
  },
];

export const PRODUCTION_TSM_COMMANDS: ProductionTsmCommand[] = [
  {
    id: 'prod-settings-import',
    category: 'import-export',
    title: 'Import Server Settings & Topology',
    syntax: 'tsm settings import -f <config.json> [--config-only | --topology-only]',
    example: 'tsm settings import -f prod_server_config.json --config-only',
    purpose: 'Applies standardized JSON configuration keys (timeouts, SMTP, SSL/SAML settings) from staging to production.',
    productionNote: 'Always follow with `tsm pending-changes list` to review diff before running `tsm pending-changes apply`.',
    officialDocSlug: 'cli_settings_tsm.htm',
  },
  {
    id: 'prod-settings-export',
    category: 'import-export',
    title: 'Export Server Settings JSON',
    syntax: 'tsm settings export -f <filename.json>',
    example: 'tsm settings export -f tableau_settings_export.json',
    purpose: 'Captures all server configuration keys and node process placement into a version-controlled JSON snapshot.',
    productionNote: 'Export before upgrades, topology changes, or major tuning so you can roll back or rebuild identically.',
    officialDocSlug: 'cli_settings_tsm.htm',
  },
  {
    id: 'prod-sites-import',
    category: 'import-export',
    title: 'Import Tableau Site Archive',
    syntax: 'tsm sites import --site-id <id> --file <export.zip>',
    example: 'tsm sites import --site-id finance_prod --file finance_site_export.zip',
    purpose: 'Restores or migrates an entire site (workbooks, extracts, schedules, groups, permissions) into a cluster.',
    productionNote: 'Verify matching database drivers and user identity store (AD/SAML) exist on target cluster before import.',
    officialDocSlug: 'cli_sites_tsm.htm',
  },
  {
    id: 'prod-sites-export',
    category: 'import-export',
    title: 'Export Tableau Site Archive',
    syntax: 'tsm sites export --site-id <id> --file <export.zip>',
    example: 'tsm sites export --site-id finance_prod --file finance_site_export.zip',
    purpose: 'Packages a single tenant site for environment promotion or split-cluster migration.',
    productionNote: 'Ensure `files/site-export` directory has sufficient free disk space equal to 2x site extract size.',
    officialDocSlug: 'cli_sites_tsm.htm',
  },
  {
    id: 'prod-status-v',
    category: 'status',
    title: 'Check Per-Node Process Status',
    syntax: 'tsm status -v',
    example: 'tsm status -v',
    purpose: 'Lists every node and exact state (is running, is down, is in an error state, Active/Passive Repository).',
    productionNote: 'First command to run in every outage triage before touching or restarting services.',
    officialDocSlug: 'cli_status_tsm.htm',
  },
  {
    id: 'prod-start-stop',
    category: 'status',
    title: 'Graceful Cluster Start / Stop / Restart',
    syntax: 'tsm start | tsm stop | tsm restart',
    example: 'tsm restart',
    purpose: 'Orchestrates clean ordered startup and shutdown across ZooKeeper, PostgreSQL, File Store, and VizQL.',
    productionNote: 'Wait for running Backgrounder jobs or warn users before stopping during business hours.',
    officialDocSlug: 'cli_start_tsm.htm',
  },
  {
    id: 'prod-version',
    category: 'status',
    title: 'Verify Tableau Server & TSM Version',
    syntax: 'tsm version',
    example: 'tsm version',
    purpose: 'Confirms exact build number across TSM Controller and installed server packages.',
    productionNote: 'Check build parity before adding worker nodes or applying Blue/Green backup restores.',
    officialDocSlug: 'cli_version_tsm.htm',
  },
  {
    id: 'prod-register-init',
    category: 'status',
    title: 'Initialize & Register Fresh Production Node',
    syntax: 'tsm register --file <reg.json> && tsm initialize --start-server',
    example: 'tsm initialize --start-server',
    purpose: 'Completes installation bootstrap after `initialize-tsm` and starts core services.',
    productionNote: 'In HA setups, initialize Node 1 first, then bootstrap worker nodes using bootstrap.json.',
    officialDocSlug: 'cli_initialize_tsm.htm',
  },
  {
    id: 'prod-backup',
    category: 'maintenance',
    title: 'Create Scheduled Production .tsbak Backup',
    syntax: 'tsm maintenance backup -f <name> -d',
    example: 'tsm maintenance backup -f tableau_prod_backup -d',
    purpose: 'Creates a consistent hot backup of PostgreSQL metadata and File Store extracts.',
    productionNote: 'Automate nightly via cron/Task Scheduler and copy `.tsbak` + `tsm settings export` off-server.',
    officialDocSlug: 'cli_maintenance_tsm.htm',
  },
  {
    id: 'prod-restore',
    category: 'maintenance',
    title: 'Restore Production Backup (.tsbak)',
    syntax: 'tsm maintenance restore --file <backup.tsbak>',
    example: 'tsm maintenance restore --file tableau_prod_backup-2026-12-16.tsbak',
    purpose: 'Restores full PostgreSQL Repository and extract files from a `.tsbak` archive.',
    productionNote: 'Tableau Server must be stopped (`tsm stop`) before restoring; test quarterly in DR drills.',
    officialDocSlug: 'cli_maintenance_tsm.htm',
  },
  {
    id: 'prod-ziplogs',
    category: 'maintenance',
    title: 'Collect Cluster-Wide Diagnostic Logs',
    syntax: 'tsm maintenance ziplogs -a -d -f <archive.zip>',
    example: 'tsm maintenance ziplogs -a -f incident_logs.zip',
    purpose: 'Gathers logs across all nodes including PostgreSQL logs and crash dumps into `log-archives/`.',
    productionNote: 'Run BEFORE restarting failed processes whenever possible so volatile diagnostics are preserved.',
    officialDocSlug: 'logs_archive.htm',
  },
  {
    id: 'prod-send-logs',
    category: 'maintenance',
    title: 'Upload Diagnostics to Tableau Support',
    syntax: 'tsm maintenance send-logs -f <archive.zip> -c <case-id>',
    example: 'tsm maintenance send-logs -f incident_logs.zip -c 09481234',
    purpose: 'Streams generated ziplogs bundle directly to an active Tableau / Salesforce Support case.',
    productionNote: 'Requires outbound HTTPS connectivity from Node 1 (or upload manually from Support portal).',
    officialDocSlug: 'cli_maintenance_tsm.htm',
  },
  {
    id: 'prod-cleanup',
    category: 'maintenance',
    title: 'Purge Aged Logs, Temp Files & http_requests',
    syntax: 'tsm maintenance cleanup -a --log-files-retention <days>',
    example: 'tsm maintenance cleanup -a --log-files-retention 7',
    purpose: 'Safely reclaims disk space without corrupting PostgreSQL `pg_wal` or active extracts.',
    productionNote: 'Run weekly in production; never delete files directly inside `pgsql/data` or `pg_wal`.',
    officialDocSlug: 'cli_maintenance_tsm.htm',
  },
  {
    id: 'prod-reindex',
    category: 'maintenance',
    title: 'Rebuild Search & Browse Index (Solr)',
    syntax: 'tsm maintenance reindex-search',
    example: 'tsm maintenance reindex-search',
    purpose: 'Rebuilds Apache Solr index online from PostgreSQL when newly published content is missing in Explore.',
    productionNote: 'Non-disruptive online command; safe to run during production traffic.',
    officialDocSlug: 'cli_maintenance_tsm.htm',
  },
  {
    id: 'prod-config-set',
    category: 'configuration',
    title: 'Update & Apply Tuning Configuration Keys',
    syntax: 'tsm configuration set -k <key> -v <value> && tsm pending-changes apply',
    example: 'tsm configuration set -k gateway.timeout -v 1800',
    purpose: 'Configures proxy timeouts, query limits, Hyper memory ceiling, LB public host, and trusted proxy CIDRs.',
    productionNote: 'Keep `gateway.timeout` aligned with AWS ALB / Azure AppGW / NGINX idle timeouts.',
    officialDocSlug: 'cli_configuration_tsm.htm',
  },
  {
    id: 'prod-pending-changes',
    category: 'configuration',
    title: 'Inspect, Apply, or Discard Staged Changes',
    syntax: 'tsm pending-changes [list | apply | discard]',
    example: 'tsm pending-changes list',
    purpose: 'Audits queued config/topology mutations and commits them across all cluster nodes via CFS.',
    productionNote: 'Always run `list` before `apply` in production to confirm whether a server restart will trigger.',
    officialDocSlug: 'cli_pending-changes_tsm.htm',
  },
  {
    id: 'prod-list-nodes',
    category: 'topology',
    title: 'Inspect Cluster Nodes & Process Matrix',
    syntax: 'tsm topology list-nodes -v',
    example: 'tsm topology list-nodes -v',
    purpose: 'Shows node hostnames, process counts, and Coordination Service placement across the cluster.',
    productionNote: 'Verify odd Coordination Service node count (1, 3, or 5) after every node add/remove.',
    officialDocSlug: 'cli_topology_tsm.htm',
  },
  {
    id: 'prod-set-process',
    category: 'topology',
    title: 'Scale VizQL, Backgrounder, or Data Server',
    syntax: 'tsm topology set-process -n <node> -pr <process> -c <count>',
    example: 'tsm topology set-process -n node2 -pr vizqlserver -c 4',
    purpose: 'Scales stateful/stateless worker instances per node based on RAM and CPU cores.',
    productionNote: 'Isolate Backgrounder on dedicated extract nodes in production so refreshes never starve VizQL.',
    officialDocSlug: 'cli_topology_tsm.htm',
  },
  {
    id: 'prod-failover-repo',
    category: 'topology',
    title: 'Manual Repository HA Failover',
    syntax: 'tsm topology failover-repository --node <passive_node>',
    example: 'tsm topology failover-repository --node node2',
    purpose: 'Promotes the Passive PostgreSQL Repository to Active prior to patching or hardware maintenance.',
    productionNote: 'Requires a healthy 3-node Coordination Service ensemble and synchronized Passive Repository.',
    officialDocSlug: 'server_high_availability_overview.htm',
  },
  {
    id: 'prod-deploy-coord',
    category: 'topology',
    title: 'Deploy & Clean Up HA Coordination Ensemble',
    syntax: 'tsm topology deploy-coordination-service -n node1,node2,node3',
    example: 'tsm topology deploy-coordination-service -n node1,node2,node3',
    purpose: 'Establishes a fault-tolerant 3- or 5-node ZooKeeper quorum for HA clusters.',
    productionNote: 'After deploying and verifying health, run `tsm topology cleanup-coordination-service`.',
    officialDocSlug: 'server_process_coordination_service.htm',
  },
  {
    id: 'prod-external-storage',
    category: 'topology',
    title: 'Enable External Repository / External File Store',
    syntax: 'tsm topology external-filestore enable | tsm topology external-repository enable',
    example: 'tsm topology external-filestore enable --network-share /mnt/efs/tableau',
    purpose: 'Offloads Repository to managed PostgreSQL (RDS/Cloud SQL) and File Store to shared NAS/EFS (Advanced Management).',
    productionNote: 'Eliminates inter-node File Store sync overhead and enables near-instant snapshot backups.',
    officialDocSlug: 'server_external_filestore.htm',
  },
  {
    id: 'prod-ssl-enable',
    category: 'security-licensing',
    title: 'Configure & Verify External SSL / TLS',
    syntax: 'tsm security external-ssl enable --cert-file <crt> --key-file <key>',
    example: 'tsm security external-ssl list',
    purpose: 'Terminates TLS 1.2/1.3 at Tableau Gateway or verifies certificate chain replicated via CFS.',
    productionNote: 'In cloud LB setups with SSL offload at ALB, still enable internal/repository SSL for zero-trust transit.',
    officialDocSlug: 'cli_security_tsm.htm',
  },
  {
    id: 'prod-runas',
    category: 'security-licensing',
    title: 'Rotate Run-As Service Account Credentials',
    syntax: 'tsm security run-as-user set -u <domain\\account>',
    example: 'tsm security run-as-user set -u CORP\\svc_tableau',
    purpose: 'Updates the OS service logon password across all nodes to prevent Error 1069 logon failures.',
    productionNote: 'Coordinate credential rotation across TSM and any connected Resource Monitoring Tool (RMT) agents.',
    officialDocSlug: 'runas_user.htm',
  },
  {
    id: 'prod-licenses',
    category: 'security-licensing',
    title: 'Manage Product Keys & Server ATR Leases',
    syntax: 'tsm licenses [list | activate -k <key> | refresh]',
    example: 'tsm licenses list',
    purpose: 'Audits Creator/Explorer/Viewer/Core capacity and renews Server ATR cloud-friendly leases.',
    productionNote: 'Prefer Server ATR over legacy FlexNet on AWS, Azure, GCP, and VMware vMotion clusters.',
    officialDocSlug: 'cli_licenses_tsm.htm',
  },
  {
    id: 'prod-readonly-db',
    category: 'security-licensing',
    title: 'Enable PostgreSQL `readonly` Audit User',
    syntax: 'tsm data-access repository-access enable --repository-username readonly --repository-password <pwd>',
    example: 'tsm data-access repository-access enable --repository-username readonly',
    purpose: 'Opens read-only PostgreSQL access on port 8060 for custom Governance & Admin Views.',
    productionNote: 'Mandatory for enterprise telemetry workbooks inspecting `http_requests`, `_background_tasks`, and audit events.',
    officialDocSlug: 'perf_collect_server_data.htm',
  },
];

export const TSM_AUTOCOMPLETE_COMMANDS: string[] = [
  'tsm status -v',
  'tsm start',
  'tsm stop',
  'tsm restart',
  'tsm version',
  'tsm settings import -f prod_server_config.json --config-only',
  'tsm settings export -f tableau_settings_export.json',
  'tsm sites import --site-id finance_prod --file finance_site_export.zip',
  'tsm sites export --site-id finance_prod --file finance_site_export.zip',
  'tsm configuration get -k gateway.timeout',
  'tsm configuration set -k gateway.timeout -v 1800',
  'tsm configuration list-keys',
  'tsm pending-changes list',
  'tsm pending-changes apply',
  'tsm pending-changes discard',
  'tsm maintenance ziplogs -a -f incident_logs.zip',
  'tsm maintenance backup -f tableau_prod_backup -d',
  'tsm maintenance restore --file tableau_prod_backup-2026-12-16.tsbak',
  'tsm maintenance cleanup -a --log-files-retention 7',
  'tsm maintenance reindex-search',
  'tsm maintenance send-logs -f incident_logs.zip -c 09481234',
  'tsm topology list-nodes -v',
  'tsm topology set-process -n node2 -pr vizqlserver -c 4',
  'tsm topology failover-repository --node node2',
  'tsm topology deploy-coordination-service -n node1,node2,node3',
  'tsm topology cleanup-coordination-service',
  'tsm security external-ssl list',
  'tsm security run-as-user set -u CORP\\svc_tableau',
  'tsm licenses list',
  'tsm licenses refresh',
  'tsm data-access repository-access enable --repository-username readonly',
  'help',
  'clear',
];

export const CLUSTER_PRESETS: {
  id: ClusterPresetId;
  label: string;
  description: string;
}[] = [
  {
    id: 'healthy-ha',
    label: 'Healthy 3-Node HA Cluster',
    description: 'All services Active, 3-node ZooKeeper quorum, 68% free disk, Server ATR valid.',
  },
  {
    id: 'repo-disk-full',
    label: 'Outage: Disk Full / Repo Down',
    description: 'Disk free dropped to 2%, Repository halted (pg_wal), Elastic locked read-only.',
  },
  {
    id: 'pending-config',
    label: 'Staged Pending Changes',
    description: 'Cluster healthy with unapplied `gateway.timeout` change waiting in queue.',
  },
  {
    id: 'runas-expired',
    label: 'Outage: Run-As Password Expired',
    description: 'Multiple core processes Down after Active Directory Run-As account credential expiry.',
  },
];

export function createPresetClusterState(presetId: ClusterPresetId): SimulatedClusterState {
  const baseConfig: Record<string, string> = {
    'gateway.timeout': '1800',
    'vizqlserver.querylimit': '1800',
    'backgrounder.querylimit': '7200',
    'hyper.memory_limit': '80%',
    'vizqlserver.session.expiry.timeout': '30',
    'gateway.public.host': 'analytics.company.com',
    'gateway.trusted': '10.0.0.0/16',
  };

  if (presetId === 'repo-disk-full') {
    return {
      presetId,
      serverRunning: true,
      activeRepoNode: 'node1',
      coordQuorumHealthy: true,
      diskFreePct: 2,
      runAsValid: true,
      pendingChanges: {},
      appliedConfig: baseConfig,
      licenseMode: 'Server ATR',
      licenseValid: true,
      degradedServices: ['pgsql', 'vizportal', 'backgrounder', 'askdata'],
    };
  }

  if (presetId === 'pending-config') {
    return {
      presetId,
      serverRunning: true,
      activeRepoNode: 'node1',
      coordQuorumHealthy: true,
      diskFreePct: 68,
      runAsValid: true,
      pendingChanges: { 'gateway.timeout': '2400' },
      appliedConfig: baseConfig,
      licenseMode: 'Server ATR',
      licenseValid: true,
      degradedServices: [],
    };
  }

  if (presetId === 'runas-expired') {
    return {
      presetId,
      serverRunning: false,
      activeRepoNode: 'node1',
      coordQuorumHealthy: true,
      diskFreePct: 64,
      runAsValid: false,
      pendingChanges: {},
      appliedConfig: baseConfig,
      licenseMode: 'FlexNet',
      licenseValid: true,
      degradedServices: ['vizportal', 'vizqlserver', 'backgrounder', 'dataserver', 'pgsql'],
    };
  }

  return {
    presetId: 'healthy-ha',
    serverRunning: true,
    activeRepoNode: 'node1',
    coordQuorumHealthy: true,
    diskFreePct: 68,
    runAsValid: true,
    pendingChanges: {},
    appliedConfig: baseConfig,
    licenseMode: 'Server ATR',
    licenseValid: true,
    degradedServices: [],
  };
}

export function buildTsmCommand(
  template: TsmCommandTemplate,
  values: Record<string, string>,
): string {
  const parts: string[] = [template.baseCommand];
  for (const param of template.params) {
    const val = (values[param.key] ?? param.defaultValue).trim();
    if (!val) continue;
    if (param.flag) {
      const needsQuotes = val.includes(' ') && !val.startsWith('"');
      parts.push(`${param.flag} ${needsQuotes ? `"${val}"` : val}`);
    } else {
      parts.push(val);
    }
  }
  return parts.join(' ');
}

export function getTsmDocUrl(slug: string, os: OsType): string {
  const base =
    os === 'linux'
      ? 'https://help.tableau.com/current/server-linux/en-us'
      : 'https://help.tableau.com/current/server/en-us';
  return `${base}/${slug}`;
}

export interface TsmExecutionResult {
  nextState: SimulatedClusterState;
  outputLines: string[];
  severity: 'ok' | 'warn' | 'error';
  clearScreen?: boolean;
}

export function executeTsmCommand(
  rawCommand: string,
  state: SimulatedClusterState,
  os: OsType,
): TsmExecutionResult {
  const cmd = rawCommand.trim();
  const normalized = cmd.replace(/\s+/g, ' ');

  if (!normalized) {
    return { nextState: state, outputLines: [], severity: 'ok' };
  }

  if (normalized === 'clear' || normalized === 'cls') {
    return { nextState: state, outputLines: [], severity: 'ok', clearScreen: true };
  }

  if (normalized === 'help' || normalized === 'tsm help' || normalized === 'tsm --help') {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Tableau Services Manager (TSM) Interactive Simulator',
        'Lifecycle & Status:',
        '  tsm status [-v] | tsm start | tsm stop | tsm restart | tsm version',
        'Import & Export (Production Migrations):',
        '  tsm settings import -f <config.json> [--config-only|--topology-only]',
        '  tsm settings export -f <config.json>',
        '  tsm sites import --site-id <id> --file <site.zip>',
        '  tsm sites export --site-id <id> --file <site.zip>',
        'Configuration:',
        '  tsm configuration get -k <key> | set -k <key> -v <value> | list-keys',
        '  tsm pending-changes list | apply | discard',
        'Maintenance & Diagnostics:',
        '  tsm maintenance ziplogs [-f file.zip] [-a] [-d]',
        '  tsm maintenance send-logs -f <file.zip> -c <case-id>',
        '  tsm maintenance backup -f <name> [-d] | restore --file <backup.tsbak>',
        '  tsm maintenance cleanup [-a|-l|-t] [--log-files-retention N]',
        '  tsm maintenance reindex-search',
        'Topology & HA:',
        '  tsm topology list-nodes [-v] | set-process -n <node> -pr <proc> -c <N>',
        '  tsm topology failover-repository --node <node1|node2>',
        '  tsm topology deploy-coordination-service -n node1,node2,node3',
        'Security, Auth & Licensing:',
        '  tsm security external-ssl list | tsm security run-as-user set -u <user>',
        '  tsm data-access repository-access enable --repository-username readonly',
        '  tsm licenses list | refresh | activate -k <key>',
        '  clear',
      ],
    };
  }

  if (!normalized.startsWith('tsm')) {
    return {
      nextState: state,
      severity: 'error',
      outputLines: [
        `Unknown shell command: "${normalized}".`,
        'Type any `tsm ...` command or `help` to view all supported production commands.',
      ],
    };
  }

  if (normalized === 'tsm version') {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Tableau Services Manager command line version 20242.24.0819.1200.',
        'Tableau Server version 20242.24.0819.1200 (Production HA Build).',
      ],
    };
  }

  // tsm status [-v]
  if (normalized === 'tsm status' || normalized === 'tsm status -v') {
    const verbose = normalized.includes('-v');
    const hasDegraded = state.degradedServices.length > 0;
    const statusHeader = !state.serverRunning
      ? 'Status: STOPPED'
      : hasDegraded
        ? 'Status: DEGRADED'
        : 'Status: RUNNING';

    if (!verbose) {
      return {
        nextState: state,
        severity: hasDegraded || !state.serverRunning ? 'warn' : 'ok',
        outputLines: [
          statusHeader,
          hasDegraded
            ? `Tip: Run \`tsm status -v\` to inspect degraded services (${state.degradedServices.join(', ')}).`
            : 'All core Tableau Server services are running normally.',
        ],
      };
    }

    const svcLine = (svcName: string, id: string, node: string) => {
      if (!state.serverRunning && !['tabadmincontroller', 'coordination', 'licenseservice'].includes(id)) {
        return `        ${svcName.padEnd(42)} is stopped.`;
      }
      if (state.degradedServices.includes(id)) {
        const reason =
          state.diskFreePct < 5
            ? 'is in an error state (disk exhaustion).'
            : !state.runAsValid
              ? 'is down (logon failure / Run-As password).'
              : 'is unavailable.';
        return `        ${svcName.padEnd(42)} ${reason}`;
      }
      if (id === 'pgsql') {
        const role = node === state.activeRepoNode ? 'Active' : 'Passive';
        return `        ${`${svcName} (${role})`.padEnd(42)} is running.`;
      }
      return `        ${svcName.padEnd(42)} is running.`;
    };

    return {
      nextState: state,
      severity: hasDegraded || !state.serverRunning ? 'warn' : 'ok',
      outputLines: [
        statusHeader,
        `Disk free on data volume: ${state.diskFreePct}%`,
        'node1: Primary Initial Node (TSM Controller)',
        svcLine('Tableau Server Administration Controller', 'tabadmincontroller', 'node1'),
        svcLine('Tableau Server Coordination Service', 'coordination', 'node1'),
        svcLine('Tableau Server License Manager', 'licenseservice', 'node1'),
        svcLine('Tableau Server Gateway', 'gateway', 'node1'),
        svcLine('Tableau Server Application Server', 'vizportal', 'node1'),
        svcLine('Tableau Server Repository', 'pgsql', 'node1'),
        'node2: Application & HA Data Node',
        svcLine('Tableau Server VizQL Server', 'vizqlserver', 'node2'),
        svcLine('Tableau Server Data Server', 'dataserver', 'node2'),
        svcLine('Tableau Server Cache Server', 'cacheserver', 'node2'),
        svcLine('Tableau Server Repository', 'pgsql', 'node2'),
        'node3: Extract & Backgrounder Node',
        svcLine('Tableau Server Backgrounder', 'backgrounder', 'node3'),
        svcLine('Tableau Server Data Engine (Hyper)', 'hyper', 'node3'),
        svcLine('Tableau Server File Store', 'filestore', 'node3'),
      ],
    };
  }

  // tsm start / stop / restart
  if (normalized === 'tsm stop') {
    if (!state.serverRunning) {
      return {
        nextState: state,
        severity: 'warn',
        outputLines: ['Tableau Server is already stopped.'],
      };
    }
    return {
      nextState: { ...state, serverRunning: false },
      severity: 'ok',
      outputLines: [
        'Job id is 1042, timeout is 1200 seconds.',
        '10% - Waiting for running Backgrounder jobs to finish...',
        '55% - Stopping VizQL Server, Data Server, and Application Server...',
        '90% - Stopping Repository and File Store...',
        '100% - Tableau Server stopped cleanly.',
      ],
    };
  }

  if (normalized === 'tsm start' || normalized === 'tsm restart') {
    if (state.diskFreePct < 5) {
      return {
        nextState: { ...state, serverRunning: false },
        severity: 'error',
        outputLines: [
          'Job id is 1043, timeout is 1800 seconds.',
          `ERROR: Data volume free space is ${state.diskFreePct}% (critical threshold < 5%).`,
          'PostgreSQL Repository refused to start (`pg_wal` write protection).',
          'Next step: Run `tsm maintenance cleanup -a` to free disk space, then retry `tsm start`.',
        ],
      };
    }
    if (!state.runAsValid) {
      return {
        nextState: { ...state, serverRunning: false },
        severity: 'error',
        outputLines: [
          'Job id is 1044, timeout is 1800 seconds.',
          'ERROR: Service logon failure (Windows Error 1069 / Run-As credentials expired).',
          'Next step: Run `tsm security run-as-user set -u CORP\\svc_tableau` then `tsm pending-changes apply`.',
        ],
      };
    }
    return {
      nextState: { ...state, serverRunning: true, degradedServices: [] },
      severity: 'ok',
      outputLines: [
        'Job id is 1045, timeout is 1800 seconds.',
        '20% - Starting Coordination Service & License Manager...',
        '50% - Starting Repository (PostgreSQL) & File Store...',
        '80% - Starting VizPortal, VizQL Server, and Backgrounder...',
        '100% - Tableau Server is running.',
      ],
    };
  }

  // tsm settings import / export
  if (normalized.startsWith('tsm settings import')) {
    const fileMatch = normalized.match(/(?:-f|--file)\s+(\S+)/);
    const filename = fileMatch ? fileMatch[1] : 'prod_server_config.json';
    const importedPending = {
      ...state.pendingChanges,
      'gateway.timeout': '2400',
      'vizqlserver.querylimit': '1800',
      'backgrounder.querylimit': '7200',
    };
    return {
      nextState: { ...state, pendingChanges: importedPending },
      severity: 'ok',
      outputLines: [
        `Validating schema of settings bundle "${filename}"...`,
        '3 keys staged from JSON import (`gateway.timeout`, `vizqlserver.querylimit`, `backgrounder.querylimit`).',
        'Run `tsm pending-changes list` to verify, then `tsm pending-changes apply` to commit.',
      ],
    };
  }

  if (normalized.startsWith('tsm settings export')) {
    const fileMatch = normalized.match(/(?:-f|--file)\s+(\S+)/);
    const filename = fileMatch ? fileMatch[1] : 'tableau_settings_export.json';
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        `Exported ${Object.keys(state.appliedConfig).length} configuration keys and 3-node topology to "${filename}".`,
        'Keep this JSON alongside your `.tsbak` backup for disaster recovery.',
      ],
    };
  }

  // tsm sites import / export
  if (normalized.startsWith('tsm sites import')) {
    const siteMatch = normalized.match(/--site-id\s+(\S+)/);
    const fileMatch = normalized.match(/(?:--file|-f)\s+(\S+)/);
    const siteId = siteMatch ? siteMatch[1] : 'finance_prod';
    const filename = fileMatch ? fileMatch[1] : 'site_export.zip';
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        `Job id is 1081, timeout is 14400 seconds.`,
        `25% - Validating "${filename}" schema and site ID "${siteId}"...`,
        '60% - Importing PostgreSQL site metadata, groups, and workbook permissions...',
        '90% - Restoring .hyper extracts to File Store and reindexing Search & Browse...',
        `100% - Site "${siteId}" imported successfully.`,
      ],
    };
  }

  if (normalized.startsWith('tsm sites export')) {
    const siteMatch = normalized.match(/--site-id\s+(\S+)/);
    const fileMatch = normalized.match(/(?:--file|-f)\s+(\S+)/);
    const siteId = siteMatch ? siteMatch[1] : 'finance_prod';
    const filename = fileMatch ? fileMatch[1] : 'site_export.zip';
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        `Job id is 1082, timeout is 14400 seconds.`,
        `40% - Exporting site "${siteId}" content and embedded data source metadata...`,
        `100% - Site archive written to ${filename}.`,
      ],
    };
  }

  // tsm configuration list-keys / get / set
  if (normalized === 'tsm configuration list-keys') {
    const keys = Object.entries(state.appliedConfig).map(([k, v]) => `  ${k} = ${v}`);
    return {
      nextState: state,
      severity: 'ok',
      outputLines: ['Configured Tableau Server keys:', ...keys],
    };
  }

  const getMatch = normalized.match(/^tsm configuration get -k (\S+)$/);
  if (getMatch) {
    const key = getMatch[1];
    const pendingVal = state.pendingChanges[key];
    const activeVal = state.appliedConfig[key];
    if (activeVal === undefined && pendingVal === undefined) {
      return {
        nextState: state,
        severity: 'warn',
        outputLines: [
          `Key "${key}" is using Tableau Server factory default (not explicitly overridden).`,
        ],
      };
    }
    const lines = [`Active value for ${key}: ${activeVal ?? '(default)'}`];
    if (pendingVal !== undefined) {
      lines.push(`Pending staged value: ${pendingVal} (run \`tsm pending-changes apply\` to commit)`);
    }
    return { nextState: state, severity: 'ok', outputLines: lines };
  }

  const setMatch = normalized.match(/^tsm configuration set -k (\S+) -v (.+)$/);
  if (setMatch) {
    const key = setMatch[1];
    const val = setMatch[2].replace(/^"|"$/g, '');
    return {
      nextState: {
        ...state,
        pendingChanges: { ...state.pendingChanges, [key]: val },
      },
      severity: 'ok',
      outputLines: [
        `Staged configuration change: ${key} = ${val}`,
        'Note: Change is NOT live yet. Run `tsm pending-changes apply` to commit.',
      ],
    };
  }

  // tsm pending-changes
  if (normalized === 'tsm pending-changes list') {
    const entries = Object.entries(state.pendingChanges);
    if (entries.length === 0) {
      return {
        nextState: state,
        severity: 'ok',
        outputLines: ['No pending configuration or topology changes queued.'],
      };
    }
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Pending configuration changes:',
        ...entries.map(([k, v]) => `  ${k} -> ${v} (restart required)`),
        'Run `tsm pending-changes apply` to commit these changes.',
      ],
    };
  }

  if (normalized === 'tsm pending-changes discard') {
    return {
      nextState: { ...state, pendingChanges: {} },
      severity: 'ok',
      outputLines: ['All pending changes discarded. Active server configuration unchanged.'],
    };
  }

  if (normalized === 'tsm pending-changes apply') {
    const entries = Object.entries(state.pendingChanges);
    if (entries.length === 0) {
      return {
        nextState: state,
        severity: 'ok',
        outputLines: ['No pending changes to apply.'],
      };
    }
    const nextRunAs =
      state.pendingChanges['service.runas.username'] !== undefined ? true : state.runAsValid;
    return {
      nextState: {
        ...state,
        runAsValid: nextRunAs,
        appliedConfig: { ...state.appliedConfig, ...state.pendingChanges },
        pendingChanges: {},
      },
      severity: 'ok',
      outputLines: [
        'Starting pending-changes apply job (id 1051)...',
        '25% - Validating configuration keys and Client File Service sync...',
        '60% - Restarting affected Tableau Server services...',
        `100% - Applied ${entries.length} configuration change(s) across cluster.`,
      ],
    };
  }

  // tsm maintenance ziplogs / send-logs / backup / restore / cleanup / reindex
  if (normalized.startsWith('tsm maintenance ziplogs')) {
    const archivePath =
      os === 'linux'
        ? '/var/opt/tableau/tableau_server/data/tabsvc/files/log-archives/'
        : 'C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\files\\log-archives\\';
    const fileMatch = normalized.match(/-f (\S+)/);
    const filename = fileMatch ? fileMatch[1] : 'logs.zip';
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Job id is 1060, timeout is 3600 seconds.',
        '20% - Connecting to tabadminagent on node1, node2, node3...',
        '65% - Aggregating httpd, vizqlserver, vizportal, backgrounder, pgsql, and hyper logs...',
        `100% - Logs written to ${archivePath}${filename}`,
      ],
    };
  }

  if (normalized.startsWith('tsm maintenance send-logs')) {
    const caseMatch = normalized.match(/(?:-c|--case)\s+(\S+)/);
    const caseId = caseMatch ? caseMatch[1] : '09481234';
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        `Uploading log bundle to Tableau Technical Support Case #${caseId}...`,
        '100% - Diagnostic archive attached to support case successfully.',
      ],
    };
  }

  if (normalized.startsWith('tsm maintenance backup')) {
    if (state.diskFreePct < 10) {
      return {
        nextState: state,
        severity: 'error',
        outputLines: [
          `ERROR: Insufficient disk space (${state.diskFreePct}% free) to stage .tsbak archive.`,
          'Free space with `tsm maintenance cleanup -a` or configure External Repo + External File Store snapshots.',
        ],
      };
    }
    const fileMatch = normalized.match(/-f (\S+)/);
    const name = fileMatch ? fileMatch[1] : 'tableau_backup';
    const suffix = normalized.includes('-d') ? '-2026-12-16' : '';
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Job id is 1064, timeout is 86400 seconds.',
        '30% - Dumping PostgreSQL Repository metadata...',
        '75% - Archiving File Store .hyper extracts...',
        `100% - Backup written to ${name}${suffix}.tsbak`,
      ],
    };
  }

  if (normalized.startsWith('tsm maintenance restore')) {
    if (state.serverRunning) {
      return {
        nextState: state,
        severity: 'error',
        outputLines: [
          'ERROR: Tableau Server must be stopped before running `tsm maintenance restore`.',
          'Run `tsm stop` first, then retry the restore command.',
        ],
      };
    }
    const fileMatch = normalized.match(/(?:--file|-f)\s+(\S+)/);
    const file = fileMatch ? fileMatch[1] : 'tableau_prod_backup.tsbak';
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Job id is 1068, timeout is 86400 seconds.',
        `25% - Validating backup archive "${file}"...`,
        '60% - Restoring PostgreSQL Repository database and File Store extracts...',
        '100% - Restore completed. Run `tsm start` to bring Tableau Server online.',
      ],
    };
  }

  if (normalized.startsWith('tsm maintenance cleanup')) {
    const reclaimedPct = state.diskFreePct < 10 ? 34 : 8;
    const nextDisk = Math.min(88, state.diskFreePct + reclaimedPct);
    const nextDegraded =
      state.runAsValid && nextDisk >= 15 ? [] : state.degradedServices;
    return {
      nextState: {
        ...state,
        diskFreePct: nextDisk,
        degradedServices: nextDegraded,
      },
      severity: 'ok',
      outputLines: [
        'Cleaning aged log files, orphaned temp directories, and expired http_requests...',
        `Reclaimed ~${reclaimedPct}% volume space. Current free disk: ${nextDisk}%.`,
        nextDisk >= 15 && state.diskFreePct < 10
          ? 'Disk pressure resolved. Run `tsm start` if Repository was previously halted.'
          : 'Cleanup completed cleanly.',
      ],
    };
  }

  if (normalized === 'tsm maintenance reindex-search') {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Job id is 1072, timeout is 3600 seconds.',
        'Rebuilding Apache Solr Search & Browse index online from PostgreSQL Repository...',
        '100% - Search index rebuilt. Newly published workbooks are now discoverable in Explore.',
      ],
    };
  }

  // tsm topology
  if (normalized.startsWith('tsm topology list-nodes')) {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'node1: prod-tab-01 (Initial Node) — TSM Controller, License Mgr, Coordination #1, CFS #1, Gateway, VizPortal',
        `node2: prod-tab-02 — VizQL (${state.appliedConfig['topology.node2.vizqlserver'] ?? '4'}), Data Server (2), Cache Server, Search & Browse, Coordination #2, Repository (${state.activeRepoNode === 'node2' ? 'Active' : 'Passive'})`,
        'node3: prod-tab-03 — Backgrounder (4), Data Engine (Hyper), File Store, Coordination #3, Cluster Controller',
      ],
    };
  }

  if (normalized.startsWith('tsm topology set-process')) {
    const nodeMatch = normalized.match(/(?:-n|--node)\s+(\S+)/);
    const procMatch = normalized.match(/(?:-pr|--process)\s+(\S+)/);
    const countMatch = normalized.match(/(?:-c|--count)\s+(\d+)/);
    const node = nodeMatch?.[1] ?? 'node2';
    const proc = procMatch?.[1] ?? 'vizqlserver';
    const count = countMatch?.[1] ?? '4';
    const key = `topology.${node}.${proc}`;
    return {
      nextState: {
        ...state,
        pendingChanges: { ...state.pendingChanges, [key]: count },
      },
      severity: 'ok',
      outputLines: [
        `Staged topology change: ${proc} count on ${node} set to ${count}.`,
        'Run `tsm pending-changes apply` to rebalance cluster processes.',
      ],
    };
  }

  if (normalized.startsWith('tsm topology failover-repository')) {
    const targetMatch = normalized.match(/--node (node1|node2)/);
    const targetNode = (targetMatch?.[1] as 'node1' | 'node2') ?? (state.activeRepoNode === 'node1' ? 'node2' : 'node1');
    if (targetNode === state.activeRepoNode) {
      return {
        nextState: state,
        severity: 'warn',
        outputLines: [`Repository on ${targetNode} is already Active.`],
      };
    }
    return {
      nextState: { ...state, activeRepoNode: targetNode },
      severity: 'ok',
      outputLines: [
        `Promoting Passive PostgreSQL Repository on ${targetNode} to Active...`,
        'Fencing previous Active Repository and updating ZooKeeper service registry...',
        `Active Repository is now ${targetNode}. Run \`tsm pending-changes apply\` if prompted.`,
      ],
    };
  }

  if (normalized.startsWith('tsm topology deploy-coordination-service')) {
    return {
      nextState: { ...state, coordQuorumHealthy: true },
      severity: 'ok',
      outputLines: [
        'Deploying odd-number Coordination Service (ZooKeeper) ensemble...',
        'Quorum verified ((3/2)+1 = 2 nodes required for consensus).',
        'Run `tsm topology cleanup-coordination-service` once the new ensemble is active.',
      ],
    };
  }

  if (normalized === 'tsm topology cleanup-coordination-service') {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: ['Retired legacy ZooKeeper ensemble cleanly; active 3-node quorum intact.'],
    };
  }

  // tsm security / data-access / licenses
  if (normalized.startsWith('tsm security run-as-user set')) {
    const userMatch = normalized.match(/(?:-u|--username)\s+(\S+)/);
    const account = userMatch ? userMatch[1] : 'CORP\\svc_tableau';
    return {
      nextState: {
        ...state,
        pendingChanges: { ...state.pendingChanges, 'service.runas.username': account },
      },
      severity: 'ok',
      outputLines: [
        `Staged updated Run-As Service Account credentials for "${account}".`,
        'Run `tsm pending-changes apply`, then `tsm start` to restore services.',
      ],
    };
  }

  if (normalized.startsWith('tsm data-access repository-access enable')) {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'Enabled PostgreSQL `readonly` user on port 8060.',
        'Restarting Repository to open read-only telemetry connections for Admin Views.',
      ],
    };
  }

  if (normalized === 'tsm licenses list') {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        `Activation Mode: ${state.licenseMode}`,
        'KEY: TS-COR-XXXX-XXXX-XXXX  Type: Creator/Explorer/Viewer  Expires: 2027-12-31  Status: VALID',
        'KEY: TS-ADV-XXXX-XXXX-XXXX  Type: Tableau Advanced Management  Expires: 2027-12-31  Status: VALID',
      ],
    };
  }

  if (normalized === 'tsm licenses refresh') {
    return {
      nextState: { ...state, licenseValid: true },
      severity: 'ok',
      outputLines: [
        'Contacting atr.licensing.tableau.com over HTTPS (443)...',
        'Server ATR license lease refreshed successfully.',
      ],
    };
  }

  if (normalized === 'tsm security external-ssl list') {
    return {
      nextState: state,
      severity: 'ok',
      outputLines: [
        'External SSL: Enabled (TLS 1.2 / 1.3)',
        `Public Host: ${state.appliedConfig['gateway.public.host'] ?? 'analytics.company.com'}`,
        'Certificate Chain: Valid (managed in Client File Service)',
      ],
    };
  }

  return {
    nextState: state,
    severity: 'warn',
    outputLines: [
      `Command "${normalized}" parsed, but is outside this simulator’s live execution subset.`,
      'Type `help` or browse the Production TSM Command Library below for syntax and examples.',
    ],
  };
}
