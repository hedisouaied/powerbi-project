# Startup Act: "Prélabel" application for Mission Control

This folder records the Startup Act (Label Startup, Tunisia) application made for **Mission Control**, the web app in `exercice4` (Laravel 13, MySQL and React/TypeScript). The work was done on 15 December 2026.

- Portal: https://portail.startup.gov.tn
- Status: **draft, not submitted**. It was at 81 % when last saved on 15 Dec 2026.
- Next application session: **opens 1 January 2027**.

The full text of every answer in the form is in [reponses-formulaire.md](reponses-formulaire.md).

## What was done

### 1. The Prélabel form (draft)

The form was filled in the founder's own Chrome session and saved with "Enregistrer comme brouillon". After each save, the page was reloaded to check that the answers were kept.

| Step | Portal page | Content |
|---|---|---|
| 1. Critères | `/form-criteria/…` | Project name, short description, website, categories (Business, Productivity, Autres), location (Sousse), founder, time on the project (3 months, part-time), eligibility answers. |
| 2. Innovation & Scalabilité | `/form-innovations/…` | Product description, problem, solution, innovation, competitors, competitive advantages, business model, scalability, target customers, progress, market, market share, projections, users, team, motivation for the label, funding needs, revenue, pitch deck, demo and pitch videos, demo-access table. |
| Profil fondateur | `/team/…/edit/…` | Not filled: personal information to be entered by the founder. |

### 2. Pitch deck

- 13 slides (1280x720), in French, with the same green and off-white look as the app.
- Uploaded to the portal (step 2).
- Files:
  - Source: [`pfe/pitch/pitch.html`](../../pfe/pitch/pitch.html)
  - PDF: [`pfe/pitch/Pitch_Deck_Mission_Control.pdf`](../../pfe/pitch/Pitch_Deck_Mission_Control.pdf) (1.7 MB)
  - Rebuild: `node print-slides.js Pitch_Deck_Mission_Control.pdf pitch.html` (in `pfe/pitch`, uses headless Chrome)
- Slides: title, problem, solution, product (live version), innovation (three tools in one), advantages, market, competitors, business model, projections, team, ask.

### 3. Demo video (product walkthrough)

- Recorded automatically from the live site, with a synthetic French voice. It shows:
  - front office: command centre, Kanban tasks, projects, approvals, calendar, collaboration, business assistant;
  - back office: data management, audit log, users and roles, settings.
- Length 2 min 35 s. During recording, forms were opened but not submitted, and the e-mails of non-demo users were blurred.
- On YouTube: https://youtu.be/KxuqbdrALBg. The founder chose to leave it **public**.
- Files: [`pfe/video/Demo_Mission_Control.mp4`](../../pfe/video/Demo_Mission_Control.mp4). Rebuild with `node walkthrough.js` in `pfe/video`.

### 4. Pitch video (3 minutes maximum)

- Script: [`pfe/pitch/Texte_video_pitch.md`](../../pfe/pitch/Texte_video_pitch.md). It has 7 parts: hello, problem, solution, innovation, market and growth, team, ask.
- Video made from the slides and real app footage, with a synthetic voice that speaks about the founder in the third person. Length 2 min 29 s.
- On YouTube (unlisted): https://youtu.be/TRe6roj9z0o. The link is saved in the form.
- Files: [`pfe/video/Pitch_Mission_Control.mp4`](../../pfe/video/Pitch_Mission_Control.mp4). Rebuild with `node pitch-video.js` in `pfe/video`.
- The portal strongly recommends that the founders appear in the video. A better version would add the founder on camera, at least at the start and the end, about 20 seconds each. A new YouTube upload gives a new link, so the form must then be updated.

### 5. Demo site for the evaluators

- The Railway trial had expired (the site answered 404). The account moved to the **Railway Free plan**, and the site was redeployed **at the same address**:
  https://web-production-7ed674ac.up.railway.app/app/
- Demo-access table in the form:

  | Link | Role | Login | Password |
  |---|---|---|---|
  | https://web-production-7ed674ac.up.railway.app/app/ | Administrateur | `demo@missioncontrol.local` | typed by the founder (see `exercice4/README.md`) |

## Figures used in the application

These figures are **estimates** written for the application. If one changes, the form, the deck and the pitch video must all be updated.

| | 2027 | 2028 | 2029 |
|---|---|---|---|
| Client companies (SMEs) | 5 (pilots, Sousse) | 20 | 60 |
| Users (about 10 per company) | 50 | 200 | 600 |
| Revenue | 10,000 DT | 50,000 DT | 150,000 DT |
| Funding needed (150,000 DT in total) | 50,000 DT (grant or honour loan) | 100,000 DT (seed round) | 0 DT |

- Subscription: 150 to 250 DT per month per company, plus set-up fees.
- Target: Tunisian SMEs with 10 to 250 employees, then the French-speaking Maghreb and West Africa.
- Today: no paying client yet, a single founder, about 3 months of part-time work.

## Still to do before submitting

The founder does these:

1. **Informations générales:** enter the CIN number in the capital table.
2. **Informations personnelles (founder profile):** gender, date of birth, phone, LinkedIn, nationality and ID, experience, education, bio.
3. **Innovation & Scalabilité:** read the figures again, then tick the two boxes:
   - "Je certifie l'exactitude des informations saisies"
   - "Je déclare accepter les conditions de soumission"
4. **Submit** when the session opens on 1 January 2027.

Recommended:

- **Keep the demo site online during the evaluation.** The Railway Free plan gives 5 $ of credit a month, and usage was estimated at about 7.65 $ a month. The site may stop before the end of the month unless its resource use is reduced.
- **Use a demo account with fewer rights.** The current demo account is an administrator and its login is prefilled on the login page. Anyone with the link can change data and see the users list.
- Re-record the pitch video with the founder on camera (see section 4).
