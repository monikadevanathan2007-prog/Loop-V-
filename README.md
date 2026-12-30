# LOOP V2 — Campus Lost & Found Platform

<p align="center">
&#x20; \<strong>Find it. Return it. Keep it moving.</strong>
</p>

<p align="center">
&#x20; A smarter, more connected way to reunite people with their lost belongings.
</p>

<p align="center">
&#x20; \<img src="[https://img.shields.io/badge/Version-2.0-087E78?style=for-the-badge](https://img.shields.io/badge/Version-2.0-087E78?style=for-the-badge)" alt="Version 2.0">
&#x20; \<img src="[https://img.shields.io/badge/Status-Under%20Development-orange?style=for-the-badge](https://img.shields.io/badge/Status-Under%20Development-orange?style=for-the-badge)" alt="Development">
&#x20; \<img src="[https://img.shields.io/badge/Platform-Web-1E4960?style=for-the-badge](https://img.shields.io/badge/Platform-Web-1E4960?style=for-the-badge)" alt="Web">
&#x20; \<img src="[https://img.shields.io/badge/License-MIT-blue?style=for-the-badge](https://img.shields.io/badge/License-MIT-blue?style=for-the-badge)" alt="License">
</p>

---

## 01. Overview

**LOOP** is a modern digital Lost & Found platform designed to simplify the process of reporting, discovering and recovering misplaced belongings within educational institutions.

Traditional lost-and-found processes often depend on physical notice boards, WhatsApp groups, announcements and word of mouth. These methods make it difficult to organise reports, identify matching items and track successful recoveries.

LOOP brings these activities into one organised digital experience.

With LOOP, users can report lost belongings, publish found-item information, explore listings, submit ownership claims and follow the recovery process.

### Our vision

To build a unified Lost & Found ecosystem that can be adopted by multiple colleges and educational institutions.

Instead of creating separate disconnected systems for every institution, LOOP aims to provide a scalable platform where multiple colleges can operate within one ecosystem while maintaining their own communities and data privacy.

**One platform. Multiple campuses. Countless reunions.**

---

## 02. What's New in LOOP V2?

LOOP V2 introduces a major visual and experience-focused redesign.

The goal is to move beyond a basic college project interface and create a polished, accessible and trustworthy product experience.

### Design improvements

- Premium and modern interface.
- Adaptive light and dark themes.
- Smooth, balanced animations.
- Improved typography and visual hierarchy.
- Refined navigation and interactive components.
- Responsive layouts for different screen sizes.
- Improved item cards and reporting forms.
- Accessibility support for reduced-motion preferences.

### User experience improvements

- More intuitive navigation.
- Clearer item information.
- Improved visual feedback for interactions.
- Better dashboard presentation.
- Consistent styling throughout the application.

---

## 03. Core Features

### Lost Item Reporting

- Submit reports for missing belongings.
- Provide item names, descriptions and categories.
- Add relevant item information.
- Track the status of reports.

### Found Item Reporting

- Publish details about discovered belongings.
- Help potential owners identify their belongings.
- Organise found-item information.

### Item Discovery

- Browse lost and found listings.
- Search for specific belongings.
- Filter reports using available criteria.
- Explore possible matches.

### Ownership Claims

- Submit ownership claims.
- Review claim information.
- Manage approval and rejection workflows.
- Track recovery progress.

### Personal Dashboard

- Access personal reports.
- View relevant claim information.
- Monitor report activity.
- Manage account-related information.

### Administration

- Manage platform activities.
- Review reports and claims.
- Support moderation and recovery workflows.

### Adaptive User Interface

- System-based theme detection.
- Manual light and dark theme switching.
- Saved theme preference.
- Responsive interface.
- Smooth micro-interactions.

---

## 04. How LOOP Works

The recovery process follows a simple workflow:

1. A user reports a lost or found item.
2. The platform makes the listing available to the community.
3. Users discover relevant listings.
4. A potential owner submits an ownership claim.
5. The claim is reviewed.
6. The item is handed over after verification.
7. Recovery is recorded.

### Recovery lifecycle

`Reported → Claim Pending → Claim Approved → Handed Over → Recovered → Closed`

---

## 05. Technology Stack

| Technology       | Purpose                                    |
| ---------------- | ------------------------------------------ |
| HTML5            | Frontend structure                         |
| CSS3             | Styling, responsive layouts and animations |
| JavaScript       | Application logic and interactions         |
| Supabase         | Backend services                           |
| PostgreSQL       | Database management                        |
| Supabase Auth    | User authentication                        |
| Supabase Storage | Item image storage                         |
| Git              | Version control                            |
| GitHub           | Source code management                     |

### Architecture

LOOP currently uses a lightweight frontend architecture with JavaScript modules for application logic and API communication.

Supabase provides the planned live backend infrastructure.

The architecture is intended to evolve towards a multi-tenant platform supporting multiple educational institutions.

---

## 06. Project Structure

```text
LOOP/
│
├── index.html
├── styles.css
├── config.js
├── README.md
│
├── js/
│   ├── app.js
│   ├── api.js
│   └── demo.js
│
├── supabase/
│   ├── schema.sql
│   ├── 002_alerts_and_speed.sql
│   └── functions/
│       └── match-email/
│           └── index.ts
│
└── tests/
    ├── test_db.py
    ├── test_ui.py
    └── stub.sql
```

---

## 07. Getting Started

Follow these steps to run LOOP locally.

### Requirements

- Visual Studio Code
- Git
- Modern web browser
- Python 3 (optional, for local HTTP server)
- Supabase account (for live backend integration)

### Step 1 — Clone the repository

```bash
git clone https://github.com/monikadevanathan2007-prog/LOOP.git
```

### Step 2 — Open the project

```bash
cd LOOP
code .
```

### Step 3 — Run the application

**Option A: VS Code Live Server**

1. Install the Live Server extension.
2. Open `index.html`.
3. Right-click the file.
4. Select Open with Live Server.

**Option B: Python HTTP server**

```powershell
python -m http.server 5500
```

Open the following address:

```text
http://localhost:5500
```

### Step 4 — Configure Supabase

To connect the application to a live Supabase backend:

1. Create a project at [https://supabase.com](https://supabase.com).
2. Open the SQL Editor.
3. Execute the database schema files in the appropriate order.
4. Configure authentication and storage as required.
5. Obtain your project URL and public anon/publishable key.
6. Update `config.js` with your configuration.

Example:

```javascript
window.LOOP_CONFIG = {
  SUPABASE_URL: "YOUR_SUPABASE_URL",
  SUPABASE_ANON_KEY: "YOUR_PUBLIC_ANON_KEY"
};
```

**Security note:** Never commit your Supabase service-role key, database passwords or other private credentials to GitHub. Configure Row Level Security before using real user data.

---

## 08. Multi-College Vision

LOOP is being developed with a broader goal than serving a single campus.

The long-term objective is to support multiple educational institutions through a shared platform.

### Planned multi-college capabilities

**College onboarding**

- Register educational institutions.
- Create individual college workspaces.
- Support institution-specific configurations.

**College administration**

- Dedicated college administrator accounts.
- College-specific dashboards.
- Report and claim moderation.

**Data isolation**

- Separate institutional information.
- College-level access permissions.
- Secure tenant-based database architecture.

**Platform administration**

- Central Super Admin dashboard.
- Institution management.
- Platform-wide monitoring.
- Institutional analytics.

These capabilities are part of the development roadmap and are not yet fully implemented.

---

## 09. Development Roadmap

### Phase 1 — Core Platform

- [x] Initial application structure.
- [x] Lost and found reporting workflows.
- [x] Basic item discovery.
- [x] Claim management workflows.
- [x] Initial dashboard.
- [x] LOOP V2 visual redesign.
- [x] Adaptive theme foundation.
- [x] Responsive styling improvements.

### Phase 2 — Backend Completion

- [ ] Complete live Supabase integration.
- [ ] Validate authentication.
- [ ] Test database security policies.
- [ ] Complete end-to-end recovery workflows.
- [ ] Improve notifications.

### Phase 3 — Multi-College Infrastructure

- [ ] College registration and onboarding.
- [ ] Multi-tenant database architecture.
- [ ] College administrator dashboard.
- [ ] Central Super Admin dashboard.
- [ ] Institutional access control.
- [ ] College-specific analytics.

### Phase 4 — Intelligent Platform

- [ ] Advanced item-matching engine.
- [ ] Image-based item discovery.
- [ ] Real-time notifications.
- [ ] Improved recovery recommendations.
- [ ] QR-based item identification.

### Phase 5 — Expansion

- [ ] Pilot deployment in selected colleges.
- [ ] User feedback and product improvements.
- [ ] Mobile application exploration.
- [ ] Expansion to additional institutions.

---

## 10. Testing

JavaScript syntax validation:

```bash
node --check js/app.js
node --check js/api.js
node --check js/demo.js
```

Python test dependencies:

```bash
python -m pip install playwright
python -m playwright install chromium
```

Run UI tests:

```bash
python tests/test_ui.py
```

Database tests require a compatible PostgreSQL environment and the relevant test configuration.

---

## 11. Current Development Status

LOOP V2 is an evolving product currently focused on improving the frontend experience and strengthening the underlying platform architecture.

The current application includes core lost-and-found workflows and a demo experience.

Live backend integration, security validation and multi-college onboarding still require further development and testing.

We aim to prioritise reliability, privacy, accessibility and usability before wider institutional adoption.

---

## 12. Future Impact

LOOP aims to:

- Reduce the frustration of losing personal belongings.
- Improve communication within campus communities.
- Make item recovery more organised.
- Encourage responsible sharing and returning.
- Connect multiple educational institutions.
- Build a scalable and accessible Lost & Found ecosystem.

---

## 13. About the Developer

**Monika Devanathan**

Computer Science and Engineering Student
Developer | Technology Explorer | Product Builder

GitHub: [monikadevanathan2007-prog](https://github.com/monikadevanathan2007-prog)

Project: [LOOP](https://github.com/monikadevanathan2007-prog/LOOP)

---

<p align="center">   <strong>LOOP — Find it. Return it. Keep it moving.</strong> </p>

<p align="center">   Building a more connected campus community, one recovery at a time. </p>
