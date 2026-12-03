"""Tests for Phase 3 P5 clean-license speechocean762 evaluation harness."""
from __future__ import annotations

from runner.p5_speechocean_eval import (
    PhonemeEvalSample,
    evaluate_p5_clean_license,
    parse_speechocean_utterance,
    wilson_lower_bound,
)
from runner.scorecard import build_scorecard_prompt


def test_p5_rejects_non_commercial_license():
    samples = [
        PhonemeEvalSample(f"spk-{i % 8}", f"utt-{i}", "TH", 0.0 if i < 60 else 2.0, i < 60, 0.1 if i < 60 else 1.9)
        for i in range(100)
    ]
    res = evaluate_p5_clean_license(samples, model_name="ctc-gop-nc", corpus_license="CC-BY-NC-4.0")
    assert res["PASS"] is False
    assert res["criteria"]["clean_commercial_license"] is False
    assert res["consequence"] == "T2_MUST_STAY_DISABLED_FOR_THIS_CANDIDATE"


def test_p5_passes_clean_cc_by_4_model_meeting_v3_gate():
    # 8 speakers, 80 true errors (72 TP, 8 FN), 120 true correct (8 FP, 112 TN)
    # Precision = 72/80 = 0.90, Wilson LB > 0.81 >= 0.70, Recall = 0.90 >= 0.50
    samples: list[PhonemeEvalSample] = []
    for i in range(80):
        samples.append(PhonemeEvalSample(f"spk-{i % 8}", f"u-{i}", "TH", 0.0, i < 72, 0.2 if i < 72 else 1.5))
    for i in range(120):
        samples.append(PhonemeEvalSample(f"spk-{i % 8}", f"c-{i}", "S", 2.0, i < 8, 0.4 if i < 8 else 1.9))

    res = evaluate_p5_clean_license(samples, model_name="hmamba-speechocean762", corpus_license="CC-BY-4.0")
    assert res["PASS"] is True
    assert res["criteria"]["clean_commercial_license"] is True
    assert res["criteria"]["t2_wilson_lb_floor"] is True
    assert res["mdd"]["precision"] == 0.9
    assert res["mdd"]["wilson_95_lb"] >= 0.70
    assert res["apa"]["pcc"] is not None and res["apa"]["pcc"] > 0.7
    assert res["consequence"] == "ELIGIBLE_FOR_P5_MULTI_TENANT_T2_ROLLOUT"


def test_parse_speechocean_utterance_and_wilson_edge():
    gt = {
        "words": [
            {"text": "LISA", "phones": ["L", "IY1", "S", "AH0"], "phones-accuracy": [0.4, 2, 2, 1.2]},
        ]
    }
    parsed = parse_speechocean_utterance("u1", "spk-1", gt, {0: True}, {0: 0.3, 1: 1.9})
    assert len(parsed) == 4
    assert parsed[0].canonical_phone == "L"
    assert parsed[0].predicted_error is True
    assert parsed[0].predicted_score == 0.3
    assert wilson_lower_bound(0, 0) == 0.0


def test_scorecard_prompt_injects_plain_words_only():
    _, user = build_scorecard_prompt(
        [{"word": "hello", "start": 0.0, "end": 0.5, "probability": 0.99}],
        {"speech_ratio": 0.75, "pause_count": 1},
        target_practice_words=["think", "very", "/θ/", "bad;word"],
    )
    assert "think, very" in user
    assert "/θ/" not in user
    assert "bad;word" not in user
