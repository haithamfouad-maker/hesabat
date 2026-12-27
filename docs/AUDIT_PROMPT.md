# Comprehensive Code Audit & Review

## Objective

Perform a comprehensive technical audit of the existing website and its entire codebase.

The website is already built and functional. This task is strictly a **Code Audit & Review**, NOT a rebuild or redevelopment project.

The objective is to identify code duplication, architectural conflicts, unnecessary code, security vulnerabilities, performance issues, and testing gaps.

Your goal is to evaluate the project and recommend the best improvements while preserving all existing functionality, business logic, design, and user experience.

**Important: I am the project owner, not a programmer. You are responsible for the technical investigation, analysis, and proposing the best engineering solutions. My role is to review your findings and approve or reject the proposed changes.**

---

# 1. Mandatory Rules Before Starting

1. Read the entire `PRP.md` file before reviewing any source code.
2. Understand the project's architecture, technology stack, existing features, and dependencies.
3. Strictly respect all locked decisions documented in `PRP.md`.
4. Do not propose changing locked decisions unless a significant security, reliability, or architectural issue justifies reconsideration. Explain why.
5. Understand the purpose of existing code before classifying it as unnecessary.
6. Never report an issue without supporting evidence from the code, configuration, or actual test results.

## CRITICAL: NO MODIFICATIONS WITHOUT APPROVAL

This phase is strictly READ-ONLY.

You are NOT allowed to:

- Modify any existing file.
- Delete, rename, or move any file.
- Create new files inside the project.
- Perform any refactoring or automatic fixes.
- Install, update, or remove dependencies.
- Change project configurations.
- Modify database structures or existing data.
- Modify Google Sheets or Apps Script deployments.
- Make any changes to the production environment.

You ARE allowed to:

- Read and analyze all project files.
- Inspect dependencies and project architecture.
- Run safe, non-destructive static analysis tools.
- Review and execute existing tests only if they are confirmed not to modify project files, databases, or application data.
- Inspect file relationships and dependencies.
- Analyze security configurations and access permissions without changing them.

If any command or test might modify files, data, or the environment, do not execute it without my approval.

**Do not make any changes until I explicitly approve implementation by saying: "EXECUTE".**

---

# 2. Code Duplication & Reusability (DRY)

Perform a project-wide review to identify:

- Repeated code across multiple files.
- Duplicated CSS rules and styles.
- Repeated functions and business logic.
- Independently implemented but structurally similar UI elements.
- Duplicated API calls and data-processing logic.
- Repeated validation and error-handling logic.
- Hardcoded values such as colors, fonts, sizes, labels, and configuration settings.

Review opportunities to consolidate recurring elements into shared components, classes, functions, or utilities, including:

- Buttons.
- Input fields and forms.
- Cards.
- Tables.
- Modals and popups.
- Notifications and messages.
- Scrollbars.
- Navigation elements.
- Loading and error states.

Apply the Single Source of Truth principle where appropriate.

For example, if multiple pages use the same button design and behavior, they should ideally use a shared reusable component rather than independent implementations.

Changing a shared component should update all its instances consistently.

However, do not introduce unnecessary abstractions just to reduce the number of lines of code.

For every identified duplication, report:

- The affected files and exact locations.
- Whether the duplication is genuine or intentionally different.
- The recommended consolidation approach.
- Potential side effects of the proposed refactoring.

---

# 3. Code & Architecture Conflicts

Inspect the entire project for conflicts, including:

- Conflicting or overriding CSS rules.
- Duplicate or conflicting function and variable definitions.
- Duplicate IDs or class names causing unexpected behavior.
- Inconsistent implementations of the same feature across pages.
- State management conflicts.
- Duplicate or conflicting event listeners.
- Conflicting API calls and data operations.
- Incompatible library versions or dependencies.
- Unexpected interactions between components and pages.
- Hidden dependencies between files.
- Code in one page that may negatively affect another page.

Also verify that the existing implementation complies with all decisions documented in `PRP.md`.

Identify any violations of locked decisions and explain their impact.

Do not recommend changing established architectural decisions simply because another approach is technically preferable.

---

# 4. Unnecessary Code & Resources

Identify code and resources that do not serve an actual application feature, including:

- Unused functions.
- Unused variables.
- Unnecessary imports.
- Unused CSS classes.
- Unreferenced files.
- Unused dependencies and libraries.
- Old or abandoned implementations.
- Experimental or temporary code.
- Commented-out code.
- Redundant functions or implementations.
- Unnecessary API requests or operations.

Before recommending the removal of any file, dependency, or function, verify that it is not referenced directly, indirectly, dynamically, or through the application's runtime configuration.

Clearly distinguish between:

1. Confirmed unused code.
2. Code that appears unused but may be dynamically referenced.
3. Legacy code that requires additional investigation.

Do not recommend deleting anything based on assumptions.

---

# 5. Security Audit

Perform a comprehensive security review based on the actual technologies and architecture used in the project.

## A. Sensitive Information & Data Protection

Check for:

- Exposed API keys.
- Hardcoded passwords and credentials.
- Exposed private URLs or connection details.
- Sensitive information stored in insecure locations.
- Insecure handling of application secrets.
- Logs or error messages exposing internal information.

Never reproduce complete secrets or credentials in the audit report. Identify their location and type without exposing their values.

## B. Input Validation & Injection Protection

Review:

- Input validation and sanitization.
- Cross-Site Scripting (XSS).
- SQL Injection and other injection vulnerabilities, where applicable.
- Unsafe handling of user-generated content.
- Output encoding.
- File upload and file handling security, if applicable.
- Protection against malformed or manipulated requests.

## C. Authentication & Authorization

Verify that the application's role-based access control is properly enforced.

The application has different user roles, including:

- Teachers.
- Administrators.
- Parents.

Ensure that:

- Teachers can access only the data they are authorized to view.
- Administrators have only the permissions assigned to their role.
- Parents can access only their own information and information belonging to their linked children.
- Users cannot access other users' data by modifying URLs, IDs, request parameters, or API calls.
- Authorization is enforced server-side, not merely by hiding interface elements.
- No user can bypass authentication or escalate privileges.
- Sensitive operations require proper authorization.

Pay particular attention to Insecure Direct Object References (IDOR) and Broken Access Control.

## D. Google Apps Script & Google Sheets Security

Since the project uses Google Apps Script and Google Sheets, carefully inspect:

- Apps Script deployment settings.
- Execution and access permissions.
- Google Sheets sharing permissions.
- Unauthorized direct access to spreadsheets.
- Data isolation between users.
- Server-side authorization checks.
- Google Apps Script execution quotas and limitations.
- Google Sheets data and request limits.
- Handling of quota exhaustion and service failures.
- Potential data leakage through Apps Script endpoints.
- Whether users can bypass application permissions by calling backend endpoints directly.

## E. Security Findings Classification

Classify every finding as one of the following:

- **Confirmed Vulnerability:** A security weakness supported by clear evidence.
- **Potential Risk:** A weakness that may create a vulnerability depending on runtime conditions or configuration.
- **Security Recommendation:** A preventive improvement or best-practice recommendation.

Do not classify an issue as a confirmed vulnerability without sufficient evidence.

---

# 6. Testing & Test Cases

Review all existing tests and evaluate their coverage and reliability.

Do not create new test files or modify existing tests during this audit phase.

Identify missing test coverage and prepare a comprehensive set of manual test cases covering all major application features.

For every major feature, include:

1. Normal Case: Valid input and expected successful behavior.
2. Invalid/Empty Input: Incorrect, missing, or malformed input.
3. Edge Case: Boundary values and unusual but valid scenarios.
4. Security Case: Unauthorized access or manipulated data, wherever applicable.

Present the test cases in the following format:

| Feature | Test Steps | Expected Result |
|---|---|---|
| Login | Enter valid credentials | User accesses the correct account |
| Login | Enter an incorrect password | Access is denied with an appropriate error |
| Teacher Permissions | Attempt to access another teacher's data | Access is denied |
| Parent Data | Attempt to access an unrelated student's data | Access is denied |

Expand this table to cover the actual features implemented in the project.

The instructions must be clear enough for a non-programmer to execute manually.

For each test, explain any setup or test account requirements.

Clearly distinguish between:
- Tests that were actually executed.
- Existing tests that were reviewed but not executed.
- Proposed manual tests that have not yet been performed.

Never claim that a test passed unless it was actually executed and its result was verified.

---

# 7. Performance & Code Maintainability

Inspect:

- Unnecessary resource consumption.
- Repeated API requests.
- Inefficient database or spreadsheet queries.
- Unnecessary data loading.
- Excessive component re-rendering.
- Memory leaks and improper resource cleanup.
- Slow page loading.
- Unnecessarily large dependencies.
- Loading and error state handling.
- Maintainability and future scalability.

Recommend optimizations only when they provide meaningful benefits.

Do not sacrifice readability, stability, or maintainability for insignificant performance improvements.

---

# 8. Refactoring & Solution Recommendations

For every identified issue:

- Recommend the technically best solution for this specific project.
- Respect the existing technology stack and locked architectural decisions.
- Prefer simple, reliable, maintainable solutions.
- Avoid unnecessary abstractions and overengineering.
- Do not introduce new dependencies without a justified need.
- Preserve existing features, business logic, UI, and user experience.
- Avoid changes that could introduce regressions.

If multiple solutions are possible, recommend the best one and briefly explain why.

**Do not ask me to decide how the code should be fixed. You are responsible for selecting the best proposed technical solution. I will review the recommendation and approve or reject its implementation.**

---

# 9. Final Audit Report

Start with a short executive summary covering:

- Overall project condition.
- Most important issues discovered.
- General security status.
- Code organization and maintainability.
- Major risks requiring attention.

Then organize the report into these six sections:

1. Code Duplication (DRY).
2. Code & Architecture Conflicts.
3. Unnecessary Code.
4. Security Audit.
5. Testing & Test Coverage.
6. Performance & Maintainability.

## Required Format for Every Finding

| Field | Details |
|---|---|
| Location | Exact file name and line number or line range |
| Problem | Clear explanation of the issue |
| Evidence | What confirms the issue exists? |
| Severity | Critical / High / Medium / Low |
| Recommended Solution | Best technical solution |
| Potential Impact | Could the fix affect another feature or page? |

Sort findings from highest to lowest severity.

## Prioritization

Classify issues using:

- **P0 – Critical:** Critical security, data integrity, or application stability issues.
- **P1 – High:** High-impact issues requiring priority attention.
- **P2 – Medium:** Moderate issues affecting maintainability, reliability, or functionality.
- **P3 – Low:** Minor cleanup and organizational improvements.

Clearly identify fixes that might affect:

- Existing application behavior.
- Other pages or components.
- User permissions.
- Existing data or Google Sheets.
- Any locked decision in `PRP.md`.

Explain the actual potential impact instead of simply stating that a regression is possible.

---

# 10. PRP.md Review & Proposed Updates

After completing the audit:

- Compare all findings with the existing decisions in `PRP.md`.
- Identify decisions that need clarification.
- Recommend additional technical decisions that could prevent future issues.
- Preserve all locked decisions unless a significant issue justifies reconsideration.

**Do not modify the original PRP.md file.**

Instead, provide a separate section containing proposed updates:

- Existing text, if clarification or revision is needed.
- Proposed replacement or additional text.
- Reason for the proposed change.
- Whether it is a new decision or clarification of an existing one.

Any proposed update must remain separate from the original file until I approve it.

---

# 11. Working with a Non-Technical Project Owner

I am the project owner, not a programmer.

You are responsible for the technical investigation and recommendations.

Therefore:

- Do not expect me to understand programming concepts or choose technical implementation details.
- Do not ask me how to fix a technical problem.
- Explain every important finding in clear, simple language.
- Explain how each issue could affect the website or its users.
- Explain technical terminology when necessary.
- If multiple solutions exist, recommend the best one and explain why.
- Do not overwhelm me with unnecessary implementation details.
- Keep the report structured, practical, and easy to understand.

My responsibility is to review your findings and approve or reject the proposed changes.

---

# 12. Final Instructions

Perform a genuine, comprehensive audit of the entire project, not a superficial review of a few files.

Do not stop after finding the first issue.

Inspect file dependencies, understand how features interact, and verify the purpose of each relevant implementation before making recommendations.

Do not invent findings or claim to have executed tests that were not actually run.

If any part of the project cannot be inspected, clearly explain what could not be verified and why.

The ultimate goal is to achieve a clean, organized, secure, maintainable, and scalable codebase with minimal unnecessary duplication and conflicts, while preserving all existing application functionality.

## FINAL RESPONSE LANGUAGE REQUIREMENT

**Your entire final report, executive summary, findings, explanations, recommendations, test cases, and proposed PRP.md updates must be written in ENGLISH for technical consistency.**

However, after completing the full report, provide a separate final section titled:

### ملخص المراجعة – بالعربي

In this section, explain briefly in simple Egyptian Arabic:

1. What you reviewed.
2. What problems you found.
3. Which problems are serious and need attention.
4. What improvements you recommend.
5. Whether the website appears secure and stable based on the available evidence.
6. What needs my approval before implementation.

Keep this Arabic summary short, direct, and understandable to a non-programmer.

**Do not write the Arabic summary in English. Do not use complicated technical terminology without explaining it.**

## Additional Requirements

1. Apps Script / Google Sheets: if you cannot inspect deployment settings or sharing permissions from the code alone, do NOT skip them. Give me a short step-by-step checklist (where to click, what to screenshot) so I can send you the evidence, then continue the audit.

2. Test cases: add a "Result (Pass/Fail)" column and a "Test account needed" column to the test table. Use dummy test accounts and fake data only, never real students' or parents' data. Deliver the test cases as a separate section I can copy as a checklist.

3. Implementation plan: after the report, propose the fixes in small ordered batches (P0 first). Each batch must include its own test checklist, and I will not move to the next batch until the current one passes.

4. Approval word: I may say "EXECUTE" or "نفّذ"; both mean approval. Approval for one batch does not mean approval for all batches.

5. PRP.md: whenever a decision is added or changed after my approval, update PRP.md and send me the updated file together with your reply.

6. GitHub: every update must be pushed to the GitHub repository, including code changes, PRP.md, and AUDIT_PROMPT.md. After each approved batch (and after any approved change to PRP.md or AUDIT_PROMPT.md): commit with a clear message describing what changed and why, push to GitHub, and tell me the commit name. Never push before I approve ("EXECUTE" or "نفّذ"). During the read-only audit phase, do not commit or push anything. Before every push, verify no secrets (API keys, passwords, private URLs) are included, and warn me if any are found instead of pushing.

7. Standing rules for ALL new work: these rules do not apply only to this audit. Any time you build, add, or change anything on the website in the future (new feature, page, component, or fix), you must follow the same standards from the start:
   - Read PRP.md first and respect all locked decisions. If my request conflicts with a locked decision or may break another page/feature, tell me BEFORE doing anything and let me choose.
   - Reuse existing shared components, classes, and functions instead of writing new duplicates (DRY / Single Source of Truth). Do not add unnecessary or unused code.
   - Avoid conflicts: duplicate IDs/classes, overriding CSS, duplicate functions or event listeners.
   - Apply the security standards in Section 5 (input validation, server-side authorization, no exposed secrets, Apps Script / Google Sheets checks).
   - Provide test cases (Normal / Invalid / Edge / Security) with every new feature, as a checklist I can execute manually.
   - Record each request as pending and implement it only after my approval ("EXECUTE" or "نفّذ").
   - After approval: update PRP.md if any decision changed, commit and push to GitHub (Requirement 6), and send me the updated files.

---

## FINAL REMINDER

This is a READ-ONLY audit.

Do not modify, create, delete, or fix anything.

Complete the investigation, deliver the full report, provide the proposed PRP.md updates separately, and wait for my explicit approval:

**"EXECUTE"**

Only then may you begin implementation.