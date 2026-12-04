// Client du relais StageToTrello : l'analyse par IA passe par le relais, qui garde la clé Groq.
// L'extension n'envoie que le contenu de l'offre et le jeton Trello de l'utilisateur.
const Relay = (() => {
  const CoreRef = typeof Core !== "undefined" ? Core : require("./core.js");
  const TIMEOUT_MS = 25000; // le relais essaie plusieurs modèles : on laisse un peu de marge
  const USAGE_TIMEOUT_MS = 5000; // simple lecture du compteur

  class RelayError extends Error {
    constructor(message, status, data = {}) {
      super(message);
      this.name = "RelayError";
      this.status = status;
      this.code = data.code || "";
      this.data = data;
    }
  }

  // Compteur du relais : { used, limit, resetAt } si la réponse le contient.
  function usageOf(data) {
    return data && Number.isFinite(data.used) && Number.isFinite(data.resetAt)
      ? { used: data.used, limit: data.limit, resetAt: data.resetAt }
      : null;
  }

  // Appel au relais ; renvoie le corps JSON, ou lève une RelayError (réseau, HTTP, ok: false).
  async function call(path, init, { relayUrl, fetchFn = fetch, timeoutMs }) {
    if (typeof AbortSignal !== "undefined" && AbortSignal.timeout) {
      init.signal = AbortSignal.timeout(timeoutMs);
    }
    let r;
    try {
      r = await fetchFn(`${relayUrl.replace(/\/+$/, "")}${path}`, init);
    } catch {
      throw new RelayError("Service d'analyse injoignable.", 0, { code: "unreachable" });
    }
    let data = {};
    try {
      data = await r.json();
    } catch {
      /* corps vide ou non JSON */
    }
    if (!r.ok || !data.ok) {
      throw new RelayError(
        data.error || `Erreur du service d'analyse (${r.status}).`,
        r.status,
        data,
      );
    }
    return data;
  }

  async function extract(page, labelNames, { relayUrl, token, fetchFn, timeoutMs = TIMEOUT_MS }) {
    const init = {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        url: page.url,
        title: page.meta.title,
        site: page.meta.site,
        text: page.text.slice(0, CoreRef.MAX_PROMPT_CHARS),
        labels: labelNames,
      }),
    };
    const data = await call("/extract", init, { relayUrl, fetchFn, timeoutMs });
    return {
      ...CoreRef.parseLlm(data.content || "", labelNames),
      model: data.model || "",
      usage: usageOf(data),
    };
  }

  // Compteur du jour tenu par le relais (partagé entre toutes les installations du compte).
  async function usage({ relayUrl, token, fetchFn, timeoutMs = USAGE_TIMEOUT_MS }) {
    const init = { method: "GET", headers: { Authorization: `Bearer ${token}` } };
    const data = await call("/usage", init, { relayUrl, fetchFn, timeoutMs });
    const u = usageOf(data);
    if (!u) throw new RelayError("Réponse du relais invalide.", 200, data);
    return u;
  }

  return { RelayError, extract, usage, usageOf };
})();

if (typeof module === "object") module.exports = Relay;
