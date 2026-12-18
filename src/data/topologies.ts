import { TopologySection } from '../types/tableau';

export const TOPOLOGY_GUIDES: Record<'single-node' | 'multi-node', TopologySection> = {
  'single-node': {
    id: 'single-node',
    title: 'Single-Node Architecture',
    subtitle: 'All Tableau Server control-plane, visualization, background, and storage services co-located on one host.',
    summary:
      'Best suited for departmental deployments, DEV/QA/UAT staging environments, and small production teams where simplicity outweighs zero-downtime High Availability. Because every process shares the same CPU, RAM, and disk I/O pool, resource contention is the primary troubleshooting driver.',
    recommendedFor: 'Up to ~100–300 active users, Dev/Test/Sandbox environments, low-overhead administration.',
    quorumRule: '1 Coordination Service (ZooKeeper) instance on Node 1 — no failover quorum.',
    nodeCards: [
      {
        nodeLabel: 'Node 1 (All-in-One Host)',
        role: 'Control Plane + Web + Viz + Background + Data',
        processes: [
          'Gateway (Apache)',
          'VizPortal',
          'VizQL Server (2–4)',
          'Backgrounder (2)',
          'Data Server (2)',
          'Data Engine (Hyper)',
          'Cache Server',
          'Search & Browse',
          'Repository (PostgreSQL)',
          'File Store',
          'TSM Controller & ZooKeeper',
          'License Manager',
        ],
        sizingHint: 'Minimum 8 vCPU / 64 GB RAM (16 vCPU / 128 GB RAM recommended for production)',
        criticalNote: 'Single point of failure: OS reboots, patching, or disk exhaustion halt all users and scheduled extracts simultaneously.',
      },
    ],
    keyCharacteristics: [
      {
        title: 'Shared Resource Contention (Noisy Neighbor)',
        detail:
          'Heavy morning Backgrounder extract refreshes compete directly for CPU cores, RAM, and disk I/O against interactive VizQL dashboard users. Staggering extract schedules to off-peak hours is mandatory.',
      },
      {
        title: 'Zero Network Replication Overhead',
        detail:
          'Because PostgreSQL, File Store, Cache Server, and VizQL sit on loopback/local disk, there is zero inter-node replication lag, no NTP clock drift between nodes, and simpler firewall rules (only 80, 443, and 8850 externally).',
      },
      {
        title: 'Built-In Process Self-Healing',
        detail:
          'Cluster Controller monitors processes locally and automatically restarts crashed VizQL or Backgrounder instances. However, hardware, OS, or disk-full failures require full host recovery.',
      },
      {
        title: 'Local Disk Space Is Critical',
        detail:
          'PostgreSQL WAL files, Hyper temp spills, .hyper extracts, and daily logs share the same storage volume. Crossing 95% disk usage halts PostgreSQL and Elastic Server abruptly.',
      },
    ],
    commonOutages: [
      {
        scenario: 'Morning Slowness / "Session ended by server" Spikes',
        rootCause: 'Backgrounder extract refreshes saturate CPU and Hyper RAM at 8:00 AM while executives open dashboards.',
        logsToCheck: 'vizqlserver/nativeapi_vizqlserver*.txt, hyper/hyperd.log, backgrounder/backgrounder_node1*.log',
        resolution: 'Move large extract refreshes to off-peak windows, cap Backgrounder count to <= 2 on 8-core boxes, or scale out to a dedicated Backgrounder node.',
      },
      {
        scenario: 'Sudden Full Server Outage (Repository & Services Down)',
        rootCause: 'Tableau data drive hit 100% disk utilization from uncleaned logs, large Hyper temp files, or runaway backups.',
        logsToCheck: 'pgsql/postgresql-*.log ("PANIC: could not write to file pg_wal"), elasticserver logs',
        resolution: 'Free disk space by removing old manual backups/ziplogs and running `tsm maintenance cleanup -a`. Never delete pg_wal files manually.',
      },
      {
        scenario: 'TSM Port 8850 or Gateway Port 443 Fails to Start',
        rootCause: 'Host firewall, IIS/nginx port conflict, or expired external SSL certificate after renewal.',
        logsToCheck: 'httpd/startup.log, httpd/error.log, tabadmincontroller/tabadmincontroller_node1-0.log',
        resolution: 'Verify port bindings with ss/netstat, confirm valid PEM certificate chain + private key match, and reapply via TSM.',
      },
    ],
    operationalCommands: [
      { cmd: 'tsm status -v', description: 'Inspect health of all local processes' },
      { cmd: 'tsm maintenance cleanup -a', description: 'Safely purge old logs, temp files, and HTTP request bloat' },
      { cmd: 'tsm maintenance backup -f tableau_backup -d', description: 'Create timestamped full Repository + File Store backup' },
      { cmd: 'tsm maintenance ziplogs -f logs.zip -d', description: 'Bundle all local service logs for root-cause analysis' },
    ],
  },
  'multi-node': {
    id: 'multi-node',
    title: 'Multi-Node (Distributed & HA) Architecture',
    subtitle: 'Workloads isolated across specialized nodes with redundant repositories, odd-node ZooKeeper quorum, and external load balancing.',
    summary:
      'Built for mission-critical enterprise deployments requiring High Availability (zero single point of failure for user workloads) and linear horizontal scalability. Isolating interactive VizQL from heavy Backgrounder jobs prevents noisy-neighbor slowdowns—while introducing distributed networking, quorum, NTP sync, and replication troubleshooting.',
    recommendedFor: 'Enterprise production (300 to 50,000+ users), SLA-backed HA environments, heavy extract + interactive workloads.',
    quorumRule: 'Odd-number Coordination Service ensemble (3 nodes tolerates 1 failure; 5 nodes tolerates 2 failures).',
    nodeCards: [
      {
        nodeLabel: 'Node 1 — Initial & Control Plane',
        role: 'TSM Controller + License Mgr + Coordination #1',
        processes: [
          'TSM Administration Controller (8850)',
          'License Manager (27000–27009)',
          'Coordination Service #1',
          'Client File Service #1',
          'Messaging Service (ActiveMQ)',
          'Gateway (optional behind LB)',
        ],
        sizingHint: '8 vCPU / 32–64 GB RAM (lightweight if isolated strictly to control-plane)',
        criticalNote: 'Node 1 hosts TSM and Licensing. If Node 1 fails, user workloads on Nodes 2+ keep running during the license grace window, but TSM CLI/UI is unavailable.',
      },
      {
        nodeLabel: 'Nodes 2 & 3 — Interactive Application Tier',
        role: 'VizQL + VizPortal + Data Server + Cache + Search',
        processes: [
          'Gateway (behind External LB)',
          'Application Server (VizPortal)',
          'VizQL Server (4+ per node)',
          'Data Server (2+ per node)',
          'Cache Server (Redis)',
          'Search & Browse (Solr)',
          'Coordination Service #2 & #3',
        ],
        sizingHint: '16–32 vCPU / 128–256 GB RAM per interactive node',
        criticalNote: 'Identical ODBC/JDBC database drivers MUST be installed on every VizQL and Data Server node to prevent intermittent node-specific query errors.',
      },
      {
        nodeLabel: 'Nodes 4 & 5 — Data & Backgrounder Tier',
        role: 'Active/Passive Repository + File Store + Backgrounder + Hyper',
        processes: [
          'Repository (Active on N4, Passive on N5)',
          'File Store (Local HA or External NFS/SMB)',
          'Backgrounder (4–8 instances)',
          'Data Engine (Hyper)',
          'Prep Conductor / Flow Processor',
          'Cluster Controller',
        ],
        sizingHint: '16+ vCPU / 128+ GB RAM + Fast SSD/NVMe storage (or External Repo + External File Store)',
        criticalNote: 'Isolating Backgrounders here guarantees massive extract refreshes never impact interactive VizQL dashboard latency.',
      },
    ],
    keyCharacteristics: [
      {
        title: 'Coordination Ensemble Quorum (1, 3, or 5 Nodes)',
        detail:
          'Apache ZooKeeper requires a strict majority ((N/2) + 1). Never run 2 or 4 Coordination nodes—a 2-node ensemble has zero fault tolerance (losing 1 loses majority). Always deploy 3 (or 5) Coordination + Client File Service instances across distinct fault domains.',
      },
      {
        title: 'Active / Passive Repository Failover',
        detail:
          'Cluster Controller monitors the Active PostgreSQL Repository via ZooKeeper and automatically promotes the Passive Repository if Active fails. Verify streaming replication lag and port 8060/8061 rules regularly.',
      },
      {
        title: 'File Store Replication vs. External File Store',
        detail:
          'In local multi-node HA, every refreshed .hyper extract replicates over the LAN to all File Store nodes—consuming heavy bandwidth. Advanced Management allows External File Store (EFS/NetApp/Filestore/SAN) to eliminate replication entirely.',
      },
      {
        title: 'Strict NTP Clock Sync & Distributed Ziplogs',
        detail:
          'Even minor clock skew (>60s) between nodes breaks SAML authentication, ZooKeeper heartbeats, and log correlation. Always use `tsm maintenance ziplogs` so TSM aggregates logs across every node into one archive.',
      },
    ],
    commonOutages: [
      {
        scenario: 'Cluster Enters Degraded State / TSM Freezes After Losing 2 of 3 Nodes',
        rootCause: 'Coordination Service lost majority quorum (< 2 of 3 alive), halting service discovery and Cluster Controller.',
        logsToCheck: 'appzookeeper/appzookeeper_node*.log ("LOOKING", "Cannot open channel"), tabadmincontroller_node1-0.log',
        resolution: 'Bring at least one failed Coordination node back online to restore 2/3 quorum; never redeploy ensemble before attempting node recovery.',
      },
      {
        scenario: 'Intermittent Dashboard Errors Affecting ~50% of Users',
        rootCause: 'Missing ODBC/JDBC driver on one VizQL/Data Server node, or broken sticky sessions on the External Load Balancer.',
        logsToCheck: 'httpd/access.*.log (compare node handling), vizqlserver/tabprotosrv*.txt on each node',
        resolution: 'Identify failing node via LB/Gateway logs, verify identical driver versions across all worker nodes, and confirm LB health checks remove unhealthy Gateways.',
      },
      {
        scenario: 'File Store Stuck in "Synchronizing" After Node Reboot',
        rootCause: 'Massive extract backlog, saturated inter-node NIC, or antivirus locking .hyper files during replication.',
        logsToCheck: 'filestore/filestore_node*.log on both healthy and syncing nodes',
        resolution: 'Check disk space and network throughput between nodes, verify AV exclusions on tabsvc/dataengine, and let replication catch up without premature restarts.',
      },
      {
        scenario: 'Unexpected PostgreSQL Repository Failover Storm',
        rootCause: 'Transient network partition, VMware vMotion freeze, or high disk fsync latency caused Cluster Controller to think Active died.',
        logsToCheck: 'clustercontroller/clustercontroller_node*.log ("Initiating failover"), pgsql/postgresql-*.log',
        resolution: 'Inspect underlying network/hypervisor latency, disable live vMotion on Repository/ZooKeeper VMs, and verify Passive resync completed.',
      },
    ],
    operationalCommands: [
      { cmd: 'tsm topology list-nodes -v', description: 'Audit process distribution, node roles, and Coordination ensemble' },
      { cmd: 'tsm topology failover-repository', description: 'Manually switch Active and Passive Repository roles for planned patching' },
      { cmd: 'tsm maintenance ziplogs -a -f cluster_logs.zip', description: 'Aggregate synchronized logs across ALL nodes into a single archive' },
      { cmd: 'tsm topology deploy-coordination-service -n node1,node2,node3', description: 'Promote single-node Coordination Service to a 3-node HA ensemble' },
    ],
  },
};
