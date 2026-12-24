// Pure data logic for OSS Hiring Radar.
//
// No DOM and no network: every function reads the bundled snapshot in
// data/radar-data.js (generated from data/companies.json). The page, the agent's
// website_* actions and the Node tests all call these same functions, so the
// assistant and the visible page can never disagree about the data.

import { RADAR } from "./data/radar-data.js";

/** Stacks a visitor can filter companies by. */
export const COMPANY_STACKS = Object.freeze([
  "Python", "TypeScript", "Java", "JavaScript", "C++", "C#", "Kotlin", "Go", "C", "Swift", "Ruby", "Rust",
]);

/** Languages that labeled starter issues exist in, in this snapshot. */
export const ISSUE_LANGUAGES = Object.freeze([
  "Python", "TypeScript", "C++", "Java", "C#", "C", "JavaScript", "Kotlin",
]);

/** Languages that self-serve repos exist in, in this snapshot. */
export const SELF_SERVE_LANGUAGES = Object.freeze([
  "Python", "Java", "TypeScript", "JavaScript", "Kotlin", "C++",
]);

/** Company size buckets used by the snapshot. */
export const TIERS = Object.freeze(["big", "mid", "startup"]);

/** Human labels for the size buckets. */
export const TIER_LABELS = Object.freeze({
  big: "Big company",
  mid: "Mid-size company",
  startup: "Startup / small",
});

/** Issue labels a starter issue can have. */
export const ISSUE_KINDS = Object.freeze(["good first issue", "help wanted"]);

/** Goals a 7-day plan can aim for. */
export const GOALS = Object.freeze(["starter_issue", "self_serve", "mixed"]);

const COMPANY_BY_ID = new Map(RADAR.companies.map((company) => [company.id, company]));

const SELF_SERVE_BY_COMPANY = new Map();
for (const repo of RADAR.self_serve) {
  const list = SELF_SERVE_BY_COMPANY.get(repo.company_id) || [];
  list.push(repo);
  SELF_SERVE_BY_COMPANY.set(repo.company_id, list);
}

/**
 * Validates arguments and searches the snapshot.
 *
 * Every method returns {ok: true, ...} with plain JSON, or {ok: false, reason, field}
 * without side effects. Nothing here throws on bad input.
 */
export class RadarCore {
  /**
   * Turn a small HTML fragment from the snapshot into plain text.
   *
   * :param value: Any value from the snapshot.
   * :return: Text with tags and basic entities removed.
   */
  static plainText(value) {
    return String(value ?? "")
      .replace(/<[^>]*>/g, " ")
      .replace(/&nbsp;/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&apos;/g, "'")
      .replace(/\s+/g, " ")
      .trim();
  }

  /**
   * Round a number to a fixed number of decimals.
   *
   * :param value: The number.
   * :param digits: Decimal places.
   * :return: The rounded number.
   */
  static round(value, digits = 1) {
    const factor = 10 ** digits;
    return Math.round(Number(value || 0) * factor) / factor;
  }

  /**
   * Tell whether a value is a whole number.
   *
   * :param value: The value to test.
   * :return: True for integers.
   */
  static isInt(value) {
    return typeof value === "number" && Number.isInteger(value);
  }

  /**
   * Refuse argument names the method does not know.
   *
   * :param args: The caller's arguments.
   * :param allowed: The names the method accepts.
   * :return: A refusal, or null when every name is known.
   */
  static checkKeys(args, allowed) {
    for (const key of Object.keys(args)) {
      if (!allowed.includes(key)) {
        return {ok: false, reason: `Unknown argument "${key}". Allowed: ${allowed.join(", ")}.`, field: key};
      }
    }
    return null;
  }

  /**
   * Validate the optional integer range used for drive times.
   *
   * :param value: The caller's value, or undefined.
   * :param field: The argument name.
   * :param fallback: The value to use when the argument is omitted.
   * :return: {ok, value} or a refusal.
   */
  static driveLimit(value, field, fallback = 90) {
    if (value === undefined || value === null || value === "") {
      return {ok: true, value: fallback};
    }
    if (!this.isInt(value) || value < 10 || value > 90) {
      return {ok: false, reason: `${field} must be a whole number from 10 to 90 minutes.`, field};
    }
    return {ok: true, value};
  }

  /**
   * Validate the optional limit argument.
   *
   * :param value: The caller's value, or undefined.
   * :param fallback: The value to use when omitted.
   * :param maximum: The largest accepted value.
   * :return: {ok, value} or a refusal.
   */
  static limitValue(value, fallback, maximum) {
    if (value === undefined || value === null) {
      return {ok: true, value: fallback};
    }
    if (!this.isInt(value) || value < 1 || value > maximum) {
      return {ok: false, reason: `limit must be a whole number from 1 to ${maximum}.`, field: "limit"};
    }
    return {ok: true, value};
  }

  /**
   * Validate the optional tier argument.
   *
   * :param value: The caller's value, or undefined.
   * :param field: The argument name.
   * :return: {ok, value} where value is null or a tier, or a refusal.
   */
  static tierValue(value, field = "tier") {
    if (value === undefined || value === null || value === "") {
      return {ok: true, value: null};
    }
    if (!TIERS.includes(value)) {
      return {ok: false, reason: `Unknown ${field} "${value}". Use one of: ${TIERS.join(", ")}.`, field};
    }
    return {ok: true, value};
  }

  /**
   * Tell whether a company has at least one active repo in a stack.
   *
   * :param company: A company record from the snapshot.
   * :param stack: One of COMPANY_STACKS.
   * :return: True when a repo matches.
   */
  static companyHasStack(company, stack) {
    return (company.repos || []).some((repo) => repo.language === stack && Number(repo.lang_weight || 0) > 0);
  }

  /**
   * Return the best repos of a company, preferring the visitor's stack.
   *
   * :param company: A company record.
   * :param stack: A stack, or null.
   * :return: A short repo summary, or null when the company lists no repos.
   */
  static topRepoFor(company, stack = null) {
    const repos = (company.repos || []).filter((repo) => !repo.archived && repo.active !== false && repo.html_url);
    const matching = stack ? repos.filter((repo) => repo.language === stack) : [];
    const pool = (matching.length ? matching : repos).slice();
    pool.sort((a, b) => (b.score || 0) - (a.score || 0) || (b.stars || 0) - (a.stars || 0));
    const repo = pool[0];
    if (!repo) {
      return null;
    }
    return {
      name: repo.full_name,
      url: repo.html_url,
      language: repo.language || "unknown",
      stars: repo.stars || 0,
      open_issues: repo.open_issues ?? null,
      pushed_days: repo.pushed_days ?? null,
    };
  }

  /**
   * Summarize one company for tool results and the directory cards.
   *
   * :param company: A company record.
   * :param stack: The stack the visitor asked about, or null.
   * :return: Plain JSON.
   */
  static companySummary(company, stack = null) {
    const stackRepos = stack
      ? (company.repos || []).filter((repo) => repo.language === stack && Number(repo.lang_weight || 0) > 0)
      : [];
    return {
      id: company.id,
      name: company.name,
      tier: TIER_LABELS[company.tier] || company.tier_label || company.tier,
      tier_key: company.tier,
      city: company.city,
      region: company.region,
      drive_min: this.round(company.drive_min),
      peak_min: company.peak_min,
      fit_score: this.round(company.fit_score),
      fit: company.fit,
      note: this.plainText(company.note).slice(0, 240),
      starter_issues: company.starter_count,
      active_repos: company.active_repo_count,
      matching_repos: stack ? stackRepos.length : null,
      self_serve_repos: (SELF_SERVE_BY_COMPANY.get(company.id) || []).map((repo) => repo.full_name).slice(0, 5),
      top_repo: this.topRepoFor(company, stack),
      careers: company.careers,
      website: company.website,
    };
  }

  /**
   * Summarize one labeled starter issue.
   *
   * :param issue: An issue record from the snapshot.
   * :return: Plain JSON.
   */
  static issueSummary(issue) {
    const company = COMPANY_BY_ID.get(issue.company_id);
    const where = company ? `${company.name} (${this.round(company.drive_min)} min from Anaheim)` : issue.company;
    return {
      title: issue.title,
      url: issue.url,
      repo: issue.repo,
      company: issue.company,
      company_id: issue.company_id,
      language: issue.language,
      kind: issue.kind,
      labels: issue.labels || [],
      comments: issue.comments ?? 0,
      repo_stars: issue.repo_stars ?? null,
      updated_days: issue.updated_days ?? null,
      rank: this.round(issue.rank, 2),
      why: `${issue.kind} · ${issue.language} · ${where}`,
    };
  }

  /**
   * Summarize one self-serve repo.
   *
   * :param repo: A self-serve record from the snapshot.
   * :return: Plain JSON.
   */
  static selfServeSummary(repo) {
    return {
      repo: repo.full_name,
      url: repo.html_url,
      issues_url: repo.issues_url,
      description: this.plainText(repo.description).slice(0, 150),
      language: repo.language,
      stars: repo.stars,
      open_issues: repo.open_issues,
      gfi_items: repo.gfi_items,
      hw_items: repo.hw_items,
      pushed_days: repo.pushed_days,
      company: repo.company,
      company_id: repo.company_id,
      tier: TIER_LABELS[repo.tier] || repo.tier_label || repo.tier,
      drive_min: this.round(repo.drive_min),
      why: `self-serve repo · ${repo.language} · ${repo.company} · ${this.round(repo.drive_min)} min from Anaheim`,
    };
  }

  /**
   * Validate a company query.
   *
   * :param args: The caller's arguments.
   * :param options: {limit, maxLimit} defaults for the caller.
   * :return: {ok, query} or a refusal.
   */
  static normalizeCompanyQuery(args, options = {}) {
    const allowed = ["stack", "max_drive_min", "tier", "starter_only", "limit"];
    if (args === null || typeof args !== "object" || Array.isArray(args)) {
      return {ok: false, reason: "Arguments must be an object.", field: ""};
    }
    const bad = this.checkKeys(args, allowed);
    if (bad) {
      return bad;
    }
    let stack = null;
    if (args.stack !== undefined && args.stack !== null && args.stack !== "") {
      if (!COMPANY_STACKS.includes(args.stack)) {
        return {ok: false, reason: `Unknown stack "${args.stack}". Use one of: ${COMPANY_STACKS.join(", ")}.`, field: "stack"};
      }
      stack = args.stack;
    }
    const tier = this.tierValue(args.tier);
    if (!tier.ok) {
      return tier;
    }
    const drive = this.driveLimit(args.max_drive_min, "max_drive_min");
    if (!drive.ok) {
      return drive;
    }
    let starterOnly = false;
    if (args.starter_only !== undefined && args.starter_only !== null) {
      if (typeof args.starter_only !== "boolean") {
        return {ok: false, reason: "starter_only must be true or false.", field: "starter_only"};
      }
      starterOnly = args.starter_only;
    }
    const limit = this.limitValue(args.limit, options.limit ?? 5, options.maxLimit ?? 15);
    if (!limit.ok) {
      return limit;
    }
    return {
      ok: true,
      query: {stack, tier: tier.value, maxDriveMin: drive.value, starterOnly, limit: limit.value},
    };
  }

  /**
   * Search companies by stack, drive time, size and starter-issue count.
   *
   * :param args: Optional filters: stack, max_drive_min, tier, starter_only, limit.
   * :param options: {limit, maxLimit} for internal callers such as the page.
   * :return: Matching companies sorted by fit score, or a refusal.
   */
  static searchCompanies(args = {}, options = {}) {
    const valid = this.normalizeCompanyQuery(args, options);
    if (!valid.ok) {
      return valid;
    }
    const query = valid.query;
    const matching = RADAR.companies.filter((company) => {
      if (query.stack && !this.companyHasStack(company, query.stack)) {
        return false;
      }
      if (query.tier && company.tier !== query.tier) {
        return false;
      }
      if (company.drive_min > query.maxDriveMin) {
        return false;
      }
      if (query.starterOnly && !(company.starter_count > 0)) {
        return false;
      }
      return true;
    }).slice();
    matching.sort((a, b) =>
      (b.fit_score || 0) - (a.fit_score || 0)
      || (b.starter_count || 0) - (a.starter_count || 0)
      || (a.drive_min || 0) - (b.drive_min || 0)
      || a.name.localeCompare(b.name));
    return {
      ok: true,
      snapshot_date: RADAR.reference_date,
      filters: {
        stack: query.stack || "any",
        max_drive_min: query.maxDriveMin,
        tier: query.tier || "any",
        starter_only: query.starterOnly,
        limit: query.limit,
      },
      total_matched: matching.length,
      returned: Math.min(matching.length, query.limit),
      companies: matching.slice(0, query.limit).map((company) => this.companySummary(company, query.stack)),
      note: "Fit score is a ranking aid from the snapshot, not a judgment of the company. Drive minutes are free-flow estimates from Anaheim, CA.",
    };
  }

  /**
   * Validate an issue query.
   *
   * :param args: The caller's arguments.
   * :return: {ok, query} or a refusal.
   */
  static normalizeIssueQuery(args) {
    const allowed = ["language", "company_id", "kind", "tier", "max_drive_min", "limit"];
    if (args === null || typeof args !== "object" || Array.isArray(args)) {
      return {ok: false, reason: "Arguments must be an object.", field: ""};
    }
    const bad = this.checkKeys(args, allowed);
    if (bad) {
      return bad;
    }
    let language = null;
    if (args.language !== undefined && args.language !== null && args.language !== "") {
      if (!ISSUE_LANGUAGES.includes(args.language)) {
        return {ok: false, reason: `No labeled starter issues exist for "${args.language}" in this snapshot. Available: ${ISSUE_LANGUAGES.join(", ")}.`, field: "language"};
      }
      language = args.language;
    }
    let companyId = null;
    if (args.company_id !== undefined && args.company_id !== null && args.company_id !== "") {
      if (!COMPANY_BY_ID.has(args.company_id)) {
        return {ok: false, reason: `Unknown company_id "${args.company_id}". Use an id from website_search_companies.`, field: "company_id"};
      }
      companyId = args.company_id;
    }
    let kind = null;
    if (args.kind !== undefined && args.kind !== null && args.kind !== "") {
      if (!ISSUE_KINDS.includes(args.kind)) {
        return {ok: false, reason: `Unknown kind "${args.kind}". Use one of: ${ISSUE_KINDS.join(", ")}.`, field: "kind"};
      }
      kind = args.kind;
    }
    const tier = this.tierValue(args.tier);
    if (!tier.ok) {
      return tier;
    }
    const drive = this.driveLimit(args.max_drive_min, "max_drive_min");
    if (!drive.ok) {
      return drive;
    }
    const limit = this.limitValue(args.limit, 5, 20);
    if (!limit.ok) {
      return limit;
    }
    return {
      ok: true,
      query: {language, companyId, kind, tier: tier.value, maxDriveMin: drive.value, limit: limit.value},
    };
  }

  /**
   * List labeled starter issues (good first issue, help wanted) from the snapshot.
   *
   * :param args: Optional filters: language, company_id, kind, tier, max_drive_min, limit.
   * :return: Matching issues sorted by rank, or a refusal.
   */
  static listStarterIssues(args = {}) {
    const valid = this.normalizeIssueQuery(args);
    if (!valid.ok) {
      return valid;
    }
    const query = valid.query;
    const matching = RADAR.all_starter_issues.filter((issue) => {
      const company = COMPANY_BY_ID.get(issue.company_id);
      if (query.language && issue.language !== query.language) {
        return false;
      }
      if (query.companyId && issue.company_id !== query.companyId) {
        return false;
      }
      if (query.kind && issue.kind !== query.kind) {
        return false;
      }
      if (query.tier && (!company || company.tier !== query.tier)) {
        return false;
      }
      if (company && company.drive_min > query.maxDriveMin) {
        return false;
      }
      return true;
    }).slice();
    matching.sort((a, b) =>
      (b.rank || 0) - (a.rank || 0)
      || (a.updated_days ?? 999) - (b.updated_days ?? 999)
      || a.title.localeCompare(b.title));
    return {
      ok: true,
      snapshot_date: RADAR.reference_date,
      filters: {
        language: query.language || "any",
        company_id: query.companyId || "any",
        kind: query.kind || "any",
        tier: query.tier || "any",
        max_drive_min: query.maxDriveMin,
        limit: query.limit,
      },
      total_matched: matching.length,
      returned: Math.min(matching.length, query.limit),
      issues: matching.slice(0, query.limit).map((issue) => this.issueSummary(issue)),
      note: matching.length
        ? `Snapshot from ${RADAR.reference_date}. Issues change daily: open the link and check the issue is still open and unassigned before you comment.`
        : `No labeled starter issues match in the ${RADAR.reference_date} snapshot. Try another language, company or wider drive time.`,
    };
  }

  /**
   * Validate a self-serve query.
   *
   * :param args: The caller's arguments.
   * :return: {ok, query} or a refusal.
   */
  static normalizeSelfServeQuery(args) {
    const allowed = ["language", "max_drive_min", "limit"];
    if (args === null || typeof args !== "object" || Array.isArray(args)) {
      return {ok: false, reason: "Arguments must be an object.", field: ""};
    }
    const bad = this.checkKeys(args, allowed);
    if (bad) {
      return bad;
    }
    let language = null;
    if (args.language !== undefined && args.language !== null && args.language !== "") {
      if (!SELF_SERVE_LANGUAGES.includes(args.language)) {
        return {ok: false, reason: `No self-serve repos exist for "${args.language}" in this snapshot. Available: ${SELF_SERVE_LANGUAGES.join(", ")}.`, field: "language"};
      }
      language = args.language;
    }
    const drive = this.driveLimit(args.max_drive_min, "max_drive_min");
    if (!drive.ok) {
      return drive;
    }
    const limit = this.limitValue(args.limit, 5, 20);
    if (!limit.ok) {
      return limit;
    }
    return {ok: true, query: {language, maxDriveMin: drive.value, limit: limit.value}};
  }

  /**
   * List small, active repos where a visitor can hunt for a bug without a labeled issue.
   *
   * :param args: Optional filters: language, max_drive_min, limit.
   * :return: Matching repos, or a refusal.
   */
  static findSelfServeRepos(args = {}) {
    const valid = this.normalizeSelfServeQuery(args);
    if (!valid.ok) {
      return valid;
    }
    const query = valid.query;
    const matching = RADAR.self_serve.filter((repo) => {
      if (query.language && repo.language !== query.language) {
        return false;
      }
      return repo.drive_min <= query.maxDriveMin;
    }).slice();
    matching.sort((a, b) =>
      (a.pushed_days ?? 999) - (b.pushed_days ?? 999)
      || (b.open_issues || 0) - (a.open_issues || 0)
      || (b.stars || 0) - (a.stars || 0));
    return {
      ok: true,
      snapshot_date: RADAR.reference_date,
      filters: {language: query.language || "any", max_drive_min: query.maxDriveMin, limit: query.limit},
      total_matched: matching.length,
      returned: Math.min(matching.length, query.limit),
      repos: matching.slice(0, query.limit).map((repo) => this.selfServeSummary(repo)),
      note: matching.length
        ? "These repos had open issues and no ready-made starter label. Read the issues, reproduce one bug, and open a focused issue or PR. Never ask about hiring in a repo."
        : `No self-serve repos match in the ${RADAR.reference_date} snapshot. Try another language or wider drive time.`,
    };
  }

  /**
   * Summarize the whole snapshot: counts, shortlist, valid filters and limits.
   *
   * :return: Plain JSON.
   */
  static getOverview() {
    const tierCounts = {big: 0, mid: 0, startup: 0};
    for (const company of RADAR.companies) {
      if (Object.hasOwn(tierCounts, company.tier)) {
        tierCounts[company.tier] += 1;
      }
    }
    const orgs = new Set();
    for (const company of RADAR.companies) {
      for (const org of company.orgs || []) {
        orgs.add(org.login);
      }
    }
    return {
      ok: true,
      dataset: "OSS Hiring Radar snapshot",
      snapshot_date: RADAR.reference_date,
      generated_at: RADAR.generated_at,
      origin: {
        name: RADAR.origin.name,
        note: "Drive minutes are free-flow estimates from this origin; peak_min is an estimate (about 1.4x).",
      },
      counts: {
        companies: RADAR.companies.length,
        big: tierCounts.big,
        mid: tierCounts.mid,
        startup: tierCounts.startup,
        github_orgs: orgs.size,
        public_repos_scanned: RADAR.companies.reduce((sum, company) => sum + (company.all_repo_count || 0), 0),
        starter_issues: RADAR.all_starter_issues.length,
        self_serve_repos: RADAR.self_serve.length,
        companies_without_usable_oss: RADAR.no_oss.length,
      },
      drive_time_cap_min: this.round(Math.max(...RADAR.companies.map((company) => company.drive_min))),
      stacks: [...COMPANY_STACKS],
      issue_languages: [...ISSUE_LANGUAGES],
      self_serve_languages: [...SELF_SERVE_LANGUAGES],
      shortlist: RADAR.shortlist.map((item, index) => ({
        rank: index + 1,
        id: item.id,
        name: item.name,
        tier: TIER_LABELS[item.tier] || item.tier_label,
        city: item.city,
        drive_min: this.round(item.drive_min),
        peak_min: item.peak_min,
        top_repo: item.top_repo,
        top_repo_url: item.top_repo_url,
        why: this.plainText(item.why),
      })),
      limits: [
        `Data is a snapshot from ${RADAR.reference_date}; issues and repos change daily. Check each link before acting.`,
        "Open source is not an official hiring channel. A merged pull request shows your work in public but does not guarantee an interview.",
        "The list covers 75 employers with public GitHub organizations within about 54 minutes of Anaheim, CA. It is not every employer in the region.",
        "Drive minutes come from OSRM estimates (free-flow traffic); confirm with a maps app at commute time.",
      ],
    };
  }

  /**
   * Validate the arguments of a 7-day plan request.
   *
   * :param args: The caller's arguments.
   * :return: {ok, query} or a refusal.
   */
  static normalizePlanQuery(args) {
    const allowed = ["stack", "max_drive_min", "hours_per_week", "goal"];
    if (args === null || typeof args !== "object" || Array.isArray(args)) {
      return {ok: false, reason: "Arguments must be an object.", field: ""};
    }
    const bad = this.checkKeys(args, allowed);
    if (bad) {
      return bad;
    }
    if (!COMPANY_STACKS.includes(args.stack)) {
      return {ok: false, reason: `stack is required. Use one of: ${COMPANY_STACKS.join(", ")}.`, field: "stack"};
    }
    const drive = this.driveLimit(args.max_drive_min, "max_drive_min");
    if (!drive.ok) {
      return drive;
    }
    let hours = 5;
    if (args.hours_per_week !== undefined && args.hours_per_week !== null) {
      if (!this.isInt(args.hours_per_week) || args.hours_per_week < 1 || args.hours_per_week > 20) {
        return {ok: false, reason: "hours_per_week must be a whole number from 1 to 20.", field: "hours_per_week"};
      }
      hours = args.hours_per_week;
    }
    let goal = "mixed";
    if (args.goal !== undefined && args.goal !== null && args.goal !== "") {
      if (!GOALS.includes(args.goal)) {
        return {ok: false, reason: `Unknown goal "${args.goal}". Use one of: ${GOALS.join(", ")}.`, field: "goal"};
      }
      goal = args.goal;
    }
    return {ok: true, query: {stack: args.stack, maxDriveMin: drive.value, hoursPerWeek: hours, goal}};
  }

  /**
   * Build a rule-based 7-day contribution plan from the snapshot.
   *
   * The plan is computed, not generated: every company, issue and repo it names comes
   * from the snapshot and matches the visitor's stack and drive limit.
   *
   * :param args: {stack, max_drive_min, hours_per_week, goal}.
   * :return: The plan, or a refusal when nothing matches.
   */
  static getWeekPlan(args = {}) {
    const valid = this.normalizePlanQuery(args);
    if (!valid.ok) {
      return valid;
    }
    const query = valid.query;
    const stack = query.stack;
    const byFit = (a, b) =>
      (b.fit_score || 0) - (a.fit_score || 0)
      || (b.starter_count || 0) - (a.starter_count || 0)
      || (a.drive_min || 0) - (b.drive_min || 0)
      || a.name.localeCompare(b.name);
    const byRank = (a, b) =>
      (b.rank || 0) - (a.rank || 0)
      || (a.updated_days ?? 999) - (b.updated_days ?? 999)
      || a.title.localeCompare(b.title);
    const byFresh = (a, b) =>
      (a.pushed_days ?? 999) - (b.pushed_days ?? 999)
      || (b.open_issues || 0) - (a.open_issues || 0)
      || (b.stars || 0) - (a.stars || 0);

    const withinDrive = RADAR.companies.filter((company) => company.drive_min <= query.maxDriveMin);
    if (!withinDrive.length) {
      return {
        ok: false,
        reason: `No companies in the snapshot are within ${query.maxDriveMin} minutes of Anaheim. Try a wider drive time.`,
        field: "max_drive_min",
      };
    }
    const withinIds = new Set(withinDrive.map((company) => company.id));

    // The same issue and self-serve pool that website_list_starter_issues and
    // website_find_self_serve_repos use for these filters.
    const driveIssues = RADAR.all_starter_issues.filter((issue) =>
      issue.language === stack && withinIds.has(issue.company_id)).slice().sort(byRank);
    const driveRepos = RADAR.self_serve.filter((repo) =>
      repo.language === stack && repo.drive_min <= query.maxDriveMin).slice().sort(byFresh);

    // A company can host this stack through a listed repo, a labeled issue or a self-serve repo.
    const issueCompanyIds = new Set(driveIssues.map((issue) => issue.company_id));
    const repoCompanyIds = new Set(driveRepos.map((repo) => repo.company_id));
    const ranked = withinDrive.filter((company) =>
      this.companyHasStack(company, stack) || issueCompanyIds.has(company.id) || repoCompanyIds.has(company.id)).sort(byFit);
    if (!ranked.length) {
      return {
        ok: false,
        reason: `No companies in the snapshot have ${stack} repositories or labeled issues within ${query.maxDriveMin} minutes of Anaheim. Try a wider drive time or another stack.`,
        field: "max_drive_min",
      };
    }
    // Choose the plan mode from what really exists inside the drive limit, and say so in
    // plain words when the requested goal is not available.
    let mode = query.goal;
    let fallbackNote = null;
    const noIssuesNote = `No labeled ${stack} starter issues are in this snapshot within ${query.maxDriveMin} minutes`;
    const noReposNote = `No ${stack} self-serve repos are in this snapshot within ${query.maxDriveMin} minutes`;
    if (mode === "mixed") {
      mode = driveIssues.length ? "starter_issue" : driveRepos.length ? "self_serve" : "explore";
      if (mode !== "starter_issue") {
        fallbackNote = `${noIssuesNote}, so the mixed plan starts from ${mode === "self_serve" ? "self-serve repos" : `active ${stack} repos`}.`;
      }
    } else if (mode === "starter_issue" && !driveIssues.length) {
      mode = driveRepos.length ? "self_serve" : "explore";
      fallbackNote = `${noIssuesNote}, so the plan uses ${mode === "self_serve" ? "self-serve repos" : `active ${stack} repos`} instead.`;
    } else if (mode === "self_serve" && !driveRepos.length) {
      mode = driveIssues.length ? "starter_issue" : "explore";
      fallbackNote = driveIssues.length
        ? `${noReposNote}, so the plan uses labeled starter issues instead.`
        : `${noReposNote} and no labeled ${stack} issues, so the plan uses active ${stack} repos instead.`;
    }
    const kind = mode;

    // Lead with companies that have the kind of work this plan is built on, then fill
    // with the best-fit companies, so the primary pick is always one of picks.companies.
    const anchorIds = mode === "starter_issue" ? issueCompanyIds : mode === "self_serve" ? repoCompanyIds : null;
    const top = (anchorIds ? ranked.filter((company) => anchorIds.has(company.id)) : ranked).slice(0, 3);
    for (const company of ranked) {
      if (top.length >= 3) {
        break;
      }
      if (!top.includes(company)) {
        top.push(company);
      }
    }
    top.sort(byFit);
    const topIds = new Set(top.map((company) => company.id));

    const issuePicks = driveIssues.filter((issue) => topIds.has(issue.company_id)).slice(0, 2)
      .map((issue) => this.issueSummary(issue));
    const repoSelfServe = driveRepos.filter((repo) => topIds.has(repo.company_id)).slice(0, 2)
      .map((repo) => this.selfServeSummary(repo));
    const explore = [];
    for (const company of top) {
      for (const repo of company.repos || []) {
        if (repo.language === stack && Number(repo.lang_weight || 0) > 0 && !repo.archived && repo.html_url) {
          explore.push({
            repo: repo.full_name,
            url: repo.html_url,
            issues_url: `${repo.html_url.replace(/\/$/, "")}/issues`,
            company: company.name,
            company_id: company.id,
            language: repo.language,
            stars: repo.stars || 0,
            open_issues: repo.open_issues ?? null,
            pushed_days: repo.pushed_days ?? null,
            why: `explore repo · ${stack} · ${company.name} · ${this.round(company.drive_min)} min from Anaheim`,
          });
        }
      }
    }
    explore.sort(byFresh);
    const explorePicks = explore.slice(0, 2);

    let primary = null;
    let backup = null;
    let backupKind = null;
    if (mode === "starter_issue") {
      primary = issuePicks[0] || null;
      backup = repoSelfServe[0] || explorePicks[0] || issuePicks[1] || null;
      backupKind = repoSelfServe[0] ? "self_serve" : explorePicks[0] ? "repo" : issuePicks[1] ? "starter_issue" : null;
    } else if (mode === "self_serve") {
      primary = repoSelfServe[0] || null;
      backup = issuePicks[0] || explorePicks[0] || repoSelfServe[1] || null;
      backupKind = issuePicks[0] ? "starter_issue" : explorePicks[0] ? "repo" : repoSelfServe[1] ? "self_serve" : null;
    } else {
      primary = explorePicks[0] || null;
      backup = explorePicks[1] || null;
      backupKind = backup ? "repo" : null;
    }
    if (!primary) {
      return {ok: false, reason: `No ${stack} repositories or issues to plan with inside ${query.maxDriveMin} minutes of Anaheim. Try a wider drive time.`, field: "max_drive_min"};
    }

    const repoName = primary.repo;
    const itemUrl = primary.url;
    const issuesUrl = kind === "starter_issue"
      ? (primary.url ? primary.url.replace(/\/issues\/\d+$/, "/issues") : "")
      : (primary.issues_url || `${itemUrl}/issues`);
    const companyName = primary.company;
    const primaryLabel = kind === "starter_issue" ? `"${primary.title}" in ${primary.repo}` : primary.repo;
    const backupLabel = backup
      ? (kind === "starter_issue" && backup.title ? `"${backup.title}" in ${backup.repo} (${backup.url})` : `${backup.repo} (${backup.url})`)
      : "none in this snapshot";
    const companyNames = top.map((company) => `${company.name} (${this.round(company.drive_min)} min, peak ~${company.peak_min} min)`).join("; ");
    const nextCompany = top[1] || top[0];

    const totalMinutes = query.hoursPerWeek * 60;
    const shares = [0.10, 0.20, 0.10, 0.25, 0.20, 0.10, 0.05];
    const minutes = shares.map((share) => Math.max(5, Math.round((totalMinutes * share) / 5) * 5));
    const day = (index, title, tasks) => ({day: `Day ${index + 1}`, title, minutes: minutes[index], tasks});

    const claimTask = kind === "starter_issue"
      ? `Read the issue and its comments: ${itemUrl}. Confirm it is still open and unassigned. Post one short comment with what you reproduced and your plan; ask if it is still available. Ask the assistant's outreach coach for a draft.`
      : `Open the issue tracker: ${issuesUrl}. Read CONTRIBUTING.md and 5 recent merged PRs. Reproduce one concrete bug, then open a small, specific issue or comment on an existing one. Never ask about hiring in the repo.`;

    const days = [
      day(0, "Pick one target and read the rules", [
        `Primary target: ${primaryLabel} (${companyName}).`,
        `Open it: ${itemUrl}`,
        "Skim CONTRIBUTING.md, the code of conduct and recent merged PRs.",
        `Top companies for ${stack} within ${query.maxDriveMin} min: ${companyNames}.`,
      ]),
      day(1, "Set up and reproduce", [
        `Clone ${repoName}, install its dependencies and run the test command once.`,
        kind === "starter_issue"
          ? "Reproduce the issue locally. Write down OS, language version, the file and function involved."
          : "Run the app or test suite, read the open issues and pick one small bug you can reproduce.",
        "Write a 3-line note: what happens, what should happen, where in the code.",
      ]),
      day(2, "Claim it in public", [claimTask]),
      day(3, "Build the smallest fix", [
        "Change only what the issue asks for. Do not reformat unrelated code.",
        "Add or update one test that fails before your change and passes after it.",
        "Run the test suite locally and paste the result into your notes.",
      ]),
      day(4, "Test, then open a draft PR", [
        "Re-run the tests and check the diff for stray files or secrets.",
        `Open a draft pull request that links the issue${kind === "starter_issue" ? ` (${itemUrl})` : ""}, describes what changed and how you tested it.`,
        "Ask the assistant's outreach coach for a PR description template if you want one.",
      ]),
      day(5, "One outreach, only after the contribution", [
        kind === "starter_issue"
          ? "Once the PR is open or merged, send one short message to an engineer or recruiter at " + companyName + ". Never ask about jobs inside the issue or PR."
          : "After a maintainer replies or your first PR is open, send one short message to an engineer or recruiter at " + companyName + ". Never ask about hiring inside the repo.",
        "Ask the assistant's outreach coach for a plain, low-pressure message. Keep it under 90 words.",
        `People at ${nextCompany.name} are the next target if this one goes quiet.`,
      ]),
      day(6, "Review, follow up, line up the next one", [
        "Reply to reviewer comments within 48 hours; keep the PR focused.",
        `Backup target: ${backupLabel}.`,
        `Next company to explore: ${nextCompany.name} (${nextCompany.careers || nextCompany.website}).`,
      ]),
    ];

    return {
      ok: true,
      snapshot_date: RADAR.reference_date,
      title: `7-day ${stack} plan · within ${query.maxDriveMin} min of Anaheim · about ${query.hoursPerWeek} h`,
      fits: {
        stack,
        max_drive_min: query.maxDriveMin,
        hours_per_week: query.hoursPerWeek,
        goal: query.goal,
        plan_mode: mode,
        fallback_note: fallbackNote,
      },
      picks: {
        companies: top.map((company) => ({
          id: company.id,
          name: company.name,
          city: company.city,
          drive_min: this.round(company.drive_min),
          peak_min: company.peak_min,
          careers: company.careers,
        })),
        primary,
        backup,
        backup_kind: backupKind,
        starter_issues: issuePicks,
        self_serve_repos: repoSelfServe,
        explore_repos: explorePicks,
      },
      days,
      rules: [
        "Contribute first, ask about jobs later. Never mention hiring in an issue or pull request.",
        "Only comment on an issue after you reproduced it or read the code.",
        "One PR does one thing, with a test when the repo has tests.",
        "Open-source work shows your skills in public. It does not guarantee an interview.",
      ],
      caveat: `Rule-based plan computed from the ${RADAR.reference_date} snapshot. It does not check GitHub live and promises no response, merge or job.`,
    };
  }
}
