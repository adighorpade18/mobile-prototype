"""Pure calculation functions — no FastAPI, no I/O, easy to test."""

from config import (
    FILLER_WORDS,
    IDEAL_WPM_MAX,
    IDEAL_WPM_MIN,
    LONG_PAUSE_SECONDS,
    PRESENCE_LOW_SCORE,
)


def words_per_minute(words: list[dict]) -> float:
    """Speaking rate, ignoring silence before the first and after the last word."""
    if len(words) < 2:
        return 0.0
    duration = words[-1]["end"] - words[0]["start"]
    return len(words) / (duration / 60) if duration > 0 else 0.0


def find_pauses(words: list[dict], threshold: float = LONG_PAUSE_SECONDS) -> list[dict]:
    """Return [{start, duration}] for every gap longer than threshold seconds."""
    pauses = []
    for i in range(len(words) - 1):
        gap = words[i + 1]["start"] - words[i]["end"]
        if gap > threshold:
            pauses.append({
                "start": round(words[i]["end"], 2),
                "duration": round(gap, 2),
            })
    return pauses


def count_fillers(words: list[dict]) -> dict[str, int]:
    """Count filler words (case-insensitive, strips punctuation)."""
    cleaned = [w["word"].strip().lower().strip(",.?!\"'") for w in words]
    counts: dict[str, int] = {}

    for w in cleaned:
        if w in FILLER_WORDS:
            counts[w] = counts.get(w, 0) + 1

    # bigram: "you know"
    for i in range(len(cleaned) - 1):
        if cleaned[i] == "you" and cleaned[i + 1] == "know":
            counts["you know"] = counts.get("you know", 0) + 1

    return counts


def score_words(mistake_count: int, word_count: int) -> tuple[float, str]:
    """0–10 based on grammar mistakes per 100 words. Deduct 0.5 pts per mistake/100."""
    per_100 = (mistake_count / max(word_count, 1)) * 100
    value = round(max(0.0, 10.0 - per_100 * 0.5), 1)
    how = f"{mistake_count} mistake(s) in {word_count} words ({per_100:.1f} per 100)"
    return value, how


def score_voice(
    wpm: float,
    total_fillers: int,
    pause_count: int,
    speech_minutes: float,
) -> tuple[float, str]:
    """0–10 weighted: pace 50%, fillers-per-min 30%, long pauses 20%."""
    # Pace: inside the ideal range = full marks; outside lose 0.08 pts per wpm
    if IDEAL_WPM_MIN <= wpm <= IDEAL_WPM_MAX:
        pace_pts = 10.0
    elif wpm < IDEAL_WPM_MIN:
        pace_pts = max(0.0, 10.0 - (IDEAL_WPM_MIN - wpm) * 0.08)
    else:
        pace_pts = max(0.0, 10.0 - (wpm - IDEAL_WPM_MAX) * 0.08)

    # Fillers per minute: lose 2 pts per filler/min
    fpm = total_fillers / max(speech_minutes, 0.1)
    filler_pts = max(0.0, 10.0 - fpm * 2.0)

    # Long pauses: lose 2 pts each
    pause_pts = max(0.0, 10.0 - pause_count * 2.0)

    value = round(pace_pts * 0.5 + filler_pts * 0.3 + pause_pts * 0.2, 1)
    how = (
        f"pace {wpm:.0f} wpm (ideal {IDEAL_WPM_MIN}–{IDEAL_WPM_MAX}), "
        f"{total_fillers} filler(s), {pause_count} long pause(s)"
    )
    return value, how


def score_presence(face: dict | None) -> tuple[float | None, str | None]:
    """0–10 from eye contact (60%) + smile (30%) + head steadiness (10%). Null if no data."""
    if face is None:
        return None, None
    eye = float(face.get("eye_contact_pct", 0))
    smile = float(face.get("smile_pct", 0))
    head = face.get("head_movement", "some")
    head_adj = {"steady": 1.0, "some": 0.0, "a lot": -1.0}.get(str(head), 0.0)
    raw = (eye / 100) * 6.0 + (smile / 100) * 3.0 + head_adj + 1.0
    value = round(min(10.0, max(0.0, raw)), 1)
    how = f"eye contact {eye:.0f}%, smile {smile:.0f}%, head movement: {head}"
    return value, how


def top_fixes(
    mistakes: list[dict],
    wpm: float,
    filler_counts: dict[str, int],
    pauses: list[dict],
    presence_score: float | None,
) -> list[str]:
    """Up to 3 most important things to fix, ranked by impact area."""
    issues: list[tuple[int, str]] = []  # (priority, message)

    # Grammar — highest priority; take at most 2
    for m in mistakes[:2]:
        issues.append((0, f'Say "{m["better"]}" instead of "{m["said"]}"'))

    # Pace
    aim = f"aim for {IDEAL_WPM_MIN}–{IDEAL_WPM_MAX}"
    if 0 < wpm < IDEAL_WPM_MIN - 10:
        issues.append((1, f"Speak faster — {wpm:.0f} wpm is too slow ({aim})"))
    elif wpm > IDEAL_WPM_MAX + 10:
        issues.append((1, f"Slow down — {wpm:.0f} wpm is too fast ({aim})"))

    # Fillers
    total_f = sum(filler_counts.values())
    if total_f >= 3:
        worst = max(filler_counts, key=lambda k: filler_counts[k])
        issues.append((2, f'Cut filler words — "{worst}" used {filler_counts[worst]} time(s)'))

    # Pauses
    if len(pauses) >= 2:
        issues.append((3, f"{len(pauses)} long pause(s) — pause intentionally, not mid-thought"))

    # Presence
    if presence_score is not None and presence_score < PRESENCE_LOW_SCORE:
        issues.append((4, "Look at the camera more and smile — presence score is low"))

    issues.sort(key=lambda x: x[0])
    return [msg for _, msg in issues[:3]]
