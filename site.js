// Mounts the assistant inside the OSS Hiring Radar page. Load it with:
//   <script type="module" src="site.js"></script>
// The page needs the mount markup from id="assistant" in index.html.
//
// The runtime is the reference browser runtime from the agentify-website skill. It loads
// the manifest, network and registered actions from this same folder. The page keeps
// working when the assistant cannot start.

/**
 * Boots the browser runtime in the page's assistant section.
 *
 * No action on this page is irreversible: show_matches only changes what the directory
 * shows, and the visitor can undo it with the form. So there are no confirmation dialogs
 * and no partner sites to ask about.
 */
export class AssistantMount {
  /**
   * The first chat message once the visitor has a key: what the assistant can do here.
   */
  static GREETING = "Hi, I'm the Radar guide. I can match employers and starter issues to your stack and drive time, build a 7-day contribution plan, and draft your GitHub comment or outreach message. Try: 'I write Python and live 40 minutes from Anaheim.'";

  /**
   * Confirmation dialog words for irreversible actions. Empty: this site has none.
   */
  static DIALOGS = {};

  /**
   * Boot the runtime and report the result in the status line.
   *
   * :return: The runtime engine, or null when boot failed.
   */
  static async start() {
    const status = document.querySelector("#assistant-status");
    const siteBase = new URL("./", import.meta.url).href;
    try {
      // Load the runtime here, so a missing or broken runtime is reported too.
      const { boot } = await import("./runtime/index.js");
      const booted = await boot("#agent-app", {
        originUrl: siteBase,
        sandboxWorkerUrl: new URL("runtime/sandbox-worker.js", siteBase).href,
      });
      AssistantMount.engine = booted.engine;
      const needsKey = AssistantMount.needsKey(booted.engine);
      status.textContent = needsKey
        ? "The assistant needs an AI provider key. Open AI model settings below, pick a free-tier provider such as Google AI Studio, paste your key and select Save and start. You can still browse the match list without a key."
        : "Assistant connected to this page. Ask a question below, or use a suggested question above.";
      if (!needsKey) {
        AssistantMount.greet();
      }
      return booted.engine;
    } catch (error) {
      // The page must keep working without the assistant.
      status.textContent = "The assistant could not load. You can still browse the matches below and open the full dossier.";
      console.error("Assistant startup failed", error);
      return null;
    }
  }

  /**
   * Tell whether the chat needs the visitor's key before it can answer. This is the same
   * test as the runtime's "API key required" badge in runtime/ui.js.
   *
   * :param engine: The runtime's engine.
   * :return: True when the site uses a real model, does not pay for it, and has no key.
   */
  static needsKey(engine) {
    return !engine.mockLLM
      && !engine.publisherFundedLLM
      && (!engine.byokKey || engine.byokKey === "demo");
  }

  /**
   * Replace the runtime's general first chat message with GREETING. "New chat" keeps the
   * first message, so the greeting stays for the whole visit.
   */
  static greet() {
    const first = document.querySelector("#ns-msgs .ns-msg.bot");
    if (first) {
      first.textContent = AssistantMount.GREETING;
    }
  }

  /**
   * Let the suggested-question buttons fill the chat input. The runtime adds #ns-input
   * when it mounts, so a click before that only scrolls to the assistant section.
   */
  static bindQuickQuestions() {
    for (const button of document.querySelectorAll("[data-question]")) {
      button.addEventListener("click", () => {
        document.querySelector("#assistant")?.scrollIntoView({behavior: "smooth", block: "start"});
        const input = document.querySelector("#ns-input");
        if (!input) {
          return;
        }
        input.value = button.dataset.question || button.textContent.trim();
        input.dispatchEvent(new Event("input", {bubbles: true}));
        input.focus();
      });
    }
  }
}

// Boot only in a browser. Node tests import this file to check its data and words.
// The suggested-question buttons are wired first, so they still scroll to the assistant
// and report a status when the runtime cannot load.
if (typeof window !== "undefined") {
  AssistantMount.bindQuickQuestions();
  await AssistantMount.start();
}
