import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import App from '../App';
import { TABLEAU_PROCESSES } from '../data/processes';

describe('TabTriage Live — End-to-End Integration Tests', () => {
  it('displays TabTriage Live branding and Tableau-only navigation including Case Briefs & Impact', () => {
    render(<App />);
    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });
    expect(screen.getByRole('button', { name: /TabTriage Live/i })).toBeInTheDocument();
    expect(within(primaryNav).queryByRole('button', { name: /CI\/CD/i })).not.toBeInTheDocument();
    expect(within(primaryNav).getByRole('button', { name: /Case Briefs & Impact/i })).toBeInTheDocument();
    expect(within(primaryNav).getByRole('button', { name: /TSM CLI Simulator/i })).toBeInTheDocument();
    expect(within(primaryNav).getByRole('button', { name: /Runbook & KB Articles/i })).toBeInTheDocument();
  });

  it('renders simplified Homepage with Architecture Map/Mermaid/Tableau Public modes and rich inline process guide', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      screen.getByRole('heading', { name: /Tableau Server Architecture & Flows/i }),
    ).toBeInTheDocument();

    // Verify top-of-homepage Quick Case Briefs strip & 30-second inline pre-triage panel
    const quickBriefsRegion = screen.getByRole('region', {
      name: /Quick Case Topics and Must-Know Pre-Triage Essentials/i,
    });
    expect(
      within(quickBriefsRegion).getByRole('heading', {
        name: /Quick Case Briefs — Must-Know Before Troubleshooting/i,
      }),
    ).toBeInTheDocument();
    await user.click(within(quickBriefsRegion).getByRole('button', { name: /^Auth & SAML$/i }));
    expect(
      within(quickBriefsRegion).getByRole('heading', {
        name: /Authentication, SAML SSO, Trusted Proxies & SSL/i,
      }),
    ).toBeInTheDocument();
    expect(within(quickBriefsRegion).getByText(/Key Points to Know First/i)).toBeInTheDocument();

    // Verify onboarding guide & live-call value proposition + web search input
    expect(screen.getByRole('heading', { name: /How to Use This Workbench/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: /Why Use This vs\. Official Web Docs on Live Customer Calls/i,
      }),
    ).toBeInTheDocument();

    const topicInput = screen.getByRole('searchbox', {
      name: /Enter a specific Tableau topic to search on the web/i,
    });
    await user.type(topicInput, 'pg_wal');
    expect(screen.getByRole('link', { name: /Search Web/i })).toHaveAttribute(
      'href',
      expect.stringContaining('pg_wal'),
    );
    expect(screen.getByRole('button', { name: /Process: Repository/i })).toBeInTheDocument();

    // Verify 5-Tier Architecture Map renders and supports Focus Flow Only toggle
    const archMap = screen.getByRole('region', {
      name: /Interactive Tableau Server 5-Tier Architecture Map/i,
    });
    expect(archMap).toBeInTheDocument();
    await user.click(within(archMap).getByRole('button', { name: /Focus Flow Only/i }));
    expect(
      within(archMap).getByRole('button', { name: /Showing Flow Processes/i }),
    ).toBeInTheDocument();

    // Default flow is Step 1 / 6
    expect(screen.getByText(/Step 1 \/ 6/i)).toBeInTheDocument();

    // Select a specific process directly on the homepage and verify rich info appears immediately
    const processPicker = screen.getByLabelText(/Select Tableau process/i);
    await user.selectOptions(processPicker, 'pgsql');
    expect(
      screen.getByRole('heading', { name: /Repository \(PostgreSQL\)/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Dependencies & Blast Radius/i)).toBeInTheDocument();
    expect(screen.getByText(/Essential TSM Commands/i)).toBeInTheDocument();

    // Switch to Mermaid Flow tab and toggle Mermaid source
    await user.click(screen.getByRole('tab', { name: /Mermaid Flow/i }));
    expect(
      await screen.findByRole('heading', { name: /Interactive View & Dashboard Load Flow/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mermaid Code/i }));
    expect(screen.getByText(/flowchart TB/i)).toBeInTheDocument();

    // Switch to Extract Refresh flow
    await user.click(screen.getByRole('tab', { name: /Extract Refresh/i }));
    expect(
      screen.getByRole('heading', { name: /Scheduled Extract Refresh & Replication Flow/i }),
    ).toBeInTheDocument();

    // Switch to Tableau Public tab (Q9HRJNJM2)
    await user.click(screen.getByRole('tab', { name: /Tableau Public/i }));
    const iframe = screen.getByTitle(/Tableau Server Process Scenarios Interactive Flow/i);
    expect(iframe).toHaveAttribute('src', expect.stringContaining('TableauServerProcessScenarios'));
    const externalLink = screen.getByRole('link', { name: /Open on Tableau Public/i });
    expect(externalLink).toHaveAttribute('href', expect.stringContaining('Q9HRJNJM2'));

    // Jump back to built-in Mermaid flow
    await user.click(screen.getByRole('button', { name: /^Interactive View Load$/i }));
    expect(
      screen.getByRole('heading', { name: /Interactive View & Dashboard Load Flow/i }),
    ).toBeInTheDocument();

    // Type a command directly on the homepage quick CLI runner to jump into TSM Simulator
    const quickInput = screen.getByRole('textbox', {
      name: /Type a TSM command to run in simulator/i,
    });
    await user.type(quickInput, 'tsm settings import -f prod_server_config.json');
    await user.click(screen.getByRole('button', { name: /^Run CLI$/i }));

    const terminal = await screen.findByLabelText(/Simulated TSM Terminal Output/i);
    expect(
      await within(terminal).findByText(/3 keys staged from JSON import/i),
    ).toBeInTheDocument();
  });

  it('supports Topology Map Node Grid, Mermaid Dependency Graph, and fault simulation', async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });
    await user.click(within(primaryNav).getByRole('button', { name: /Process Topology Map/i }));

    expect(
      await screen.findByRole('heading', { name: /Tableau Server Process Topology Map/i }),
    ).toBeInTheDocument();

    // Switch to Single-Node topology
    await user.click(screen.getByRole('button', { name: /^Single-Node$/i }));
    expect(screen.getByText(/Node 1 — Single-Node All-in-One Host/i)).toBeInTheDocument();

    // Select Repository (PostgreSQL) and simulate Down state
    await user.click(screen.getByRole('button', { name: /Repository/i }));
    expect(
      screen.getByRole('heading', { name: /Repository \(PostgreSQL\)/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Down$/i }));
    expect(screen.getByText(/Simulated DOWN State — Immediate Triage/i)).toBeInTheDocument();

    // Switch to Mermaid Dependency Graph
    await user.click(screen.getByRole('button', { name: /Mermaid Graph/i }));
    expect(
      await screen.findByRole('heading', {
        name: /Mermaid Dependency Graph — Repository \(PostgreSQL\)/i,
      }),
    ).toBeInTheDocument();

    // Open Logs & TSM tab and toggle OS paths
    await user.click(screen.getByRole('tab', { name: /Logs & TSM/i }));
    expect(
      screen.getByText('/var/opt/tableau/tableau_server/data/tabsvc/logs/pgsql/'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^Windows$/i }));
    expect(
      screen.getByText('C:\\ProgramData\\Tableau\\Tableau Server\\data\\tabsvc\\logs\\pgsql\\'),
    ).toBeInTheDocument();

    // Open linked KB tab inside ProcessInspector
    await user.click(screen.getByRole('tab', { name: /^KB \(/i }));
    expect(screen.getByText(/pg_wal.*Disk Space Exhaustion/i)).toBeInTheDocument();
  });

  it('operates the TSM CLI Command Generator, interactive typed shell, and Production Command Reference', async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });
    await user.click(within(primaryNav).getByRole('button', { name: /TSM CLI Simulator/i }));

    expect(
      await screen.findByRole('heading', {
        name: /TSM CLI Command Generator & Cluster Simulator/i,
      }),
    ).toBeInTheDocument();

    // Verify live Pre-Execution Impact Warning in Command Builder & Terminal Prompt
    expect(screen.getByLabelText(/Pre-Execution Impact Warning/i)).toBeInTheDocument();

    // Choose Import & Export category and run generated command
    await user.click(screen.getAllByRole('button', { name: /Import & Export/i })[0]);
    await user.click(screen.getByRole('button', { name: /Run in Simulator/i }));

    const terminal = screen.getByLabelText(/Simulated TSM Terminal Output/i);
    expect(
      within(terminal).getByText(/3 keys staged from JSON import/i),
    ).toBeInTheDocument();

    // Type `tsm pending-changes apply` in the simulated terminal prompt & verify live prompt warning
    const promptInput = screen.getByRole('textbox', { name: /Simulated TSM command prompt/i });
    await user.type(promptInput, 'tsm pending-changes apply');
    expect(
      screen.getByText(/Impact Preview: Commits Staged Changes/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Execute$/i }));
    expect(
      within(terminal).getByText(/Applied 3 configuration change\(s\) across cluster/i),
    ).toBeInTheDocument();

    // Search the Production TSM Command Reference for `sites import`
    const catalogSearch = screen.getByRole('searchbox', {
      name: /Search production TSM commands/i,
    });
    await user.type(catalogSearch, 'sites import');
    expect(
      screen.getByRole('heading', { name: /Import Tableau Site Archive/i }),
    ).toBeInTheDocument();

    // Switch to Disk Full / Repo Down outage preset
    await user.click(screen.getByRole('button', { name: /Outage: Disk Full \/ Repo Down/i }));
    expect(within(terminal).getByText(/Status: DEGRADED/i)).toBeInTheDocument();
  });

  it('supports Case Briefs & Config Impact Explorer view across domains and scenarios', async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });
    await user.click(within(primaryNav).getByRole('button', { name: /Case Briefs & Impact/i }));

    expect(
      await screen.findByRole('heading', {
        name: /Case Briefs & Configuration Impact Explorer/i,
      }),
    ).toBeInTheDocument();

    // Switch to Config Impact Explorer tab and filter by Auth & SSL
    await user.click(screen.getByRole('tab', { name: /Config Impact Explorer/i }));
    const domainFilter = screen.getByRole('group', { name: /Filter by support domain/i });
    await user.click(within(domainFilter).getByRole('button', { name: /Auth & SSL/i }));

    const trustedProxyBtn = screen.getByRole('button', {
      name: /Configure Reverse Proxy Host & Trusted CIDRs for SAML Loop/i,
    });
    expect(trustedProxyBtn).toBeInTheDocument();
    await user.click(trustedProxyBtn);
    expect(screen.getByText(/Rollback Path/i)).toBeInTheDocument();
    expect(screen.getByText(/User Session & Downtime Impact/i)).toBeInTheDocument();
  });

  it('filters processes and Knowledge Base articles in Runbook & KB Articles view', async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });
    await user.click(within(primaryNav).getByRole('button', { name: /Runbook & KB Articles/i }));

    const searchInput = await screen.findByRole('searchbox', {
      name: /Search Tableau processes and log keywords/i,
    });
    await user.type(searchInput, 'pg_wal');

    expect(screen.getByText(/Showing 1 of/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Repository \(PostgreSQL\)/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Knowledge Base Articles/i }));
    expect(
      screen.getByText(/Repository Crashed & Services Halted: `pg_wal` Disk Space Exhaustion/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Process Runbooks/i }));
    await user.clear(searchInput);
    await user.type(searchInput, 'nonexistent_error_xyz_999');
    expect(
      screen.getByText(/No matching Tableau processes or log keywords found/i),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Reset All Filters/i }));
    const total = TABLEAU_PROCESSES.length;
    expect(
      screen.getByText(new RegExp(`Showing ${total} of ${total}`, 'i')),
    ).toBeInTheDocument();
  });

  it('navigates Single vs Multi-Node and all 5 On-Premises & Cloud Platform guides', async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });

    await user.click(within(primaryNav).getByRole('button', { name: /Single vs\. Multi-Node/i }));
    expect(
      await screen.findByRole('heading', { name: /Single-Node Architecture/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /Multi-Node \(HA\) Category/i }));
    expect(
      screen.getByRole('heading', { name: /Multi-Node \(Distributed & HA\) Architecture/i }),
    ).toBeInTheDocument();

    await user.click(within(primaryNav).getByRole('button', { name: /On-Prem & Cloud Guides/i }));
    expect(
      await screen.findByRole('heading', { name: /Amazon Web Services \(AWS\)/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^On-Premises$/i }));
    expect(
      screen.getByRole('heading', { name: /On-Premises \(Bare Metal \/ Data Center\)/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^Azure$/i }));
    expect(
      screen.getByRole('heading', { name: /Microsoft Azure/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^GCP$/i }));
    expect(
      screen.getByRole('heading', { name: /Google Cloud Platform \(GCP\)/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: /^VMware$/i }));
    expect(
      screen.getByRole('heading', { name: /VMware vSphere \/ ESXi \(Private Cloud\)/i }),
    ).toBeInTheDocument();
  });

  it('toggles dark mode and creates/deletes incident notes in Synced Workspace', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    await user.click(screen.getByRole('button', { name: /Switch to dark mode/i }));
    expect(document.documentElement.classList.contains('dark')).toBe(true);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });
    await user.click(within(primaryNav).getByRole('button', { name: /Synced Workspace/i }));

    await user.type(
      await screen.findByRole('textbox', { name: /Note title/i }),
      'AWS ALB 504 Timeout Fix',
    );
    await user.type(
      screen.getByRole('textbox', { name: /Note details/i }),
      'Raised ALB idle timeout from 60s to 600s to match gateway.timeout.',
    );
    await user.click(screen.getByRole('button', { name: /Save Note/i }));

    expect(screen.getByText('AWS ALB 504 Timeout Fix')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Delete note AWS ALB 504 Timeout Fix/i }));
    expect(screen.queryByText('AWS ALB 504 Timeout Fix')).not.toBeInTheDocument();
  });

  it('filters Known Issues by Salesforce status, all 9 products, syncs live records, and routes to articles', async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });
    await user.click(within(primaryNav).getByRole('button', { name: /Known Issues/i }));

    expect(
      await screen.findByRole('heading', { name: /Tableau Known Issues Across All Products/i }),
    ).toBeInTheDocument();

    // Verify all 4 Salesforce status counters & Tableau Next/CRM product buttons render
    const statusGroup = screen.getByRole('group', {
      name: /Filter Known Issues by Salesforce Status/i,
    });
    expect(within(statusGroup).getByRole('button', { name: /In Review\s*\(5\)/i })).toBeInTheDocument();
    expect(
      within(statusGroup).getByRole('button', { name: /Solution in Progress\s*\(4\)/i }),
    ).toBeInTheDocument();
    expect(
      within(statusGroup).getByRole('button', { name: /Solution Scheduled\s*\(4\)/i }),
    ).toBeInTheDocument();
    expect(
      within(statusGroup).getByRole('button', { name: /Solution Deployed\s*\(10\)/i }),
    ).toBeInTheDocument();

    const productGroup = screen.getByRole('group', { name: /Filter by Tableau Product/i });
    expect(within(productGroup).getByRole('button', { name: /Next \(/i })).toBeInTheDocument();
    expect(within(productGroup).getByRole('button', { name: /CRM \(/i })).toBeInTheDocument();

    // Test Sync Live Issues endpoint integration
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          syncedAt: '2026-12-18T00:00:00.000Z',
          portalSummary: 'Synced 1 grounded Salesforce Known Issue record.',
          citations: [{ url: 'https://issues.salesforce.com/', title: 'Salesforce Known Issues' }],
          issues: [
            {
              id: 'W-19990001',
              product: 'Tableau Server',
              salesforceCategory: 'Tableau / Tableau Server',
              title: 'Synced Live Test Known Issue in Review',
              status: 'In Review',
              workaroundAvailable: true,
              affectedVersions: 'Tableau Server 2025.1',
              fixedIn: 'In Review',
              summary: 'Grounded test summary from live portal sync.',
              symptom: 'Observed test symptom during live triage.',
              rootCause: 'Tracked under Salesforce investigation.',
              workaroundSteps: ['Check status', 'Apply mitigation'],
              officialHelpUrl: 'https://help.salesforce.com/s/global-search/%40uri#q=W-19990001',
              officialIssuesPortalUrl: 'https://issues.salesforce.com/?#q=W-19990001',
              officialDocTitle: 'Salesforce Known Issue W-19990001',
              keywords: ['In Review', 'W-19990001'],
              syncSource: 'live-salesforce-sync',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    await user.click(screen.getByRole('button', { name: /Sync Live Issues/i }));
    expect(
      await within(statusGroup).findByRole('button', { name: /In Review\s*\(6\)/i }),
    ).toBeInTheDocument();
    fetchSpy.mockRestore();

    // Filter by Tableau Desktop
    await user.click(within(productGroup).getByRole('button', { name: /Desktop \(/i }));
    expect(
      screen.getByText(/Apple Silicon \(macOS\) PostgreSQL \/ JDBC Driver/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByText(/Web Data Connector \(WDC\) Extract Refreshes/i),
    ).not.toBeInTheDocument();

    // Select a Known Issue to route directly to its article view
    await user.click(screen.getByText(/Apple Silicon \(macOS\) PostgreSQL \/ JDBC Driver/i));
    expect(window.location.hash).toBe('#/known-issues/SF-KB-DESKTOP-ARM64');
    expect(
      screen.getByRole('article', { name: /Known Issue Article SF-KB-DESKTOP-ARM64/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Observed Symptom \(Repro\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Workaround & Resolution Steps/i)).toBeInTheDocument();

    // Return to Known Issues directory
    await user.click(screen.getByRole('button', { name: /Back to All Known Issues/i }));
    expect(
      screen.getByRole('heading', { name: /Tableau Known Issues Across All Products/i }),
    ).toBeInTheDocument();
  });

  it('navigates dedicated sections for Tableau Cloud, Tableau Next, and Tableau CRM', async () => {
    const user = userEvent.setup();
    render(<App />);

    const primaryNav = screen.getByRole('navigation', { name: /Primary Workspace Navigation/i });

    await user.click(within(primaryNav).getByRole('button', { name: /^Tableau Cloud$/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /^Tableau Cloud$/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Tableau Cloud Architecture Pipeline/i)).toBeInTheDocument();

    await user.click(within(primaryNav).getByRole('button', { name: /^Tableau Next$/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /^Tableau Next$/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Tableau Next Architecture Pipeline/i }),
    ).toBeInTheDocument();

    await user.click(within(primaryNav).getByRole('button', { name: /^Tableau CRM$/i }));
    expect(
      await screen.findByRole('heading', { level: 1, name: /Tableau CRM \(CRM Analytics\)/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Enabling CRM Analytics Throws/i)).toBeInTheDocument();
  });
});
