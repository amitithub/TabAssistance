import { OfficialDocRef, OsType, PlatformId, TopologyMode } from '../types/tableau';

const WIN_BASE = 'https://help.tableau.com/current/server/en-us';
const LINUX_BASE = 'https://help.tableau.com/current/server-linux/en-us';

function doc(title: string, slug: string, articleCode?: string): OfficialDocRef {
  return {
    title,
    windowsUrl: `${WIN_BASE}/${slug}`,
    linuxUrl: `${LINUX_BASE}/${slug}`,
    articleCode,
  };
}

export function getDocUrl(ref: OfficialDocRef, os: OsType): string {
  return os === 'linux' ? ref.linuxUrl : ref.windowsUrl;
}

export const CORE_OFFICIAL_DOCS: OfficialDocRef[] = [
  doc('Tableau Server Architecture Overview', 'architecture.htm'),
  doc('Tableau Server Processes Reference', 'processes.htm'),
  doc('Tableau Server Log File Locations', 'logs_loc.htm'),
  doc('Troubleshoot Server Processes (Down / Error / Unavailable)', 'troubleshoot_server_processes.htm'),
  doc('Collect Diagnostic Logs with TSM (ziplogs)', 'logs_archive.htm'),
  doc('Tableau Server High Availability Overview', 'server_high_availability_overview.htm'),
  doc('Tableau Server Enterprise Deployment Guide (EDG)', 'edg_overview.htm'),
];

export const PROCESS_OFFICIAL_DOCS: Record<string, OfficialDocRef[]> = {
  gateway: [
    doc('Tableau Server Gateway Process', 'server_process_gateway.htm'),
    doc('Configure External SSL & Load Balancer', 'ssl_config.htm'),
    doc('Tableau Server Log File Locations', 'logs_loc.htm'),
  ],
  clientfileservice: [
    doc('Tableau Server Client File Service', 'server_process_client-file-service.htm'),
    doc('Tableau Server Coordination Service & CFS', 'server_process_coordination_service.htm'),
  ],
  vizportal: [
    doc('Tableau Server Application Server (VizPortal)', 'server_process_application-server.htm'),
    doc('Authentication & SAML Configuration', 'saml.htm'),
    doc('Troubleshoot Server Processes', 'troubleshoot_server_processes.htm'),
  ],
  vizqlserver: [
    doc('Tableau Server VizQL Server Process', 'server_process_vizql-server.htm'),
    doc('Troubleshoot Server Processes', 'troubleshoot_server_processes.htm'),
    doc('Tableau Server Log File Locations', 'logs_loc.htm'),
  ],
  backgrounder: [
    doc('Tableau Server Backgrounder Process', 'server_process_backgrounder.htm'),
    doc('Workload Management via Node Roles', 'server_node_roles.htm'),
    doc('Troubleshoot Extract Refreshes', 'troubleshoot_extracts.htm'),
  ],
  searchserver: [
    doc('Tableau Server Search & Browse Process', 'server_process_search-and-browse.htm'),
    doc('Rebuild Search Index (tsm maintenance reindex-search)', 'cli_maintenance_tsm.htm'),
  ],
  askdata: [
    doc('Tableau Server Elastic Server Process', 'server_process_elastic-server.htm'),
    doc('Ask Data Server Administration', 'ask_data_admin.htm'),
  ],
  dataserver: [
    doc('Tableau Server Data Server Process', 'server_process_data-server.htm'),
    doc('Install Database Drivers', 'dbdriver.htm'),
  ],
  hyper: [
    doc('Tableau Server Data Engine (Hyper)', 'server_process_data-engine.htm'),
    doc('Data Engine Configuration & Antivirus Exclusions', 'av_exclusions.htm'),
  ],
  cacheserver: [
    doc('Tableau Server Cache Server Process', 'server_process_cache-server.htm'),
    doc('Configure Data Cache', 'config_cache.htm'),
  ],
  prepconductor: [
    doc('Tableau Prep Conductor Process', 'server_process_prep_conductor.htm'),
    doc('Configure Safe List for Input & Output Locations', 'prep_conductor_configure_network_shares.htm'),
  ],
  pgsql: [
    doc('Tableau Server Repository (PostgreSQL)', 'server_process_repository.htm'),
    doc('Tableau Server External Repository', 'external_repository.htm'),
    doc('Fail Over the Tableau Server Repository', 'server_baseline_config.htm'),
  ],
  filestore: [
    doc('Tableau Server File Store Process', 'server_process_file-store.htm'),
    doc('Tableau Server External File Store', 'external_filestore.htm'),
  ],
  activemq: [
    doc('Tableau Server Messaging Service', 'server_process_messaging-service.htm'),
    doc('Tableau Server Processes Reference', 'processes.htm'),
  ],
  tabadmincontroller: [
    doc('Tableau Server Administration Controller', 'server_process_admin-controller.htm'),
    doc('TSM Command Line Reference', 'tsm.htm'),
    doc('Tableau Server Log File Locations', 'logs_loc.htm'),
  ],
  coordination: [
    doc('Tableau Server Coordination Service (Ensemble)', 'server_process_coordination_service.htm'),
    doc('Deploy a Coordination Service Ensemble', 'distrib_ha_init_node_fail.htm'),
  ],
  clustercontroller: [
    doc('Tableau Server Cluster Controller', 'server_process_cluster-controller.htm'),
    doc('High Availability & Automatic Failover', 'server_high_availability_overview.htm'),
  ],
  licenseservice: [
    doc('Tableau Server License Manager', 'server_process_license-manager.htm'),
    doc('Activate Tableau Server Using Server ATR', 'server_atr.htm'),
  ],
};

export const TOPOLOGY_OFFICIAL_DOCS: Record<TopologyMode, OfficialDocRef[]> = {
  'single-node': [
    doc('Tableau Server Single-Node Architecture', 'architecture.htm'),
    doc('Minimum Hardware Requirements & Recommendations', 'server_hardware_min.htm'),
    doc('Troubleshoot Server Processes (15–30 min Self-Correction)', 'troubleshoot_server_processes.htm'),
  ],
  'multi-node': [
    doc('Distributed & High Availability Tableau Server Installations', 'distrib_ha.htm'),
    doc('Tableau Server High Availability Overview', 'server_high_availability_overview.htm'),
    doc('Deploy a Coordination Service Ensemble', 'distrib_ha_init_node_fail.htm'),
    doc('Tableau Server Ports Reference', 'ports.htm'),
  ],
};

export const PLATFORM_OFFICIAL_DOCS: Record<PlatformId, OfficialDocRef[]> = {
  'on-prem': [
    doc('Tableau Server Enterprise Deployment Guide', 'edg_overview.htm'),
    doc('Tableau Server Ports & Firewalls', 'ports.htm'),
    doc('Configure Kerberos SSO', 'kerberos.htm'),
    doc('Antivirus Exclusions for Tableau Server', 'av_exclusions.htm'),
  ],
  aws: [
    doc('Install Tableau Server on Amazon Web Services (AWS)', 'tsm_cloud_deploy.htm'),
    doc('External Repository on Amazon RDS PostgreSQL', 'external_repository.htm'),
    doc('External File Store on Amazon EFS', 'external_filestore.htm'),
    doc('Activate Tableau Server Using Server ATR', 'server_atr.htm'),
  ],
  azure: [
    doc('Install Tableau Server on Microsoft Azure', 'tsm_cloud_deploy.htm'),
    doc('External Repository on Azure Database for PostgreSQL', 'external_repository.htm'),
    doc('External File Store on Azure NetApp / Azure Files', 'external_filestore.htm'),
    doc('Configure SAML with Microsoft Entra ID', 'saml.htm'),
  ],
  gcp: [
    doc('Install Tableau Server on Google Cloud Platform (GCP)', 'tsm_cloud_deploy.htm'),
    doc('External Repository on Cloud SQL for PostgreSQL', 'external_repository.htm'),
    doc('External File Store on Google Cloud Filestore', 'external_filestore.htm'),
    doc('Configure Load Balancer & Health Checks', 'distrib_lb.htm'),
  ],
  vmware: [
    doc('Tableau Server in Virtualized Environments (VMware)', 'server_hardware_min.htm'),
    doc('Tableau Server High Availability & Fault Domains', 'server_high_availability_overview.htm'),
    doc('Backup & Restore Best Practices (Avoid VM Snapshots)', 'db_backup.htm'),
    doc('Activate Tableau Server Using Server ATR', 'server_atr.htm'),
  ],
};
