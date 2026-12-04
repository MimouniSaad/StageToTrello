// Durcissement de l'extension (#70) : la CSP du manifeste et les permissions d'hôte
// doivent rester cohérentes entre elles et avec la configuration.
// - connect-src : l'extension ne peut se connecter qu'à Trello et au relais ;
// - les hôtes de la CSP et ceux des permissions sont les mêmes (sinon une requête
//   autorisée par l'un serait bloquée par l'autre) ;
// - aucun script en ligne dans le popup (script-src 'self' le bloquerait).
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const ext = path.join(__dirname, "..", "extension");
const read = (name) => fs.readFileSync(path.join(ext, name), "utf8");
const manifest = JSON.parse(read("manifest.json"));

// "script-src 'self'; object-src 'none'" → { "script-src": ["'self'"], "object-src": ["'none'"] }
const csp = Object.fromEntries(
  (manifest.content_security_policy || "")
    .split(";")
    .map((d) => d.trim().split(/\s+/))
    .filter(([name]) => name)
    .map(([name, ...values]) => [name, values]),
);

const hostPermissions = manifest.permissions.filter((p) => p.startsWith("https://"));
const origin = (url) => new URL(url.replace("/*", "/")).origin;

test("CSP : présente et restrictive", () => {
  assert.ok(manifest.content_security_policy, "content_security_policy absente du manifeste");
  assert.deepEqual(csp["script-src"], ["'self'"]);
  assert.deepEqual(csp["object-src"], ["'none'"]);
  assert.doesNotMatch(manifest.content_security_policy, /unsafe-|\*|http:/);
});

test("CSP : connect-src limité aux hôtes des permissions", () => {
  const connect = [...(csp["connect-src"] || [])].sort();
  assert.deepEqual(connect, hostPermissions.map(origin).sort());
});

test("CSP : le relais configuré est autorisé", () => {
  const relayUrl = read("config.js").match(/RELAY_URL:\s*"([^"]+)"/)[1];
  assert.ok(csp["connect-src"].includes(origin(relayUrl)), `${relayUrl} absent de connect-src`);
});

test("Permissions : liste attendue, sans accès large", () => {
  assert.deepEqual(manifest.permissions.filter((p) => !p.startsWith("https://")).sort(), [
    "activeTab",
    "identity",
    "notifications",
    "storage",
  ]);
  for (const p of manifest.permissions) {
    assert.doesNotMatch(p, /<all_urls>|^\*|:\/\/\*/, `permission trop large : ${p}`);
  }
});

test("Popup : aucun script en ligne ni gestionnaire d'événement dans le HTML", () => {
  const html = read("popup.html");
  // Insensible à la casse (<SCRIPT>) et tolérant aux balises de fin comme </script >.
  const scripts = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script[^>]*>/gi)];
  assert.ok(scripts.length > 0, "aucun <script> trouvé dans popup.html");
  for (const [tag, attrs, body] of scripts) {
    assert.match(attrs, /\bsrc\s*=\s*"[^"]+\.js"/i, `script sans src : ${tag}`);
    assert.equal(body.trim(), "", `script en ligne : ${tag}`);
  }
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i, "gestionnaire d'événement en ligne (onclick=…)");
  assert.doesNotMatch(html, /javascript:/i);
});
