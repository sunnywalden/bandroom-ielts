from __future__ import annotations

import pytest

from runner.content_rules import (
    load_prompt,
    rubric_name,
    system_prompt,
    system_prompt_for,
    workplace_violation,
)

RESPONSE = "Yesterday I wrapped up the retry logic. I'm blocked on staging credentials."


def test_rubric_name_keeps_ielts_legacy():
    assert rubric_name("text", None) == "text_rubric"
    assert rubric_name("text", "ielts") == "text_rubric"
    assert rubric_name("audio", "ielts") == "speaking_rubric"


def test_rubric_name_selects_workplace():
    assert rubric_name("text", "workplace") == "workplace_text_rubric"
    assert rubric_name("audio", "workplace") == "workplace_speaking_rubric"


def test_rubric_name_rejects_unknown_track():
    with pytest.raises(ValueError):
        rubric_name("video", "workplace")


def test_workplace_prompts_load():
    assert "WORKPLACE track" in load_prompt("workplace_text_rubric")
    assert "T2 phoneme assertions are RETIRED" in load_prompt("workplace_speaking_rubric")


def test_system_prompt_for_ielts_is_unchanged():
    snapshot = {"context": {"prompt": "Describe a skill."}}
    assert system_prompt_for(snapshot, "text") == system_prompt("text")


def test_system_prompt_for_workplace_uses_workplace_rubric():
    snapshot = {"context": {"contextKind": "workplace", "rubricRef": "workplace-standup-v1"}}
    prompt = system_prompt_for(snapshot, "text")
    assert "WORKPLACE track" in prompt
    assert "task-success" in prompt


@pytest.mark.parametrize("feedback", [
    "This is equivalent to IELTS band 7.0.",
    "Your writing band 6.5 here.",
    "口语总分 7 的水平。",
    "相当于雅思 6.5 分。",
])
def test_band_mapping_rejected(feedback):
    v = workplace_violation(feedback, "wrapped up the retry logic", RESPONSE)
    assert v is not None and v[0] == "workplace_band_mapping"


@pytest.mark.parametrize("feedback", [
    "你已达到 C1 水平。",
    "You've reached fluent level in standups.",
    "This is equivalent to C1.",
    "你的英语相当于母语水平。",
])
def test_level_claim_rejected(feedback):
    v = workplace_violation(feedback, "wrapped up the retry logic", RESPONSE)
    assert v is not None and v[0] == "workplace_level_claim"


@pytest.mark.parametrize("feedback", [
    "Your teammate said the update was clear.",
    "同事认为你说清楚了 blocker。",
    "Your manager felt this was concise.",
])
def test_fabricated_colleague_rejected(feedback):
    v = workplace_violation(feedback, "wrapped up the retry logic", RESPONSE)
    assert v is not None and v[0] == "workplace_fabricated_colleague"


def test_uncited_evidence_rejected():
    v = workplace_violation("Clear structure.", "something entirely unrelated", RESPONSE)
    assert v is not None and v[0] == "uncited_evidence"


def test_honest_cited_feedback_passes():
    v = workplace_violation(
        "Clarity is strong: 'wrapped up the retry logic' uses the correct completed tense.",
        "wrapped up the retry logic",
        RESPONSE,
    )
    assert v is None


def test_empty_response_passes():
    assert workplace_violation("Add a blocker.", "general advice", "") is None


def test_rubric_name_selects_conversation_for_workplace_audio():
    assert rubric_name("audio", "workplace", "conversation") == "workplace_conversation_rubric"
    # spoken-turn and written workplace tasks keep their existing rubrics
    assert rubric_name("audio", "workplace", "spoken-turn") == "workplace_speaking_rubric"
    assert rubric_name("audio", "workplace") == "workplace_speaking_rubric"
    assert rubric_name("text", "workplace", "conversation") == "workplace_text_rubric"
    # IELTS selection is untouched by the new parameter
    assert rubric_name("audio", None, "conversation") == "speaking_rubric"
    assert rubric_name("audio", "ielts", "conversation") == "speaking_rubric"


def test_conversation_prompt_loads_with_simulation_honesty():
    prompt = load_prompt("workplace_conversation_rubric")
    assert "SIMULATED multi-role meeting" in prompt
    assert "NOT observations of real people" in prompt
    assert "NEVER claim the learner convinced" in prompt
    assert "T2 phoneme assertions are RETIRED" in prompt


def test_system_prompt_for_conversation_snapshot():
    snapshot = {"context": {"contextKind": "workplace", "taskKind": "conversation"}}
    prompt = system_prompt_for(snapshot, "audio")
    assert "SIMULATION CONTEXT" in prompt
    # non-conversation workplace snapshot keeps the speaking rubric
    plain = {"context": {"contextKind": "workplace", "taskKind": "spoken-turn"}}
    assert "SIMULATION CONTEXT" not in system_prompt_for(plain, "audio")


def test_rubric_name_selects_meeting_for_workplace_audio():
    assert rubric_name("audio", "workplace", "meeting") == "workplace_meeting_rubric"
    assert rubric_name("audio", "workplace", "conversation") == "workplace_conversation_rubric"
    assert rubric_name("audio", None, "meeting") == "speaking_rubric"


def test_meeting_prompt_loads_with_simulation_honesty():
    prompt = load_prompt("workplace_meeting_rubric")
    assert "SIMULATED multi-role meeting" in prompt
    assert "NOT observations of real people" in prompt
    assert "expect mode" in prompt
    assert "T2 phoneme assertions are RETIRED" in prompt
