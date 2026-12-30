# NEXUS OPS – Enterprise IT Operations & Incident Monitoring Platform

An enterprise-style IT operations dashboard built to monitor incidents, track service-level agreements (SLAs), analyze operational performance, and manage incident resolution.

## Project Overview

NEXUS OPS is a web-based IT operations monitoring platform designed to help IT support teams manage incidents through a centralized dashboard.

The platform integrates Supabase for authentication and incident data storage, with real-time dashboard analytics and incident management capabilities.

## Key Features

- **Incident Management:** Create, view, assign, update, and resolve IT incidents.
- **Incident Lifecycle Tracking:** Monitor Open, In Progress, and Resolved incidents.
- **SLA Monitoring:** Track incident deadlines based on priority.
- **Priority-Based SLA Targets:**
  - Critical: 4 hours
  - High: 8 hours
  - Medium: 24 hours
  - Low: 72 hours
- **Reports & Analytics:** Monitor resolution rates, average resolution time, and incident distribution.
- **Advanced Filters:** Search and filter incidents by status, priority, and category.
- **Data Quality Monitoring:** Identify records with missing required fields.
- **Incident Register:** View incident details, assignees, reported dates, and SLA deadlines.
- **Authentication:** Supabase-based user authentication.

## Technology Stack

- Frontend: Next.js, React, TypeScript
- Styling: Tailwind CSS
- Backend & Database: Supabase, PostgreSQL
- Authentication: Supabase Auth
- Version Control: Git & GitHub

## Dashboard Modules

1. Incident Status Overview
2. SLA Monitoring
3. Reports & Analytics
4. Service Health Indicators
5. Incident Register

**Note:** Service Health indicators currently use illustrative sample monitoring data. They do not represent live infrastructure monitoring.

## Getting Started

### 1. Clone the Repository

```bash
git clone https://github.com/aishwaryachouhan108-tech/enterprise-it-operations.git
cd enterprise-it-operations
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the project root:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_project_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_publishable_key
```

Use your own Supabase project credentials. Never expose secret keys in frontend code or commit environment files.

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Database

The application uses Supabase PostgreSQL to store incident records, including:

- Incident ID
- Title and Description
- Priority and Status
- Category and Assignee
- Root Cause and Resolution Notes
- SLA Deadline
- Resolution Timestamp

Row Level Security (RLS) is used to control database access.

## Project Purpose

This project demonstrates practical implementation of IT operations workflows, incident lifecycle management, SLA tracking, database integration, and operational reporting through a centralized web application.

---

**Project:** NEXUS OPS  
**Category:** Enterprise IT Operations / Incident Management  
**Developer:** Aishwarya Singh Chouhan
</