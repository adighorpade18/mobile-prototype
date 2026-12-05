"""Grammar check with an LLM that must return strict JSON."""

import json

from fastapi import HTTPException
from pydantic import BaseModel, ValidationError

import config
from llm_client import client


class Mistake(BaseModel):
    said: str        # exact short phrase the student used
    better: str      # corrected phrasing
    why: str         # one-sentence English reason
    why_hindi: str   # one-sentence Hindi reason
    category: str = "Other"  # one of config.MISTAKE_CATEGORIES (for "Mistakes you repeat")


class GrammarResult(BaseModel):
    mistakes: list[Mistake]
    better_answer: str


_CATEGORY_LIST = "\n".join(f"- {c}" for c in config.MISTAKE_CATEGORIES)

_SYSTEM = """\
You are an English speaking coach for Indian students preparing for job interviews.
The transcript comes from speech-to-text, so names may be spelled oddly.

STRICT RULES:
1. NEVER flag, correct, translate or comment on proper nouns: people's names,
   surnames, cities, colleges, companies, projects. Marathi and other Indian names
   (Ghorpade, Kulkarni, Deshpande, Patil, Venkataraman) are correct as written.
   If a word looks like a misheard name, leave it unchanged.
2. Only fix grammar and phrasing, never vocabulary choice or style.
3. "said" must be a short phrase (3-8 words) copied exactly from the transcript.
4. Keep every name exactly as written in "better" and "better_answer".
5. "category" must be copied exactly from this list:
{categories}

Common Indian-English mistakes:
- "Myself Rahul" -> "My name is Rahul" (keep the name)
- "I am having" -> "I have"
- "revert back" -> "reply"
- "passed out" (graduated) -> "graduated"
- "do the needful" -> "do what is needed"
- "discuss about" -> "discuss", "return back" -> "return"
- missing articles: "I joined company" -> "I joined a company"

Return ONLY this JSON:
{
  "mistakes": [
    {"said": "...", "better": "...", "why": "one short English sentence",
     "why_hindi": "one short Hindi sentence", "category": "one from the list"}
  ],
  "better_answer": "full answer with grammar fixed and all names unchanged"
}
If there are no mistakes, return an empty mistakes array.""".replace("{categories}", _CATEGORY_LIST)


def check_grammar(transcript: str, name: str = "") -> GrammarResult:
    """Ask the LLM for mistakes + a better answer; retry if the JSON is invalid."""
    user = f"Transcript:\n{transcript}"
    if name:
        user = f"The speaker's name is {name}. Never change it.\n\n{user}"

    messages = [
        {"role": "system", "content": _SYSTEM},
        {"role": "user", "content": user},
    ]

    for attempt in range(1 + config.LLM_MAX_RETRIES):
        try:
            resp = client.chat.completions.create(
                model=config.LLM_MODEL,
                messages=messages,
                response_format={"type": "json_object"},
                temperature=config.LLM_TEMPERATURE,
            )
        except Exception as e:
            raise HTTPException(502, f"Grammar check failed: {e}")

        raw = resp.choices[0].message.content
        try:
            result = GrammarResult(**json.loads(raw))
            # The LLM sometimes invents a category; keep the counts clean.
            for m in result.mistakes:
                if m.category not in config.MISTAKE_CATEGORIES:
                    m.category = "Other"
            return result
        except (ValidationError, json.JSONDecodeError, TypeError):
            messages += [
                {"role": "assistant", "content": raw},
                {"role": "user", "content": "That was not valid JSON. Return ONLY the JSON object."},
            ]

    raise HTTPException(502, "LLM returned invalid JSON after retry")
