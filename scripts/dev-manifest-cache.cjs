/**
 * Next's dev server loads route manifests with require(). Node caches that
 * JSON, so routes compiled after the first lookup stay missing and 404.
 */
const Module = require("module");
const path = require("path");

const original = Module.prototype.require;
const nextDir = `${path.sep}.next${path.sep}`;

Module.prototype.require = function (id) {
  if (typeof id === "string" && id.endsWith(".json") && id.includes(nextDir)) {
    delete require.cache[id];
  }
  return original.apply(this, arguments);
};
