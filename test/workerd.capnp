using Workerd = import "/workerd/workerd.capnp";

const config :Workerd.Config = (
  services = [(name = "re2", worker = (
    compatibilityDate = "2026-12-01",
    modules = [
      (name = "worker.mjs", esModule = embed "worker.mjs"),
      (name = "re2.wasm", wasm = embed "re2.wasm")
    ]
  ))]
);
