# Avdheyam Sanskrit

[Production](https://avdheyam-sanskrit.vercel.app) · [Admin](https://avdheyam-sanskrit.vercel.app/admin) · [Vercel environment variables](https://vercel.com/sumantsainijnv-8074/avdheyam-sanskrit/settings/environment-variables)

## Connect the existing portal

1. Set MONGODB_URI in Production to the original MongoDB connection string including its database name. Allow the deployment to connect and provide read/write and index creation privileges for this database. Back up the database before sharing production writes. The app uses the existing users, courses, lectures, pyqs, quizzes and payments collections directly. No copy or seeding is required. Changes to shared records are visible to both apps. Additional collections use the av prefix.
2. Log in again with an existing email and password. Old NextAuth cookies do not transfer. Admin and teacher roles can manage content. Only admins can see users and payment records or remove papers and lectures. New accounts always start as students. If there is no existing admin, register your own account and set ADMIN_USER_ID to that verified user's MongoDB _id in Vercel. Never use someone else's user ID. Sessions expire after seven days.
3. For Google sign-in set GOOGLE_CLIENT_ID and register the new site origin on the Google web client. For password reset set APP_URL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and FROM_EMAIL. Use the new site URL for APP_URL.
4. Add KEY_ID and KEY_SECRET from the same Razorpay account. Begin with test credentials, enable auto-capture and verify an end-to-end test purchase before using live credentials. Amounts in the catalog are INR. Orders and receipts use paise. The server checks signatures and captured payment details. If a checkout callback is interrupted, open Account → Purchases → Check payment. Reconciliation is manual. There is no refund or webhook automation.
5. Set one AI provider key from .env.example. Priority is OpenRouter, Groq, OpenAI, Gemini. An optional LLM_MODEL overrides the chosen provider's default. Choose a model supporting JSON mode. Set STUDIO_CODE to restrict paid requests to staff and anyone holding this code. Without a code any visitor can use the API quota. Set provider spending limits.
6. Redeploy the latest production deployment after editing variables. Never expose secrets in VITE_ variables. This project is deployed directly and is separate from the previous GitHub source.

## Publish content

- Admin panel → Create AI quiz → enter a topic or import notes → Generate & autofill → review answers → choose category, optional course, duration and price → Publish quiz. Use Save draft for staff-only review. Students see published quizzes at /quizzes. The editor's regular Save button is for local practice only. Course associations are labels and paid quizzes require separate purchase. Practice answers are delivered to the browser after access checks. The duration is a study suggestion.
- Quiz generation reads text-based PDFs or TXT up to 8 MB locally. Check extracted Devanagari. Up to 12,000 characters are sent to the AI provider on generation. Scanned PDFs need OCR first. Do not upload confidential material.
- Courses → Add → Publish course. Lectures → Add → choose that course, then add a video, notes or meeting URL. Use HTTPS links. Existing relative upload links refer to the original domain. Access control for external files depends on the hosting service.
- PYQs → Add → choose year and category. Upload a PDF up to 3 MB or use an HTTPS link. Papers are public. Use only documents intended for publication.
- Free lessons, practice history, bookmarks and local quiz drafts use per-account browser storage. Enrollments, purchased quizzes, admin content and receipts are stored in MongoDB. The admin list shows the latest 500 entries per collection.

## Development

Use Node 24 or later. Run npm ci, copy .env.example to .env, set local credentials and run npm run dev. Restart after key changes. For a local database use mongodb://127.0.0.1:27017/avdheyam_dev with a running local MongoDB. Do not expose the development server publicly.

Run npm run build and npm test. LOCAL_TEST_PORT=27017 npm test includes the MongoDB integration suite using a temporary localhost database and mocked provider responses. It drops only its randomly named test database. Live provider transactions require separate testing.
