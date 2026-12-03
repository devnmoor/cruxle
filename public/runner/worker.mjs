// Cruxle Python judge worker (module worker).
// Loads the self-hosted Pyodide runtime from /pyodide/, installs the harness,
// and runs one test per message so the main thread can time-limit each test.
import { loadPyodide } from "/pyodide/pyodide.mjs";

let py = null;
let harness = null;

async function init() {
  py = await loadPyodide({ indexURL: "/pyodide/" });
  const [gen, src] = await Promise.all([
    fetch("/runner/cruxgen.py").then((r) => r.text()),
    fetch("/runner/harness.py").then((r) => r.text()),
  ]);
  py.FS.writeFile("/home/pyodide/cruxgen.py", gen);
  py.FS.writeFile("/home/pyodide/harness.py", src);
  harness = py.pyimport("harness");
}

const ready = init();

self.onmessage = async (event) => {
  const { id, type, payload } = event.data;
  try {
    await ready;
    let result;
    if (type === "ping") {
      result = { ok: true };
    } else if (type === "load") {
      result = JSON.parse(harness.load(payload.code, payload.fn));
    } else if (type === "test") {
      result = JSON.parse(harness.run_test(JSON.stringify(payload.test)));
    } else {
      throw new Error(`unknown message ${type}`);
    }
    self.postMessage({ id, ok: true, result });
  } catch (err) {
    self.postMessage({ id, ok: false, error: String(err && err.message ? err.message : err) });
  }
};
