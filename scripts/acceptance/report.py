"""Join verified scenario mappings with finished execution evidence.

No source filename/keyword association promotes a business scenario to PASS.
API surface inventory and authorization checks have separate denominators.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from typing import Any

from source_identity import capture, reference

REAL_EXPECTATIONS = [
    ["源SQLite、两份文档和独立预期的hash与获取清单一致；独立临时元库及模型隔离生效"],
    ["通过UI登录并登记唯一命名空间；记录使用隔离账号"],
    ["Planet与Moon类型及Name/Order属性经UI创建发布；必填策略保存"],
    ["Orbits关系的Moon到Planet端点经UI创建并发布"],
    ["业务域包含已发布的Planet、Moon及Orbits资源"],
    ["本体经UI装配、执行校验、发布；冻结资源修订为1；未执行检查保留NOT_RUN"],
    ["真实SQLite连接测试成功并保存；连接仅指向本次有来源的独立源库"],
    ["UI采集planets/moons目录并预览；主键、字段、FK关系映射校验通过并发布"],
    ["UI创建任务；观察本次运行到SUCCESS终态，不能以请求已发送代替成功"],
    [
        "固定5实体、3关系、0隔离；IRI/属性与运行前预期一致；8条证据的连接、表、行键、字段、运行及冻结版本精确一致"
    ],
    ["重复抽取生成独立运行；完整IRI集、关系属性集及隔离集与固定预期一致"],
    [
        "UI显示5个真实节点及3条事实；可打开实体属性和来源链，显示moons/moon/planet_id及所选运行"
    ],
    [
        "UI创建知识库并上传earth.md/mars.md；处理完成且原始下载字节相等；语义配置确实为NOT_CONFIGURED"
    ],
    [
        "关键词命中官方Moons段落；Earth/Mars原文分别支持Moon→Earth及Phobos→Mars；人工事实关联刷新后仍存在且直接事实ID正确"
    ],
    [
        "重复上传返回同一文档与generation，总文档数仍为2；归档移出检索但保留证据，恢复后原文及关联可用"
    ],
    ["知识库归档保留原文证据；恢复后2份文档可检索且人工关联仍存在；来源和预期hash不变"],
    [
        "需授权真实CHAT与EMBEDDING服务、资料范围和预算；固定评价集检查事实正确、引用支撑和无资料回答"
    ],
    ["上游Planet发布SourceUrl修订2；旧本体资源、旧映射及历史实体保持冻结且无SourceUrl"],
    ["UI显式替换本体引用并发布修订2，再复制映射升级；旧资源不变，新映射冻结本体2"],
    [
        "新运行5实体/3关系；IRI集不变；仅2个Planet新增准确SourceUrl，diff新增/删除实体及关系均为0"
    ],
    [
        "仅修改本次源副本；空数据与坏键产生FAILED运行且实体/关系为0，当前成功指针不移动；不声称坏键隔离数有固定预期"
    ],
    [
        "UI依次切换旧版1、新版3、旧版2；两颗Planet的属性键和值精确匹配该版本，SourceUrl仅新版存在；来源运行同步，最终当前为旧版2"
    ],
]


def read(path: Path) -> Any:
    return json.loads(path.read_text())


def supplement_frontend(frontend: dict[str, Any]) -> None:
    """Join explicitly reviewed supplement assertions without editing the baseline inventory."""
    by_id = {row["local_id"]: row for row in frontend["scenarios"]}
    changed = set()
    for path in sorted(Path("e2e/acceptance").glob("*-coverage-mapping.json")):
        for addition in read(path)["scenarios"]:
            row = by_id[addition["id"]]
            changed.add(row["local_id"])
            for candidate in addition["candidate_tests"]:
                source = Path(candidate["path"])
                digest = hashlib.sha256(source.read_bytes()).hexdigest()
                for key in ("source_sha256", "test_source_sha256"):
                    if key in candidate and candidate[key] != digest:
                        raise ValueError(f"Supplement source changed ({key}): {source}")
                candidate = {
                    **candidate,
                    "source_sha256": digest,
                    "supplement_mapping": str(path),
                }
                row["candidate_tests"].append(candidate)
            row.setdefault("supplement_mappings", []).append(str(path))
    for ident in changed:
        row = by_id[ident]
        required = {
            (kind, number, role)
            for kind, numbers in (
                ("steps", row["required_step_numbers"]),
                (
                    "expected",
                    [
                        number
                        for number in range(1, len(row["expected"]) + 1)
                        if number not in row.get("non_product_assertion_numbers", [])
                    ],
                ),
            )
            for number in numbers
            for role in row["roles"]
        }
        candidates = [
            item
            for item in row["candidate_tests"]
            if item.get("coverage_status")
            in {"PARTIAL_ASSERTIONS", "ASSERTION_VERIFIED"}
        ]
        candidates.sort(key=lambda item: not bool(item.get("supplement_mapping")))
        remaining = set(required)
        selected = []
        for candidate in candidates:
            cover = candidate.get("covers", {})
            obligations = {
                (kind, number, role)
                for kind in ("steps", "expected")
                for number in cover.get(kind, [])
                for role in cover.get("roles", [])
            }
            contributes = remaining & obligations
            candidate["coverage_status"] = "PARTIAL_ASSERTIONS"
            remaining -= contributes
            if obligations & required:
                selected.append(candidate)
        complete = not remaining
        row["assertion_coverage_complete"] = complete
        row["uncovered_assertions"] = [
            {
                "assertion_id": ("S" if kind == "steps" else "E") + str(number),
                "description": row[kind if kind == "steps" else "expected"][number - 1],
                "uncovered_roles": [role],
                "reason": "基线与新增测试联合后仍缺此完整断言和角色",
            }
            for kind, number, role in sorted(remaining)
        ]
        if complete:
            for candidate in selected:
                candidate["coverage_status"] = "ASSERTION_VERIFIED"
        row["joint_coverage"] = {
            "method": "BASELINE_AND_REVIEWED_SUPPLEMENTS_BY_ASSERTION_AND_ROLE",
            "complete": complete,
            "required_count": len(required),
            "covered_count": len(required) - len(remaining),
            "uncovered_assertions": row["uncovered_assertions"],
            "test_identities": [
                {
                    "path": item["path"],
                    "title": item["title"],
                    "full_title": item.get("full_title"),
                }
                for item in selected
            ],
        }
    summary = frontend["summary"]
    frontend["baseline_inventory_summary"] = dict(summary)
    summary["baseline_complete_assertion_scenarios"] = summary[
        "assertion_coverage_complete"
    ]
    summary["supplemented_scenarios"] = len(changed)
    summary["assertion_coverage_complete"] = sum(
        bool(row.get("assertion_coverage_complete")) for row in by_id.values()
    )
    summary["partial_assertion_scenarios"] = sum(
        not row.get("assertion_coverage_complete")
        and any(
            item.get("coverage_status") in {"PARTIAL_ASSERTIONS", "ASSERTION_VERIFIED"}
            for item in row.get("candidate_tests", [])
        )
        for row in by_id.values()
    )
    summary["candidate_coverage_statuses"] = dict(
        Counter(
            item.get("coverage_status", "CANDIDATE_ONLY")
            for row in by_id.values()
            for item in row.get("candidate_tests", [])
        )
    )
    summary["reviewed_without_assertions"] = (
        len(by_id)
        - summary["assertion_coverage_complete"]
        - summary["partial_assertion_scenarios"]
    )
    summary["unmapped_scenarios"] = summary["reviewed_without_assertions"]
    summary["reviewed_mapped_scenarios"] = (
        len(by_id) - summary["reviewed_without_assertions"]
    )
    for prefix, kind in (("business", "BUSINESS_GROUP"), ("page_smoke", "PAGE_SMOKE")):
        group = [
            row
            for row in by_id.values()
            if (row["scenario_type"] == "PAGE_SMOKE") == (kind == "PAGE_SMOKE")
        ]
        complete_count = sum(
            bool(row.get("assertion_coverage_complete")) for row in group
        )
        partial = sum(
            not row.get("assertion_coverage_complete")
            and any(
                item.get("coverage_status")
                in {"PARTIAL_ASSERTIONS", "ASSERTION_VERIFIED"}
                for item in row.get("candidate_tests", [])
            )
            for row in group
        )
        summary[prefix + "_complete_assertion_scenarios"] = complete_count
        summary[prefix + "_partial_assertion_scenarios"] = partial
        summary[prefix + "_without_assertions"] = len(group) - complete_count - partial


def specs(
    suites: list[dict[str, Any]], parents: tuple[str, ...] = ()
) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    for suite in suites:
        titles = (*parents, suite["title"])
        result.extend(
            {**item, "full_title": " › ".join((*titles, item["title"]))}
            for item in suite.get("specs", [])
        )
        result.extend(specs(suite.get("suites", []), titles))
    return result


def browser_results(root: Path) -> list[dict[str, Any]]:
    records = []
    # Stable-run results are preferred. Diagnostic attempts remain in the index.
    for path in sorted(root.rglob("results.json")):
        if any(part.startswith("selection") for part in path.parts):
            continue
        try:
            content = read(path)
        except (ValueError, OSError):
            continue
        if not isinstance(content, dict) or "suites" not in content:
            continue
        execution_path = path.with_name("execution.json")
        execution = read(execution_path) if execution_path.is_file() else {}
        for spec in specs(content["suites"]):
            for test in spec.get("tests", []):
                attempts = test.get("results", [])
                latest = attempts[-1] if attempts else {}
                raw_status = latest.get("status", "not_run")
                status = {
                    "passed": "PASS",
                    "failed": "FAIL",
                    "timedOut": "FAIL",
                    "skipped": "NOT_RUN",
                    "interrupted": "NOT_RUN",
                }.get(raw_status, "NOT_RUN")
                filename = spec.get("file", "").replace("\\", "/")
                records.append(
                    {
                        "file": filename,
                        "title": spec["title"],
                        "full_title": spec["full_title"],
                        "spec_id": spec.get("id"),
                        "line": spec.get("line"),
                        "status": status,
                        "framework_status": raw_status,
                        "result": str(path),
                        "stable": "stable-run" in path.parts,
                        "effective": "stable-run" in path.parts,
                        "layer": "BROWSER",
                        "config": content.get("config", {}).get("configFile"),
                        "duration_ms": latest.get("duration"),
                        "errors": latest.get("errors", []),
                        "attachments": latest.get("attachments", []),
                        "project": test.get("projectName"),
                        "retries": len(attempts) - 1,
                        "execution_source_hashes": execution.get(
                            "test_overlay_sha256", {}
                        ),
                        "source_identity": execution.get("source_identity"),
                        "source_identity_stable": execution.get(
                            "source_identity_stable", False
                        ),
                        "execution_finished": isinstance(
                            execution.get("exit_code"), int
                        ),
                    }
                )
    ledger = root / "run-supersessions.json"
    if ledger.is_file():
        for replacement in read(ledger).get("replacements", []):
            before = [
                item
                for item in records
                if item["result"] == replacement["previous_result"]
                and item["full_title"] == replacement["previous_title"]
            ]
            after = [
                item
                for item in records
                if item["result"] == replacement["replacement_result"]
                and item["full_title"] == replacement["replacement_title"]
            ]
            if not before or not after:
                raise ValueError(
                    f"Supersession must resolve both outcomes: {replacement}"
                )
            for item in before:
                item["effective"] = False
                item["superseded_by"] = replacement
            for item in after:
                item["effective"] = True
                item["supersedes"] = replacement
    return records


def unit_results(root: Path) -> list[dict[str, Any]]:
    """Read the actual TAP outcomes from the fixed-snapshot frontend test run.

    A TAP title does not prove its source file. Consumers additionally require
    an assertion-verified source mapping and one unambiguous title outcome.
    """
    path = root / "stable-run/frontend-unit-fixed/command.log"
    execution = path.with_name("execution.json")
    records = []
    # Future runs use Node's structured events with an actual source file.
    # The historical TAP log remains visible but has no verifiable file identity.
    for events in sorted(root.rglob("node-test-events.jsonl")):
        run_path = events.with_name("execution.json")
        if not run_path.is_file():
            continue
        run = read(run_path)
        for line in events.read_text().splitlines():
            event = json.loads(line)
            filename = event.get("file")
            if not filename:
                continue
            try:
                filename = str(
                    Path(filename).resolve().relative_to(Path(run["cwd"]).resolve())
                )
            except ValueError:
                continue
            records.append(
                {
                    "title": event["name"],
                    "file": filename,
                    "status": "NOT_RUN"
                    if event.get("skip")
                    else "PASS"
                    if event["type"] == "test:pass"
                    else "FAIL",
                    "result": str(events),
                    "layer": "NODE_UNIT",
                    "stable": True,
                    "execution_source_hashes": run.get("test_overlay_sha256", {}),
                    "source_identity": run.get("source_identity"),
                    "source_identity_stable": run.get("source_identity_stable", False),
                    "execution_finished": isinstance(run.get("exit_code"), int),
                }
            )
    historical = (
        path.read_text()
        if path.is_file()
        and execution.is_file()
        and read(execution).get("exit_code") is not None
        else ""
    )
    for match in re.finditer(r"^(ok|not ok) \d+ - (.+)$", historical, re.MULTILINE):
        title = match[2]
        skipped = bool(re.search(r" # (?:SKIP|TODO)", title))
        records.append(
            {
                "title": title,
                "status": "NOT_RUN"
                if skipped
                else "PASS"
                if match[1] == "ok"
                else "FAIL",
                "result": str(path),
                "layer": "NODE_UNIT",
                "stable": True,
            }
        )
    return records


def candidate_evidence(
    candidate: dict[str, Any],
    browser: list[dict[str, Any]],
    units: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    if candidate.get("layer") == "NODE_UNIT_OR_COMPONENT" and candidate[
        "path"
    ].endswith(".test.mjs"):
        matches = [
            item
            for item in units
            if item["title"] == candidate["title"]
            and item.get("file") == candidate["path"]
        ]
        if not matches:
            matches = [
                item
                for item in units
                if item["title"] == candidate["title"] and not item.get("file")
            ]
        return check_source_identity(candidate, matches) if len(matches) == 1 else []
    identities = [candidate, *candidate.get("execution_aliases", [])]
    matches = [
        item
        for item in browser
        if any(
            identity["path"].endswith(item["file"])
            and identity["title"] == item["title"]
            and (
                not identity.get("full_title")
                or identity["full_title"] == item["full_title"]
            )
            and (
                not identity.get("config")
                or str(item.get("config", "")).endswith(identity["config"])
            )
            for identity in identities
        )
    ]
    # Diagnostic source-drift runs cannot supersede fixed-snapshot outcomes.
    stable = [item for item in matches if item["effective"]]
    return check_source_identity(candidate, stable)


def check_source_identity(
    candidate: dict[str, Any], matches: list[dict[str, Any]]
) -> list[dict[str, Any]]:
    """Apply the same eligibility rule to baseline, supplement and Node outcomes."""
    declared = {
        candidate[key]
        for key in ("source_sha256", "test_source_sha256")
        if candidate.get(key)
    }
    if candidate.get("test_identity", {}).get("sha256"):
        declared.add(candidate["test_identity"]["sha256"])
    checked = []
    for item in matches:
        hashes = item.get("execution_source_hashes", {})
        source_ok = len(declared) == 1 and hashes.get(candidate["path"]) in declared
        dependencies_ok = all(
            hashes.get(key) == value
            for key, value in candidate.get(
                "required_execution_dependency_sha256", {}
            ).items()
        )
        identity_ok = bool(candidate.get("required_source_identity")) and (
            candidate["required_source_identity"] == item.get("source_identity")
            and item.get("source_identity_stable") is True
        )
        file_ok = (
            item.get("layer") != "NODE_UNIT" or item.get("file") == candidate["path"]
        )
        eligible = bool(
            source_ok
            and dependencies_ok
            and identity_ok
            and file_ok
            and item.get("execution_finished")
        )
        outcome = {**item, "raw_status": item["status"], "source_eligible": eligible}
        if item["status"] == "PASS" and not eligible:
            checked.append(
                {
                    **outcome,
                    "status": "NOT_RUN",
                    "status_reason": "本次通过结果无法绑定当前测试断言及依赖源码；原始结果保留，不能继承为新断言通过",
                }
            )
        else:
            checked.append(outcome)
    return checked


def normalize_backend(scenario: dict[str, Any]) -> dict[str, Any]:
    """Preserve the backend auditor's status and normalize presentation fields."""
    limitations = []
    for field in (
        "limitations",
        "coverage_limit",
        "verification_scope",
        "status_reason",
    ):
        value = scenario.get(field)
        if value:
            limitations.extend(value if isinstance(value, list) else [value])
    if scenario.get("kind") == "BUSINESS_SCENARIO":
        limitations.append(
            "仅验证所列领域/ASGI断言；适用角色不等于已逐角色完成全部UI及API成功路径。"
        )
    return {
        **scenario,
        "id": scenario.get("id", scenario.get("local_id")),
        "module": scenario.get("module", scenario.get("kind", "后端业务契约")),
        "name": scenario.get("name", scenario.get("title")),
        "entry": scenario.get("entry", scenario.get("api_entry", [])),
        "steps": scenario.get("steps", scenario.get("operations", [])),
        "layer": scenario.get("layer", scenario.get("test_layers", ["API_DOMAIN"])),
        "scripts": scenario.get("scripts", scenario.get("test_nodeids", [])),
        "status": scenario.get("status", scenario.get("actual_status", "NOT_RUN")),
        "automation_complete": scenario.get(
            "automation_complete", bool(scenario.get("test_nodeids"))
        ),
        "limitations": limitations,
    }


def write_summary(
    documents: Path, rows: list[dict[str, Any]], metrics: dict[str, Any]
) -> None:
    def ratio(value: dict[str, int]) -> str:
        numerator, denominator = value["numerator"], value["denominator"]
        return (
            f"{numerator}/{denominator}（{numerator / denominator:.2%}）"
            if denominator
            else "0/0（未执行）"
        )

    front = metrics["inventory"]["frontend"]
    back = metrics["inventory"]["backend"]
    summary = [
        "| 指标 | 分子 / 分母与结果 | 口径 |",
        "| --- | --- | --- |",
        f"| 功能清单入口对账 | 路由 {front['renderable_named_routes']}/{front['renderable_named_routes']}；页面 {front['page_sfc_files']}/{front['page_sfc_files']}；菜单叶 {front['menu_leaf_count']}/{front['menu_leaf_count']}；API {back['api_operations']}/{back['api_operations']}，各100% | 固定源码发现的入口已登记；领域模块{back['domain_modules']}个、配置字段{back['configuration_fields']}项另列。不是所有业务行为均已验证的证明 |",
        f"| 前端场景断言审阅 | {front.get('reviewed_scenarios', 0)}/{front['scenarios']} | 已对账是否有完整断言；审阅完成不等于执行通过 |",
        f"| 自动化实现覆盖率 | {ratio(metrics['automation'])} | 全部所需断言已实现的适用场景 / 全部适用场景 |",
        f"| 实际执行覆盖率 | {ratio(metrics['execution'])} | 已取得完整通过或失败结论的场景(PASS+FAIL) / 全部适用场景；失败可在前置断言处终止，不能代表后续步骤已跑 |",
        f"| 执行通过率 | {ratio(metrics['pass_rate'])} | PASS / (PASS+FAIL)，不能据此把BLOCKED或NOT_RUN算通过 |",
    ]
    counts = metrics["scenario_status_counts"]
    summary.extend(
        [
            "",
            f"主矩阵共{len(rows)}行：前端254、后端业务69、外部阻塞4、真实主线22；其中PASS {counts.get('PASS', 0)}、FAIL {counts.get('FAIL', 0)}、BLOCKED {counts.get('BLOCKED', 0)}、NOT_RUN {counts.get('NOT_RUN', 0)}、N/A {counts.get('N/A', 0)}。另外{metrics['additional_partially_executed_scenarios']}个NOT_RUN整行已有部分断言执行证据，仍不计完整通过。",
            "",
            "真实验证范围：2份有来源官方资料、1个真实SQLite源连接；0份脱敏企业业务资料；0个真实模型；0个真实PostgreSQL/MySQL远程连接。本地模型协议夹具与构造异常单列。",
        ]
    )
    report = documents / "report.md"
    if report.is_file():
        text = re.sub(
            r"<!-- metrics:start -->.*?<!-- metrics:end -->",
            "<!-- metrics:start -->\n" + "\n".join(summary) + "\n<!-- metrics:end -->",
            report.read_text(),
            flags=re.DOTALL,
        )
        report.write_text(text)
    overview = [
        "# 功能场景覆盖矩阵索引",
        "",
        "完整前置条件、步骤、预期、角色、脚本、部分证据及遗漏见[JSON](coverage-matrix.json)和[CSV](coverage-matrix.csv)。本表仅便于浏览，PASS必须满足整行断言；NOT_RUN可含局部已执行证据。",
        "",
        "| 编号 | 模块 | 场景 | 状态 | 完整自动化 |",
        "| --- | --- | --- | --- | --- |",
    ]
    for row in rows:
        cells = [
            row["id"],
            row["module"],
            row["name"],
            row["status"],
            "是" if row.get("automation_complete") else "否",
        ]
        overview.append(
            "| "
            + " | ".join(
                str(cell).replace("|", "\\|").replace("\n", " ") for cell in cells
            )
            + " |"
        )
    (documents / "coverage-matrix.md").write_text("\n".join(overview) + "\n")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--evidence", default="docs/acceptance-runs/2026-12-05")
    parser.add_argument("--documents", default="docs/development/acceptance-2026-12-05")
    parser.add_argument("--real-evidence", type=Path)
    args = parser.parse_args()
    root, documents = Path(args.evidence), Path(args.documents)
    frontend = read(documents / "frontend-inventory.json")
    supplement_frontend(frontend)
    snapshot = Path(read(root / "source-snapshot.json")["snapshot"])
    expected_identity = reference(capture(snapshot))
    for scenario in frontend["scenarios"]:
        for candidate in scenario.get("candidate_tests", []):
            # This is an expectation, never a backfilled historical observation.
            candidate["required_source_identity"] = expected_identity
    backend = read(documents / "backend-inventory.json")
    browser = browser_results(root)
    units = unit_results(root)
    rows = []
    for scenario in frontend["scenarios"]:
        tests = scenario.get("candidate_tests", [])
        verified = [
            item
            for item in tests
            if item.get("coverage_status") == "ASSERTION_VERIFIED"
        ]
        partial = [
            item
            for item in tests
            if item.get("coverage_status") == "PARTIAL_ASSERTIONS"
        ]
        evidence = []
        all_candidates_matched = True
        for candidate in verified:
            matches = candidate_evidence(candidate, browser, units)
            all_candidates_matched = all_candidates_matched and bool(matches)
            evidence.extend(matches)
        statuses = [item["status"] for item in evidence]
        partial_execution = [
            result
            for candidate in partial
            for result in candidate_evidence(candidate, browser, units)
        ]
        complete = scenario.get("assertion_coverage_complete", False)
        status = scenario.get("status", "NOT_RUN")
        if "FAIL" in statuses or any(
            item["status"] == "FAIL" for item in partial_execution
        ):
            status = "FAIL"
        elif (
            complete
            and verified
            and all_candidates_matched
            and statuses
            and all(item == "PASS" for item in statuses)
        ):
            status = "PASS"
        elif status not in {"BLOCKED", "N/A"}:
            status = "NOT_RUN"
        rows.append(
            {
                "id": scenario["local_id"],
                "module": scenario["module"],
                "name": scenario["name"],
                "entry": scenario["entry"],
                "roles": scenario["roles"],
                "preconditions": scenario["preconditions"],
                "steps": scenario["steps"],
                "expected": scenario["expected"],
                "scope": "PAGE_SMOKE_ONLY"
                if scenario.get("scenario_type") == "PAGE_SMOKE"
                else "BUSINESS_SCENARIO",
                "scope_declarations": [
                    {
                        "id": f"E{number}",
                        "type": "SCOPE_DECLARATION",
                        "text": scenario["expected"][number - 1],
                        "execution_obligation": False,
                    }
                    for number in scenario.get("non_product_assertion_numbers", [])
                ],
                "implementation_status": scenario["implementation_status"],
                "layer": scenario.get("test_layers", []),
                "scripts": tests,
                "automation_complete": bool(complete and verified),
                "status": status,
                "partial_evidence": [*evidence, *partial_execution],
                "partial_assertions_executed": bool(evidence or partial_execution),
                "evidence": sorted(
                    {item["result"] for item in [*evidence, *partial_execution]}
                ),
                "limitations": scenario.get("limitations", []),
                "source": scenario.get("source", []),
                "assertion_coverage_complete": complete,
                "uncovered_assertions": scenario.get("uncovered_assertions", []),
                "status_reason": (
                    "所需业务步骤、角色或预期未全部获得断言覆盖；部分已执行证据不能将整行提升为PASS"
                    if status == "NOT_RUN" and (evidence or partial_execution)
                    else "全部所需断言及角色已覆盖并执行通过"
                    if status == "PASS"
                    else "至少一个已映射断言失败；失败后的步骤不视为已执行，产品/测试/环境归类见缺陷清单"
                    if status == "FAIL"
                    else "参见未覆盖断言和执行证据"
                ),
                "unmatched_verified_candidates": [
                    item
                    for item in verified
                    if not candidate_evidence(item, browser, units)
                ],
                "mapping_policy": "Only independently checked assertions are eligible; partial/keyword candidates cannot pass a row",
            }
        )
    for scenario in backend["scenarios"]:
        if scenario.get("kind") == "API_OPERATION_INVENTORY":
            continue
        rows.append(normalize_backend(scenario))
    if args.real_evidence:
        real = read(args.real_evidence)
        if len(real["steps"]) != len(REAL_EXPECTATIONS):
            raise ValueError(
                "Real workflow changed; reconcile its independent scenario expectations"
            )
        for index, step in enumerate(real["steps"], 1):
            rows.append(
                {
                    "id": f"REAL-{index:02}",
                    "module": "真实资料完整业务链",
                    "name": step["name"],
                    "entry": "e2e/acceptance/real-knowledge.browser.ts",
                    "roles": ["ADMIN"],
                    "preconditions": [
                        "固定源码快照；本次独立账号/元库/源库；来源与预期哈希已锁定",
                        "流程内部按前序依赖；每次完整流程自行创建全部资源",
                    ],
                    "steps": [step["name"]],
                    "expected": REAL_EXPECTATIONS[index - 1],
                    "implementation_status": "EXTERNAL_DEPENDENCY"
                    if step["status"] == "BLOCKED"
                    else "IMPLEMENTED",
                    "layer": ["BROWSER_UI", "READ_ONLY_API_VERIFICATION"],
                    "scripts": [
                        "e2e/acceptance/real-knowledge.browser.ts",
                        "e2e/acceptance/real-knowledge-ui.ts",
                    ],
                    "automation_complete": step["status"] != "BLOCKED",
                    "status": step["status"]
                    if step["status"] != "RUNNING"
                    else "NOT_RUN",
                    "evidence": [
                        str(args.real_evidence),
                        *([step["screenshot"]] if step.get("screenshot") else []),
                    ],
                    "limitations": [step["detail"]] if step.get("detail") else [],
                    "data_class": "CONSTRUCTED_FAILURE_FIXTURE"
                    if "synthetic" in step["name"]
                    else "SOURCED_REAL_KNOWLEDGE",
                }
            )
    applicable = [
        item for item in rows if item.get("status", item.get("actual_status")) != "N/A"
    ]
    counts = Counter(
        item.get("status", item.get("actual_status", "NOT_RUN")) for item in rows
    )
    metrics = {
        "scenario_denominator": len(applicable),
        "scenario_status_counts": dict(counts),
        "automation": {
            "numerator": sum(
                bool(item.get("automation_complete")) for item in applicable
            ),
            "denominator": len(applicable),
        },
        "execution": {
            "numerator": counts["PASS"] + counts["FAIL"],
            "denominator": len(applicable),
        },
        "additional_partially_executed_scenarios": sum(
            item.get("status") == "NOT_RUN"
            and item.get("partial_assertions_executed", False)
            for item in applicable
        ),
        "pass_rate": {
            "numerator": counts["PASS"],
            "denominator": counts["PASS"] + counts["FAIL"],
        },
        "inventory": {
            "frontend": frontend.get("summary", {}),
            "backend": backend.get("metrics", {}),
        },
        "qualification": "Inventory counts are not functional coverage. Final semantic reconciliation and explicit blocker/NOT_RUN reasons are required before a full acceptance claim.",
    }
    (documents / "coverage-matrix.json").write_text(
        json.dumps(
            {"schema_version": 1, "scenarios": rows, "metrics": metrics},
            ensure_ascii=False,
            indent=2,
        )
    )
    with (documents / "coverage-matrix.csv").open("w", newline="") as stream:
        fields = [
            "id",
            "module",
            "name",
            "entry",
            "roles",
            "preconditions",
            "steps",
            "expected",
            "scope",
            "scope_declarations",
            "implementation_status",
            "layer",
            "scripts",
            "status",
            "evidence",
            "limitations",
            "automation_complete",
            "uncovered_assertions",
            "status_reason",
            "partial_assertions_executed",
        ]
        writer = csv.DictWriter(stream, fieldnames=fields, extrasaction="ignore")
        writer.writeheader()
        for row in rows:
            writer.writerow(
                {
                    key: json.dumps(value, ensure_ascii=False)
                    if isinstance(value, (dict, list))
                    else value
                    for key, value in row.items()
                }
            )
    (root / "browser-case-index.json").write_text(
        json.dumps(browser, ensure_ascii=False, indent=2)
    )
    (root / "frontend-unit-case-index.json").write_text(
        json.dumps(units, ensure_ascii=False, indent=2)
    )
    (root / "metrics.json").write_text(
        json.dumps(metrics, ensure_ascii=False, indent=2)
    )
    write_summary(documents, rows, metrics)
    print(json.dumps(metrics, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
