import { ProcessTier, TableauProcess } from '../types/tableau';

export const TIER_METADATA: Record<
  ProcessTier,
  { label: string; shortLabel: string; description: string; order: number }
> = {
  'web-gateway': {
    label: 'Web & Entry Tier',
    shortLabel: 'Entry Tier',
    description: 'Routes external HTTP/HTTPS requests and distributes shared SSL and auth artifacts across nodes.',
    order: 1,
  },
  application: {
    label: 'Application & Viz Tier',
    shortLabel: 'App & Viz',
    description: 'Handles user sign-in, portal UI, dashboard rendering, scheduled extract jobs, and content search.',
    order: 2,
  },
  'data-query': {
    label: 'Data & Query Tier',
    shortLabel: 'Data & Query',
    description: 'Executes Hyper extract queries, brokers published data sources, caches results, and runs Prep flows.',
    order: 3,
  },
  'storage-state': {
    label: 'Storage & Messaging Tier',
    shortLabel: 'Storage',
    description: 'Persists Tableau Server metadata (PostgreSQL), stores .hyper extract files, and routes internal events.',
    order: 4,
  },
  'control-plane': {
    label: 'TSM Control Plane',
    shortLabel: 'Control Plane',
    description: 'Manages cluster configuration, ZooKeeper consensus, failover orchestration, and product licensing.',
    order: 5,
  },
};

export const TABLEAU_PROCESSES: TableauProcess[] = [
  {
    id: 'gateway',
    name: 'Gateway (Apache HTTPD)',
    serviceName: 'gateway',
    shortName: 'Gateway',
    tier: 'web-gateway',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '80 (HTTP), 443 (HTTPS)',
    multiNodeRole: 'all-nodes',
    haBehavior: 'Runs one instance per gateway node behind an external Load Balancer (ALB/NLB/F5). Loss of one gateway is transparent if LB health checks remove it.',
    simpleSummary:
      'The front door of Tableau Server. Every browser, Tableau Desktop, REST API, and tabcmd request hits the Gateway first, which terminates TLS/SSL and forwards work to VizPortal or VizQL.',
    architectureRole:
      'Reverse proxy and static content server built on Apache HTTP Server. Balances traffic across internal Application Server and VizQL processes.',
    keyResponsibilities: [
      'Terminates external HTTPS/SSL connections (unless offloaded at an external load balancer).',
      'Routes web UI requests to VizPortal and dashboard view requests to VizQL Server.',
      'Serves static assets (JS, CSS, images) directly to reduce load on Java application processes.',
      'Enforces proxy timeouts, request header forwarding (X-Forwarded-For/Proto), and SAML/OIDC callback routing.',
    ],
    dependsOn: ['vizportal', 'vizqlserver', 'clientfileservice', 'coordination'],
    failureModes: {
      error: {
        symptom: 'tsm status -v shows Gateway in Error state; users see intermittent HTTP 502/503 errors or TLS handshake failures.',
        userImpact: 'Intermittent page failures, broken SAML redirects, or inability to reach the web login screen on the affected node.',
        likelyCauses: [
          'Corrupted or expired SSL certificate / private key mismatch.',
          'Port 80 or 443 conflict with another OS service (IIS, nginx, httpd).',
          'Misconfigured httpd.conf template or invalid gateway.public.host setting.',
        ],
        immediateAction: 'Check port 80/443 bindings and validate SSL certificate chain in gateway startup logs.',
      },
      unavailable: {
        symptom: 'Gateway is starting or waiting on upstream internal workers; browsers hang or return 503 Service Unavailable.',
        userImpact: 'Users cannot load Tableau Server UI or open dashboards until internal routing stabilizes.',
        likelyCauses: [
          'VizPortal or VizQL Server instances are down or restarting.',
          'External Load Balancer health check failing due to slow response or wrong probe path.',
          'Client File Service has not synced SSL certificates to the node.',
        ],
        immediateAction: 'Verify VizPortal and VizQL status first; inspect gateway error.log for proxy_http upstream refusal.',
      },
      down: {
        symptom: 'Gateway service is stopped; browsers immediately receive ERR_CONNECTION_REFUSED or LB 504 timeout.',
        userImpact: 'Complete loss of web, REST API, and Desktop access on a single-node server (or degraded capacity on multi-node).',
        likelyCauses: [
          'Process crashed or manually stopped via TSM.',
          'Disk full on Tableau data drive preventing Apache PID or log writes.',
          'OS firewall or SELinux blocking Apache binary execution or port bind.',
        ],
        immediateAction: 'Check disk space, verify port 80/443 availability, and inspect httpd startup failure in gateway/startup.log.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/httpd/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\httpd\\'],
      primaryFiles: ['error.log', 'access.*.log', 'startup.log'],
      notes: 'Match timestamps in access.log with HTTP 502/503/504 codes to trace which backend worker port timed out.',
    },
    keywords: [
      { term: 'AH00072: make_sock: could not bind to address', meaning: 'Another process (e.g., IIS, nginx, Apache) already holds port 80 or 443.', severity: 'critical' },
      { term: 'proxy: HTTP: disabled connection for', meaning: 'Gateway marked a backend VizPortal or VizQL worker unhealthy after failed probes.', severity: 'critical' },
      { term: 'SSL Library Error', meaning: 'Mismatched certificate/key pair, expired cert, or unsupported cipher suite.', severity: 'critical' },
      { term: '502 Bad Gateway', meaning: 'Backend worker crashed mid-request or reset the TCP socket.', severity: 'warning' },
      { term: '504 Gateway Timeout', meaning: 'Query or viz render exceeded gateway.timeout limit.', severity: 'warning' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'Verify Gateway status across all nodes' },
      { cmd: 'tsm configuration get -k gateway.public.host', description: 'Inspect configured external hostname' },
      { cmd: 'tsm security external-ssl list', description: 'Check SSL certificate and key binding' },
      { cmd: 'tsm configuration get -k gateway.timeout', description: 'Check HTTP proxy timeout threshold (seconds)' },
    ],
    triageSteps: [
      { id: 'gw-1', step: 'Check port 80/443 conflicts', detail: 'Run ss -tulpn (Linux) or netstat -ano (Windows) to confirm no external web server holds 80/443.' },
      { id: 'gw-2', step: 'Inspect httpd/error.log & startup.log', detail: 'Look for SSL Library Error, bind failures, or upstream proxy connection refusals.' },
      { id: 'gw-3', step: 'Verify backend VizPortal & VizQL health', detail: 'Gateway 502/503 errors frequently originate from crashed VizPortal or VizQL workers.' },
      { id: 'gw-4', step: 'Validate LB headers & SSL chain', detail: 'Confirm X-Forwarded-Proto and gateway.trusted headers match external load balancer IPs.' },
    ],
  },
  {
    id: 'clientfileservice',
    name: 'Client File Service (CFS)',
    serviceName: 'clientfileservice',
    shortName: 'CFS',
    tier: 'web-gateway',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: 'Dynamic (8000-9000 range)',
    multiNodeRole: 'node1-control',
    haBehavior: 'Deploy on the same nodes as the Coordination Service ensemble (1, 3, or 5 nodes) for automatic high availability.',
    simpleSummary:
      'Securely stores and synchronizes shared configuration files—like SSL certificates, SAML metadata, Kerberos keytabs, and custom logos—across all nodes in a cluster.',
    architectureRole:
      'Internal artifact distribution service ensuring every node has identical security and identity files without manual file copying.',
    keyResponsibilities: [
      'Stores external SSL certificates, SAML IdP metadata, and JDBC/ODBC customization assets.',
      'Replicates shared security artifacts reliably across multi-node clusters.',
      'Serves configuration files to Gateway, VizPortal, and TSM Administration Controller.',
    ],
    dependsOn: ['coordination'],
    failureModes: {
      error: {
        symptom: 'CFS shows Error in tsm status -v; pending TSM security or SSL changes fail to apply.',
        userImpact: 'SSL certificate renewals, SAML updates, or node topology changes cannot complete.',
        likelyCauses: [
          'Coordination Service ensemble lost quorum or rejected CFS write locks.',
          'Corrupted local CFS data store or file permissions issue on tableau run-as account.',
          'Disk space exhaustion on initial or coordination nodes.',
        ],
        immediateAction: 'Check Coordination Service health first, then inspect clientfileservice logs for ZooKeeper timeout or permission errors.',
      },
      unavailable: {
        symptom: 'CFS cannot sync artifacts to worker nodes; TSM apply-changes hangs at distributing files.',
        userImpact: 'New nodes fail to start Gateway/VizPortal due to missing certs; existing running sessions usually continue.',
        likelyCauses: [
          'Firewall blocking dynamic internal ports between nodes.',
          'CFS instance count out of sync with Coordination Service ensemble.',
        ],
        immediateAction: 'Confirm inter-node ports (8000-9000 range) are open and CFS is co-located with Coordination nodes.',
      },
      down: {
        symptom: 'CFS stopped on all nodes; TSM configuration deployments and restarts fail.',
        userImpact: 'Cluster administration and security updates are blocked; Gateway restarts may fail to locate TLS certs.',
        likelyCauses: [
          'ZooKeeper outage or corrupted CFS directory.',
          'Node hosting sole CFS instance went offline.',
        ],
        immediateAction: 'Restore Coordination Service quorum and restart CFS via TSM or inspect clientfileservice_node*.log.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/clientfileservice/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\clientfileservice\\'],
      primaryFiles: ['clientfileservice_node*.log', 'control_clientfileservice_node*.log'],
      notes: 'Always cross-reference CFS errors with tabadmincontroller and coordination logs during failed tsm pending-changes apply.',
    },
    keywords: [
      { term: 'KeeperErrorCode = ConnectionLoss', meaning: 'CFS lost connection to Apache ZooKeeper (Coordination Service).', severity: 'critical' },
      { term: 'Failed to replicate file', meaning: 'Inter-node network block or disk permission denial prevented artifact sync.', severity: 'critical' },
      { term: 'AccessDeniedException', meaning: 'Tableau Run-As / tableau OS user lacks read/write access to data/tabsvc/clientfileservice.', severity: 'warning' },
    ],
    tsmCommands: [
      { cmd: 'tsm topology list-nodes -v', description: 'Verify CFS is placed on Coordination Service nodes' },
      { cmd: 'tsm status -v', description: 'Check Client File Service status across nodes' },
    ],
    triageSteps: [
      { id: 'cfs-1', step: 'Verify Coordination Service quorum', detail: 'CFS relies directly on ZooKeeper; confirm Coordination Service is green on majority of nodes.' },
      { id: 'cfs-2', step: 'Check disk space and permissions', detail: 'Ensure the tableau service account owns the clientfileservice data directory with free space.' },
      { id: 'cfs-3', step: 'Inspect inter-node firewall rules', detail: 'Verify dynamic ports (8000-9000) are unrestricted between cluster nodes.' },
    ],
  },
  {
    id: 'vizportal',
    name: 'Application Server (VizPortal)',
    serviceName: 'vizportal',
    shortName: 'VizPortal',
    tier: 'application',
    multiInstance: true,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node2-app',
    haBehavior: 'Stateless web application tier; run at least 2 instances across separate nodes in HA clusters so logins and REST API calls never drop.',
    simpleSummary:
      'Runs the Tableau Server web interface, authentication (Local, AD, SAML, OIDC), user permissions, content browsing, and REST API endpoints.',
    architectureRole:
      'Java web application handling non-visualization interactions: login, project navigation, workbook publishing, site administration, and API governance.',
    keyResponsibilities: [
      'Authenticates users via Local Auth, Active Directory, LDAP, SAML, or OpenID Connect.',
      'Serves the Explore UI, Favorites, Recents, Permissions dialogs, and Settings pages.',
      'Processes REST API and Metadata API requests and orchestrates workbook publishing.',
      'Checks user entitlements against PostgreSQL Repository and caches session metadata in Redis.',
    ],
    dependsOn: ['pgsql', 'cacheserver', 'searchserver', 'coordination', 'licenseservice', 'activemq'],
    failureModes: {
      error: {
        symptom: 'Users encounter "Could not sign in", HTTP 500 errors on Explore pages, or failed REST API calls.',
        userImpact: 'Users cannot log in, browse projects, publish content, or manage permissions.',
        likelyCauses: [
          'Repository (PostgreSQL) connection pool exhaustion or failover lag.',
          'SAML/OIDC certificate mismatch or NTP clock drift between IdP and Tableau nodes.',
          'Java Heap OutOfMemoryError during heavy API or publishing bursts.',
        ],
        immediateAction: 'Search vizportal_node*.log for OutOfMemoryError, SAML validation exceptions, or PostgreSQL connection errors.',
      },
      unavailable: {
        symptom: 'VizPortal stays in Initializing/Unavailable state after restart; Gateway returns 503.',
        userImpact: 'Entire Tableau web portal is unreachable until at least one VizPortal instance finishes booting.',
        likelyCauses: [
          'License Manager unreachable or expired Tableau Server license.',
          'PostgreSQL Repository unavailable during VizPortal startup schema check.',
          'ActiveMQ or ZooKeeper unresponsive.',
        ],
        immediateAction: 'Check Repository and License Manager status first—VizPortal cannot finish startup without them.',
      },
      down: {
        symptom: 'VizPortal process is completely stopped; Gateway displays "Tableau Server is down" or 502/503.',
        userImpact: 'Total outage of web login, UI browsing, and REST APIs if no other node hosts VizPortal.',
        likelyCauses: [
          'JVM crash (hs_err_pid) due to OS OOM killer or memory starvation.',
          'Corrupted keystore or failed upgrade migration.',
        ],
        immediateAction: 'Check OS dmesg/Event Viewer for OOM kills, verify RAM headroom, and inspect vizportal startup logs.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/vizportal/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\vizportal\\'],
      primaryFiles: ['vizportal_node*.log', 'nativeapi_vizportal*.txt', 'control_vizportal*.log'],
      notes: 'SAML, LDAP, and REST API authentication failures almost always leave full Java stack traces inside vizportal_node*.log.',
    },
    keywords: [
      { term: 'java.lang.OutOfMemoryError', meaning: 'VizPortal JVM exhausted allocated heap memory (-Xmx).', severity: 'critical' },
      { term: 'SAMLResponse validation failed', meaning: 'Clock skew (NTP drift), expired IdP cert, or mismatched Entity ID/ACS URL.', severity: 'critical' },
      { term: 'Unable to acquire JDBC Connection', meaning: 'PostgreSQL Repository is down, unreachable, or max_connections reached.', severity: 'critical' },
      { term: 'Invalid license', meaning: 'License Manager could not validate active server keys.', severity: 'critical' },
      { term: 'Session expired', meaning: 'User session dropped from Cache Server (Redis) or load balancer stickiness broke.', severity: 'warning' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'Check VizPortal state across all nodes' },
      { cmd: 'tsm configuration get -k vizportal.vmopts', description: 'Inspect JVM heap and GC options for VizPortal' },
      { cmd: 'tsm licenses list', description: 'Verify active licenses required for VizPortal boot' },
    ],
    triageSteps: [
      { id: 'vp-1', step: 'Confirm Repository & License Manager are Active', detail: 'VizPortal will hang in Unavailable if PostgreSQL or License Service is unhealthy.' },
      { id: 'vp-2', step: 'Grep vizportal_node*.log for ERROR / Exception', detail: 'Look for JDBC connection failures, SAML/AD errors, or OutOfMemoryError.' },
      { id: 'vp-3', step: 'Verify NTP clock sync across nodes', detail: 'Even >60s drift breaks SAML/OIDC tokens and internal service handshakes.' },
      { id: 'vp-4', step: 'Check Cache Server (Redis) availability', detail: 'Shared session state depends on Cache Server; failover resets active web sessions.' },
    ],
  },
  {
    id: 'vizqlserver',
    name: 'VizQL Server',
    serviceName: 'vizqlserver',
    shortName: 'VizQL',
    tier: 'application',
    multiInstance: true,
    requiresLicense: true,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node2-app',
    haBehavior: 'Horizontally scalable and CPU/RAM intensive. Run multiple processes across dedicated VizQL nodes; sticky sessions route users to the same worker.',
    simpleSummary:
      'The visualization engine of Tableau Server. Converts dashboard layouts and user clicks (filters, tooltips, drill-downs) into queries and renders the interactive HTML/canvas views.',
    architectureRole:
      'Stateful, high-memory interactive rendering engine. Each VizQL process maintains in-memory user sessions, layout trees, and query orchestration.',
    keyResponsibilities: [
      'Loads workbook definitions from Repository and renders interactive dashboards and sheets.',
      'Translates filter clicks, parameters, and actions into SQL or Hyper queries.',
      'Coordinates with Data Server (published sources), Data Engine (extracts), and Cache Server (cached tiles/queries).',
      'Exports views to PDF, PNG, PowerPoint, and crosstab CSV/Excel.',
    ],
    dependsOn: ['pgsql', 'hyper', 'dataserver', 'cacheserver', 'filestore', 'licenseservice'],
    failureModes: {
      error: {
        symptom: 'Dashboards display "Unexpected Server Error", "Session ended by server", or fail to render specific sheets.',
        userImpact: 'Interactive dashboards break, filters time out, or PDF exports fail while portal navigation still works.',
        likelyCauses: [
          'Single VizQL process exceeded memory limit (vizqlserver.session.expiry.timeout or RAM exhaustion).',
          'Long-running live database query timed out (vizqlserver.querylimit).',
          'Missing or incompatible ODBC/JDBC database driver on that specific worker node.',
        ],
        immediateAction: 'Check vizqlserver_node*.log and nativeapi_vizqlserver*.txt for Session ended, OOM, or driver load errors.',
      },
      unavailable: {
        symptom: 'VizQL process is restarting or unresponsive; Gateway returns 502/504 when opening workbooks.',
        userImpact: 'Users can log in and browse folders, but opening any dashboard hangs or fails.',
        likelyCauses: [
          'Severe CPU saturation or RAM swapping from overly complex workbooks (wide crosstabs, huge marks).',
          'Data Engine (Hyper) or File Store unreachable for extract-backed workbooks.',
        ],
        immediateAction: 'Monitor node CPU/RAM utilization and check nativeapi_vizqlserver logs for memory allocation failures.',
      },
      down: {
        symptom: 'VizQL process crashed and failed to auto-recover; all view loads fail on that node.',
        userImpact: 'Complete inability to view or edit dashboards if no healthy VizQL processes remain in the cluster.',
        likelyCauses: [
          'Linux OOM Killer terminated vizqlserver process.',
          'Corrupted temp directory or full disk preventing session cache writes.',
          'License Manager failure revoking licensed core processes.',
        ],
        immediateAction: 'Check free RAM and temp disk space, confirm license validity, and review OS OOM logs.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/vizqlserver/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\vizqlserver\\'],
      primaryFiles: ['vizqlserver_node*.log', 'nativeapi_vizqlserver*.txt', 'tabprotosrv*.txt'],
      notes: 'Use nativeapi_vizqlserver*.txt for workbook rendering/Hyper issues and tabprotosrv*.txt for external database driver errors.',
    },
    keywords: [
      { term: 'Session ended by server', meaning: 'VizQL worker crashed, recycled due to memory limit, or session timed out.', severity: 'critical' },
      { term: 'Exceeded query time limit', meaning: 'Database query ran past vizqlserver.querylimit (default 1800s).', severity: 'warning' },
      { term: 'Out of memory', meaning: 'Workbook mark count or concurrent sessions exhausted node RAM.', severity: 'critical' },
      { term: 'Unable to connect to the data source', meaning: 'Missing driver, expired credentials, or network block to backend DB.', severity: 'warning' },
      { term: 'HyperException', meaning: 'Underlying Hyper extract query failed or .hyper file is corrupted/unavailable.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm configuration get -k vizqlserver.querylimit', description: 'Check maximum query execution time' },
      { cmd: 'tsm configuration get -k vizqlserver.session.expiry.timeout', description: 'Check idle VizQL session timeout (minutes)' },
      { cmd: 'tsm configuration get -k vizqlserver.clear_session_on_unload', description: 'Check if browser tab close frees VizQL RAM immediately' },
    ],
    triageSteps: [
      { id: 'vq-1', step: 'Isolate single workbook vs. server-wide failure', detail: 'Test a lightweight sample workbook to separate workbook design flaws from worker health.' },
      { id: 'vq-2', step: 'Check RAM, CPU, and temp disk space', detail: 'VizQL memory spikes often trigger OS OOM kills or disk swap thrashing.' },
      { id: 'vq-3', step: 'Inspect nativeapi_vizqlserver & tabprotosrv logs', detail: 'Trace exact session ID or request ID from the error dialog to find root SQL or Hyper errors.' },
      { id: 'vq-4', step: 'Verify identical DB drivers on all VizQL nodes', detail: 'In multi-node clusters, intermittent errors often mean one node is missing an ODBC/JDBC driver.' },
    ],
  },
  {
    id: 'backgrounder',
    name: 'Backgrounder',
    serviceName: 'backgrounder',
    shortName: 'Backgrounder',
    tier: 'application',
    multiInstance: true,
    requiresLicense: true,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node3-data',
    haBehavior: 'Single-threaded per instance (1 job at a time). Isolate on dedicated Backgrounder nodes in multi-node clusters so heavy extract refreshes never starve interactive VizQL users.',
    simpleSummary:
      'The scheduled task worker of Tableau Server. Executes extract refreshes, email subscriptions, data-driven alerts, Prep flows, and internal cleanup jobs in the background.',
    architectureRole:
      'Asynchronous job execution engine. Polls the PostgreSQL Repository job queue and processes one background task per Backgrounder instance at a time.',
    keyResponsibilities: [
      'Runs full and incremental extract refreshes against external databases and writes .hyper files to File Store.',
      'Generates and emails scheduled subscriptions and evaluates data-driven alert thresholds.',
      'Performs internal maintenance jobs (reap extracts, refresh search index, purge old revisions).',
      'Supports Node Roles (Advanced Management) to dedicate workers to extracts vs. flows vs. subscriptions.',
    ],
    dependsOn: ['pgsql', 'hyper', 'filestore', 'dataserver', 'licenseservice'],
    failureModes: {
      error: {
        symptom: 'Extract refreshes fail in Background Tasks for Extracts view; process enters Error after repeated job crashes.',
        userImpact: 'Dashboards display stale data; scheduled subscriptions and alerts fail to deliver.',
        likelyCauses: [
          'Extract refresh exceeded backgrounder.querylimit (default 7200s / 2 hours).',
          'Temporary disk space filled up while building massive .hyper extract files.',
          'Source database credentials expired, firewall dropped idle TCP connection, or OAuth refresh token revoked.',
        ],
        immediateAction: 'Check Background Tasks for Extracts admin view for exact error message, then inspect backgrounder_node*.log for that job ID.',
      },
      unavailable: {
        symptom: 'Backgrounder shows Busy/Unavailable or queue depth skyrockets with jobs stuck in Pending.',
        userImpact: 'Severe delays in extract freshness and morning subscription emails.',
        likelyCauses: [
          'All Backgrounder slots consumed by long-running extracts (too few instances or overlapping schedules).',
          'File Store disk I/O bottleneck or replication lag stalling extract commits.',
        ],
        immediateAction: 'Audit concurrent schedules and check if File Store or Data Engine is throttling disk I/O.',
      },
      down: {
        symptom: 'Backgrounder process stopped; zero scheduled jobs execute and queue backs up indefinitely.',
        userImpact: 'All automated data refreshes, alerts, and subscriptions halt completely.',
        likelyCauses: [
          'Disk exhaustion on /var/opt/tableau or temp folder during extract generation.',
          'Java Heap / native memory OOM crash during massive extract ingestion.',
        ],
        immediateAction: 'Clear orphaned temp files safely, verify free disk space (>25% free recommended), and inspect backgrounder logs.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/backgrounder/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\backgrounder\\'],
      primaryFiles: ['backgrounder_node*.log', 'nativeapi_backgrounder*.txt', 'tabprotosrv*.txt'],
      notes: 'Filter backgrounder_node*.log by the numeric Job ID shown in the Tableau Server Jobs page.',
    },
    keywords: [
      { term: 'com.tableausoftware.backgrounder.runner.BackgroundJobRunner', meaning: 'Marks start/end/failure of a specific background job with Job ID and duration.', severity: 'info' },
      { term: 'Job failed due to timeout', meaning: 'Extract exceeded backgrounder.querylimit (7200s default).', severity: 'critical' },
      { term: 'No space left on device', meaning: 'Temp or File Store disk filled up while writing .hyper file.', severity: 'critical' },
      { term: 'Invalid username or password', meaning: 'Embedded database credentials or OAuth token expired on the data source.', severity: 'warning' },
      { term: 'SMTP connection failed', meaning: 'Mail server unreachable or TLS/auth misconfigured for subscriptions.', severity: 'warning' },
    ],
    tsmCommands: [
      { cmd: 'tsm configuration get -k backgrounder.querylimit', description: 'Check extract refresh timeout limit (seconds)' },
      { cmd: 'tsm configuration get -k backgrounder.extra_timeout_in_seconds', description: 'Check grace period before killing timed-out jobs' },
      { cmd: 'tsm topology list-nodes -v', description: 'Inspect Backgrounder count and Node Role assignments' },
    ],
    triageSteps: [
      { id: 'bg-1', step: 'Locate Job ID in Tableau Server Jobs UI', detail: 'Capture the exact failure summary, node name, and elapsed runtime.' },
      { id: 'bg-2', step: 'Verify free temp and File Store disk space', detail: 'Extract refreshes require 2x-3x the final .hyper size in free temp space.' },
      { id: 'bg-3', step: 'Check backgrounder_node*.log and tabprotosrv logs', detail: 'Differentiate source database errors/timeouts from Tableau File Store commit errors.' },
      { id: 'bg-4', step: 'Review schedule overlap & concurrency', detail: 'Stagger heavy morning refreshes so jobs do not saturate CPU and memory simultaneously.' },
    ],
  },
  {
    id: 'searchserver',
    name: 'Search & Browse (Apache Solr)',
    serviceName: 'searchserver',
    shortName: 'Search & Browse',
    tier: 'application',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node2-app',
    haBehavior: 'Deploy at least 2 instances on separate nodes for high availability; index stays synced with PostgreSQL metadata.',
    simpleSummary:
      'Powers fast search, filtering, and folder navigation across workbooks, views, projects, data sources, and users in the Tableau Server web UI.',
    architectureRole:
      'Embedded Apache Solr indexing service that mirrors searchable metadata from PostgreSQL so browse/search requests do not hammer the main database.',
    keyResponsibilities: [
      'Indexes workbooks, views, data sources, metrics, tags, and user permissions.',
      'Serves instant Explore listings, search bar queries, and filter facets.',
      'Rebuilds search indexes incrementally when content is published, renamed, or deleted.',
    ],
    dependsOn: ['pgsql', 'coordination'],
    failureModes: {
      error: {
        symptom: 'tsm status -v reports Search & Browse in Error; newly published workbooks do not appear in Explore or search.',
        userImpact: 'Users see missing workbooks, stale folder lists, or empty search results even though content exists.',
        likelyCauses: [
          'Corrupted Solr index files after an unclean server shutdown or disk full event.',
          'Insufficient JVM heap memory on servers with tens of thousands of content items.',
        ],
        immediateAction: 'Run tsm maintenance reindex-search to rebuild the Solr index from PostgreSQL.',
      },
      unavailable: {
        symptom: 'Search & Browse is rebuilding index or slow to respond; Explore page shows spinner or fallback error.',
        userImpact: 'Content discovery and search bar are degraded or unavailable.',
        likelyCauses: [
          'Active full reindex consuming high CPU/I/O.',
          'PostgreSQL Repository slow during index sync queries.',
        ],
        immediateAction: 'Check searchserver logs for ongoing reindex progress or heap GC pauses.',
      },
      down: {
        symptom: 'Search & Browse process stopped; Explore pages fail to load content grids.',
        userImpact: 'Users cannot browse projects or search content (direct workbook URLs may still open).',
        likelyCauses: [
          'Corrupted index lock file (write.lock) or disk full.',
          'JVM OOM crash.',
        ],
        immediateAction: 'Check searchserver logs for LockObtainFailedException or OutOfMemoryError, then rebuild index.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/searchserver/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\searchserver\\'],
      primaryFiles: ['searchserver_node*.log', 'solr*.log'],
      notes: 'Search & Browse index is completely derivable from PostgreSQL—reindexing never loses actual workbooks.',
    },
    keywords: [
      { term: 'LockObtainFailedException', meaning: 'Unclean shutdown left a stale Solr write.lock file.', severity: 'critical' },
      { term: 'CorruptIndexException', meaning: 'Solr index segment corrupted; requires tsm maintenance reindex-search.', severity: 'critical' },
      { term: 'java.lang.OutOfMemoryError', meaning: 'Search Server heap too small for site content volume.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm maintenance reindex-search', description: 'Safely rebuild the Search & Browse index online' },
      { cmd: 'tsm configuration get -k searchserver.vmopts', description: 'Inspect Solr JVM heap settings' },
    ],
    triageSteps: [
      { id: 'ss-1', step: 'Verify if content is missing vs. permissions issue', detail: 'Check if direct URL opens the workbook; if yes, Solr index is stale.' },
      { id: 'ss-2', step: 'Inspect searchserver logs for CorruptIndexException', detail: 'Look for lock errors, corrupted segments, or OOM exceptions.' },
      { id: 'ss-3', step: 'Trigger online reindex', detail: 'Run tsm maintenance reindex-search (or reset-searchserver if index is severely corrupted).' },
    ],
  },
  {
    id: 'askdata',
    name: 'Elastic Server (Ask Data)',
    serviceName: 'elasticserver',
    shortName: 'Elastic Server',
    tier: 'application',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node2-app',
    haBehavior: 'Optional for environments not using Ask Data; in HA clusters, deploy on 2+ nodes if Ask Data lenses are actively used.',
    simpleSummary:
      'Indexes field values and semantic concepts for published data sources so users can type natural-language questions in Ask Data.',
    architectureRole:
      'Embedded Elasticsearch-based indexing engine supporting semantic parsing and value autocomplete for Ask Data lenses.',
    keyResponsibilities: [
      'Builds semantic and field-value indexes for published data sources enabled for Ask Data.',
      'Serves fast autocomplete suggestions and natural-language query parsing.',
    ],
    dependsOn: ['pgsql', 'dataserver', 'coordination'],
    failureModes: {
      error: {
        symptom: 'Ask Data lenses fail to index or show "Unable to connect to Ask Data"; elasticserver shows Error.',
        userImpact: 'Natural language querying (Ask Data) fails; core dashboards remain unaffected.',
        likelyCauses: [
          'Disk watermark exceeded (Elasticsearch flips read-only when disk usage > 85–90%).',
          'High cardinality string fields exhausting Elastic heap memory.',
        ],
        immediateAction: 'Check disk free percentage (must stay below 85% used) and inspect elasticserver logs for flood stage watermark errors.',
      },
      unavailable: {
        symptom: 'Elastic Server initializing or stuck yellow/red cluster health.',
        userImpact: 'Ask Data unavailable; core Tableau dashboards keep running normally.',
        likelyCauses: [
          'Slow disk I/O or shard recovery after unexpected node reboot.',
        ],
        immediateAction: 'Review elasticserver logs for shard recovery warnings and verify disk space.',
      },
      down: {
        symptom: 'Elastic Server stopped; Ask Data tabs display unavailable banner.',
        userImpact: 'Only Ask Data is impacted; dashboards, extracts, and logins continue working.',
        likelyCauses: [
          'OOM kill or corrupted shard directory.',
        ],
        immediateAction: 'Inspect elasticserver logs and check OS memory limits / vm.max_map_count on Linux.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/elasticserver/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\elasticserver\\'],
      primaryFiles: ['elasticserver_node*.log'],
      notes: 'If disk crosses 85% full, Elasticsearch locks indexes read-only even after small files are deleted.',
    },
    keywords: [
      { term: 'flood stage disk watermark', meaning: 'Disk usage > 95%; Elastic locked indexes into read-only mode.', severity: 'critical' },
      { term: 'CircuitBreakingException', meaning: 'Query or index job exceeded Elastic JVM memory circuit breaker.', severity: 'warning' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'Verify Elastic Server status' },
      { cmd: 'tsm configuration get -k elasticserver.vmopts', description: 'Check Elastic Server JVM heap allocation' },
    ],
    triageSteps: [
      { id: 'es-1', step: 'Check disk utilization percentage', detail: 'Ensure Tableau data volume has >15% free space to stay below Elastic watermarks.' },
      { id: 'es-2', step: 'Inspect elasticserver logs for CircuitBreakingException', detail: 'Identify high-cardinality data sources causing indexing heap pressure.' },
    ],
  },
  {
    id: 'dataserver',
    name: 'Data Server',
    serviceName: 'dataserver',
    shortName: 'Data Server',
    tier: 'data-query',
    multiInstance: true,
    requiresLicense: true,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node2-app',
    haBehavior: 'Deploy at least 2 instances on separate nodes in multi-node clusters. Co-locate with VizQL to minimize serialization latency.',
    simpleSummary:
      'Acts as the central broker for Tableau Published Data Sources. Lets workbooks query shared, governed data sources without duplicating database drivers or credentials.',
    architectureRole:
      'Proxy query broker managing centralized connections, row-level security metadata, and shared extracts/live connections for published data sources.',
    keyResponsibilities: [
      'Serves queries from VizQL, Backgrounder, and Tableau Desktop against Published Data Sources.',
      'Protects embedded database credentials and centralizes database driver management on the server.',
      'Routes published extract queries to Data Engine (Hyper) and live queries to external databases.',
    ],
    dependsOn: ['pgsql', 'hyper', 'filestore', 'cacheserver', 'licenseservice'],
    failureModes: {
      error: {
        symptom: 'Workbooks using Published Data Sources fail with "DataServiceFailure" or "Unable to connect to Tableau Data Server".',
        userImpact: 'All dashboards relying on published data sources fail, while embedded-source workbooks may still load.',
        likelyCauses: [
          'External database driver crash or missing driver on one Data Server node.',
          'Data Engine (Hyper) or File Store failure backing a published extract.',
          'Data Server process memory/connection pool exhaustion.',
        ],
        immediateAction: 'Check dataserver_node*.log and nativeapi_dataserver*.txt for DataServiceFailure or driver exceptions.',
      },
      unavailable: {
        symptom: 'Published data source queries hang or fail intermittently during high concurrency.',
        userImpact: 'Slow dashboard loading across shared enterprise data sources.',
        likelyCauses: [
          'Too few Data Server instances for heavy published-source concurrency.',
          'Slow downstream database tying up worker threads.',
        ],
        immediateAction: 'Check active thread saturation and scale Data Server instances if CPU/RAM allows.',
      },
      down: {
        symptom: 'Data Server stopped; every published data source connection fails immediately.',
        userImpact: 'Enterprise dashboards using shared published data sources are completely down.',
        likelyCauses: [
          'OOM kill or native crash in database ODBC/JDBC driver.',
          'License Manager failure.',
        ],
        immediateAction: 'Inspect OS crash logs, verify driver versions match across nodes, and confirm Hyper/Repository health.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/dataserver/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\dataserver\\'],
      primaryFiles: ['dataserver_node*.log', 'nativeapi_dataserver*.txt', 'tabprotosrv*.txt'],
      notes: 'Published data source live query errors appear in dataserver/tabprotosrv*.txt rather than vizqlserver logs.',
    },
    keywords: [
      { term: 'DataServiceFailure', meaning: 'Published data source broker encountered a fatal query or driver error.', severity: 'critical' },
      { term: 'Unable to connect to the Tableau Data Server', meaning: 'VizQL could not reach a healthy Data Server worker.', severity: 'critical' },
      { term: 'protocol-disconnected', meaning: 'External database driver process (tabprotosrv) crashed unexpectedly.', severity: 'warning' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'Verify Data Server instance health' },
      { cmd: 'tsm configuration get -k dataserver.protocolcachesize', description: 'Check database connection protocol cache size' },
    ],
    triageSteps: [
      { id: 'ds-1', step: 'Confirm issue affects Published Data Sources', detail: 'Check if embedded connections work while published sources fail.' },
      { id: 'ds-2', step: 'Inspect dataserver/tabprotosrv*.txt', detail: 'Identify ODBC/JDBC driver errors, credential denials, or DB timeouts.' },
      { id: 'ds-3', step: 'Verify Hyper & File Store availability', detail: 'If the published source is an extract, confirm Hyper can read the .hyper file.' },
    ],
  },
  {
    id: 'hyper',
    name: 'Data Engine (Hyper)',
    serviceName: 'hyper',
    shortName: 'Data Engine',
    tier: 'data-query',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node3-data',
    haBehavior: 'Automatically deployed wherever VizQL, Backgrounder, Data Server, or File Store runs. Uses fast in-memory + SSD spill execution.',
    simpleSummary:
      'Tableau’s high-speed in-memory SQL analytics engine. Creates, refreshes, and runs blazing-fast queries on .hyper extract files and handles cross-database joins.',
    architectureRole:
      'High-performance columnar database engine (Hyper) executing extract queries, workbook aggregations, and federated joins.',
    keyResponsibilities: [
      'Reads and queries .hyper extract files stored in the File Store.',
      'Builds new .hyper files during Backgrounder extract refreshes.',
      'Executes cross-database joins, data blending, and workbook temporary tables.',
    ],
    dependsOn: ['filestore'],
    failureModes: {
      error: {
        symptom: 'Views and extracts fail with "Hyper Server did not call back on the callback port" or "Global memory limit exceeded".',
        userImpact: 'Extract-backed dashboards fail to render and scheduled extract refreshes abort.',
        likelyCauses: [
          'Hyper hit memory limit (hyper.memory_limit) during massive join or high-cardinality calculation.',
          'Spill-to-disk temp folder ran out of space or hit slow network storage latency.',
          'Corrupted .hyper extract file.',
        ],
        immediateAction: 'Check hyperd.log for memory limit exceeded or disk I/O errors, and inspect temp directory free space.',
      },
      unavailable: {
        symptom: 'Hyper queries hang or run 10x slower than normal.',
        userImpact: 'Severe dashboard slowness across extract workbooks.',
        likelyCauses: [
          'CPU contention with Backgrounder or VizQL on the same node.',
          'External File Store (NFS/SMB/EFS) throughput throttling or high latency.',
        ],
        immediateAction: 'Check disk read latency (iostat/PerfMon) and confirm whether Hyper is spilling heavily to disk.',
      },
      down: {
        symptom: 'Data Engine (hyperd) stopped; all extract queries and federated joins fail.',
        userImpact: 'Major outage for all extract-based dashboards and refresh jobs.',
        likelyCauses: [
          'OS OOM killer terminated hyperd.',
          'Antivirus software locking .hyper files or hyperd binary.',
        ],
        immediateAction: 'Ensure antivirus excludes Tableau data directories and verify OS RAM / swap availability.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/hyper/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\hyper\\'],
      primaryFiles: ['hyperd.log', 'hyperd_*.log'],
      notes: 'hyperd.log uses structured JSON lines; grep for "sev":"error" or "memory-limit" for immediate root cause.',
    },
    keywords: [
      { term: 'Global memory limit exceeded', meaning: 'Hyper query exceeded hyper.memory_limit (default 80% of physical RAM).', severity: 'critical' },
      { term: 'Hyper Server did not call back', meaning: 'hyperd failed to start, crashed, or was blocked by antivirus/firewall.', severity: 'critical' },
      { term: 'database file is corrupted', meaning: 'Specific .hyper extract file is damaged; trigger a full extract refresh.', severity: 'critical' },
      { term: 'No space left on device', meaning: 'Hyper temp spill directory exhausted available disk.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm configuration get -k hyper.memory_limit', description: 'Check Hyper global memory ceiling' },
      { cmd: 'tsm configuration get -k hyper.query_total_time_limit', description: 'Check maximum Hyper query duration' },
    ],
    triageSteps: [
      { id: 'hy-1', step: 'Grep hyperd.log for "sev":"error"', detail: 'Check for Global memory limit exceeded, I/O timeouts, or corrupted file paths.' },
      { id: 'hy-2', step: 'Verify antivirus exclusions', detail: 'Real-time AV scanning of data/tabsvc/dataengine frequently causes Hyper hangs or file locks.' },
      { id: 'hy-3', step: 'Check disk I/O & temp spill space', detail: 'Ensure fast local SSD storage for temp/spill and monitor External File Store latency.' },
    ],
  },
  {
    id: 'cacheserver',
    name: 'Cache Server (Redis)',
    serviceName: 'cacheserver',
    shortName: 'Cache Server',
    tier: 'data-query',
    multiInstance: true,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node2-app',
    haBehavior: 'Deploy at least 2 instances on separate nodes. Uses a distributed in-memory cache; if one instance fails, queries fall back to DB/Hyper seamlessly (with temporary latency bump).',
    simpleSummary:
      'High-speed shared in-memory cache (powered by Redis) that stores query results, rendered dashboard tiles, and user sessions so repeat views load instantly.',
    architectureRole:
      'Distributed key-value caching tier shared across all VizQL, VizPortal, and Data Server instances.',
    keyResponsibilities: [
      'Caches query results across users so identical dashboard loads avoid re-querying databases.',
      'Stores shared web session metadata across multi-node VizPortal instances.',
      'Reduces CPU load on PostgreSQL, Hyper, and external data warehouses.',
    ],
    dependsOn: ['coordination'],
    failureModes: {
      error: {
        symptom: 'Cache Server enters Error; dashboard load times spike sharply and users experience unexpected logouts.',
        userImpact: 'Noticeable performance degradation and intermittent session drops, though data remains intact.',
        likelyCauses: [
          'RAM exhaustion causing Redis eviction thrashing or OOM kill.',
          'Network latency/packet drops between VizQL and Cache Server nodes.',
        ],
        immediateAction: 'Inspect cacheserver logs for maxmemory / OOM errors and verify node memory utilization.',
      },
      unavailable: {
        symptom: 'Cache misses surge to 100%; external database query load spikes dramatically.',
        userImpact: 'Dashboards load much slower than normal because every request bypasses cache.',
        likelyCauses: [
          'Cache Server restarting or blocked by inter-node firewall.',
        ],
        immediateAction: 'Confirm all Cache Server instances are Active and check inter-node port connectivity.',
      },
      down: {
        symptom: 'All Cache Server instances stopped; users cannot maintain logged-in sessions or load cached views.',
        userImpact: 'Login loops, dropped sessions, and severe database load spikes.',
        likelyCauses: [
          'Node hosting sole Cache Server went down (single-node or non-HA cluster).',
        ],
        immediateAction: 'Restart Cache Server or fail over; add a second Cache Server on another node for HA.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/cacheserver/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\cacheserver\\'],
      primaryFiles: ['redis_*.log', 'cacheserver_node*.log'],
      notes: 'Sudden spikes in backend SQL warehouse load often point to a crashed or undersized Cache Server.',
    },
    keywords: [
      { term: 'OOM command not allowed when used memory', meaning: 'Redis reached configured memory ceiling.', severity: 'critical' },
      { term: 'Connection refused', meaning: 'VizQL/VizPortal could not connect to Cache Server port.', severity: 'critical' },
      { term: 'evicted_keys', meaning: 'High key churn indicating cache is too small for active concurrency.', severity: 'warning' },
    ],
    tsmCommands: [
      { cmd: 'tsm configuration get -k vizqlserver.data_cache_size', description: 'Check query cache tuning configuration' },
      { cmd: 'tsm status -v', description: 'Check all Cache Server instances' },
    ],
    triageSteps: [
      { id: 'cs-1', step: 'Check Redis logs for OOM or connection resets', detail: 'Inspect cacheserver/redis_*.log for memory ceilings or crash restarts.' },
      { id: 'cs-2', step: 'Verify inter-node latency', detail: 'High latency between VizQL and Cache Server slows down every dashboard interaction.' },
    ],
  },
  {
    id: 'prepconductor',
    name: 'Prep Conductor / Flow Processor',
    serviceName: 'flowprocessor',
    shortName: 'Prep Conductor',
    tier: 'data-query',
    multiInstance: true,
    requiresLicense: true,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node3-data',
    haBehavior: 'Requires Data Management license. Isolate on dedicated Backgrounder/Flow nodes so heavy data prep transformations do not impact interactive dashboards.',
    simpleSummary:
      'Runs scheduled Tableau Prep data cleaning and transformation flows on Tableau Server, outputting clean tables or extracts.',
    architectureRole:
      'Distributed ETL execution service orchestrated by Backgrounder that executes Prep flow graphs using Hyper.',
    keyResponsibilities: [
      'Executes scheduled and manual Tableau Prep flows on the server.',
      'Reads input files/databases, applies joins/pivots/unions, and publishes output extracts or DB tables.',
      'Reports step-level flow run status and failure diagnostics to Repository.',
    ],
    dependsOn: ['backgrounder', 'hyper', 'filestore', 'pgsql', 'licenseservice'],
    failureModes: {
      error: {
        symptom: 'Scheduled Prep flows fail with "Flow failed to run" or "System error: Flow processor unavailable".',
        userImpact: 'Downstream extracts and dashboards do not receive updated transformed data.',
        likelyCauses: [
          'Missing Data Management license or expired Prep Conductor entitlement.',
          'UNC file share path not whitelisted in maestro.input.allowed_paths.',
          'Flow exceeded memory or temp disk space during large union/join steps.',
        ],
        immediateAction: 'Check flowprocessor logs and verify Data Management license plus allowed input/output UNC paths.',
      },
      unavailable: {
        symptom: 'Flow jobs queue indefinitely in Pending state.',
        userImpact: 'Data prep pipelines stall.',
        likelyCauses: [
          'Backgrounder slots saturated or node roles misconfigured (no node assigned to flows).',
        ],
        immediateAction: 'Verify at least one Backgrounder node accepts flow workloads via tsm topology list-nodes -v.',
      },
      down: {
        symptom: 'Flow Processor stopped; all Prep flows immediately error out.',
        userImpact: 'All automated Prep workflows stop executing.',
        likelyCauses: [
          'OOM kill or temp disk exhaustion.',
        ],
        immediateAction: 'Check disk space, RAM availability, and flowprocessor startup logs.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/flowprocessor/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\flowprocessor\\'],
      primaryFiles: ['flowprocessor_node*.log', 'flowminerva*.log'],
      notes: 'Also check backgrounder_node*.log because Backgrounder schedules and wraps every Prep flow execution.',
    },
    keywords: [
      { term: 'not in the safe list', meaning: 'File share input/output path must be added via maestro.input.allowed_paths.', severity: 'warning' },
      { term: 'FlowProcessorException', meaning: 'Execution error inside a specific Prep step (join, script, or output).', severity: 'critical' },
      { term: 'Data Management Add-on', meaning: 'Missing or expired license for Prep Conductor.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm configuration get -k maestro.input.allowed_paths', description: 'Verify whitelisted UNC/network input paths for flows' },
      { cmd: 'tsm licenses list', description: 'Confirm Data Management / Prep Conductor license is active' },
    ],
    triageSteps: [
      { id: 'pc-1', step: 'Verify Data Management license & node roles', detail: 'Ensure license is valid and at least one Backgrounder node handles flow jobs.' },
      { id: 'pc-2', step: 'Check allowed file paths & Run-As permissions', detail: 'Confirm Tableau service account can access network shares and paths are whitelisted.' },
      { id: 'pc-3', step: 'Inspect flowprocessor_node*.log', detail: 'Check for Hyper memory errors, schema drift in input tables, or timeout limits.' },
    ],
  },
  {
    id: 'pgsql',
    name: 'Repository (PostgreSQL)',
    serviceName: 'pgsql',
    shortName: 'Repository',
    tier: 'storage-state',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8060 (DB), 8061 (Replication)',
    multiNodeRole: 'node3-data',
    haBehavior: 'Active/Passive pair in HA clusters (max 2 local instances) with streaming replication; Cluster Controller auto-promotes Passive if Active fails. Can be externalized to RDS / Azure Postgres / Cloud SQL with Advanced Management.',
    simpleSummary:
      'The brain and system of record for Tableau Server. A PostgreSQL database storing all users, groups, permissions, workbook metadata, schedules, and audit history.',
    architectureRole:
      'Relational metadata database required by nearly every application process. If the active Repository is down without failover, Tableau Server cannot function.',
    keyResponsibilities: [
      'Stores all user accounts, site roles, project hierarchies, and granular permissions.',
      'Stores workbook/data source XML definitions, revision history, and scheduled job queues.',
      'Records historical_events and http_requests tables used by built-in Admin Views.',
      'Streams WAL replication to the Passive Repository in multi-node HA deployments.',
    ],
    dependsOn: ['clustercontroller', 'coordination'],
    failureModes: {
      error: {
        symptom: 'Repository shows Error or Passive fails to sync; Cluster Controller logs failover errors.',
        userImpact: 'Entire Tableau Server enters degraded/unusable state if Active fails without healthy Passive.',
        likelyCauses: [
          'Disk full on PostgreSQL data or pg_wal directory (most common root cause!).',
          'Corrupted WAL segment or replication lag breaking Active/Passive sync.',
          'External Repository (RDS/Cloud SQL) SSL certificate expired or security group blocked port 5432/8060.',
        ],
        immediateAction: 'Immediately verify free disk space on the Repository node and inspect pgsql/postgresql-*.log for PANIC or FATAL entries.',
      },
      unavailable: {
        symptom: 'Repository is in Failover / Initializing / Syncing state; VizPortal and Backgrounder wait for DB connections.',
        userImpact: 'Temporary 1–3 minute service interruption during Active-to-Passive promotion.',
        likelyCauses: [
          'Active Repository node lost network or rebooted, triggering automatic failover.',
          'Large database vacuum or upgrade migration running.',
        ],
        immediateAction: 'Monitor Cluster Controller and pgsql logs to confirm clean Passive promotion; do not force-kill PostgreSQL mid-recovery.',
      },
      down: {
        symptom: 'Active Repository stopped and no Passive available; nearly all Tableau services cascade to Error/Unavailable.',
        userImpact: 'Complete Tableau Server outage across web UI, dashboards, APIs, and scheduled jobs.',
        likelyCauses: [
          '100% disk exhaustion corrupting or halting PostgreSQL startup.',
          'PostgreSQL port 8060 conflict or corrupted postmaster.pid.',
          'External managed DB (RDS/Azure/Cloud SQL) maintenance outage or password rotation mismatch.',
        ],
        immediateAction: 'Free disk space if full (never manually delete pg_wal!), check postgresql-*.log for startup FATAL error, and verify Cluster Controller.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/pgsql/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\pgsql\\'],
      primaryFiles: ['postgresql-*.log', 'pgsql_node*.log'],
      notes: 'NEVER delete files inside pg_wal / pg_xlog manually to free space—doing so permanently corrupts the Repository!',
    },
    keywords: [
      { term: 'PANIC: could not write to file "pg_wal', meaning: 'Disk is 100% full; PostgreSQL halted immediately to prevent data corruption.', severity: 'critical' },
      { term: 'FATAL: sorry, too many clients already', meaning: 'Database connection pool exhausted by runaway processes or custom readonly queries.', severity: 'critical' },
      { term: 'replication slot', meaning: 'Active-to-Passive streaming replication broken or lagging behind.', severity: 'warning' },
      { term: 'could not bind IPv4 address', meaning: 'Port 8060 conflict or stale postmaster process.', severity: 'critical' },
      { term: 'password authentication failed', meaning: 'External Repository credentials changed without updating TSM.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'Check which node holds Active vs. Passive Repository' },
      { cmd: 'tsm topology failover-repository', description: 'Manually promote Passive Repository to Active (multi-node HA)' },
      { cmd: 'tsm maintenance cleanup -l', description: 'Safely reclaim disk space from old logs and temp files' },
      { cmd: 'tsm data-access repository-access list', description: 'Verify readonly / tblwgadmin access status' },
    ],
    triageSteps: [
      { id: 'pg-1', step: 'Check disk space immediately', detail: 'PostgreSQL halts on disk exhaustion. Free space via tsm maintenance cleanup or log archives—never delete pg_wal.' },
      { id: 'pg-2', step: 'Inspect pgsql/postgresql-*.log for FATAL / PANIC', detail: 'Locate exact startup, WAL, connection limit, or external DB SSL error.' },
      { id: 'pg-3', step: 'Verify Active vs. Passive status (Multi-Node)', detail: 'Confirm Cluster Controller sees the healthy node and check port 8060/8061 replication.' },
      { id: 'pg-4', step: 'Audit external DB health (if External Repo)', detail: 'Check AWS RDS / Azure Postgres / Cloud SQL status, TLS cert validity, and firewall rules.' },
    ],
  },
  {
    id: 'filestore',
    name: 'File Store',
    serviceName: 'filestore',
    shortName: 'File Store',
    tier: 'storage-state',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node3-data',
    haBehavior: 'In local multi-node HA, deploy 2+ File Stores so extracts replicate across nodes automatically. With External File Store (EFS/NetApp/Filestore/SAN), replication overhead is eliminated.',
    simpleSummary:
      'Stores all Tableau .hyper extract files and synchronizes them across cluster nodes so dashboards always have fast local access to extract data.',
    architectureRole:
      'Distributed extract storage and peer-to-peer replication service (or unified mount point when using External File Store).',
    keyResponsibilities: [
      'Persists all published and workbook-embedded .hyper extract files.',
      'Replicates newly refreshed extracts across all File Store nodes in local multi-node clusters.',
      'Serves extract files to Data Engine (Hyper) for fast dashboard querying.',
      'Supports zero-replication centralized NFS/SMB storage via External File Store.',
    ],
    dependsOn: ['pgsql', 'coordination', 'clustercontroller'],
    failureModes: {
      error: {
        symptom: 'File Store shows Error or Degraded ("Synchronizing" stuck); extract refreshes fail at the final commit step.',
        userImpact: 'Users see "Extract not found" errors on some nodes, or refreshed data does not appear consistently.',
        likelyCauses: [
          'Disk space critically low on one File Store node.',
          'Inter-node network saturation or firewall dropping extract replication streams.',
          'External File Store NFS/SMB mount dropped or stale file handle.',
        ],
        immediateAction: 'Check disk space on all File Store nodes and inspect filestore_node*.log for sync failures or I/O errors.',
      },
      unavailable: {
        symptom: 'File Store stays in Synchronizing state for hours after node recovery.',
        userImpact: 'Heavy network and disk I/O while missing extracts catch up; node cannot safely serve all extracts yet.',
        likelyCauses: [
          'Node was offline during heavy extract refresh window, creating a massive replication backlog.',
          'Slow disk throughput or low EFS/Azure Files burst credits.',
        ],
        immediateAction: 'Monitor sync progress in filestore logs and avoid restarting the node while catch-up is progressing.',
      },
      down: {
        symptom: 'File Store stopped; if sole File Store node, all extract dashboards and refreshes fail.',
        userImpact: 'Complete outage for extract-based views and Backgrounder extract refreshes.',
        likelyCauses: [
          'Volume full, unmounted SAN/NFS share, or disk hardware failure.',
        ],
        immediateAction: 'Verify storage mount health (df -h / mount), check disk errors, and inspect filestore logs.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/filestore/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\filestore\\'],
      primaryFiles: ['filestore_node*.log', 'control_filestore*.log'],
      notes: 'Check filestore_node*.log on BOTH the source and destination nodes when troubleshooting stuck replication.',
    },
    keywords: [
      { term: 'FileStoreReaper', meaning: 'Tracks automated cleanup of orphaned/old extract versions.', severity: 'info' },
      { term: 'Failed to copy extract', meaning: 'Network drop, disk full, or permission error blocked node-to-node replication.', severity: 'critical' },
      { term: 'Stale file handle', meaning: 'External NFS/EFS mount disconnected or remounted under active handles.', severity: 'critical' },
      { term: 'Disk space threshold exceeded', meaning: 'Node storage crossed Tableau safety threshold.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'Check File Store Active / Synchronizing / Degraded state' },
      { cmd: 'tsm maintenance cleanup -a', description: 'Clean up old logs and unused temp files safely' },
      { cmd: 'tsm topology external-services storage show', description: 'Inspect External File Store mount configuration' },
    ],
    triageSteps: [
      { id: 'fs-1', step: 'Check disk space & mount health on all File Store nodes', detail: 'Run df -h (Linux) or check disk volumes (Windows); verify NFS/SMB mounts are responsive.' },
      { id: 'fs-2', step: 'Inspect filestore_node*.log for sync errors', detail: 'Look for Failed to copy extract, Stale file handle, or network reset errors.' },
      { id: 'fs-3', step: 'Verify antivirus exclusions on dataengine/extracts', detail: 'Antivirus locking newly written .hyper files breaks replication checksums.' },
    ],
  },
  {
    id: 'activemq',
    name: 'Messaging Service (ActiveMQ)',
    serviceName: 'activemqserver',
    shortName: 'Messaging',
    tier: 'storage-state',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'node1-control',
    haBehavior: 'Runs one instance on the initial node by default; handles asynchronous event fan-out across Tableau services.',
    simpleSummary:
      'Internal message bus (Apache ActiveMQ) that delivers asynchronous notifications and events—such as content updates, webhook triggers, and cache invalidations—between Tableau processes.',
    architectureRole:
      'Lightweight event broker decoupling producers (VizPortal, Backgrounder) from internal event consumers.',
    keyResponsibilities: [
      'Delivers internal asynchronous events across Tableau Server microservices.',
      'Triggers metadata indexing updates, webhooks, and activity notifications.',
      'Buffers transient message bursts during heavy publishing or user provisioning.',
    ],
    dependsOn: ['coordination'],
    failureModes: {
      error: {
        symptom: 'Messaging Service shows Error in tsm status -v; webhooks, notifications, or live metadata updates stop firing.',
        userImpact: 'Background event sync (webhooks, Catalog metadata ingestion, search triggers) degrades.',
        likelyCauses: [
          'KahaDB journal corruption after abrupt power loss or full disk.',
          'Port conflict or JVM heap exhaustion.',
        ],
        immediateAction: 'Inspect activemqserver logs for KahaDB corruption or disk full messages.',
      },
      unavailable: {
        symptom: 'Services log JMS/ActiveMQ connection retries while Messaging Service restarts.',
        userImpact: 'Delayed internal event delivery; core dashboard rendering usually continues.',
        likelyCauses: [
          'Initial node CPU/memory contention or network blip.',
        ],
        immediateAction: 'Confirm ActiveMQ recovers automatically and check initial node health.',
      },
      down: {
        symptom: 'Messaging Service stopped; VizPortal and TSM services log repeated broker connection failures.',
        userImpact: 'Internal event pipeline halts and some TSM/VizPortal features degrade.',
        likelyCauses: [
          'Disk full or corrupted KahaDB data directory.',
        ],
        immediateAction: 'Check disk space on Node 1 and inspect activemqserver logs.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/activemqserver/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\activemqserver\\'],
      primaryFiles: ['activemqserver_node*.log'],
      notes: 'KahaDB corruption after hard VM power-offs is the #1 cause of ActiveMQ startup failures.',
    },
    keywords: [
      { term: 'KahaDB', meaning: 'ActiveMQ persistent message store error or journal corruption.', severity: 'critical' },
      { term: 'BrokerService', meaning: 'Broker lifecycle start/stop events and port bind diagnostics.', severity: 'info' },
      { term: 'Usage Manager Store is Full', meaning: 'Message store filled up because consumers stopped draining queues.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'Verify Messaging Service state' },
    ],
    triageSteps: [
      { id: 'amq-1', step: 'Check disk space on the Messaging Service node', detail: 'ActiveMQ halts writes if disk threshold is crossed.' },
      { id: 'amq-2', step: 'Search activemqserver_node*.log for KahaDB', detail: 'Verify if journal files were damaged during an ungraceful shutdown.' },
    ],
  },
  {
    id: 'tabadmincontroller',
    name: 'Administration Controller (TSM)',
    serviceName: 'tabadmincontroller',
    shortName: 'TSM Controller',
    tier: 'control-plane',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8850 (TSM Web UI / API)',
    multiNodeRole: 'node1-control',
    haBehavior: 'Runs ONLY on Node 1 (Initial Node). If Node 1 goes offline, running Tableau user workloads on Nodes 2+ can continue briefly, but TSM CLI/Web UI administration is unavailable until restored.',
    simpleSummary:
      'The administrative control tower of Tableau Server. Powers the TSM Web UI (port 8850) and all `tsm` CLI commands—managing topology changes, backups, ziplogs, and upgrades.',
    architectureRole:
      'Control-plane orchestrator that validates pending configuration changes, coordinates service restarts, and runs backup/restore/ziplogs workflows.',
    keyResponsibilities: [
      'Hosts the TSM Web UI and REST API on port 8850.',
      'Orchestrates `tsm start`, `tsm stop`, `tsm pending-changes apply`, and topology updates.',
      'Executes `tsm maintenance backup`, `restore`, and cross-node `ziplogs`.',
      'Communicates with Node Agents (`tabadminagent`) on every cluster node.',
    ],
    dependsOn: ['coordination', 'licenseservice', 'clientfileservice'],
    failureModes: {
      error: {
        symptom: '`tsm` CLI returns "Could not connect to TSM Controller at port 8850" or pending-changes apply fails.',
        userImpact: 'Admins cannot manage Tableau Server, run backups, or collect ziplogs (end-user dashboards may still stay up!).',
        likelyCauses: [
          'tabadmincontroller OS service crashed or failed to bind port 8850.',
          'Coordination Service lost quorum, preventing TSM from reading cluster config.',
          'Expired internal TSM self-signed TLS certificate.',
        ],
        immediateAction: 'Check OS service status for tabadmincontroller_0 and inspect tabadmincontroller_node1-0.log.',
      },
      unavailable: {
        symptom: 'TSM commands hang waiting on a locked job or unreachable worker node agent.',
        userImpact: 'New TSM commands are queued/rejected until the active TSM job finishes or times out.',
        likelyCauses: [
          'A long-running backup, ziplogs, or topology apply job is still executing.',
          'One worker node is offline so tabadminagent is not responding.',
        ],
        immediateAction: 'Run tsm jobs list to inspect running/stuck jobs; check worker node network connectivity.',
      },
      down: {
        symptom: 'Port 8850 refuses connections; all tsm commands fail immediately.',
        userImpact: 'Complete loss of administrative control; automated backup scripts fail.',
        likelyCauses: [
          'Node 1 disk full or systemd/Windows service stopped.',
          'Corrupted TSM configuration or Java runtime error.',
        ],
        immediateAction: 'Verify disk space on Node 1, check tabadmincontroller OS service, and inspect startup logs.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/tabadmincontroller/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\tabadmincontroller\\'],
      primaryFiles: ['tabadmincontroller_node1-0.log', 'tabadminagent_node*.log'],
      notes: 'Every failed `tsm` command logs its exact Job ID and failing step inside tabadmincontroller_node1-0.log.',
    },
    keywords: [
      { term: 'Could not connect to TSM Controller', meaning: 'tabadmincontroller is down or port 8850 is blocked.', severity: 'critical' },
      { term: 'Job failed', meaning: 'Marks exact step inside a TSM backup, topology, or apply-changes job that aborted.', severity: 'critical' },
      { term: 'Unable to communicate with node', meaning: 'tabadminagent on a worker node is down or firewall blocks inter-node ports.', severity: 'critical' },
      { term: 'ZooKeeper connection lost', meaning: 'TSM cannot read or write cluster state due to Coordination Service failure.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm jobs list', description: 'List recent and currently executing TSM control-plane jobs' },
      { cmd: 'tsm jobs status -i <job_id>', description: 'Inspect detailed progress or failure reason of a TSM job' },
      { cmd: 'tsm maintenance ziplogs -a', description: 'Collect full multi-node diagnostic log archive' },
    ],
    triageSteps: [
      { id: 'tsm-1', step: 'Verify OS-level TSM services on Node 1', detail: 'Check systemd (systemctl --user status) on Linux or Windows Services for Tableau Server Administration Controller.' },
      { id: 'tsm-2', step: 'Check tabadmincontroller_node1-0.log', detail: 'Look for the exact failing job step, ZooKeeper error, or unreachable worker node.' },
      { id: 'tsm-3', step: 'Confirm port 8850 & worker tabadminagent reachability', detail: 'Verify Node 1 can reach tabadminagent on all worker nodes without firewall drops.' },
    ],
  },
  {
    id: 'coordination',
    name: 'Coordination Service (ZooKeeper)',
    serviceName: 'appzookeeper',
    shortName: 'Coordination',
    tier: 'control-plane',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Client, Peer, Election)',
    multiNodeRole: 'all-nodes',
    haBehavior: 'CRITICAL QUORUM RULE: Always deploy an ODD number of instances (1, 3, or 5). A 3-node ensemble tolerates 1 node loss; 5-node tolerates 2. Never run 2 or 4 nodes!',
    simpleSummary:
      'The cluster consensus coordinator (Apache ZooKeeper). Tracks which services are alive, stores live topology state, and elects leaders so multi-node clusters stay in sync.',
    architectureRole:
      'Distributed consensus store (ZooKeeper ensemble). The foundational nervous system of Tableau Server—loss of quorum freezes cluster coordination.',
    keyResponsibilities: [
      'Maintains real-time service registry and dynamic port map for every Tableau process.',
      'Stores active cluster configuration and topology metadata.',
      'Provides distributed locking and leader election for Cluster Controller and Repository failover.',
      'Ensures split-brain prevention via strict majority quorum ((N/2) + 1).',
    ],
    dependsOn: [],
    failureModes: {
      error: {
        symptom: 'Coordination Service enters Error; multiple services across nodes lose discovery and TSM commands fail.',
        userImpact: 'Cluster enters degraded state; failovers cannot occur and services fail to restart.',
        likelyCauses: [
          'Network latency or VMware vMotion pause exceeded ZooKeeper tickTime/session timeout.',
          'Disk I/O latency stalled ZooKeeper transaction log (fsync) writes.',
          'NTP clock drift or firewall blocking peer/election ports between ensemble nodes.',
        ],
        immediateAction: 'Check ensemble quorum status, verify disk latency and free space, and inspect appzookeeper_node*.log.',
      },
      unavailable: {
        symptom: 'Ensemble lost majority quorum (e.g., 2 of 3 coordination nodes down); remaining node cannot serve writes.',
        userImpact: 'TSM freezes, service discovery stalls, and HA Repository failover cannot trigger.',
        likelyCauses: [
          'Majority of Coordination nodes went offline or network partition split the cluster.',
        ],
        immediateAction: 'Restore offline Coordination node(s) immediately to re-establish majority quorum before deploying a new ensemble.',
      },
      down: {
        symptom: 'All Coordination Service nodes down; Tableau Server cannot start or coordinate any processes.',
        userImpact: 'Total cluster control-plane and service discovery outage.',
        likelyCauses: [
          'Disk full on transaction log directory or corrupted ZooKeeper snapshot.',
        ],
        immediateAction: 'Verify disk space and inspect appzookeeper logs; if unrecoverable, clean/redeploy coordination ensemble via TSM.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/appzookeeper/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\appzookeeper\\'],
      primaryFiles: ['appzookeeper_node*.log', 'zookeeper*.log'],
      notes: 'Look for fsync warnings (>1000ms)—slow disk I/O or VMware snapshot pauses are classic silent killers of ZooKeeper stability.',
    },
    keywords: [
      { term: 'fsync-ing the write ahead log', meaning: 'Disk latency is too slow; ZooKeeper heartbeat timeouts and quorum loss imminent.', severity: 'critical' },
      { term: 'Cannot open channel to', meaning: 'Network/firewall block or offline peer node in the ZooKeeper ensemble.', severity: 'critical' },
      { term: 'Client session timed out', meaning: 'Network spike, GC pause, or VM pause broke a service heartbeat.', severity: 'warning' },
      { term: 'LOOKING', meaning: 'Node is stuck in leader election because majority quorum is not met.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm topology list-nodes -v', description: 'Verify odd-number Coordination Service ensemble placement (1, 3, or 5)' },
      { cmd: 'tsm topology deploy-coordination-service -n node1,node2,node3', description: 'Deploy a 3-node HA Coordination Service ensemble' },
      { cmd: 'tsm topology cleanup-coordination-service', description: 'Remove old coordination ensemble after migrating to a new one' },
    ],
    triageSteps: [
      { id: 'zk-1', step: 'Count healthy Coordination nodes vs. quorum threshold', detail: '3-node ensemble needs >=2 healthy; 5-node needs >=3 healthy.' },
      { id: 'zk-2', step: 'Inspect appzookeeper logs for fsync or LOOKING', detail: 'Slow disk fsync or VMware vMotion pauses directly cause leader election storms.' },
      { id: 'zk-3', step: 'Verify NTP clock sync and inter-node firewalls', detail: 'Ensure zero packet drops and synced clocks across all ensemble nodes.' },
    ],
  },
  {
    id: 'clustercontroller',
    name: 'Cluster Controller',
    serviceName: 'clustercontroller',
    shortName: 'Cluster Ctrl',
    tier: 'control-plane',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '8000-9000 (Dynamic)',
    multiNodeRole: 'all-nodes',
    haBehavior: 'Runs automatically on every node that hosts Repository or File Store (and Node 1). Monitors PostgreSQL health and triggers automatic Active/Passive failover.',
    simpleSummary:
      'The cluster health watchdog. Monitors Tableau components on every node, detects when the Active Repository fails, and automatically promotes the Passive Repository.',
    architectureRole:
      'Node-level health monitor and automated HA failover coordinator working hand-in-hand with ZooKeeper.',
    keyResponsibilities: [
      'Continuously monitors status of Repository, File Store, and local node processes.',
      'Reports real-time health status to TSM (`tsm status -v`).',
      'Automatically executes Active-to-Passive PostgreSQL failover in HA clusters.',
      'Restarts crashed Tableau processes automatically when safe.',
    ],
    dependsOn: ['coordination'],
    failureModes: {
      error: {
        symptom: 'Cluster Controller shows Error; `tsm status -v` reports Unknown/Error states and auto-failover is disabled.',
        userImpact: 'Loss of automated Repository HA failover and inaccurate status reporting.',
        likelyCauses: [
          'Lost communication with Coordination Service (ZooKeeper).',
          'Corrupted local cluster state or disk full.',
        ],
        immediateAction: 'Verify ZooKeeper quorum and check clustercontroller_node*.log for failover or heartbeat exceptions.',
      },
      unavailable: {
        symptom: 'Status checks lag or fail intermittently for one node.',
        userImpact: 'Delayed failure detection on the affected node.',
        likelyCauses: [
          'Severe CPU starvation or network partition isolating the node.',
        ],
        immediateAction: 'Check host CPU/network metrics and verify node-to-node connectivity.',
      },
      down: {
        symptom: 'Cluster Controller stopped on a node; TSM cannot verify local Repository/File Store health.',
        userImpact: 'Node appears degraded/unresponsive in TSM; HA failover cannot trigger from that node.',
        likelyCauses: [
          'OS service stopped or JVM crash.',
        ],
        immediateAction: 'Inspect clustercontroller logs and check OS-level Tableau service health.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/clustercontroller/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\clustercontroller\\'],
      primaryFiles: ['clustercontroller_node*.log'],
      notes: 'This is the #1 log to read when investigating why an unexpected PostgreSQL Repository failover occurred.',
    },
    keywords: [
      { term: 'Initiating failover', meaning: 'Cluster Controller detected Active Repository failure and started promoting Passive.', severity: 'critical' },
      { term: 'Fencing', meaning: 'Old Active Repository is being demoted/isolated to prevent split-brain.', severity: 'warning' },
      { term: 'Heartbeat lost', meaning: 'A node stopped responding within the cluster timeout threshold.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm status -v', description: 'View live health reported by Cluster Controllers' },
      { cmd: 'tsm topology failover-repository', description: 'Trigger controlled Repository failover' },
    ],
    triageSteps: [
      { id: 'cc-1', step: 'Check clustercontroller_node*.log around outage timestamp', detail: 'Identify which heartbeat failed and whether failover succeeded cleanly.' },
      { id: 'cc-2', step: 'Verify Coordination Service quorum', detail: 'Cluster Controller requires ZooKeeper consensus before promoting a Passive Repository.' },
    ],
  },
  {
    id: 'licenseservice',
    name: 'License Manager',
    serviceName: 'licenseservice',
    shortName: 'License Mgr',
    tier: 'control-plane',
    multiInstance: false,
    requiresLicense: false,
    defaultPorts: '27000-27009 (FlexNet)',
    multiNodeRole: 'node1-control',
    haBehavior: 'Runs on the Initial Node (Node 1). Licensed processes (VizQL, Backgrounder, Data Server) tolerate brief outages (grace window) before shutting down if License Manager stays unreachable.',
    simpleSummary:
      'Validates your Tableau Server product keys (Role-based or Core-based, Advanced Management, Data Management) and authorizes licensed processes to start and run.',
    architectureRole:
      'FlexNet / ATR licensing validation service governing process entitlement across the entire cluster.',
    keyResponsibilities: [
      'Activates, refreshes, and validates Tableau Server product keys (FlexNet or Server ATR).',
      'Authorizes licensed processes (VizQL, Backgrounder, Data Server, Prep Conductor) to operate.',
      'Reports Creator, Explorer, Viewer seat counts and core capacity to VizPortal and TSM.',
    ],
    dependsOn: ['coordination'],
    failureModes: {
      error: {
        symptom: 'License Manager in Error; TSM reports "No valid license found" or licensed services refuse to start.',
        userImpact: 'If grace period expires or server restarts, VizQL, Backgrounder, and VizPortal will refuse to run.',
        likelyCauses: [
          'VM hardware change (MAC address, UUID, CPU change) broke FlexNet trusted storage binding (especially on cloud VMs without Server ATR!).',
          'License key expired or Server ATR could not reach atr.licensing.tableau.com (port 443) to renew lease.',
          'FlexNet port 27000-27009 blocked between worker nodes and Node 1.',
        ],
        immediateAction: 'Run tsm licenses list; verify outbound HTTPS access (if ATR) or inspect licenseservice logs for FlexNet trusted storage errors.',
      },
      unavailable: {
        symptom: 'Worker nodes log intermittent license check failures during network blips.',
        userImpact: 'Server runs inside temporary grace period; restarts will fail until connectivity returns.',
        likelyCauses: [
          'Firewall blocking ports 27000-27009 from worker nodes to Node 1.',
        ],
        immediateAction: 'Open ports 27000-27009 between all cluster nodes and Node 1.',
      },
      down: {
        symptom: 'License Manager stopped; `tsm start` aborts with unlicensed server error.',
        userImpact: 'Tableau Server cannot start or authorize licensed processes.',
        likelyCauses: [
          'Corrupted FlexNet trusted storage or expired ATR lease in air-gapped network.',
        ],
        immediateAction: 'Inspect licenseservice logs, check ATR connectivity, or deactivate/reactivate key if FlexNet storage broke.',
      },
    },
    logs: {
      linux: ['/var/opt/tableau/tableau_server/data/tabsvc/logs/licenseservice/'],
      windows: ['C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\licenseservice\\'],
      primaryFiles: ['licenseservice_node1-0.log', 'lmgrd*.log'],
      notes: 'On AWS/Azure/GCP dynamic VMs, always use Server ATR (Authorization-to-Run) instead of legacy FlexNet to avoid MAC/UUID license invalidation.',
    },
    keywords: [
      { term: 'Trusted Storage', meaning: 'FlexNet license file corrupted or invalidated by VM hardware/MAC change.', severity: 'critical' },
      { term: 'ATR lease expired', meaning: 'Server ATR could not reach Tableau licensing cloud over HTTPS 443.', severity: 'critical' },
      { term: 'Cannot connect to license server', meaning: 'Ports 27000-27009 blocked between worker node and Node 1.', severity: 'critical' },
      { term: 'License expired', meaning: 'Subscription term ended; refresh or activate renewed product key.', severity: 'critical' },
    ],
    tsmCommands: [
      { cmd: 'tsm licenses list', description: 'Display all active keys, seat counts, and expiration dates' },
      { cmd: 'tsm licenses refresh', description: 'Refresh active license entitlements from Tableau licensing servers' },
      { cmd: 'tsm licenses activate -k <PRODUCT_KEY>', description: 'Activate a new or renewed product key' },
    ],
    triageSteps: [
      { id: 'lic-1', step: 'Run tsm licenses list', detail: 'Confirm product keys are present, valid, and not expired.' },
      { id: 'lic-2', step: 'Check Server ATR outbound HTTPS (443) or FlexNet ports (27000-27009)', detail: 'Cloud/proxy blocks on atr.licensing.tableau.com cause silent lease expiry.' },
      { id: 'lic-3', step: 'Audit recent VM hardware/MAC/vMotion changes', detail: 'Legacy FlexNet breaks on VM clone/resize; switch to Server ATR for cloud/VMware.' },
    ],
  },
];

export function getProcessById(id: string): TableauProcess | undefined {
  return TABLEAU_PROCESSES.find((p) => p.id === id);
}

/**
 * Computes direct downstream processes that depend on a given process ID.
 */
export function getDirectDependents(processId: string): TableauProcess[] {
  return TABLEAU_PROCESSES.filter((p) => p.dependsOn.includes(processId));
}

/**
 * Computes transitive blast radius (all downstream processes impacted if `processId` goes down).
 */
export function getBlastRadiusIds(processId: string): string[] {
  const visited = new Set<string>();
  const queue = [processId];

  while (queue.length > 0) {
    const current = queue.shift()!;
    const dependents = TABLEAU_PROCESSES.filter((p) => p.dependsOn.includes(current));
    for (const dep of dependents) {
      if (!visited.has(dep.id) && dep.id !== processId) {
        visited.add(dep.id);
        queue.push(dep.id);
      }
    }
  }
  return Array.from(visited);
}
