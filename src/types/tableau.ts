export type ProcessTier =
  | 'web-gateway'
  | 'application'
  | 'data-query'
  | 'storage-state'
  | 'control-plane';

export type ProcessState = 'healthy' | 'error' | 'unavailable' | 'down';

export type TopologyMode = 'single-node' | 'multi-node';

export type PlatformId = 'on-prem' | 'aws' | 'azure' | 'gcp' | 'vmware';

export type OsType = 'linux' | 'windows';

export type FlowId = 'view-load' | 'extract-refresh' | 'auth-browse' | 'tsm-failover';

export type NavView =
  | 'flows'
  | 'case-briefs'
  | 'topology'
  | 'tsm'
  | 'known-issues'
  | 'tableau-cloud'
  | 'tableau-next'
  | 'tableau-crm'
  | 'runbook'
  | 'nodes'
  | 'platforms'
  | 'workspace';

export interface OfficialDocRef {
  title: string;
  linuxUrl: string;
  windowsUrl: string;
  articleCode?: string;
}

export interface FailureDetail {
  symptom: string;
  userImpact: string;
  likelyCauses: string[];
  immediateAction: string;
}

export interface LogKeyword {
  term: string;
  meaning: string;
  severity: 'critical' | 'warning' | 'info';
}

export interface TsmCommand {
  cmd: string;
  description: string;
}

export interface TriageStep {
  id: string;
  step: string;
  detail: string;
}

export interface TableauProcess {
  id: string;
  name: string;
  serviceName: string;
  shortName: string;
  tier: ProcessTier;
  multiInstance: boolean;
  requiresLicense: boolean;
  defaultPorts: string;
  multiNodeRole: 'node1-control' | 'node2-app' | 'node3-data' | 'all-nodes';
  haBehavior: string;
  simpleSummary: string;
  architectureRole: string;
  keyResponsibilities: string[];
  dependsOn: string[];
  failureModes: {
    error: FailureDetail;
    unavailable: FailureDetail;
    down: FailureDetail;
  };
  logs: {
    linux: string[];
    windows: string[];
    primaryFiles: string[];
    notes: string;
  };
  keywords: LogKeyword[];
  tsmCommands: TsmCommand[];
  triageSteps: TriageStep[];
}

export interface ProcessFlowHop {
  stepNumber: number;
  title: string;
  fromLabel: string;
  toLabel: string;
  processId: string | null;
  tier: ProcessTier | 'client';
  protocolPort: string;
  description: string;
  logToInspect: string;
  failureSignal: string;
}

export interface OfficialProcessFlow {
  id: FlowId;
  title: string;
  shortLabel: string;
  summary: string;
  trigger: string;
  outcome: string;
  involvedProcessIds: string[];
  officialDocs: OfficialDocRef[];
  hops: ProcessFlowHop[];
}

export interface KnowledgeBaseArticle {
  id: string;
  title: string;
  category:
    | 'Service Outage'
    | 'Authentication & SSO'
    | 'Extracts & Storage'
    | 'TSM & Diagnostics'
    | 'Licensing & HA';
  source: string;
  symptom: string;
  rootCause: string;
  resolutionSteps: string[];
  affectedProcessIds: string[];
  keywords: string[];
  linuxUrl: string;
  windowsUrl: string;
}

export type TableauProduct =
  | 'Tableau Server'
  | 'Tableau Cloud'
  | 'Tableau Desktop'
  | 'Tableau Prep Builder'
  | 'Tableau Bridge'
  | 'Tableau Mobile'
  | 'Tableau Pulse'
  | 'Tableau Next'
  | 'Tableau CRM';

export type KnownIssueStatus =
  | 'In Review'
  | 'Solution in Progress'
  | 'Solution Scheduled'
  | 'Solution Deployed';

export interface TableauKnownIssue {
  id: string;
  product: TableauProduct;
  salesforceCategory: string;
  title: string;
  status: KnownIssueStatus;
  workaroundAvailable: boolean;
  affectedVersions: string;
  fixedIn: string;
  summary: string;
  symptom: string;
  rootCause: string;
  workaroundSteps: string[];
  relatedProcessId?: string;
  suggestedTsmCommand?: string;
  officialHelpUrl: string;
  officialIssuesPortalUrl: string;
  officialDocTitle: string;
  keywords: string[];
  syncSource?: 'verified-baseline' | 'live-salesforce-sync';
  lastUpdated?: string;
}

export type TsmCategory =
  | 'status'
  | 'import-export'
  | 'configuration'
  | 'maintenance'
  | 'topology'
  | 'security-licensing';

export interface TsmParamDefinition {
  key: string;
  label: string;
  flag: string;
  type: 'select' | 'text' | 'number';
  defaultValue: string;
  placeholder?: string;
  options?: { value: string; label: string }[];
  optional?: boolean;
}

export interface TsmCommandTemplate {
  id: string;
  category: TsmCategory;
  name: string;
  baseCommand: string;
  summary: string;
  requiresPendingApply: boolean;
  requiresRestart: boolean;
  params: TsmParamDefinition[];
  officialDocSlug: string;
}

export interface ProductionTsmCommand {
  id: string;
  category: TsmCategory;
  title: string;
  syntax: string;
  example: string;
  purpose: string;
  productionNote: string;
  officialDocSlug: string;
}

export type ClusterPresetId = 'healthy-ha' | 'repo-disk-full' | 'pending-config' | 'runas-expired';

export interface SimulatedClusterState {
  presetId: ClusterPresetId;
  serverRunning: boolean;
  activeRepoNode: 'node1' | 'node2';
  coordQuorumHealthy: boolean;
  diskFreePct: number;
  runAsValid: boolean;
  pendingChanges: Record<string, string>;
  appliedConfig: Record<string, string>;
  licenseMode: 'Server ATR' | 'FlexNet';
  licenseValid: boolean;
  degradedServices: string[];
}

export interface TopologySection {
  id: TopologyMode;
  title: string;
  subtitle: string;
  summary: string;
  recommendedFor: string;
  quorumRule: string;
  nodeCards: {
    nodeLabel: string;
    role: string;
    processes: string[];
    sizingHint: string;
    criticalNote: string;
  }[];
  keyCharacteristics: {
    title: string;
    detail: string;
  }[];
  commonOutages: {
    scenario: string;
    rootCause: string;
    logsToCheck: string;
    resolution: string;
  }[];
  operationalCommands: TsmCommand[];
}

export interface PlatformGuide {
  id: PlatformId;
  name: string;
  shortLabel: string;
  category: 'On-Premises' | 'Public Cloud' | 'Private Cloud / Virtualization';
  overview: string;
  computeLayer: string;
  loadBalancer: string;
  externalRepo: string;
  externalFileStore: string;
  networkSecurity: string;
  backupStrategy: string;
  architectureTiers: {
    tier: string;
    components: string;
    notes: string;
  }[];
  portChecklist: {
    port: string;
    protocol: string;
    purpose: string;
  }[];
  troubleshootingScenarios: {
    issue: string;
    symptoms: string;
    logKeywords: string[];
    diagnosis: string;
    fix: string;
  }[];
  bestPractices: string[];
}

export interface UserWorkspaceState {
  osPreference: OsType;
  themePreference: 'light' | 'dark';
  bookmarkedProcessIds: string[];
  completedChecklistIds: string[];
}

export interface SupportNote {
  id: string;
  ownerId: string;
  title: string;
  body: string;
  targetType: 'process' | 'topology' | 'platform' | 'general';
  targetId: string;
  environment: 'all' | PlatformId;
  createdAtMs: number;
  updatedAtMs: number;
}

export type CloudProductId = 'tableau-cloud' | 'tableau-next' | 'tableau-crm';

export interface CloudPlatformGuide {
  id: CloudProductId;
  name: string;
  formerName?: string;
  tagline: string;
  overview: string;
  whenToUse: string;
  architectureLayers: {
    layer: string;
    components: string;
    purpose: string;
  }[];
  liveCallScenarios: {
    issue: string;
    symptom: string;
    rootCause: string;
    liveCallSteps: string[];
    searchQuery: string;
  }[];
  quickChecklist: string[];
  officialDocs: {
    title: string;
    url: string;
  }[];
}

export type SupportDomainId = 'tsm' | 'auth' | 'extracts' | 'ha-disk' | 'cloud-next-crm';

export type RestartImpactLevel =
  | 'full-restart'
  | 'service-restart'
  | 'dynamic-online'
  | 'cloud-tenant-live';

export interface CaseBriefTopic {
  id: string;
  domain: SupportDomainId;
  title: string;
  shortLabel: string;
  thirtySecondSummary: string;
  mustKnowFirst: string[];
  commonTraps: string[];
  firstChecks: {
    step: string;
    commandOrLog: {
      linux: string;
      windows: string;
    };
  }[];
  relatedProcessIds: string[];
  relatedKnownIssueIds: string[];
  relatedImpactIds: string[];
}

export interface ConfigImpactScenario {
  id: string;
  domain: SupportDomainId;
  scenarioTitle: string;
  useCaseTrigger: string;
  configTarget: string;
  recommendedChange: string;
  beforeBaseline: string;
  afterChange: string;
  restartImpact: RestartImpactLevel;
  restartLabel: string;
  userSessionImpact: string;
  affectedProcesses: string[];
  resourceTradeoff: string;
  verificationCheck: string;
  rollbackAction: string;
  simulatorCommand?: string;
  officialDocUrl: string;
}

export interface TsmCommandImpactAdvisory {
  level: 'critical' | 'caution' | 'safe';
  headline: string;
  restartBehavior: string;
  sessionImpact: string;
  affectedScope: string;
  preChangeTip: string;
  rollbackTip: string;
}

