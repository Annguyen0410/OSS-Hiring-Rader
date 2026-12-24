// Page controller for OSS Hiring Radar.
//
// App.page owns the visible directory state. Every method the agent can call through
// site-actions.js lives here and delegates to RadarCore, so the assistant and the
// filter form share one set of rules. Rendering uses createElement and textContent only:
// nothing from the data or the visitor is ever parsed as HTML.

import { RadarCore, ISSUE_LANGUAGES, TIER_LABELS } from "./radar-core.js";
import { RADAR } from "./data/radar-data.js";

const DEFAULT_FILTERS = Object.freeze({stack: "", tier: "", maxDriveMin: 90, starterOnly: false});
const PAGE_COMPANY_LIMIT = 6;
const PAGE_ISSUE_LIMIT = 5;
const SHOW_MATCHES_KEYS = ["stack", "max_drive_min", "tier", "starter_only"];

export class App {
  /** The one page object, set when this module loads in a browser or a test DOM. */
  static page = null;

  /**
   * Build the page object: bind the filter form and draw the starting directory.
   */
  constructor() {
    this.filters = {...DEFAULT_FILTERS};
    this.version = 0;
    this.lastCompanies = [];
    this.lastIssues = [];
    this.lastCompaniesTotal = 0;
    this.lastIssuesTotal = 0;
    this.lastIssueNote = "";
    this.bindForm();
    // Draw the starting directory through the same path the filter form uses, then
    // keep version 0: no visitor or agent action has changed the page yet.
    this.showMatches({});
    this.version = 0;
  }

  /**
   * Make one element with a class and plain text.
   *
   * :param tag: The element name.
   * :param className: A CSS class, or "" for none.
   * :param text: Plain text, or nothing.
   * :return: The new element.
   */
  static el(tag, className = "", text = undefined) {
    const node = document.createElement(tag);
    if (className) {
      node.className = className;
    }
    if (text !== undefined && text !== null) {
      node.textContent = String(text);
    }
    return node;
  }

  /**
   * Make a link that opens in a new tab without handing the opener to the new page.
   *
   * :param text: Link text.
   * :param url: The address.
   * :param className: A CSS class, or "" for none.
   * :return: The new anchor element.
   */
  static link(text, url, className = "text-link") {
    const anchor = App.el("a", className, text);
    if (url) {
      anchor.href = url;
    }
    anchor.target = "_blank";
    anchor.rel = "noopener noreferrer";
    return anchor;
  }

  /**
   * Connect the filter form's Submit and Reset buttons to showMatches().
   */
  bindForm() {
    document.getElementById("filter-form").addEventListener("submit", (event) => {
      event.preventDefault();
      this.applyForm();
    });
    document.getElementById("filter-reset").addEventListener("click", (event) => {
      event.preventDefault();
      const result = this.showMatches({});
      this.showFormError(result.ok ? "" : result.reason);
    });
  }

  /**
   * Read the filter form and apply it to the page, as the visitor's Submit does.
   *
   * :return: The result of showMatches().
   */
  applyForm() {
    const stack = document.getElementById("filter-stack").value || "";
    const driveRaw = document.getElementById("filter-drive").value;
    const tier = document.getElementById("filter-tier").value || "";
    const starterOnly = Boolean(document.getElementById("filter-starter").checked);
    const result = this.showMatches({
      stack,
      max_drive_min: driveRaw === "" || driveRaw === null ? 90 : Number(driveRaw),
      tier,
      starter_only: starterOnly,
    });
    this.showFormError(result.ok ? "" : result.reason);
    return result;
  }

  /**
   * Show or clear the form's error message and validity state.
   *
   * :param message: The message, or "" to clear it.
   */
  showFormError(message) {
    const form = document.getElementById("filter-form");
    const error = document.getElementById("filter-error");
    if (typeof form.setCustomValidity === "function") {
      form.setCustomValidity(message);
    }
    error.textContent = message;
  }

  /**
   * Return the overview summary of the snapshot. Used by website_get_radar_overview.
   *
   * :return: The overview, as plain JSON.
   */
  overview() {
    return RadarCore.getOverview();
  }

  /**
   * Search companies. Used by website_search_companies.
   *
   * :param args: Filters: stack, max_drive_min, tier, starter_only, limit.
   * :return: Matching companies, or a refusal.
   */
  searchCompanies(args = {}) {
    return RadarCore.searchCompanies(args);
  }

  /**
   * List labeled starter issues. Used by website_list_starter_issues.
   *
   * :param args: Filters: language, company_id, kind, tier, max_drive_min, limit.
   * :return: Matching issues, or a refusal.
   */
  listStarterIssues(args = {}) {
    return RadarCore.listStarterIssues(args);
  }

  /**
   * Find self-serve repos. Used by website_find_self_serve_repos.
   *
   * :param args: Filters: language, max_drive_min, limit.
   * :return: Matching repos, or a refusal.
   */
  findSelfServeRepos(args = {}) {
    return RadarCore.findSelfServeRepos(args);
  }

  /**
   * Build a 7-day plan. Used by website_get_week_plan.
   *
   * :param args: stack (required), max_drive_min, hours_per_week, goal.
   * :return: The plan, or a refusal.
   */
  buildWeekPlan(args = {}) {
    return RadarCore.getWeekPlan(args);
  }

  /**
   * Return a fresh copy of the visible directory state.
   *
   * :return: The page state, as plain JSON.
   */
  getState() {
    return {
      version: this.version,
      snapshot_date: RADAR.reference_date,
      filters: {
        stack: this.filters.stack || "any",
        max_drive_min: this.filters.maxDriveMin,
        tier: this.filters.tier || "any",
        starter_only: this.filters.starterOnly,
      },
      shown: {
        companies: this.lastCompanies.map((company) => company.name),
        issues: this.lastIssues.map((issue) => issue.title),
      },
      totals: {
        companies: this.lastCompaniesTotal,
        issues: this.lastIssuesTotal,
      },
    };
  }

  /**
   * Apply filters to the visible directory: the match cards, the issue list and the form.
   * Used by website_show_matches and by the visitor's own form.
   *
   * Omitted fields reset to any stack, any size, a 90 minute drive limit and starter_only
   * false. It only changes what this page shows: nothing is sent or posted anywhere. A
   * refused call changes nothing.
   *
   * :param args: stack, max_drive_min, tier, starter_only.
   * :return: The new version, counts, top names and a note; or a refusal.
   */
  showMatches(args = {}) {
    if (args === null || typeof args !== "object" || Array.isArray(args)) {
      return {ok: false, reason: "Arguments must be an object.", field: ""};
    }
    for (const key of Object.keys(args)) {
      if (!SHOW_MATCHES_KEYS.includes(key)) {
        return {ok: false, reason: `Unknown argument "${key}". Allowed: ${SHOW_MATCHES_KEYS.join(", ")}.`, field: key};
      }
    }
    const search = RadarCore.searchCompanies(
      {...args, limit: PAGE_COMPANY_LIMIT},
      {limit: PAGE_COMPANY_LIMIT, maxLimit: 15},
    );
    if (!search.ok) {
      return search;
    }
    const stack = search.filters.stack === "any" ? "" : search.filters.stack;
    const tier = search.filters.tier === "any" ? "" : search.filters.tier;
    this.filters = {
      stack,
      tier,
      maxDriveMin: search.filters.max_drive_min,
      starterOnly: search.filters.starter_only,
    };
    this.lastCompanies = search.companies;
    this.lastCompaniesTotal = search.total_matched;

    if (stack && !ISSUE_LANGUAGES.includes(stack)) {
      this.lastIssues = [];
      this.lastIssuesTotal = 0;
      this.lastIssueNote = `No labeled starter issues exist for ${stack} in this snapshot. Try a self-serve repo from the company cards instead.`;
    } else {
      const issues = RadarCore.listStarterIssues({
        language: stack || undefined,
        tier: tier || undefined,
        max_drive_min: search.filters.max_drive_min,
        limit: PAGE_ISSUE_LIMIT,
      });
      this.lastIssues = issues.ok ? issues.issues : [];
      this.lastIssuesTotal = issues.ok ? issues.total_matched : 0;
      this.lastIssueNote = issues.ok ? issues.note : issues.reason;
    }

    // Fresh results replace any earlier form error, whichever side changed the page.
    this.showFormError("");
    this.version += 1;
    this.render();
    return {
      ok: true,
      version: this.version,
      snapshot_date: search.snapshot_date,
      filters: {
        stack: stack || "any",
        max_drive_min: this.filters.maxDriveMin,
        tier: tier || "any",
        starter_only: this.filters.starterOnly,
      },
      shown: {companies: this.lastCompanies.length, issues: this.lastIssues.length},
      totals: {companies: this.lastCompaniesTotal, issues: this.lastIssuesTotal},
      top_companies: this.lastCompanies.map((company) => ({
        id: company.id,
        name: company.name,
        drive_min: company.drive_min,
        starter_issues: company.starter_issues,
      })),
      top_issues: this.lastIssues.map((issue) => ({
        title: issue.title,
        url: issue.url,
        repo: issue.repo,
        company: issue.company,
      })),
      issues_note: this.lastIssueNote,
      page: "The visible match list under Explore shows these results.",
    };
  }

  /**
   * Draw the directory from this.filters and the stored results.
   */
  render() {
    const stack = this.filters.stack;
    const tier = this.filters.tier;
    const drive = this.filters.maxDriveMin;
    const stackLabel = stack ? `${stack} companies` : "All companies";
    const driveLabel = drive >= 90 ? "any drive time" : `within ${drive} min of Anaheim`;
    const tierLabel = tier ? TIER_LABELS[tier].toLowerCase() : "any size";
    const starterLabel = this.filters.starterOnly ? " · with labeled starter issues" : "";

    const summary = document.getElementById("match-summary");
    if (this.lastCompaniesTotal === 0) {
      summary.textContent = `No companies match: ${stackLabel} · ${driveLabel} · ${tierLabel}. Try a wider drive time, another stack or all company sizes.`;
    } else {
      const shown = this.lastCompanies.length;
      const total = this.lastCompaniesTotal;
      summary.textContent = `${stackLabel} · ${driveLabel} · ${tierLabel}${starterLabel} · showing ${shown} of ${total}, sorted by fit score. Snapshot ${RADAR.reference_date}.`;
    }
    document.getElementById("match-count").textContent = String(this.lastCompaniesTotal);
    document.getElementById("issue-count").textContent = String(this.lastIssuesTotal);

    const list = document.getElementById("match-list");
    list.replaceChildren(...this.lastCompanies.map((company) => this.companyCard(company, stack)));
    if (!this.lastCompanies.length) {
      list.append(App.el("p", "empty", "No companies match these filters. Try a wider drive time, another stack or all company sizes."));
    }

    const issues = document.getElementById("issue-list");
    issues.replaceChildren(...this.lastIssues.map((issue) => this.issueItem(issue)));
    if (!this.lastIssues.length) {
      issues.append(App.el("li", "empty", this.lastIssueNote || "No labeled starter issues match these filters."));
    }

    // Keep the visible form in step with the state, whichever side changed it.
    document.getElementById("filter-stack").value = stack || "";
    document.getElementById("filter-drive").value = String(drive);
    document.getElementById("filter-tier").value = tier || "";
    document.getElementById("filter-starter").checked = Boolean(this.filters.starterOnly);
  }

  /**
   * Build one company card.
   *
   * :param company: A company summary from searchCompanies().
   * :param stack: The stack the visitor filtered by, or "".
   * :return: The card element.
   */
  companyCard(company, stack) {
    const card = App.el("article", "match-card");

    const head = App.el("div", "match-head");
    head.append(App.el("h3", "match-name", company.name));
    head.append(App.el("span", `badge badge-${company.tier_key}`, company.tier));
    card.append(head);

    const facts = App.el("p", "match-facts");
    facts.append(App.el("span", "fact-time", `~${company.drive_min} min drive`));
    facts.append(App.el("span", "fact-dot", " · "));
    facts.append(App.el("span", "fact-commute", `peak ~${company.peak_min} min`));
    facts.append(App.el("span", "fact-dot", " · "));
    facts.append(App.el("span", "fact-place", `${company.city}, ${company.region}`));
    card.append(facts);

    if (company.fit) {
      card.append(App.el("p", "match-fit", company.fit));
    }
    if (company.note) {
      card.append(App.el("p", "match-note", company.note));
    }

    const counts = [];
    counts.push(`${company.starter_issues} labeled starter issue${company.starter_issues === 1 ? "" : "s"}`);
    counts.push(`${company.active_repos} active repos`);
    if (stack && company.matching_repos !== null) {
      counts.push(`${company.matching_repos} ${stack} repos`);
    }
    if (company.self_serve_repos.length) {
      counts.push(`self-serve: ${company.self_serve_repos.join(", ")}`);
    }
    card.append(App.el("p", "match-counts", counts.join(" · ")));

    const links = App.el("p", "match-links");
    if (company.top_repo) {
      links.append(App.link(company.top_repo.name, company.top_repo.url), App.el("span", "fact-dot", " · "));
    }
    links.append(App.link("Careers page ↗", company.careers), App.el("span", "fact-dot", " · "));
    links.append(App.link("Company site ↗", company.website));
    card.append(links);
    return card;
  }

  /**
   * Build one starter issue row.
   *
   * :param issue: An issue summary from listStarterIssues().
   * :return: The list item element.
   */
  issueItem(issue) {
    const item = App.el("li", "issue-item");
    item.append(App.link(issue.title, issue.url, "issue-title"));
    const age = issue.updated_days === null ? "date unknown" : `updated ${issue.updated_days}d before snapshot`;
    item.append(App.el(
      "p",
      "issue-meta",
      `${issue.company} · ${issue.repo} · ${issue.language} · ${issue.kind} · ${age}`,
    ));
    const links = App.el("p", "issue-links");
    links.append(App.link("Open issue ↗", issue.url));
    item.append(links);
    return item;
  }
}

// The page loads this module in a browser after the HTML is parsed. Tests set up their
// DOM stand-in before importing it.
if (typeof document !== "undefined") {
  App.page = new App();
}
