#!/usr/bin/env python3
"""Asks the MCP server PROGRAM things, as an agent's client would: try_mcp.py PROGRAM DIR TOOL JSON [TOOL JSON]...
Prints each answer and how long it took. A picture goes to the folder PICTURES, if that is set."""
import base64, json, os, subprocess, sys, time

p = subprocess.Popen(sys.argv[1:3], stdin=subprocess.PIPE, stdout=subprocess.PIPE, text=True)
count = 0


def ask(method, params):
    global count
    count += 1
    p.stdin.write(json.dumps({"jsonrpc": "2.0", "id": count, "method": method, "params": params}) + "\n")
    p.stdin.flush()
    while True:
        line = p.stdout.readline()
        if not line:
            sys.exit("the server stopped")
        said = json.loads(line)
        if said.get("id") == count:
            return said


hello = ask("initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "try", "version": "0"}})
p.stdin.write('{"jsonrpc":"2.0","method":"notifications/initialized"}\n')
tools = [t["name"] for t in ask("tools/list", {})["result"]["tools"]]
print(hello["result"]["serverInfo"], *tools)
for i in range(3, len(sys.argv) - 1, 2):
    start = time.time()
    said = ask("tools/call", {"name": sys.argv[i], "arguments": json.loads(sys.argv[i + 1])})
    print(f"\n== {sys.argv[i]} {sys.argv[i + 1]}: {1000 * (time.time() - start):.0f} ms")
    if "error" in said:
        print("ERROR", said["error"])
        continue
    if said["result"].get("isError"):
        print("REFUSED")
    for c in said["result"]["content"]:
        if c["type"] == "text":
            print(c["text"])
        elif os.environ.get("PICTURES"):
            path = os.path.join(os.environ["PICTURES"], f"{i}.png")
            with open(path, "wb") as f:
                f.write(base64.b64decode(c["data"]))
            print(path)
p.stdin.close()
sys.exit(p.wait())
