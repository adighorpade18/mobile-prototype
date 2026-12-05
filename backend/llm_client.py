"""One shared API client, built from config.py. Swap provider via API_BASE_URL in .env."""

from groq import Groq

import config

if not config.API_KEY:
    raise RuntimeError("GROQ_API_KEY is not set. Add it to backend/.env and restart.")

client = Groq(api_key=config.API_KEY, base_url=config.API_BASE_URL)
