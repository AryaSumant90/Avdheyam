# Avdheyam Sanskrit

[Live site](https://avdheyam-sanskrit.vercel.app/) · [Vercel settings](https://vercel.com/sumantsainijnv-8074/avdheyam-sanskrit/settings/environment-variables)

## AI setup

1. In the linked Vercel project, add one Production variable from .env.example. Choose OPENROUTER_API_KEY, GROQ_API_KEY, OPENAI_API_KEY or GEMINI_API_KEY. That order sets priority if several are populated.
2. Optionally set LLM_MODEL to a model supported by the chosen provider with JSON response mode. Defaults are in api/agent.js.
3. Set STUDIO_CODE to a private access code to limit paid AI use. Without it any visitor can use your quota. Set provider spending limits. The in-memory request throttle is per instance only.
4. Redeploy the latest production deployment under Deployments. Open Quiz Studio, enter a topic, choose the output language, question count and difficulty, then generate. Review the answer choices, correct option and explanations before use.
5. For local development use Node 24, run npm ci, copy .env.example to .env and run npm run dev. Restart after key changes. Never prefix secrets with VITE_. Run npm test and npm run build before deploying.

## Study features

Course bank works without keys. Saved courses, completed lessons, quizzes and the last 100 attempts use this browser's local storage. Save the quiz before starting if you want to edit it later. JSON exports include questionText, options and zero-based correctOption to match the original quiz form. No automatic publishing to the previous site.

Text PDFs and TXT files up to 8 MB are read locally. Review the extracted text, especially Devanagari. The first 12,000 characters are available for generation. Scanned pages need OCR elsewhere. Generation sends the entered text to the selected AI service. Avoid confidential notes.

This standalone Vite and React project uses a Vercel function for AI. The existing Next.js portal still handles its accounts, purchases, previous papers and administrative tools. Its database and GitHub repository are separate. This deployment was uploaded directly. Future local changes require a new deployment.
