"""Print the networks, network aliases and Traefik labels of the compose file
Coolify generated for a resource. Reads Coolify's application JSON on stdin.
Environment values are never printed. TEMPORARY diagnostic."""
import json
import sys

import yaml

raw = sys.stdin.read()
try:
    app = json.loads(raw)
except json.JSONDecodeError:
    print("Not JSON. First 200 chars:", raw[:200].replace("\n", " "))
    sys.exit(0)

print("status:", app.get("status"))
compose = yaml.safe_load(app.get("docker_compose") or "{}") or {}
for name, svc in (compose.get("services") or {}).items():
    if name not in ("backend", "storefront", "postgres"):
        continue
    print(f"--- {name}")
    print("  container_name:", svc.get("container_name"))
    print("  networks:", json.dumps(svc.get("networks")))
    for label in svc.get("labels") or []:
        if "traefik" in str(label) or "coolify" in str(label):
            print("  label:", label)
print("--- top-level networks:", json.dumps(compose.get("networks")))
