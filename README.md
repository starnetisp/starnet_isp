# StarNet Business OS

<div align="center">

![Version](https://img.shields.io/badge/version-2.0.0-blue.svg?style=flat-square)
![License](https://img.shields.io/badge/license-MIT-green.svg?style=flat-square)
![Python](https://img.shields.io/badge/python-3.11+-3776ab.svg?style=flat-square)
![Node.js](https://img.shields.io/badge/node-20.0+-339933.svg?style=flat-square)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3+-3178c6.svg?style=flat-square)
![Status](https://img.shields.io/badge/status-production-success.svg?style=flat-square)

**Complete ISP Management & Business Operations Platform**

A production-grade, full-featured business management system built for Internet Service Providers. Manage customers, billing, payments, partners, finances, and operations — all in one integrated platform.

[Live Demo](https://starnetisp.vercel.app) • [Report Issue](https://github.com/masumon/starnet_business_os/issues) • [Request Feature](https://github.com/masumon/starnet_business_os/issues/new?labels=enhancement)

</div>

---

## ✨ Overview

StarNet Business OS is an enterprise-grade ISP management solution designed to streamline every aspect of your business operations. From customer registration to complex financial reporting, this platform provides a comprehensive suite of tools built with modern technology and security best practices.

**Built for ISPs, designed for growth.**

---

## 📊 Key Statistics

| Metric | Value |
|--------|-------|
| **Modules** | 10 core business modules |
| **User Roles** | 9 configurable roles with granular permissions |
| **Features** | 50+ features across all modules |
| **Languages** | 2 (English, Bengali) |
| **Database Support** | SQLite (dev), PostgreSQL (production) |
| **API Endpoints** | 100+ REST API endpoints |
| **Security** | JWT auth, brute-force protection, full audit logs |

---

## 🎯 Core Features

### 👥 Customer Management
- Complete customer lifecycle from registration to billing
- Customer status management (Active, Inactive, Suspended)
- Area/zone assignment and organization
- Package assignment and upgrades
- Full invoice history per customer
- Customer support tracking

### 💰 Billing & Payments
- **Automated Invoice Generation** — monthly billing with automatic due dates
- **Multi-Method Payments** — cash, bKash, Nagad, bank transfers
- **Flexible Discounts** — per-invoice discount application
- **Payment Tracking** — complete payment register with transaction IDs
- **Professional Receipts** — printable and PDF export
- **Overdue Management** — smart due list and late fee automation

### 🤝 Partner Management
- Business partner registry with complete profiles
- Ownership percentage tracking (enforced 100% cap)
- Investment amount management
- Ownership history with change reasons
- Partner activation/deactivation controls
- Profit distribution calculations

### 💳 Financial Operations
- **Fund Account Management** — cash, bank, mobile banking
- **Income & Expense Tracking** — categorized entries
- **Approval Workflows** — pending → approved/rejected
- **Automatic Balance Updates** — real-time fund account balances
- **Cash Flow Ledger** — complete transaction history
- **Summary Dashboard** — income, expenses, net profit, balances

### 📈 Advanced Reporting
- **6 Professional Reports** — Summary, Revenue, Collection, Expense, Partners, Activity
- **Visual Charts** — 12-month revenue trends, customer breakdowns
- **Payment Analysis** — payments by method, full register
- **Expense Reports** — by category with full ledger
- **Audit Trail** — complete action history with user tracking
- **Export Options** — print and PDF export on all reports
- **Dynamic Calculations** — live profit distribution based on partner ownership

### 🔐 Security & Compliance
- **JWT Authentication** — secure 24-hour sessions
- **Brute-Force Protection** — 5 failed attempts = 15-minute lockout
- **Role-Based Access Control** — fine-grained permissions on every endpoint
- **Full Audit Trail** — all actions logged (create, update, delete, login, logout)
- **Login History** — success/failure tracking with timestamps and IP addresses
- **Data Encryption** — secure password hashing with bcrypt

### 💾 Backup & Disaster Recovery
- **Full Data Export** — complete JSON backup of all system data
- **Selective Restore** — safe restore policy that never overwrites existing records
- **Restore History** — audit log of all backup/restore operations
- **Super Admin Only** — secure restore access control

### 📱 User Experience
- **Dark & Light Mode** — respects user preference
- **Mobile Responsive** — works perfectly on phones, tablets, desktops
- **Progressive Web App** — installable on iOS and Android
- **Multi-Language** — English and Bengali support
- **Professional UI** — clean, intuitive interface

---

## 🗂️ Modules & Capabilities

| Module | Key Features |
|--------|-------------|
| **Dashboard** | Revenue overview, customer metrics, unpaid invoices, overdue alerts, profit distribution |
| **Customers** | Registry, status management, area assignment, package management, invoice history |
| **Billing** | Invoice generation, due date management, discount application, status tracking |
| **Payments** | Multi-method recording, transaction tracking, receipt generation, payment history |
| **Packages** | Package creation, speed/pricing configuration, subscriber tracking |
| **Reports** | 6 report types, charts, exports, audit logs, financial summaries |
| **Partners** | Partner registry, ownership tracking, investment management, profit distribution |
| **Finance** | Income/expense tracking, fund accounts, approval workflows, cash flow ledger |
| **Backup** | Full-system export, selective restore, history tracking, Super Admin controls |
| **Admin** | User management, role configuration, permissions matrix, activity logs, settings |

---

## 👤 User Roles & Permissions

| Role | Access Level | Primary Use Case |
|------|-------------|------------------|
| **Super Admin** | Full System | Complete system management |
| **Admin** | Operational | Day-to-day operations & management |
| **Manager** | Billing & Customers | Billing and customer operations |
| **Supervisor** | View Only | Supervisory monitoring |
| **Bill Collector** | Payments | Payment recording only |
| **Customer Support** | View | Customer service inquiries |
| **Accountant** | Finance & Reports | Financial management & reporting |
| **Technician** | View | Technical reference |
| **Staff** | Dashboard Only | Dashboard monitoring |

---

## 🚀 Quick Start

### Try Live Demo
No installation required! Visit **[starnetisp.vercel.app](https://starnetisp.vercel.app)** to explore the platform with a live demo account.

### For Development
To set up and run StarNet Business OS locally:

1. **Clone the Repository**
   ```bash
   git clone https://github.com/masumon/starnet_business_os.git
   cd starnet_business_os
   ```

2. **Backend Setup (FastAPI + Python)**
   ```bash
   cd backend
   pip install -r requirements.txt
   python -m uvicorn main:app --reload
   ```

3. **Frontend Setup (Next.js)**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```

4. **Database Setup**
   - Development: SQLite (automatic)
   - Production: PostgreSQL (configure DATABASE_URL env var)

5. **Access the Application**
   - Frontend: http://localhost:3000
   - API: http://localhost:8000
   - API Docs: http://localhost:8000/docs

---

## 🛠️ Technology Stack

### Frontend
- **Framework**: Next.js 14 (React 18)
- **Language**: TypeScript
- **Styling**: Tailwind CSS
- **State Management**: Zustand
- **Data Fetching**: TanStack React Query
- **Charts**: Chart.js
- **PDF Export**: jsPDF, html2pdf
- **PWA**: next-pwa

### Backend
- **Framework**: FastAPI (Python 3.11+)
- **Server**: Uvicorn
- **ORM**: SQLAlchemy 2.0
- **Validation**: Pydantic
- **Authentication**: JWT
- **Security**: bcrypt, python-jose
- **Database Migrations**: Alembic

### Database
- **Development**: SQLite
- **Production**: PostgreSQL
- **ORM**: SQLAlchemy

### Deployment
- **API Hosting**: Render.io
- **Frontend Hosting**: Vercel
- **Database**: Render Postgres

---

## 📋 Project Structure

```
starnet_business_os/
├── frontend/                 # Next.js React application
│   ├── app/                 # App router pages
│   ├── components/          # Reusable React components
│   ├── lib/                 # Utilities and helpers
│   └── public/              # Static assets
├── backend/                 # FastAPI Python backend
│   ├── models/              # SQLAlchemy ORM models
│   ├── schemas/             # Pydantic request/response schemas
│   ├── routers/             # API route handlers
│   ├── database.py          # Database configuration
│   └── main.py              # FastAPI application entry
├── seed.sql                 # Database seed data
├── render.yaml              # Render deployment config
├── vercel.json              # Vercel deployment config
└── README.md                # This file
```

---

## 🔄 Git Workflow & Contributing

We follow a structured development workflow:

### Branch Naming
- `feature/feature-name` — new features
- `fix/bug-name` — bug fixes
- `docs/documentation` — documentation updates
- `refactor/refactor-name` — code refactoring
- `perf/optimization` — performance improvements

### Commit Messages (Conventional Commits)
```bash
feat: add new feature description
fix: resolve specific bug
docs: update documentation
refactor: improve code structure
perf: optimize performance
chore: update dependencies
test: add test coverage
```

### Pull Request Process
1. Fork the repository
2. Create your feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes with conventional messages
4. Push to your branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request with clear description
6. Address review feedback
7. Merge after approval

### Code Style
- **Frontend**: Follow existing TypeScript/React patterns
- **Backend**: Follow PEP 8 and FastAPI conventions
- **Both**: Use meaningful variable/function names
- **Both**: Add comments for non-obvious logic

---

## 📄 License

This project is licensed under the **MIT License**. 

**MIT License Summary:**
- ✅ **Commercial Use** — use for any commercial project
- ✅ **Modification** — modify and distribute freely
- ✅ **Private Use** — use privately without disclosure
- ✅ **Distribution** — distribute modified versions
- ⚠️ **Warranty** — provided "as-is" without warranty
- 📌 **Attribution** — must include license and copyright notice

See the [LICENSE](LICENSE) file for full details.

---

## 💬 Support & Community

### Get Help
- 📖 **[Documentation](https://github.com/masumon/starnet_business_os)** — detailed guides and references
- 🐛 **[Report Issues](https://github.com/masumon/starnet_business_os/issues)** — report bugs and problems
- 💡 **[Discussions](https://github.com/masumon/starnet_business_os/discussions)** — ask questions and discuss ideas
- ✨ **[Feature Requests](https://github.com/masumon/starnet_business_os/issues/new?labels=enhancement)** — suggest improvements

### Contributing
We welcome contributions from the community! Please:
- Check existing issues before opening a new one
- Follow the contribution guidelines above
- Provide clear descriptions in pull requests
- Test your changes before submitting

---

## 📞 Contact & Attribution

**Developer**: [Mumain Ahmed Sumon](https://mumain.aboenterprise.com)  
**Organization**: [ABO Enterprise](https://www.aboenterprise.com)  
**Version**: v2.0.0  
**License**: MIT  
**Status**: Production Ready ✅

---

<div align="center">

**Made with ❤️ for Internet Service Providers**

[⭐ Star this project on GitHub](https://github.com/masumon/starnet_business_os) if you find it useful!

© 2026 StarNet. All Rights Reserved.

</div>
