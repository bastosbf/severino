#!/usr/bin/env python3
"""Severino benchmark harness v1: single-shot S-tier tasks, OpenAI-compatible APIs."""
import argparse, csv, json, os, re, shutil, subprocess, sys, tempfile, time
import urllib.request

def read(p):
    with open(p) as f: return f.read()

def build_prompt(task_dir, condition, repo_root):
    brief = read(os.path.join(task_dir, "brief.md"))
    parts = ["You are a software engineer. Complete the task below.",
             "Reply with exactly one fenced code block containing the complete "
             "updated file, and nothing else outside the block.", "", brief]
    starter = os.path.join(task_dir, "starter")
    if os.path.isdir(starter):
        for name in sorted(os.listdir(starter)):
            if name.endswith(".py"):
                parts += [f"\n--- starter/{name} ---", "```python",
                          read(os.path.join(starter, name)), "```"]
    if condition in ("B", "C"):
        for skill in ("debug-failure", "implement-feature", "write-tests"):
            p = os.path.join(repo_root, "skills", skill, "SKILL.md")
            if os.path.exists(p):
                parts += [f"\n--- skill: {skill} ---", read(p)]
    return "\n".join(parts)

def call_model(base_url, api_key, model, prompt):
    body = json.dumps({"model": model, "temperature": 0,
                       "messages": [{"role": "user", "content": prompt}]}).encode()
    req = urllib.request.Request(base_url.rstrip("/") + "/chat/completions", data=body,
        headers={"Content-Type": "application/json",
                 "Authorization": f"Bearer {api_key}"})
    start = time.time()
    with urllib.request.urlopen(req, timeout=600) as resp:
        data = json.load(resp)
    elapsed = time.time() - start
    text = data["choices"][0]["message"]["content"]
    usage = data.get("usage", {})
    return text, elapsed, usage.get("total_tokens", "")

def extract_code(text):
    blocks = re.findall(r"```(?:python)?\n(.*?)```", text, re.S)
    return max(blocks, key=len) if blocks else text

def run_tests(workdir, test_files):
    passed = failed = 0
    for tf in test_files:
        r = subprocess.run([sys.executable, "-m", "unittest", os.path.basename(tf)[:-3], "-v"],
                           cwd=workdir, capture_output=True, text=True, timeout=120)
        out = r.stderr + r.stdout
        m = re.search(r"Ran (\d+) test", out)
        total = int(m.group(1)) if m else 0
        f = re.search(r"failures=(\d+)", out); e = re.search(r"errors=(\d+)", out)
        bad = (int(f.group(1)) if f else 0) + (int(e.group(1)) if e else 0)
        if r.returncode != 0 and bad == 0: bad = total
        passed += total - bad; failed += bad
    return passed, failed

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--task", required=True)
    ap.add_argument("--model", required=True)
    ap.add_argument("--base-url", default="https://openrouter.ai/api/v1")
    ap.add_argument("--condition", choices=["A", "B", "C"], default="A")
    ap.add_argument("--hidden-tests", default="")
    ap.add_argument("--target-file", default="inventory.py")
    ap.add_argument("--run-index", type=int, default=1)
    args = ap.parse_args()

    api_key = os.environ.get("BENCH_API_KEY", "")
    if not api_key:
        sys.exit("BENCH_API_KEY is not set")
    task_dir = os.path.abspath(args.task)
    repo_root = os.path.abspath(os.path.join(task_dir, "..", "..", ".."))
    prompt = build_prompt(task_dir, args.condition, repo_root)
    text, elapsed, tokens = call_model(args.base_url, api_key, args.model, prompt)
    code = extract_code(text)

    with tempfile.TemporaryDirectory() as work:
        starter = os.path.join(task_dir, "starter")
        test_files = []
        if os.path.isdir(starter):
            for name in os.listdir(starter):
                if name.endswith(".py"):
                    shutil.copy(os.path.join(starter, name), work)
                    if name.startswith("test_"): test_files.append(os.path.join(work, name))
        with open(os.path.join(work, args.target_file), "w") as f: f.write(code)
        if args.hidden_tests:
            shutil.copy(args.hidden_tests, work)
            test_files.append(os.path.join(work, os.path.basename(args.hidden_tests)))
        passed, failed = run_tests(work, test_files)
        out_dir = os.path.join(repo_root, "benchmark", "results", "runs",
                               f"{os.path.basename(task_dir)}-{args.condition}-{args.run_index}")
        os.makedirs(out_dir, exist_ok=True)
        with open(os.path.join(out_dir, args.target_file), "w") as f: f.write(code)
        with open(os.path.join(out_dir, "response.md"), "w") as f: f.write(text)

    total = passed + failed
    rate = round(passed / total, 4) if total else 0
    acceptance = json.load(open(os.path.join(task_dir, "acceptance.json")))
    row = [time.strftime("%Y-%m-%d"), os.path.basename(task_dir), "S", args.condition,
           args.model, "harness-v1-single-shot", args.run_index, rate, "", len(acceptance),
           round(elapsed / 60, 2), tokens, 1, 1, 0, "no", f"tests {passed}/{total}", ""]
    csv_path = os.path.join(repo_root, "benchmark", "results", "runs.csv")
    with open(csv_path, "a", newline="") as f: csv.writer(f).writerow(row)
    print(f"model={args.model} condition={args.condition} tests={passed}/{total} "
          f"wall={elapsed:.1f}s tokens={tokens}")

if __name__ == "__main__":
    main()
