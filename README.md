# Avdheyam Sanskrit

[Production](https://avdheyam-sanskrit.vercel.app) · [Admin](https://avdheyam-sanskrit.vercel.app/admin) · [Vercel environment variables](https://vercel.com/sumantsainijnv-8074/avdheyam-sanskrit/settings/environment-variables)

## Connect the existing portal

1. Set MONGODB_URI in Production to the original MongoDB connection string including its database name. Allow the deployment to connect and provide read/write and index creation privileges for this database. Back up the database before sharing production writes. The app uses the existing users, courses, lectures, pyqs, quizzes and payments collections directly. No copy or seeding is required. Changes to shared records are visible to both apps. Additional collections use the av prefix.
2. Set ADMIN_EMAIL to a comma-separated list of approved addresses. A listed address can manage quizzes after signing in with its existing password account or a verified Google login. New password registrations cannot claim this address. Teacher access covers course and paper management. Sessions last seven days.
3. For Google sign-in set GOOGLE_CLIENT_ID and register the new site origin on the Google web client. For password reset set APP_URL, SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD and FROM_EMAIL. Use the new site URL for APP_URL.
4. Add KEY_ID and KEY_SECRET from the same Razorpay account. Begin with test credentials, enable auto-capture and verify an end-to-end test purchase before using live credentials. Amounts in the catalog are INR. Orders and receipts use paise. The server checks signatures and captured payment details. If a checkout callback is interrupted, open Account → Purchases → Check payment. Reconciliation is manual. There is no refund or webhook automation.
5. Set GROQ_API_KEY and GROQ_MODELS as shown in .env.example. Generation tries models sequentially, cools down rate-limited models and validates results. Additional configured providers can receive the same notes as fallbacks. Only admins can generate or publish quizzes. Ask Guru requires login.
6. Redeploy the latest production deployment after editing variables. Never expose secrets in VITE_ variables. This project is deployed directly and is separate from the previous GitHub source.

## Publish content

- Admin panel → Create AI quiz → enter a topic or import notes → Generate & autofill → review answers → choose category, optional course, duration and price → Publish quiz. Use Save draft for staff-only review. Students see published quizzes at /quizzes. The editor's regular Save button is for local practice only. Course associations are labels and paid quizzes require separate purchase. Practice answers are delivered to the browser after access checks. Published quizzes use a browser countdown and submit at expiry.
- Quiz generation reads text-based PDFs or TXT up to 8 MB locally. Check extracted Devanagari. Up to 100,000 characters are sent to the AI provider on generation. Scanned PDFs need OCR first. Do not upload confidential material.
- Courses, lectures, quizzes, PYQs and study resources support optional per-item pricing. Set the price to ₹0 (or leave it blank) for free access; paid items use the Razorpay checkout. Admins can change an item's price from its management list.
- Courses → Add → Publish course. Lectures → Add → choose that course, then add a video, notes or meeting URL. Use HTTPS links. Existing relative upload links refer to the original domain. Paid URLs are withheld until purchase, but external providers may still allow a buyer to share a URL; use provider-side access controls for content that must not be shared.
- PYQs → Add → choose year and category. Upload a PDF up to 3 MB or use an HTTPS link. Papers are public. Use only documents intended for publication.
- Free lessons, practice history, bookmarks and local quiz drafts use per-account browser storage. Enrollments, purchased quizzes, admin content and receipts are stored in MongoDB. The admin list shows the latest 500 entries per collection.

## Development

Use Node 24 or later. Run npm ci, copy .env.example to .env, set local credentials and run npm run dev. Restart after key changes. For a local database use mongodb://127.0.0.1:27017/avdheyam_dev with a running local MongoDB. Do not expose the development server publicly.

Run npm run build and npm test. LOCAL_TEST_PORT=27017 npm test includes the MongoDB integration suite using a temporary localhost database and mocked provider responses. It drops only its randomly named test database. Live provider transactions require separate testing.
