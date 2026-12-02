"""Both backend error registries must have nonempty translations in each locale."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from app.core.error_codes import ErrorCode
from app.schemas.ontology_modeling_candidate import CandidateErrorCode

LOCALES = Path(__file__).resolve().parents[2] / "web" / "src" / "locales"
CLIENT_CODES = {
    "network",
    "unknown",
    "BROWSER_SESSION.HTTPS_REQUIRED",
    "BROWSER_SESSION.LOCKS_REQUIRED",
    "BROWSER_SESSION.RELOGIN_REQUIRED",
    "BROWSER_SESSION.ROLLBACK_REQUIRED",
    "BROWSER_SESSION.SESSION_CHANGED",
    "BROWSER_SESSION.STORAGE_REQUIRED",
}


def _flatten(messages: dict[str, object], prefix: str = "") -> dict[str, object]:
    result: dict[str, object] = {}
    for key, value in messages.items():
        name = f"{prefix}.{key}" if prefix else key
        if isinstance(value, dict):
            result.update(_flatten(value, name))
        else:
            result[name] = value
    return result


def _errors(messages: dict[str, object], codes: set[str]) -> list[str]:
    return [
        code
        for code in sorted(codes)
        if not isinstance(messages.get(code), str) or not str(messages[code]).strip()
    ]


@pytest.mark.parametrize("locale", ["zh-CN", "en-US"])
def test_backend_error_codes_have_locale_messages(locale: str) -> None:
    messages = _flatten(json.loads((LOCALES / f"{locale}.json").read_text())["errors"])
    codes = {
        item.value for registry in (ErrorCode, CandidateErrorCode) for item in registry
    }
    assert not _errors(messages, codes | CLIENT_CODES)
    assert set(messages) == codes | CLIENT_CODES


@pytest.mark.parametrize("message", [None, "", "   ", {}, 1])
def test_missing_or_invalid_error_translation_is_rejected(message: object) -> None:
    assert _errors({"KG.TEST": message}, {"KG.TEST"}) == ["KG.TEST"]


def test_new_backend_code_requires_translation_in_each_locale() -> None:
    assert _errors({"KG.EXISTING": "Existing"}, {"KG.EXISTING", "KG.NEW"}) == ["KG.NEW"]
