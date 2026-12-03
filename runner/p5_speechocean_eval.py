"""Phase 3 P5 Clean-License Offline Evaluation Harness (speechocean762, CC BY 4.0).

Evaluates open-source CAPT / MDD / APA models (e.g., CTC-GOP, HMamba, POWSM) on
the commercially clean `speechocean762` corpus (CC BY 4.0 — zero L2-ARCTIC
CC BY-NC dependency) against Bandroom's frozen V3 Gate thresholds:

- License verification: fails closed if corpus license is not commercially clean.
- Phoneme-level MDD metrics: Precision, Recall, F1, Wilson 95% lower bound.
- Phoneme/Utterance APA metrics: Pearson correlation coefficient (PCC).
- Frozen V3 Gate criteria:
    * min_speakers >= 6
    * precision >= 0.75 (T2 absolute floor)
    * wilson_95_lb >= 0.70 (T2 LB floor)
    * recall >= 0.50 (TP retention floor)

Pure Python stdlib (no torch/numpy required for evaluation scoring) so it runs
deterministically in CI and on any runner host.
"""
from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any, Mapping, Sequence

ALLOWED_COMMERCIAL_LICENSES = frozenset({"CC-BY-4.0", "CC BY 4.0", "Apache-2.0", "MIT"})
CORPUS_NAME = "speechocean762"
CORPUS_LICENSE = "CC-BY-4.0"

# Frozen Bandroom V3 Gate thresholds (aligned with V3_GATE_RESULT.json).
V3_MIN_SPEAKERS = 6
V3_PRECISION_FLOOR = 0.75
V3_WILSON_LB_FLOOR = 0.70
V3_RECALL_FLOOR = 0.50


def wilson_lower_bound(successes: int, total: int, z: float = 1.959963984540054) -> float:
    """Two-sided 95% Wilson score interval lower bound."""
    if total <= 0:
        return 0.0
    p = successes / total
    z2 = z * z
    denom = 1.0 + z2 / total
    center = p + z2 / (2.0 * total)
    margin = z * math.sqrt((p * (1.0 - p) + z2 / (4.0 * total)) / total)
    return max(0.0, (center - margin) / denom)


def pearson_r(xs: Sequence[float], ys: Sequence[float]) -> float | None:
    """Deterministic Pearson correlation coefficient; None if degenerate."""
    n = min(len(xs), len(ys))
    if n < 2:
        return None
    mx = sum(xs[:n]) / n
    my = sum(ys[:n]) / n
    num = sum((xs[i] - mx) * (ys[i] - my) for i in range(n))
    dx = math.sqrt(sum((xs[i] - mx) ** 2 for i in range(n)))
    dy = math.sqrt(sum((ys[i] - my) ** 2 for i in range(n)))
    if dx <= 1e-12 or dy <= 1e-12:
        return None
    return num / (dx * dy)


@dataclass(frozen=True)
class PhonemeEvalSample:
    speaker_id: str
    utterance_id: str
    canonical_phone: str
    # speechocean762 ground truth: 2=correct, 1=accented, 0=mispronounced (< 1.0 => error)
    human_score: float
    # Model prediction: True if model flagged as mispronounced
    predicted_error: bool
    # Optional continuous APA score from model (0..2 or 0..100)
    predicted_score: float | None = None


def evaluate_p5_clean_license(
    samples: Sequence[PhonemeEvalSample],
    *,
    model_name: str,
    corpus_license: str = CORPUS_LICENSE,
    error_threshold: float = 1.0,
) -> dict[str, Any]:
    """Evaluate a candidate P5 model on speechocean762 against V3 Gate criteria."""
    license_clean = corpus_license.strip() in ALLOWED_COMMERCIAL_LICENSES
    speakers = sorted({s.speaker_id for s in samples if s.speaker_id})

    tp = fp = fn = tn = 0
    human_scores: list[float] = []
    pred_scores: list[float] = []

    for s in samples:
        is_true_error = float(s.human_score) < error_threshold
        if s.predicted_error and is_true_error:
            tp += 1
        elif s.predicted_error and not is_true_error:
            fp += 1
        elif not s.predicted_error and is_true_error:
            fn += 1
        else:
            tn += 1
        if s.predicted_score is not None:
            human_scores.append(float(s.human_score))
            pred_scores.append(float(s.predicted_score))

    pred_pos = tp + fp
    true_pos = tp + fn
    precision = tp / pred_pos if pred_pos > 0 else 0.0
    recall = tp / true_pos if true_pos > 0 else 0.0
    f1 = (2 * precision * recall / (precision + recall)) if (precision + recall) > 0 else 0.0
    w_lb = wilson_lower_bound(tp, pred_pos)
    pcc = pearson_r(human_scores, pred_scores)

    criteria = {
        "clean_commercial_license": license_clean,
        "min_speakers": len(speakers) >= V3_MIN_SPEAKERS,
        "t2_precision_floor": precision >= V3_PRECISION_FLOOR,
        "t2_wilson_lb_floor": w_lb >= V3_WILSON_LB_FLOOR,
        "tp_retention_floor": recall >= V3_RECALL_FLOOR,
    }
    passed = all(criteria.values())

    return {
        "schema": "bandroom-p5-eval-v1",
        "corpus": CORPUS_NAME,
        "corpus_license": corpus_license,
        "model_name": model_name,
        "speakers_evaluated": len(speakers),
        "samples_evaluated": len(samples),
        "confusion": {"tp": tp, "fp": fp, "fn": fn, "tn": tn},
        "mdd": {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "wilson_95_lb": round(w_lb, 4),
        },
        "apa": {
            "pcc": round(pcc, 4) if pcc is not None else None,
            "scored_samples": len(pred_scores),
        },
        "criteria": criteria,
        "PASS": passed,
        "consequence": (
            "ELIGIBLE_FOR_P5_MULTI_TENANT_T2_ROLLOUT"
            if passed
            else "T2_MUST_STAY_DISABLED_FOR_THIS_CANDIDATE"
        ),
    }


def parse_speechocean_utterance(
    utterance_id: str,
    speaker_id: str,
    ground_truth: Mapping[str, Any],
    predicted_errors: Mapping[int, bool],
    predicted_scores: Mapping[int, float] | None = None,
) -> list[PhonemeEvalSample]:
    """Convert one speechocean762 `scores.json` utterance entry into eval samples."""
    out: list[PhonemeEvalSample] = []
    phone_idx = 0
    for word in ground_truth.get("words") or ():
        phones = word.get("phones") or ()
        scores = word.get("phones-accuracy") or ()
        for phone, score in zip(phones, scores):
            out.append(
                PhonemeEvalSample(
                    speaker_id=speaker_id,
                    utterance_id=utterance_id,
                    canonical_phone=str(phone),
                    human_score=float(score),
                    predicted_error=bool(predicted_errors.get(phone_idx, False)),
                    predicted_score=(
                        float(predicted_scores[phone_idx])
                        if predicted_scores and phone_idx in predicted_scores
                        else None
                    ),
                )
            )
            phone_idx += 1
    return out
