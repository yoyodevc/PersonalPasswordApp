# Password App – AI Model Workflow and Development Instructions

## Project Goal

Build a secure, polished, portfolio-quality password management application.

The development workflow will use two AI models with clearly separated responsibilities:

- **GPT-6 Astra** – planning, architecture, security review, UI/UX design, and final project auditing.
- **GPT-5.6 Sol** – project implementation, coding, functionality, integration, testing, and UI implementation.

The general principle is:

**Astra controls major decisions. Sol handles implementation.**

---

# AI Development Workflow

## Phase 1 – Product Planning
### Model: GPT-6 Astra

Astra should first define the entire product before coding begins.

Create and maintain the following project documentation:

```text
PROJECT_SPEC.md
ARCHITECTURE.md
SECURITY.md
DATABASE.md
FEATURES.md
TASKS.md
```

Astra should determine:

- Project purpose
- Target users
- Core features
- MVP scope
- Future features
- Technical architecture
- Data flow
- Storage strategy
- Authentication strategy
- Security requirements
- Application modules
- Development phases

The goal of this phase is to prevent the implementation model from making major architectural decisions while coding.

---

# Phase 2 – Security Architecture
### Model: GPT-6 Astra

Security must be designed before implementing password storage.

The application must never rely on custom cryptography.

The security specification should define:

- Master-password handling
- Encryption architecture
- Key derivation strategy
- Key storage rules
- Vault locking
- Session handling
- Secure random generation
- Clipboard handling
- Sensitive-data storage
- Logging restrictions
- Backup and recovery strategy
- Input validation
- Error handling

## Security Principles

Never store:

- Plaintext passwords
- Plaintext master passwords
- Encryption keys alongside encrypted vault data
- Sensitive information inside logs

Use:

- Established authenticated encryption
- Established password-based key derivation
- Cryptographically secure random generation
- Automatic vault locking
- Clipboard clearing
- Strong input validation
- Secure session management

Do not create custom encryption algorithms.

---

# Phase 3 – Development Blueprint
### Model: GPT-6 Astra

Astra should create a detailed implementation roadmap that Sol can follow.

The roadmap should divide the project into manageable phases.

Example:

```text
Phase 1 – Project Setup
Phase 2 – Application Architecture
Phase 3 – Vault Data Model
Phase 4 – Authentication / Master Password
Phase 5 – Encryption and Storage Layer
Phase 6 – Password CRUD
Phase 7 – Password Generator
Phase 8 – Search and Filtering
Phase 9 – Categories and Favorites
Phase 10 – Security Features
Phase 11 – Settings
Phase 12 – Testing
Phase 13 – UI Implementation
Phase 14 – Final Review
```

Astra should clearly define the responsibilities and expected output of each phase.

---

# Phase 4 – Project Structure and Core Development
### Model: GPT-5.6 Sol

Sol becomes the primary development model.

Sol should implement the application according to:

```text
PROJECT_SPEC.md
ARCHITECTURE.md
SECURITY.md
DATABASE.md
FEATURES.md
TASKS.md
```

Sol must not silently change architectural or security decisions.

A possible project structure may resemble:

```text
src/
├── components/
├── features/
│   ├── auth/
│   ├── vault/
│   ├── generator/
│   ├── categories/
│   ├── security/
│   └── settings/
├── hooks/
├── lib/
│   ├── crypto/
│   ├── storage/
│   └── validation/
├── services/
├── types/
├── utils/
└── tests/
```

The exact structure may change depending on the selected technology stack.

Sol should prioritize:

- Maintainable architecture
- Reusable components
- Clear naming
- Type safety where applicable
- Separation of concerns
- Secure coding
- Error handling
- Testability
- Minimal duplication

---

# Phase 5 – Core Application Features
### Model: GPT-5.6 Sol

Implement the core application functionality before focusing heavily on visual design.

Possible features include:

## Vault

- Create password entry
- View password entry
- Edit password entry
- Delete password entry
- Copy username
- Copy password
- Search passwords
- Filter passwords
- Sort passwords

## Password Entry Information

Possible fields:

- Website / Service
- Username / Email
- Password
- URL
- Category
- Notes
- Favorite
- Created date
- Updated date

## Password Generator

Support options such as:

- Password length
- Uppercase letters
- Lowercase letters
- Numbers
- Symbols
- Exclude ambiguous characters

Generation must use a cryptographically secure random source.

## Organization

Support:

- Categories
- Favorites
- Search
- Filtering
- Sorting

## Security

Potential features:

- Automatic vault locking
- Inactivity timeout
- Password strength indicator
- Clipboard auto-clear
- Sensitive-field masking
- Lock-on-application-close
- Session timeout

---

# Phase 6 – Testing and Validation
### Model: GPT-5.6 Sol

Before UI redesign, test the application functionality.

Testing should cover:

- Authentication
- Encryption/decryption
- Vault locking
- Password creation
- Password editing
- Password deletion
- Password generator
- Search
- Filters
- Categories
- Favorites
- Validation
- Error handling
- Invalid inputs
- Empty states
- Corrupted data where applicable

Tests should focus heavily on security-related functionality.

---

# Phase 7 – Architecture and Security Review
### Model: GPT-6 Astra

After the core application is working, Astra should review the actual implementation.

Compare the implementation against:

```text
PROJECT_SPEC.md
ARCHITECTURE.md
SECURITY.md
```

Review areas such as:

- Encryption implementation
- Key management
- Master-password handling
- Sensitive data persistence
- Browser or application storage
- Clipboard handling
- Logging
- Random-number generation
- Vault-locking behavior
- Session handling
- Input validation
- Authentication bypass possibilities
- Error-message leakage
- Dependency security
- Architectural inconsistencies
- Dead code
- Missing tests

Astra should provide actionable findings rather than rewriting the entire application automatically.

---

# Phase 8 – UI/UX Design
### Model: GPT-6 Astra

Once the application's architecture and core functionality are stable, Astra should design the complete UI system.

Create:

```text
UI_SPEC.md
```

The application should have a consistent design language instead of styling each screen independently.

The UI specification should define:

- Typography
- Color system
- Spacing
- Layout
- Border radius
- Shadows
- Components
- Navigation
- Responsive behavior
- Animations
- Hover states
- Focus states
- Loading states
- Empty states
- Error states
- Confirmation dialogs
- Accessibility considerations

Possible design direction:

```text
Minimal
Modern
Privacy-focused
Professional
Premium
Dark-first
Clean
Productivity-oriented
```

---

# Main Application Screens

Astra should design the major screens together to maintain visual consistency.

Suggested screens:

```text
01 – Login / Unlock Vault
02 – Main Vault
03 – Password Details
04 – Add Password
05 – Edit Password
06 – Password Generator
07 – Security Dashboard
08 – Categories
09 – Favorites
10 – Settings
11 – Lock Screen
12 – Empty States
13 – Confirmation Dialogs
14 – Error States
```

---

# Phase 9 – UI Implementation
### Model: GPT-5.6 Sol

Astra designs the interface.

Sol implements it.

Sol should translate `UI_SPEC.md` into actual components while preserving the existing architecture and functionality.

Do not rewrite working security or application logic merely to accommodate visual changes unless necessary.

UI implementation should prioritize:

- Reusable components
- Responsive layouts
- Accessibility
- Keyboard navigation
- Consistent spacing
- Consistent typography
- Clear visual hierarchy
- Smooth interactions
- Minimal unnecessary animation

---

# Phase 10 – Final Project Audit
### Model: GPT-6 Astra

After the application is complete, Astra performs a final end-to-end review.

Review the repository against:

```text
PROJECT_SPEC.md
ARCHITECTURE.md
SECURITY.md
DATABASE.md
FEATURES.md
UI_SPEC.md
TASKS.md
```

The final audit should identify:

- Missing requirements
- Security issues
- Architecture problems
- Inconsistent UI
- UX problems
- Accessibility problems
- Missing validation
- Missing error handling
- Dead code
- Duplicate logic
- Unnecessary complexity
- Missing tests
- Poor naming
- Technical debt
- Performance problems
- Incomplete features

The final output should be a prioritized list of changes that Sol can implement.

---

# Rule for Architectural Changes

Sol must not silently modify major architecture or security decisions.

If Sol believes a change is necessary, document it first using:

```text
PROPOSED CHANGE

Title:

Reason:

Current Approach:

Problem With Current Approach:

Proposed Approach:

Security Impact:

Architecture Impact:

Files Affected:

Advantages:

Possible Risks:
```

Astra can then review the proposed change.

---

# Model Responsibilities

## GPT-6 Astra

Primary roles:

```text
Product Manager
Software Architect
Security Architect
Security Reviewer
UI/UX Designer
Codebase Reviewer
Final Auditor
```

Astra should focus on decisions, specifications, design direction, architecture, and reviews.

---

## GPT-5.6 Sol

Primary roles:

```text
Lead Developer
Implementation Engineer
Frontend Developer
Backend Developer
Integration Engineer
Testing Engineer
Refactoring Engineer
```

Sol should focus on turning specifications into working, maintainable code.

---

# Main Development Principle

Use the following workflow:

```text
GPT-6 ASTRA
     │
     ├── Product Planning
     ├── Requirements
     ├── Security Architecture
     ├── System Architecture
     └── Development Roadmap
              │
              ▼
GPT-5.6 SOL
     │
     ├── Project Structure
     ├── Core Development
     ├── Application Logic
     ├── Security Implementation
     ├── Testing
     └── Integration
              │
              ▼
GPT-6 ASTRA
     │
     ├── Architecture Review
     └── Security Review
              │
              ▼
GPT-6 ASTRA
     │
     ├── UI/UX Design
     └── Design System
              │
              ▼
GPT-5.6 SOL
     │
     ├── UI Implementation
     ├── Component Development
     └── Final Integration
              │
              ▼
GPT-6 ASTRA
     │
     └── Final Project Audit
```

Simplified workflow:

```text
ASTRA
Planning + Architecture + Security
        ↓
SOL
Structure + Features + Implementation
        ↓
ASTRA
Security + Architecture Review
        ↓
ASTRA
UI/UX Design
        ↓
SOL
UI Implementation
        ↓
ASTRA
Final Audit
        ↓
SOL
Final Fixes
```

---

# Project Development Rule

**Astra controls major decisions.**

**Sol controls implementation.**

Major architectural, security, or product changes should be documented before implementation.

Security must be considered from the beginning and must never be treated as something that will simply be added after development.

The UI may evolve later.

The security architecture should not.
