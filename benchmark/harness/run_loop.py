#!/usr/bin/env python3
"""Severino benchmark harness v2: agentic loop with real tools.

The model works in a temp copy of the task starter with tools:
list_files, read_file, write_file, run_tests (public tests only).
Hidden tests are never in the workspace; the harness scores with them
afterwards in a separate directory.

Auth: OpenRouter via the Muse custom-connector surrogate credential
(custom.openrouter) - no raw API key anywhere. See the connector doc at
~/workspace/custom-connectors/custom.openrouter/CONNECTOR.md. This makes
the loop runner specific to this environment; run_task.py (v1) remains
the portable single-shot runner.

Tool protocol: native OpenAI-style tool calling. If the endpoint rejects
tools or the model answers with ```tool JSON blocks instead, those blocks
are parsed as a fallback (documented in the run transcript).
"""
import argparse, csv, json, os, re, shutil, subprocess, sys, tempfile, time
import urllib.error, urllib.request

sys.path.insert(0, "/opt/muse/skills/custom-connector-setup/bin")
from dynamic_credentials import add_surrogate_to_request, read_json_response

BASE = "https://openrouter.ai/api/v1"
# Defaults reproduce the original S2 setup; a task's harness.json overrides
# public_test_module / protected_files / user_prompt per task.
# Conditions (simplification experiment, 2026-12-31):
#   A pure agent: brief only.
#   D boundaries+template+gates+Judge, no skills, no agent prose: the
#     core-change boundary sections only (template/gates/Judge act outside
#     the builder prompt; hidden tests are the objective score here).
#   S simplified Severino (current main): AGENTS.md + core-change sections
#     + implementer/tester agent prose + the current skill listing.
# Skill bodies load only on trigger; no S-tier task triggers a current
# skill, so S carries the listing, never a retired skill body.
CONDITION_LOADS = {
    "A": (),
    "D": ("docs/boundaries/core.md", "docs/boundaries/execution.md"),
    "S": ("AGENTS.md", "docs/boundaries/core.md",
          "docs/boundaries/execution.md", "agents/implementer.md",
          "agents/tester.md"),
}
PROTECTED = {"test_inventory_public.py"}  # brief: do not edit public tests
PUBLIC_TEST_MODULE = "test_inventory_public"
USER_PROMPT = ("The starter files are in your workspace. Fix the bugs in "
               "inventory.py, add regression tests in a new test file, and "
               "verify with run_tests before finishing.")

TOOLS = [
    {"type": "function", "function": {
        "name": "list_files", "description": "List files in the workspace.",
        "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {
        "name": "read_file", "description": "Read a workspace file.",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string"}}, "required": ["path"]}}},
    {"type": "function", "function": {
        "name": "write_file", "description": "Write (create/overwrite) a workspace file with full content.",
        "parameters": {"type": "object", "properties": {
            "path": {"type": "string"}, "content": {"type": "string"}},
            "required": ["path", "content"]}}},
    {"type": "function", "function": {
        "name": "run_tests", "description": "Run the public test suite in the workspace.",
        "parameters": {"type": "object", "properties": {}}}},
    {"type": "function", "function": {
        "name": "run_python", "description": "Run a short Python snippet in the workspace (for reproduction/edge-case checks). Print results.",
        "parameters": {"type": "object", "properties": {
            "code": {"type": "string"}}, "required": ["code"]}}},
]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        raise RuntimeError("redirect refused, verify the endpoint")


def call_model(model, messages, use_tools=True):
    payload = {"model": model, "temperature": 0, "messages": messages}
    if use_tools:
        payload["tools"] = TOOLS
    for attempt in (1,):
        req = urllib.request.Request(
            BASE + "/chat/completions",
            data=json.dumps(payload).encode(),
            headers={"Content-Type": "application/json"})
        add_surrogate_to_request(req, "custom.openrouter",
                                 allowed_hosts=["openrouter.ai"])
        try:
            with urllib.request.build_opener(NoRedirect()).open(req, timeout=300) as r:
                return read_json_response(r)
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")[:500]
            # 429 is a hard stop for the round: no retry, no sleep.
            raise RuntimeError(f"HTTP {e.code}: {body}") from e


def skill_listing(repo_root):
    """Current skills only, from frontmatter; retired names cannot appear."""
    lines = []
    skills_dir = os.path.join(repo_root, "skills")
    for name in sorted(os.listdir(skills_dir)):
        p = os.path.join(skills_dir, name, "SKILL.md")
        if not os.path.isfile(p):
            continue
        with open(p) as fh:
            head = fh.read(2000)
        m = re.search(r"^description:\s*(.+)$", head, re.M)
        lines.append(f"- {name}: {m.group(1).strip() if m else ''}")
    if not lines:
        raise RuntimeError("no current skills found under skills/")
    return "\n".join(lines)


def build_system(repo_root, condition, max_iterations):
    system = (
        "You are a software engineer working in a small workspace. Use the "
        "provided tools to inspect files, edit code, and run the public "
        "tests. Deliver by changing files in the workspace, not by pasting "
        "code in chat. When the task is complete and verified, reply with a "
        "brief final summary and no tool calls. You have at most "
        f"{max_iterations} iterations: budget them. Never repeat an "
        "identical tool call - if a check already answered the question, "
        "act on it (write the fix) instead of re-verifying. Use run_python "
        "for ad-hoc reproduction checks."
    )
    loaded = []
    for rel in CONDITION_LOADS[condition]:
        path = os.path.join(repo_root, rel)
        if not os.path.isfile(path):
            raise RuntimeError(f"condition {condition} load missing: {rel}")
        with open(path) as f:
            system += f"\n\n--- {rel} ---\n" + f.read()
        loaded.append(rel)
    if condition == "S":
        system += ("\n\n--- skill listing (bodies load on trigger) ---\n"
                   + skill_listing(repo_root))
        loaded.append("skills/*/SKILL.md (listing only)")
    return system, loaded, len(system.split())


def record_access(accessed, name, args, result):
    """Access layer metric: declared load != actually read. Tally every
    read_file result the model pulled into context (repeats count: each
    re-read is re-sent), so runs report loaded_words (declared) next to
    accessed_words (observed)."""
    if name != "read_file":
        return accessed
    path = os.path.basename(str(args.get("path", "")).strip()) or "?"
    entry = accessed.setdefault(path, {"reads": 0, "words": 0})
    entry["reads"] += 1
    entry["words"] += len(result.split())
    return accessed


def accessed_words(accessed):
    return sum(e["words"] for e in accessed.values())


def safe_path(work, path):
    # Workspace is flat: any directory part is stripped, never escaped.
    name = os.path.basename(path.strip())
    if not name:
        raise ValueError("empty filename")
    return os.path.join(work, name), name


def run_tool(work, name, args):
    try:
        if name == "list_files":
            return "\n".join(sorted(os.listdir(work)))
        if name == "read_file":
            path, _ = safe_path(work, args["path"])
            with open(path) as f:
                return f.read()
        if name == "write_file":
            path, fname = safe_path(work, args["path"])
            if fname in PROTECTED:
                return f"ERROR: {fname} is protected and must not be edited."
            with open(path, "w") as f:
                f.write(args["content"])
            return f"wrote {fname} ({len(args['content'])} chars)"
        if name == "run_python":
            r = subprocess.run([sys.executable, "-c", args["code"]],
                               cwd=work, capture_output=True, text=True,
                               timeout=30)
            return (r.stdout + r.stderr)[-3000:] or "(no output)"
        if name == "run_tests":
            r = subprocess.run(
                [sys.executable, "-m", "unittest", PUBLIC_TEST_MODULE, "-v"],
                cwd=work, capture_output=True, text=True, timeout=60)
            return (r.stdout + r.stderr)[-3000:]
        return f"ERROR: unknown tool {name}"
    except Exception as e:  # tool errors go back to the model, not crash
        return f"ERROR: {e}"


def parse_text_tool_blocks(content):
    calls = []
    for block in re.findall(r"```tool\s*\n(.*?)```", content or "", re.S):
        try:
            obj = json.loads(block)
            calls.append((obj["name"], obj.get("arguments", {})))
        except Exception:
            pass
    return calls


def score(work, hidden_tests):
    """Public + hidden in a separate dir; hidden never enters workspace."""
    with tempfile.TemporaryDirectory() as sdir:
        for name in os.listdir(work):
            if name.endswith(".py"):
                shutil.copy(os.path.join(work, name), sdir)
        test_mods = [PUBLIC_TEST_MODULE]
        if hidden_tests:
            shutil.copy(hidden_tests, sdir)
            test_mods.append(os.path.basename(hidden_tests)[:-3])
        passed = failed = 0
        details = []
        for mod in test_mods:
            r = subprocess.run([sys.executable, "-m", "unittest", mod, "-v"],
                               cwd=sdir, capture_output=True, text=True,
                               timeout=120)
            out = r.stderr + r.stdout
            details.append(out)
            m = re.search(r"Ran (\d+) test", out)
            total = int(m.group(1)) if m else 0
            f = re.search(r"failures=(\d+)", out)
            e = re.search(r"errors=(\d+)", out)
            bad = (int(f.group(1)) if f else 0) + (int(e.group(1)) if e else 0)
            if r.returncode != 0 and bad == 0:
                bad = total
            passed += total - bad
            failed += bad
        return passed, failed, "\n".join(details)



def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--task", required=True)
    ap.add_argument("--model", default="nvidia/nemotron-3.5-lightning:free")
    ap.add_argument("--condition", choices=["A", "D", "S"], default="A")
    ap.add_argument("--hidden-tests", default="")
    ap.add_argument("--run-index", type=int, default=1)
    ap.add_argument("--max-iterations", type=int, default=12)
    ap.add_argument("--max-wall-s", type=int, default=900)
    args = ap.parse_args()

    task_dir = os.path.abspath(args.task)
    repo_root = os.path.abspath(os.path.join(task_dir, "..", "..", ".."))
    with open(os.path.join(task_dir, "brief.md")) as f:
        brief = f.read()

    global PROTECTED, PUBLIC_TEST_MODULE, USER_PROMPT
    config_path = os.path.join(task_dir, "harness.json")
    if os.path.exists(config_path):
        with open(config_path) as f:
            config = json.load(f)
        PROTECTED = set(config.get("protected_files", PROTECTED))
        PUBLIC_TEST_MODULE = config.get("public_test_module",
                                        PUBLIC_TEST_MODULE)
        USER_PROMPT = config.get("user_prompt", USER_PROMPT)

    system, loaded_files, loaded_words = build_system(
        repo_root, args.condition, args.max_iterations)
    messages = [{"role": "system", "content": system},
                {"role": "user", "content": brief + "\n\n" + USER_PROMPT}]

    transcript = []
    accessed = {}
    tokens = input_tokens = output_tokens = tool_calls = iterations = 0
    protocol = "native-tool-calling"
    final_text = ""
    start = time.time()

    with tempfile.TemporaryDirectory() as work:
        starter = os.path.join(task_dir, "starter")
        for name in os.listdir(starter):
            if name.endswith((".py", ".md")):
                shutil.copy(os.path.join(starter, name), work)

        for iterations in range(1, args.max_iterations + 1):
            if time.time() - start > args.max_wall_s:
                final_text = "(harness wall-clock cap reached)"
                break
            data = call_model(args.model, messages)
            usage = data.get("usage", {})
            tokens += usage.get("total_tokens", 0)
            input_tokens += usage.get("prompt_tokens", 0)
            output_tokens += usage.get("completion_tokens", 0)
            msg = data["choices"][0]["message"]
            content = msg.get("content") or ""
            native = msg.get("tool_calls") or []
            transcript.append({"iteration": iterations, "content": content,
                               "tool_calls": native, "usage": usage})
            print(f"iter {iterations}: tools={[t['function']['name'] for t in native]} "
                  f"content={len(content)} chars tokens+={usage.get('total_tokens',0)}",
                  flush=True)

            calls = []
            for t in native:
                try:
                    a = json.loads(t["function"].get("arguments") or "{}")
                except Exception:
                    a = {}
                calls.append((t["function"]["name"], a, t.get("id")))
            if not calls:
                text_calls = parse_text_tool_blocks(content)
                if text_calls:
                    protocol = "text-tool-blocks (fallback)"
                    calls = [(n, a, None) for n, a in text_calls]
            if not calls:
                final_text = content
                break

            messages.append({"role": "assistant", "content": content,
                             **({"tool_calls": native} if native else {})})
            for name, a, tid in calls:
                tool_calls += 1
                result = run_tool(work, name, a)
                record_access(accessed, name, a, result)
                transcript.append({"tool": name, "args": a,
                                   "result": result[:2000]})
                if tid:
                    messages.append({"role": "tool", "tool_call_id": tid,
                                     "content": result})
                else:
                    messages.append({"role": "user",
                                     "content": f"Tool {name} result:\n{result}"})
        else:
            final_text = final_text or "(harness iteration cap reached)"

        elapsed = time.time() - start
        passed, failed, details = score(work, args.hidden_tests)
        total = passed + failed

        slug = args.model.split("/")[-1].replace(":free", "")
        out_dir = os.path.join(
            repo_root, "benchmark", "results", "runs",
            f"{os.path.basename(task_dir)}-{slug}-loop-{args.condition}-{args.run_index}")
        os.makedirs(out_dir, exist_ok=True)
        for name in os.listdir(work):
            if name.endswith(".py"):
                shutil.copy(os.path.join(work, name), out_dir)
        with open(os.path.join(out_dir, "transcript.json"), "w") as f:
            json.dump({"model": args.model, "condition": args.condition,
                       "protocol": protocol, "iterations": iterations,
                       "tool_calls": tool_calls, "tokens": tokens,
                       "input_tokens": input_tokens,
                       "output_tokens": output_tokens,
                       "loaded_files": loaded_files,
                       "loaded_words": loaded_words,
                       "accessed_files": accessed,
                       "accessed_words": accessed_words(accessed),
                       "burden_questions": final_text.count("?"),
                       "elapsed_s": round(elapsed, 1),
                       "tests": f"{passed}/{total}", "final": final_text,
                       "transcript": transcript}, f, indent=1)
        with open(os.path.join(out_dir, "final.md"), "w") as f:
            f.write(final_text + "\n\n--- scoring (public+hidden) ---\n" + details)

    acceptance = json.load(open(os.path.join(task_dir, "acceptance.json")))
    row = [time.strftime("%Y-%m-%d"), os.path.basename(task_dir), "S",
           args.condition, args.model, "harness-v2-loop", args.run_index,
           round(passed / total, 4) if total else 0, "", len(acceptance),
           round(elapsed / 60, 2), tokens, tool_calls, iterations, 0, "no",
           f"tests {passed}/{total}; {protocol}; loaded_words="
           f"{loaded_words}; accessed_words={accessed_words(accessed)}; "
           f"in={input_tokens} out={output_tokens}", ""]
    with open(os.path.join(repo_root, "benchmark", "results", "runs.csv"),
              "a", newline="") as f:
        csv.writer(f).writerow(row)
    print(f"RESULT {args.condition}: tests {passed}/{total} wall {elapsed:.0f}s "
          f"tokens {tokens} in {input_tokens} out {output_tokens} "
          f"loaded_words {loaded_words} accessed_words "
          f"{accessed_words(accessed)} tools {tool_calls} "
          f"iters {iterations} {protocol}")


if __name__ == "__main__":
    main()
