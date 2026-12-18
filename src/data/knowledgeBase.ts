import { KnowledgeBaseArticle, OsType } from '../types/tableau';

const WIN_BASE = 'https://help.tableau.com/current/server/en-us';
const LINUX_BASE = 'https://help.tableau.com/current/server-linux/en-us';

export const KNOWLEDGE_BASE_ARTICLES: KnowledgeBaseArticle[] = [
  {
    id: 'kb-runas-down',
    title: 'Multiple Processes Show "Down" or "Unavailable" After Run-As Password Expiry',
    category: 'Service Outage',
    source: 'Salesforce / Tableau Knowledge Base',
    symptom:
      'TSM status reports multiple core services (VizPortal, Backgrounder, Repository) in Down or Error state; Windows Event Viewer logs Error 1069 ("The service did not start due to a logon failure").',
    rootCause:
      'The Active Directory or local password for the Tableau Server Run-As Service Account expired or changed without being updated inside TSM, or an auxiliary tool (e.g., Resource Monitoring Tool) locked out the account.',
    resolutionSteps: [
      'Confirm the Run-As account is unlocked and credentials are valid in Active Directory / OS.',
      'Stop Tableau Server cleanly with `tsm stop`.',
      'Update the Run-As account password in TSM Web UI (Security > Run As User) or via TSM CLI.',
      'Update the same credentials in any connected Resource Monitoring Tool (RMT) agents to prevent repeat lockouts.',
      'Run `tsm start` and verify all services return to Active via `tsm status -v`.',
    ],
    affectedProcessIds: ['vizportal', 'backgrounder', 'pgsql', 'tabadmincontroller'],
    keywords: ['1069', 'logon failure', 'Run As', 'Down', 'Unavailable'],
    windowsUrl: `${WIN_BASE}/troubleshoot_server_processes.htm`,
    linuxUrl: `${LINUX_BASE}/troubleshoot_server_processes.htm`,
  },
  {
    id: 'kb-self-correction',
    title: 'Tableau Server Self-Correction Window (15–30 Minute Auto-Recovery)',
    category: 'Service Outage',
    source: 'Tableau Server Help',
    symptom:
      'One or more worker processes show Error or Restarting in `tsm status -v` right after a heavy spike or node reboot.',
    rootCause:
      'Tableau Server’s Cluster Controller and Service Manager are designed to be self-correcting and automatically attempt recovery cycles that take 15–30 minutes.',
    resolutionSteps: [
      'Run `tsm status -v` to confirm which exact node and process instance is affected.',
      'Wait 15–30 minutes before executing forced restarts if recovery is actively progressing.',
      'If a process remains Down past 30 minutes, check disk space, Run-As password validity, and folder permissions.',
      'Collect logs using `tsm maintenance ziplogs` before restarting Tableau Server.',
    ],
    affectedProcessIds: ['clustercontroller', 'vizqlserver', 'backgrounder', 'tabadmincontroller'],
    keywords: ['self-correcting', 'Restarting', 'tsm status -v', 'Down'],
    windowsUrl: `${WIN_BASE}/troubleshoot_server_processes.htm`,
    linuxUrl: `${LINUX_BASE}/troubleshoot_server_processes.htm`,
  },
  {
    id: 'kb-session-ended',
    title: '"Session Ended by Server. An Unexpected Error Occurred" During View Render',
    category: 'Service Outage',
    source: 'Salesforce / Tableau Knowledge Base',
    symptom:
      'Users opening or filtering complex dashboards receive "Session ended by server" while portal navigation still loads.',
    rootCause:
      'Either the internal Watchdog terminated a VizQL/Hyper query due to RAM/CPU exhaustion, or the Run-As account lacks integrated authentication permissions to a live SQL Server/Oracle source.',
    resolutionSteps: [
      'Capture the timestamp and test a lightweight workbook to determine if the issue is workbook-specific or server-wide.',
      'Inspect `vizqlserver/nativeapi_vizqlserver*.txt` and `hyper/hyperd.log` for memory limits or Watchdog kills.',
      'Check `vizqlserver/tabprotosrv*.txt` for database permission denials if using Windows/Kerberos pass-through.',
      'Reduce mark density / wide crosstabs, or scale RAM and VizQL instances across nodes.',
    ],
    affectedProcessIds: ['vizqlserver', 'hyper', 'dataserver'],
    keywords: ['Session ended by server', 'Out of memory', 'Watchdog', 'HyperException'],
    windowsUrl: `${WIN_BASE}/server_process_vizql-server.htm`,
    linuxUrl: `${LINUX_BASE}/server_process_vizql-server.htm`,
  },
  {
    id: 'kb-ziplogs-errors',
    title: 'Resolving `tsm maintenance ziplogs` "Nothing to do!" or Missing Node Errors',
    category: 'TSM & Diagnostics',
    source: 'Salesforce / Tableau Knowledge Base',
    symptom:
      '`tsm maintenance ziplogs` fails with "zip error: Nothing to do!", produces an empty archive, or throws RuntimeException omitting worker nodes.',
    rootCause:
      'Insufficient OS privileges (non-elevated CMD/shell), invalid/future date parameters, or blocked inter-node firewall / hosts resolution preventing Node 1 from pulling worker logs.',
    resolutionSteps: [
      'Run Command Prompt as Administrator (Windows) or execute with `sudo` / `tsm` admin group (Linux).',
      'Verify date filter flags (`--fromdate`) do not reference a future date.',
      'In multi-node clusters, confirm `hosts` resolution and ports 8000–9000 are open between Node 1 and all workers.',
      'Ensure sufficient free disk space exists in `data/tabsvc/files/log-archives/` before running ziplogs.',
    ],
    affectedProcessIds: ['tabadmincontroller', 'clustercontroller'],
    keywords: ['Nothing to do!', 'ziplogs', 'RuntimeException', 'Unable to communicate with node'],
    windowsUrl: `${WIN_BASE}/logs_archive.htm`,
    linuxUrl: `${LINUX_BASE}/logs_archive.htm`,
  },
  {
    id: 'kb-pgwal-disk-full',
    title: 'Repository Crashed & Services Halted: `pg_wal` Disk Space Exhaustion',
    category: 'Extracts & Storage',
    source: 'Tableau Server Help',
    symptom:
      'PostgreSQL Repository refuses to start or crashes mid-operation with `PANIC: could not write to file "pg_wal/..."`, cascading errors to VizPortal and Backgrounder.',
    rootCause:
      'Tableau data drive reached 100% capacity from unpurged logs, orphaned `.tsbak` / `.zip` files, Hyper temp spills, or `http_requests` table growth.',
    resolutionSteps: [
      'CRITICAL: Never manually delete files inside `pg_wal` or `pgsql/data`—doing so corrupts the database.',
      'Free space safely by removing old backups/ziplogs outside `tabsvc`, then run `tsm maintenance cleanup -a`.',
      'If Elastic Server also locked read-only, ensure disk utilization drops below 85% before restarting.',
      'Schedule weekly automated `tsm maintenance cleanup` jobs and disk alerts at 75% usage.',
    ],
    affectedProcessIds: ['pgsql', 'askdata', 'filestore', 'backgrounder'],
    keywords: ['pg_wal', 'No space left on device', 'flood stage disk watermark', 'PANIC'],
    windowsUrl: `${WIN_BASE}/cli_maintenance_tsm.htm`,
    linuxUrl: `${LINUX_BASE}/cli_maintenance_tsm.htm`,
  },
  {
    id: 'kb-filestore-sync',
    title: 'File Store Stuck in "Synchronizing" or "Extract Not Found" on Worker Nodes',
    category: 'Extracts & Storage',
    source: 'Tableau Server Help',
    symptom:
      'Multi-node cluster shows File Store in Synchronizing/Degraded state for hours, or users hit intermittent extract errors depending on which node serves the view.',
    rootCause:
      'Inter-node replication choked by large extract volumes, low disk space, saturated 1GbE NICs, or endpoint antivirus locking newly generated `.hyper` files.',
    resolutionSteps: [
      'Compare `filestore/filestore_node*.log` on both source and destination nodes for copy/checksum errors.',
      'Exclude `data/tabsvc/` completely from real-time antivirus/EDR scanning across all nodes.',
      'Check free disk space and network bandwidth between File Store nodes.',
      'For large multi-node clusters, consider External File Store (EFS/NetApp/Filestore/SAN) with Advanced Management to eliminate replication.',
    ],
    affectedProcessIds: ['filestore', 'hyper', 'backgrounder'],
    keywords: ['Synchronizing', 'Failed to copy extract', 'Stale file handle', 'Sharing violation'],
    windowsUrl: `${WIN_BASE}/server_process_file-store.htm`,
    linuxUrl: `${LINUX_BASE}/server_process_file-store.htm`,
  },
  {
    id: 'kb-zookeeper-quorum',
    title: 'Coordination Service Quorum Loss & Unexpected Repository Failover Storms',
    category: 'Licensing & HA',
    source: 'Tableau Server Help',
    symptom:
      'TSM commands freeze, Cluster Controller initiates unexpected Repository failovers, and `appzookeeper` logs show `LOOKING` or slow `fsync` warnings.',
    rootCause:
      'Either majority quorum was lost (e.g., 2 of 3 nodes down, or an even-numbered 2-node ensemble was deployed), or VMware snapshots / slow storage paused VM I/O longer than ZooKeeper heartbeat timeouts.',
    resolutionSteps: [
      'Confirm an ODD number of Coordination nodes (1, 3, or 5) via `tsm topology list-nodes -v`.',
      'Bring offline Coordination nodes back online first to restore majority quorum before modifying the ensemble.',
      'Disable live quiesced VMware VM snapshots on Tableau Server VMs and enforce DRS host anti-affinity.',
      'Move Tableau data volumes to SSD/NVMe storage with <10ms fsync latency.',
    ],
    affectedProcessIds: ['coordination', 'clustercontroller', 'pgsql', 'clientfileservice'],
    keywords: ['LOOKING', 'fsync-ing the write ahead log', 'Initiating failover', 'Heartbeat lost'],
    windowsUrl: `${WIN_BASE}/server_high_availability_overview.htm`,
    linuxUrl: `${LINUX_BASE}/server_high_availability_overview.htm`,
  },
  {
    id: 'kb-saml-ntp-skew',
    title: 'SAML / OIDC Sign-In Fails After Cluster Node Drift or Load Balancer Timeout',
    category: 'Authentication & SSO',
    source: 'Tableau Server Help',
    symptom:
      'Users see "Unable to Sign In" after IdP redirect, or AWS/GCP Load Balancers return HTTP 502/504 errors.',
    rootCause:
      'Clock skew (>60s) between Tableau nodes and the Identity Provider invalidates SAML assertions, or cloud Load Balancer idle timeouts (60s AWS ALB / 30s GCP LB) cut off requests before Tableau finishes.',
    resolutionSteps: [
      'Inspect `vizportal/vizportal_node*.log` for `SAMLResponse validation failed` or timestamp skew errors.',
      'Verify NTP (chrony/w32time) is synchronized across all Tableau nodes (and disable VMware Tools periodic time sync).',
      'Confirm `gateway.public.host` and `gateway.trusted` match your Load Balancer hostnames and CIDRs.',
      'Raise external Load Balancer idle/backend timeout to match Tableau `gateway.timeout` (e.g., 600–1800s).',
    ],
    affectedProcessIds: ['vizportal', 'gateway', 'cacheserver'],
    keywords: ['SAMLResponse validation failed', '504 Gateway Timeout', '502 Bad Gateway', 'GSSException'],
    windowsUrl: `${WIN_BASE}/saml.htm`,
    linuxUrl: `${LINUX_BASE}/saml.htm`,
  },
  {
    id: 'kb-flexnet-atr',
    title: 'License Manager Error After Cloud VM Resize or vMotion (FlexNet vs. Server ATR)',
    category: 'Licensing & HA',
    source: 'Tableau Server Help',
    symptom:
      'After resizing an AWS EC2/Azure/GCE VM or performing vMotion, License Manager enters Error with "Trusted Storage" invalidation and licensed services refuse to start.',
    rootCause:
      'Legacy FlexNet licensing binds to virtual hardware UUIDs and MAC addresses, which change on cloud instance resizes or hypervisor migrations.',
    resolutionSteps: [
      'Verify current license state using `tsm licenses list`.',
      'For cloud and virtualized deployments, enable Server ATR (Authorization-to-Run) licensing so hardware changes never break activation.',
      'Ensure outbound HTTPS (443) to `atr.licensing.tableau.com` is permitted through corporate firewalls/NAT Gateways.',
      'Verify ports 27000–27009 remain open between Node 1 and worker nodes if using FlexNet.',
    ],
    affectedProcessIds: ['licenseservice', 'vizqlserver', 'backgrounder', 'dataserver'],
    keywords: ['Trusted Storage', 'ATR lease expired', 'No valid license found', '27000'],
    windowsUrl: `${WIN_BASE}/server_atr.htm`,
    linuxUrl: `${LINUX_BASE}/server_atr.htm`,
  },
  {
    id: 'kb-search-reindex',
    title: 'Newly Published Workbooks Missing from Explore or Search Results',
    category: 'TSM & Diagnostics',
    source: 'Tableau Server Help',
    symptom:
      'Direct workbook URLs open normally, but users cannot find recently published content in Explore folders or the search bar.',
    rootCause:
      'Search & Browse (Apache Solr) index fell out of sync or suffered a `CorruptIndexException` / stale `write.lock` after an ungraceful shutdown.',
    resolutionSteps: [
      'Inspect `searchserver/searchserver_node*.log` for `CorruptIndexException` or `LockObtainFailedException`.',
      'Run `tsm maintenance reindex-search` online to rebuild the Solr index directly from PostgreSQL metadata.',
      'If index corruption persists, reset the search index safely via TSM maintenance and verify heap memory (`searchserver.vmopts`).',
    ],
    affectedProcessIds: ['searchserver', 'vizportal'],
    keywords: ['CorruptIndexException', 'LockObtainFailedException', 'reindex-search'],
    windowsUrl: `${WIN_BASE}/server_process_search-and-browse.htm`,
    linuxUrl: `${LINUX_BASE}/server_process_search-and-browse.htm`,
  },
];

export function getKbUrl(article: KnowledgeBaseArticle, os: OsType): string {
  return os === 'linux' ? article.linuxUrl : article.windowsUrl;
}

export function getKbArticlesForProcess(processId: string): KnowledgeBaseArticle[] {
  return KNOWLEDGE_BASE_ARTICLES.filter((a) => a.affectedProcessIds.includes(processId));
}
