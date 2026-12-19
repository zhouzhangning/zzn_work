"""Export one current AI Dev System 0.10.0 check for a private Orbit task."""

import argparse
from contextlib import closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import re
import sqlite3
import sys

MODES = {"explain": "只解释", "ui": "改界面", "fix": "修复问题", "feature": "开发功能", "release": "发布版本"}
AGENTS = {"codex": "Codex", "claude": "Claude Code", "gemini": "Gemini CLI"}
DOMAINS = {"": "", "cad": "cad-skill", "dce": "dce-generation", "paper": "paper-research", "research": "research-agent"}
SCOPES = {"人工核验": "manual", "人工界面检查": "visual", "人工复核测试": "review", "Python 单元测试": "python", "Node 测试": "node"}


class Unavailable(Exception):
    pass


def unique_object(pairs):
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError
    return result


def read_task(path):
    try:
        if not path.is_file() or path.stat().st_size > 4096:
            raise ValueError
        data = json.loads(path.read_text("utf-8-sig"), object_pairs_hook=unique_object)
        if (isinstance(data, dict)
                and data.keys() == {"schema", "taskId", "revision", "mode", "agent", "domain"}
                and data["schema"] == "orbit-work/v1" and re.fullmatch("[a-f0-9]{32}", data["taskId"])
                and type(data["revision"]) is int and 1 <= data["revision"] < 2**53
                and data["mode"] in MODES and data["agent"] in AGENTS and data["domain"] in DOMAINS):
            return data
    except (OSError, TypeError, ValueError, RecursionError):
        pass
    raise Unavailable("任务文件无效，请从 Orbit 重新下载本次工作的 JSON。")


def latest_check(path, plan):
    missing = "没有当前版本的检查。请在桌面端用任务编号@修订号和相同项目、类型、工具、领域核对并登记实际结果。"
    if not path.is_file():
        raise Unavailable(missing)
    # Receipts.describe() initializes tables. Query the same per-scope heads read-only.
    with closing(sqlite3.connect(path.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        row = db.execute("""
            SELECT scope, ok, stamp FROM receipts
            WHERE id IN (SELECT MAX(id) FROM receipts WHERE task=? GROUP BY scope)
              AND revision=? AND workspace=? AND rules=?
            ORDER BY ok ASC, id DESC LIMIT 1
        """, (plan.key, plan.revision, plan.version, plan.rule_version)).fetchone()
    if not row:
        raise Unavailable(missing)
    scope, ok, stamp = row
    at = datetime.fromisoformat(stamp)
    if scope not in SCOPES or ok not in (0, 1) or not at.tzinfo:
        raise Unavailable("本机记录不完整，需重新核对。")
    return SCOPES[scope], bool(ok), at.astimezone(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def current_check(args):
    task = read_task(args.file)
    # Only the trusted local CLI argument can select the installation.
    desktop = args.rules.resolve() / "apps" / "desktop"
    if not (desktop / "terse_personal" / "work_order.py").is_file():
        raise Unavailable("请用 --rules 指定可信的 AI 开发守则 v0.10.0 根目录。")
    sys.path.insert(0, str(desktop))
    from terse_personal import __version__
    if __version__ != "0.10.0":
        raise Unavailable("检查记录格式未确认，请使用 AI 开发守则 v0.10.0。")
    from terse_personal.paths import data_dir
    from terse_personal.work_order import Receipts, make_plan

    for key in ("GIT_DIR", "GIT_WORK_TREE", "GIT_INDEX_FILE", "GIT_COMMON_DIR", "GIT_OBJECT_DIRECTORY",
                "GIT_ALTERNATE_OBJECT_DIRECTORIES", "GIT_CONFIG_PARAMETERS"):
        os.environ.pop(key, None)
    os.environ.update(GIT_NO_LAZY_FETCH="1", GIT_TERMINAL_PROMPT="0", GIT_ALLOW_PROTOCOL="",
                      GIT_CONFIG_COUNT="1", GIT_CONFIG_KEY_0="core.fsmonitor", GIT_CONFIG_VALUE_0="false")
    number = f"{task['taskId']}@{task['revision']}"
    params = args.project, MODES[task["mode"]], AGENTS[task["agent"]], DOMAINS[task["domain"]], number
    plan = make_plan(*params)
    if (not re.fullmatch("[0-9a-f]{40}|[0-9a-f]{64}", plan.revision)
            or not all(re.fullmatch("[0-9a-f]{64}", key) for key in (plan.version, plan.rule_version))):
        raise Unavailable("无法确认 Git 版本、工作区或守则。请先在桌面端核对当前项目。")
    history = Receipts(data_dir() / "work-checks.sqlite3")
    scope, passed, checked_at = latest_check(history.path, plan)
    if make_plan(*params) != plan:
        raise Unavailable("读取期间版本发生变化，请重新核对。")
    return {**task, "schema": "orbit-check/v1", "commit": plan.revision, "workspace": plan.version,
            "rules": plan.rule_version, "scope": scope, "passed": passed, "checkedAt": checked_at}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, allow_abbrev=False)
    parser.add_argument("file", type=Path)
    parser.add_argument("--rules", type=Path, required=True)
    parser.add_argument("--project", type=Path, default=Path.cwd())
    try:
        check = current_check(parser.parse_args())
    except Unavailable as error:
        parser.exit(2, f"{error}\n")
    except (OSError, RuntimeError, sqlite3.Error, ImportError, TypeError, ValueError, KeyError, OverflowError):
        parser.exit(2, "无法核对现有检查记录。请确认本机守则、项目和数据目录可用。\n")
    print(json.dumps(check, separators=(",", ":")))
    sys.exit(0 if check["passed"] else 1)
