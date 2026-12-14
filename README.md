# EventHub: event management and registration platform

Organizations sign up, create events, build a public landing page and registration form
without code, collect free registrations and manage participants.

**Live demo:** https://eventhub-addon.onrender.com
(free hosting: the first load can take about a minute. Register your own organization to try it.)

## Demo video

[Watch the 5-minute walkthrough](docs/demo.mp4) (computer-generated voice with captions).

## Tech stack and why
- **React + Vite + React Router:** the builders are state-heavy screens with live preview.
- **Node.js + Express:** a small REST API in the same language as the client.
- **MongoDB + Mongoose:** each organizer defines different page sections and form fields,
  so a document model fits without many join tables.
- **JWT + bcrypt** for authentication, **Multer** for image uploads, **Nodemailer** for email.

## Run locally (Node 20+)
    cd server && npm install && npm run demo    # API on :5000, temporary in-memory database
    cd client && npm install && npm run dev     # app on http://localhost:5173

Demo organization: `demo@example.com` / `DemoPass123` (demo mode only; data is lost on restart).

To keep data, copy `server/.env.example` to `server/.env`, set `MONGODB_URI` and `JWT_SECRET`,
then run `npm run dev`. `npm run seed` creates the platform admin from `ADMIN_EMAIL` and
`ADMIN_PASSWORD`. Tests: `cd server && npm test`.

## Database schema
```mermaid
erDiagram
  ORGANIZATION ||--o{ EVENT : owns
  EVENT ||--o{ REGISTRATION : receives
  ORGANIZATION { string name string email string passwordHash string role bool isActive }
  EVENT { ObjectId org string slug string status object landing array formFields array tickets int maxRegistrations int totalRegistered }
  REGISTRATION { ObjectId event string registrationId ObjectId ticketId string email object answers }
```
Landing sections, form fields and ticket categories are embedded in the event because they are
always read with it. Registrations are separate because they grow without limit.
`(event, email)` is unique.

## Design points
- Every organizer query is filtered by the logged-in organization.
- A seat is reserved with one conditional update, so two people cannot both take the last one.
- Landing page and form input is whitelisted on the server.
- CSV export guards against spreadsheet formula injection.

## Completed
Core modules 1-9. Bonus: admin panel, two templates, registrations-per-day chart, custom
min/max validation, API tests.

## Skipped
Drag-and-drop (up/down buttons instead), QR-code tickets, file-upload form field,
multiple event images and promo video.

## Known issues
- Uploaded images are stored on the server's disk, so hosts with temporary disks lose them on redeploy.
- Without SMTP settings, confirmation emails are logged and not sent.
- No password reset or email verification.

## Assumptions
- One registration per email address per event.
- Registrations are free.
- Unpublished events return "not found" to the public.
