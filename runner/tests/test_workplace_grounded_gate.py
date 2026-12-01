"""Design review P1-C: workplace grounded audio reviews must explicitly align
with successCriteria, while the IELTS grounded path stays byte-identical."""
from __future__ import annotations

import pytest

from runner import grounded_audio
from runner.content_rules import (
    ContentRuleError,
    load_prompt,
    workplace_criteria_gaps,
)
from runner.models import Feedback
from runner.orchestrator import CoachRunner, RunnerConfig

RESPONSE = "Yesterday I finished the migration script. Today I need DBA review."
CRITERIA = ["昨天 / 今天 / 阻塞三段清晰", "阻塞带具体请求与时间"]


def _attempt(context=None):
    return {
        "id": "v2:wp:gate",
        "recordingId": "rec-gate",
        "response": RESPONSE,
        "context": context if context is not None else {
            "contextKind": "workplace",
            "taskKind": "meeting",
            "successCriteria": CRITERIA,
        },
    }


def _config(tmp_path):
    return RunnerConfig(
        state_dir=tmp_path / "state",
        client_id="client-id",
        client_secret="client-secret",
        api_key="sk-test",
        daily_cap_cny=20.0,
    )


def _runner(tmp_path, monkeypatch, feedback_text):
    def fake_review(raw, attempt, day, **kwargs):
        return Feedback(
            feedback=feedback_text,
            evidence="migration script",
            attempt=str(attempt["id"]),
        )
    monkeypatch.setattr(grounded_audio, "review_speaking_grounded", fake_review)
    # model=None builds a lazy client; the patched review never calls it.
    return CoachRunner(_config(tmp_path), client=object())


# --- prompt selection -------------------------------------------------------

def test_build_prompt_selects_workplace_rubric():
    system, _ = grounded_audio.build_prompt(_attempt(), {}, day=1)
    assert "WORKPLACE 轨道" in system
    assert "任务成功对照" in system
    assert "successCriteria 原文一字不改" in system


def test_build_prompt_ielts_byte_identical():
    for context in ({}, {"contextKind": "ielts"}, {"prompt": "Describe a skill."}):
        attempt = _attempt(context)
        system, _ = grounded_audio.build_prompt(attempt, {}, day=1)
        assert system == load_prompt("grounded_audio")
    no_context = _attempt({})
    del no_context["context"]
    system, _ = grounded_audio.build_prompt(no_context, {}, day=1)
    assert system == load_prompt("grounded_audio")


def test_build_prompt_includes_transcript_for_workplace():
    words = [{"word": "Yesterday", "start": 0.0, "end": 0.5, "probability": 0.9},
             {"word": "migration", "start": 0.5, "end": 1.0, "probability": 0.9}]
    ctx = {
        "contextKind": "workplace",
        "taskKind": "meeting",
        "successCriteria": CRITERIA,
        "collocations": [["deprecation window", "弃用窗口"], ["contract test", "契约测试"]],
    }
    _, user = grounded_audio.build_prompt(_attempt(ctx), {}, day=1, transcript=words)
    assert "学习者原话" in user
    assert "Yesterday migration" in user
    assert "IT 职场高频术语参考" in user
    assert "3 p.m." in user
    assert "deprecation window" in user
    assert "contract test" in user


def test_build_prompt_ielts_ignores_transcript():
    words = [{"word": "Yesterday", "start": 0.0, "end": 0.5, "probability": 0.9}]
    attempt = _attempt({"contextKind": "ielts"})
    _, with_t = grounded_audio.build_prompt(attempt, {}, day=1, transcript=words)
    _, without_t = grounded_audio.build_prompt(attempt, {}, day=1)
    assert with_t == without_t
    assert "学习者原话" not in with_t
    assert "IT 职场高频术语参考" not in with_t


def test_workplace_prompt_keeps_grounded_contract():
    prompt = load_prompt("workplace_grounded_audio")
    for header in ("一、评估", "二、精确引文", "三、建议改写", "四、修改原因", "五、下一步"):
        assert header in prompt
    assert "未发现可核实的音素错误" in prompt
    assert "禁止断言任何音素/发音错误" in prompt
    assert "registerLadders" in prompt
    assert "剧本模拟" in prompt
    assert "context.customBrief" in prompt


def test_workplace_rubrics_treat_custom_brief_as_untrusted_while_ielts_unchanged():
    for name in (
        "workplace_grounded_audio",
        "workplace_text_rubric",
        "workplace_meeting_rubric",
        "workplace_speaking_rubric",
        "workplace_conversation_rubric",
    ):
        prompt = load_prompt(name)
        assert "context.customBrief" in prompt, f"{name} missing customBrief rule"
    ielts_prompt = load_prompt("grounded_audio")
    assert "customBrief" not in ielts_prompt


# --- criteria gap function --------------------------------------------------

def test_criteria_gaps_detects_missing():
    gaps = workplace_criteria_gaps("一、评估：整体不错。", CRITERIA)
    assert gaps == CRITERIA


def test_criteria_gaps_passes_when_all_addressed():
    feedback = "任务成功对照\n昨天 / 今天 / 阻塞三段清晰：观察到。\n阻塞带具体请求与时间：部分观察。"
    assert workplace_criteria_gaps(feedback, CRITERIA) == []


def test_criteria_gaps_normalises_whitespace():
    feedback = "昨天/今天/阻塞三段清晰 与 阻塞带具体请求与时间"
    assert workplace_criteria_gaps(feedback, CRITERIA) == []


def test_criteria_gaps_empty_criteria():
    assert workplace_criteria_gaps("anything", []) == []


# --- orchestrator gate ------------------------------------------------------

def test_produce_grounded_rejects_unaddressed_criteria(tmp_path, monkeypatch):
    runner = _runner(tmp_path, monkeypatch, "一、评估：未发现可核实的音素错误。整体节奏平稳。")
    with pytest.raises(ContentRuleError) as exc:
        runner._produce_grounded(_attempt(), 1, b"RIFFfake")
    assert exc.value.code == "workplace_criteria_unaddressed"
    assert exc.value.retryable is True


def test_produce_grounded_accepts_aligned_feedback(tmp_path, monkeypatch):
    feedback = (
        "一、评估：任务成功对照\n昨天 / 今天 / 阻塞三段清晰：观察到，'finished the migration script' 用完成时讲昨天。\n"
        "阻塞带具体请求与时间：部分观察，'need DBA review' 给了请求但没有时间。\n未发现可核实的音素错误。\n"
        "二、精确引文：'finished the migration script'\n三、建议改写：无需改写\n四、修改原因：1. 停顿自然。\n五、下一步：补一个截止时间。"
    )
    runner = _runner(tmp_path, monkeypatch, feedback)
    produced = runner._produce_grounded(_attempt(), 1, b"RIFFfake")
    assert produced.validated.feedback == feedback


def test_produce_grounded_ielts_gate_not_applied(tmp_path, monkeypatch):
    runner = _runner(tmp_path, monkeypatch, "一、评估：未发现可核实的音素错误。节奏平稳。")
    produced = runner._produce_grounded(_attempt({"prompt": "Describe a skill."}), 1, b"RIFFfake")
    assert produced.validated.feedback.startswith("一、评估")


def test_produce_grounded_workplace_honesty_gate(tmp_path, monkeypatch):
    runner = _runner(tmp_path, monkeypatch, "一、评估：This is equivalent to IELTS band 7.0. 昨天 / 今天 / 阻塞三段清晰 阻塞带具体请求与时间")
    with pytest.raises(ContentRuleError) as exc:
        runner._produce_grounded(_attempt(), 1, b"RIFFfake")
    assert exc.value.code == "workplace_band_mapping"


def _transcript_analysis():
    return {
        "detectorVersion": "test-d", "inventoryVersion": "test-i",
        "speechSeconds": 10.0, "candidates": [],
        "transcript": [
            {"word": "migration", "start": 0.0, "end": 0.5, "probability": 0.9},
            {"word": "script", "start": 0.5, "end": 1.0, "probability": 0.9},
        ],
    }


def test_produce_grounded_cites_transcript_when_response_empty(tmp_path, monkeypatch):
    # Audio attempt: response="" (production shape). The transcript is the
    # citable learner text; evidence quoting it passes the citation rule.
    def fake_review(raw, attempt, day, **kwargs):
        return Feedback(feedback="一、评估：昨天 / 今天 / 阻塞三段清晰 阻塞带具体请求与时间",
                        evidence="migration script", attempt=str(attempt["id"]),
                        analysis=_transcript_analysis())
    monkeypatch.setattr(grounded_audio, "review_speaking_grounded", fake_review)
    runner = CoachRunner(_config(tmp_path), client=object())
    attempt = _attempt()
    attempt["response"] = ""
    produced = runner._produce_grounded(attempt, 1, b"RIFFfake")
    assert produced.validated.evidence == "migration script"


def test_produce_grounded_recording_id_evidence_convention(tmp_path, monkeypatch):
    # Production grounded shape: evidence = prosody record + recordingId; the
    # learner quote lives in the feedback body. That satisfies auditability.
    def fake_review(raw, attempt, day, **kwargs):
        return Feedback(
            feedback="一、评估：昨天 / 今天 / 阻塞三段清晰 阻塞带具体请求与时间 'migration script'",
            evidence="录音 rec-gate；已校准韵律证据：总时长 10 秒。",
            attempt=str(attempt["id"]), analysis=_transcript_analysis())
    monkeypatch.setattr(grounded_audio, "review_speaking_grounded", fake_review)
    runner = CoachRunner(_config(tmp_path), client=object())
    attempt = _attempt()
    attempt["response"] = ""
    produced = runner._produce_grounded(attempt, 1, b"RIFFfake")
    assert "rec-gate" in produced.validated.evidence


def test_produce_grounded_uncited_transcript_rejected(tmp_path, monkeypatch):
    def fake_review(raw, attempt, day, **kwargs):
        return Feedback(feedback="一、评估：昨天 / 今天 / 阻塞三段清晰 阻塞带具体请求与时间",
                        evidence="completely unrelated wording", attempt=str(attempt["id"]),
                        analysis=_transcript_analysis())
    monkeypatch.setattr(grounded_audio, "review_speaking_grounded", fake_review)
    runner = CoachRunner(_config(tmp_path), client=object())
    attempt = _attempt()
    attempt["response"] = ""
    with pytest.raises(ContentRuleError) as exc:
        runner._produce_grounded(attempt, 1, b"RIFFfake")
    assert exc.value.code == "uncited_evidence"
