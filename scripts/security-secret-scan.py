#!/usr/bin/env python3
"""Small offline credential-pattern check; intentionally never prints matches.

Scans committed blobs across local refs and the index/worktree of tracked
files. This is a narrow baseline, not a substitute for a full secret scanner.
"""
import re
import subprocess
import sys
from pathlib import Path

RULES = {
    "private-key": rb"-----BEGIN (?:RSA |EC |DSA |OPENSSH |ENCRYPTED )?PRIVATE KEY-----",
    "github-token": rb"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{50,})\b",
    "aws-access-key": rb"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b",
    "brevo-key": rb"\bxkeysib-[a-fA-F0-9]{48,}-[A-Za-z0-9]{12,}\b",
    "slack-token": rb"\bxox[baprs]-[A-Za-z0-9-]{20,}\b",
    "npm-token": rb"\bnpm_[A-Za-z0-9]{36}\b",
    "google-api-key": rb"\bAIza[0-9A-Za-z_-]{35}\b",
    "cloudflare-origin-key": rb"\bv1\.0-[a-fA-F0-9]{16,}-[a-fA-F0-9]{32,}\b",
}
PATTERNS = {rule: re.compile(pattern) for rule, pattern in RULES.items()}

def run(*args):
    return subprocess.check_output(["git", *args])

def scan(data):
    # Avoid treating binary images and other binary blobs as source.
    if b"\0" in data[:8192]:
        return []
    return [rule for rule, pattern in PATTERNS.items() if pattern.search(data)]

def main():
    findings = set()
    objects = run("rev-list", "--objects", "--all").decode("utf-8", "replace").splitlines()
    checked = 0
    with subprocess.Popen(["git", "cat-file", "--batch"], stdin=subprocess.PIPE, stdout=subprocess.PIPE) as proc:
        for obj in objects:
            sha, _, path = obj.partition(" ")
            proc.stdin.write((sha + "\n").encode()); proc.stdin.flush()
            parts = proc.stdout.readline().split()
            if len(parts) != 3:
                raise RuntimeError("Unexpected git object response")
            size = int(parts[2])
            data = proc.stdout.read(size)
            proc.stdout.read(1)
            if parts[1] != b"blob":
                continue
            checked += 1
            for rule in scan(data):
                findings.add((rule, path or "historical blob"))
        proc.stdin.close()
    tracked = run("ls-files", "-z").decode("utf-8", "replace").split("\0")
    for name in tracked:
        if not name:
            continue
        path = Path(name)
        if path.is_file() and not path.is_symlink():
            for rule in scan(path.read_bytes()):
                findings.add((rule, name))
    print(f"Checked {checked} historical blob objects and {len(tracked)-1} tracked paths.")
    if findings:
        # Log rule counts only; do not reveal secret values or even suspect paths
        # in public CI logs. Investigate privately using an independent scanner.
        for rule in sorted({rule for rule, _ in findings}):
            print(f"REVIEW REQUIRED: {rule} ({sum(r == rule for r, _ in findings)} paths)")
        return 1
    print("No matches to these limited credential signatures.")
    return 0

if __name__ == "__main__":
    sys.exit(main())
