"""pytest tests for metrics.py — run from the backend/ directory."""
from metrics import count_fillers, find_pauses, words_per_minute


# ── words_per_minute ────────────────────────────────────────────────────────

def test_wpm_basic():
    # 2 words, 1.1 s of speech → ≈ 109 wpm
    words = [
        {"word": "hello", "start": 0.0, "end": 0.5},
        {"word": "world", "start": 0.6, "end": 1.1},
    ]
    assert abs(words_per_minute(words) - (2 / (1.1 / 60))) < 0.5


def test_wpm_ignores_leading_silence():
    # starts at 5.0 s — the 5 s of silence must not be included in duration
    words = [
        {"word": "hello", "start": 5.0, "end": 5.5},
        {"word": "world", "start": 5.6, "end": 6.1},
    ]
    naive_wpm = len(words) / (6.1 / 60)   # wrong: would count 5 s silence
    assert words_per_minute(words) > naive_wpm


def test_wpm_empty():
    assert words_per_minute([]) == 0.0


def test_wpm_single_word():
    assert words_per_minute([{"word": "hi", "start": 0.0, "end": 0.3}]) == 0.0


# ── find_pauses ─────────────────────────────────────────────────────────────

def test_pauses_detects_long_gap():
    words = [
        {"word": "a", "start": 0.0, "end": 0.5},
        {"word": "b", "start": 2.6, "end": 3.0},  # 2.1 s gap
        {"word": "c", "start": 3.1, "end": 3.5},  # 0.1 s gap — ignored
    ]
    pauses = find_pauses(words)
    assert len(pauses) == 1
    assert pauses[0]["start"] == 0.5
    assert abs(pauses[0]["duration"] - 2.1) < 0.01


def test_pauses_none_when_fast():
    words = [
        {"word": "a", "start": 0.0, "end": 0.3},
        {"word": "b", "start": 0.4, "end": 0.7},
    ]
    assert find_pauses(words) == []


def test_pauses_multiple():
    words = [
        {"word": "a", "start": 0.0, "end": 0.2},
        {"word": "b", "start": 2.0, "end": 2.2},  # 1.8 s gap
        {"word": "c", "start": 4.5, "end": 4.7},  # 2.3 s gap
    ]
    assert len(find_pauses(words)) == 2


def test_pauses_exactly_at_threshold_not_counted():
    # gap is exactly 1.5 s — condition is > not >=
    words = [
        {"word": "a", "start": 0.0, "end": 0.5},
        {"word": "b", "start": 2.0, "end": 2.5},
    ]
    assert find_pauses(words, threshold=1.5) == []


# ── count_fillers ───────────────────────────────────────────────────────────

def test_fillers_basic():
    words = [
        {"word": "um",    "start": 0.0, "end": 0.2},
        {"word": "I",     "start": 0.3, "end": 0.5},
        {"word": "like",  "start": 0.6, "end": 0.8},
        {"word": "you",   "start": 0.9, "end": 1.0},
        {"word": "know",  "start": 1.1, "end": 1.3},
    ]
    counts = count_fillers(words)
    assert counts.get("um") == 1
    assert counts.get("like") == 1
    assert counts.get("you know") == 1
    assert "I" not in counts


def test_fillers_case_insensitive():
    words = [{"word": "UM", "start": 0, "end": 0.2}]
    assert count_fillers(words).get("um") == 1


def test_fillers_strips_punctuation():
    words = [{"word": "um,", "start": 0, "end": 0.2}]
    assert count_fillers(words).get("um") == 1


def test_fillers_empty_sentence():
    words = [{"word": "hello", "start": 0, "end": 0.5}]
    assert count_fillers(words) == {}


def test_fillers_hindi_words():
    words = [
        {"word": "matlab", "start": 0.0, "end": 0.3},
        {"word": "na",     "start": 0.4, "end": 0.5},
    ]
    counts = count_fillers(words)
    assert counts.get("matlab") == 1
    assert counts.get("na") == 1
