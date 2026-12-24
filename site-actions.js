// Registers OSS Hiring Radar's operations with the agent runtime.
//
// agent-manifest.json loads this module through "actions.module". Only the names in
// "actions.agentTools" become model tools, called website_<name>. Each action wraps a
// method on App.page, which the visible directory also uses, so the rules live in one
// place (radar-core.js). Operations return {ok: false, reason, field} when they refuse
// input, before changing anything.

import { App } from "./radar-app.js";
import { RadarCore, COMPANY_STACKS, ISSUE_LANGUAGES, SELF_SERVE_LANGUAGES, TIERS, ISSUE_KINDS, GOALS } from "./radar-core.js";

/**
 * Describes the site's operations as actions the agents can call.
 *
 * show_matches is the only write action and it only changes what this page shows, so it
 * runs without a confirmation dialog. No action sends, posts or applies to anything.
 */
class SiteActions {
  /**
   * Register every site action with the runtime.
   *
   * :param actions: The runtime registry facade with a register(definition) method.
   */
  static registerActions(actions) {
    actions.register(SiteActions.overviewAction());
    actions.register(SiteActions.searchCompaniesAction());
    actions.register(SiteActions.listStarterIssuesAction());
    actions.register(SiteActions.findSelfServeReposAction());
    actions.register(SiteActions.weekPlanAction());
    actions.register(SiteActions.showMatchesAction());
  }

  /**
   * Read the snapshot summary, shortlist and valid filter values.
   *
   * :return: The action definition.
   */
  static overviewAction() {
    return {
      name: "get_radar_overview",
      description: "Read the snapshot summary: counts (companies, public repos, starter issues, self-serve repos), the ranked top-10 shortlist with reasons, valid stacks and snapshot limits. Call it first for overview, shortlist or where-to-start questions, and to learn valid stack names. Data snapshot: 21 Dec 2026.",
      effect: "read",
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: () => SiteActions.run("overview", {}),
    };
  }

  /**
   * Describe the company search.
   *
   * :return: The action definition.
   */
  static searchCompaniesAction() {
    return {
      name: "search_companies",
      description: "Search the snapshot for employers with public GitHub repos matching a stack, drive time from Anaheim, company size and whether they have labeled starter issues. Returns name, id, city, drive_min, peak_min, fit, counts, self-serve repos, best repo and links, best fit first. Call it before naming companies or recommending targets. It does not check GitHub live.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          stack: {
            type: "string",
            enum: [...COMPANY_STACKS],
            description: "Language the visitor writes or asked about. Omit for any stack.",
          },
          max_drive_min: {
            type: "integer",
            minimum: 10,
            maximum: 90,
            description: "Largest free-flow drive time from Anaheim, CA, in minutes. Omit for any (90).",
          },
          tier: {
            type: "string",
            enum: [...TIERS],
            description: "Company size: big, mid or startup. Omit for any size.",
          },
          starter_only: {
            type: "boolean",
            description: "True keeps only companies with labeled starter issues.",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 15,
            description: "How many companies to return. Default 5.",
          },
        },
      },
      execute: (args) => SiteActions.run("searchCompanies", args),
    };
  }

  /**
   * Describe the starter issue list.
   *
   * :return: The action definition.
   */
  static listStarterIssuesAction() {
    return {
      name: "list_starter_issues",
      description: "List labeled starter issues (good first issue or help wanted) from the snapshot: title, GitHub URL, repo, company, language, labels, comments and update age, best rank first. Call it before recommending a specific issue. Snapshot only: tell the visitor to confirm the issue is still open and unassigned.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          language: {
            type: "string",
            enum: [...ISSUE_LANGUAGES],
            description: "Issue language. Omit for any. Other stacks have no labeled issues in this snapshot.",
          },
          company_id: {
            type: "string",
            minLength: 1,
            maxLength: 40,
            description: "Company id from website_search_companies, such as netflix. Omit for any company.",
          },
          kind: {
            type: "string",
            enum: [...ISSUE_KINDS],
            description: "Issue label. Omit for both.",
          },
          tier: {
            type: "string",
            enum: [...TIERS],
            description: "Company size: big, mid or startup. Omit for any.",
          },
          max_drive_min: {
            type: "integer",
            minimum: 10,
            maximum: 90,
            description: "Largest free-flow drive time from Anaheim, CA, in minutes. Omit for any (90).",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "How many issues to return. Default 5.",
          },
        },
      },
      execute: (args) => SiteActions.run("listStarterIssues", args),
    };
  }

  /**
   * Describe the self-serve repo search.
   *
   * :return: The action definition.
   */
  static findSelfServeReposAction() {
    return {
      name: "find_self_serve_repos",
      description: "Find small, active repos near Anaheim where the visitor can hunt for a bug without a labeled starter issue: repo, GitHub URL, issues URL, language, stars, open issues, last push age and company. Call it when the visitor asks for repos to explore or self-serve work.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          language: {
            type: "string",
            enum: [...SELF_SERVE_LANGUAGES],
            description: "Repo language. Omit for any. Other stacks have no self-serve repos in this snapshot.",
          },
          max_drive_min: {
            type: "integer",
            minimum: 10,
            maximum: 90,
            description: "Largest free-flow drive time from Anaheim, CA, in minutes. Omit for any (90).",
          },
          limit: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "How many repos to return. Default 5.",
          },
        },
      },
      execute: (args) => SiteActions.run("findSelfServeRepos", args),
    };
  }

  /**
   * Describe the rule-based 7-day plan.
   *
   * :return: The action definition.
   */
  static weekPlanAction() {
    return {
      name: "get_week_plan",
      description: "Compute a rule-based 7-day open-source contribution plan from the snapshot for one stack: 2-3 matching companies, a primary issue or repo, a backup, seven day-by-day steps with links and minutes, and snapshot limits. Call it for any plan, schedule or what-should-I-do-this-week request, and present its days. It requires the stack: ask for it if missing.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["stack"],
        properties: {
          stack: {
            type: "string",
            enum: [...COMPANY_STACKS],
            description: "The language the visitor wants to contribute in.",
          },
          max_drive_min: {
            type: "integer",
            minimum: 10,
            maximum: 90,
            description: "Largest free-flow drive time from Anaheim, CA, in minutes. Omit for any (90).",
          },
          hours_per_week: {
            type: "integer",
            minimum: 1,
            maximum: 20,
            description: "Hours the visitor can give this week. Default 5.",
          },
          goal: {
            type: "string",
            enum: [...GOALS],
            description: "starter_issue for a labeled issue, self_serve for bug hunting, mixed to let the snapshot decide. Default mixed.",
          },
        },
      },
      execute: (args) => SiteActions.run("buildWeekPlan", args),
    };
  }

  /**
   * Describe the reversible write that filters the visible directory.
   *
   * :return: The action definition.
   */
  static showMatchesAction() {
    return {
      name: "show_matches",
      description: "Call it only when the visitor asks to show or filter the match list on the page. Applies stack, drive time, company size and starter-only filters to the visible directory and issue list under Explore, then returns the new version, counts and top names. Omitted fields reset to any stack, any size, 90 minutes and false. The visitor can undo it with the form.",
      effect: "write",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        properties: {
          stack: {
            type: "string",
            enum: [...COMPANY_STACKS],
            description: "Stack to show. Omit for any stack.",
          },
          max_drive_min: {
            type: "integer",
            minimum: 10,
            maximum: 90,
            description: "Largest free-flow drive time from Anaheim, CA, in minutes. Omit for any (90).",
          },
          tier: {
            type: "string",
            enum: [...TIERS],
            description: "Company size: big, mid or startup. Omit for any size.",
          },
          starter_only: {
            type: "boolean",
            description: "True shows only companies with labeled starter issues.",
          },
        },
      },
      execute: (args) => SiteActions.showMatches(args),
    };
  }

  /**
   * Call a read-only operation on the page object.
   *
   * :param method: The method name on App.page.
   * :param args: The validated arguments.
   * :return: The operation result, which becomes the tool receipt.
   */
  static run(method, args) {
    return App.page[method](args);
  }

  /**
   * Filter the visible page through the same method its own form uses.
   *
   * :param args: The validated arguments.
   * :return: The new page state, or {ok: false, reason}.
   */
  static showMatches(args) {
    return App.page.showMatches(args);
  }
}

// The runtime calls the module's registerActions export.
export const registerActions = SiteActions.registerActions;
