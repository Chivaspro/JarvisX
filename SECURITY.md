# 🔐 Security Policy

## JarvisX Security

Security is an important part of JarvisX. As an AI-powered desktop assistant with access to desktop interactions, plugins, files, and external services, JarvisX aims to provide a safer environment for users and developers.

We appreciate responsible security research and encourage users to report vulnerabilities that could affect the application or its users.

---

## 🛡️ Security Features

JarvisX incorporates security-related mechanisms designed to protect the application and its operating environment.

### API Key Protection
- API credentials should be stored securely.
- Sensitive credentials should never be committed to the repository.
- Secrets should not be exposed in application logs or error messages.
- Use operating-system secure storage where supported.

### Plugin Security
- Plugins should operate with only the permissions they require.
- Plugin installation should include permission review.
- Plugin execution should use available runtime restrictions.
- Suspicious or repeatedly failing plugins should be disabled.
- Users should only install plugins from trusted sources.

### Command & File Safety
- Validate potentially dangerous commands before execution.
- Restrict access to sensitive application resources.
- Apply safety checks to file operations.
- Require confirmation for sensitive actions where appropriate.

### External Links
- Validate external URLs before opening them.
- Avoid accessing suspicious or untrusted destinations.
- Never enter credentials on untrusted websites.

### Desktop Automation
- Review actions that affect the operating system.
- Avoid granting unnecessary system permissions.
- Confirm sensitive operations before execution.

---

## 🚨 Reporting a Vulnerability

If you discover a security vulnerability, please report it responsibly.

**Please do not publicly disclose security vulnerabilities before the maintainer has had an opportunity to investigate.**

You can report issues through:

- GitHub Security Advisories: https://github.com/Chivaspro/JarvisX/security/advisories
- GitHub Issues for non-sensitive bugs: https://github.com/Chivaspro/JarvisX/issues

For sensitive vulnerabilities, use GitHub's private vulnerability reporting feature if enabled for this repository.

### What to Include

When reporting a vulnerability, provide:

1. A clear description of the vulnerability.
2. Steps to reproduce the issue.
3. The affected application version or commit.
4. Potential security impact.
5. Proof of concept, screenshots, or logs when safe to share.
6. Suggested mitigation, if available.

Please avoid including passwords, API keys, personal information, or other secrets in reports.

---

## 🔍 Scope

Security reports concerning the following areas are welcome:

- Tauri application security.
- Rust backend vulnerabilities.
- Node.js sidecar vulnerabilities.
- Plugin execution and permission handling.
- Command execution and file access.
- API key and credential handling.
- Browser automation security.
- Desktop automation vulnerabilities.
- External service integrations.

---

## ⚠️ Responsible Disclosure

We ask security researchers to:

- Avoid accessing or modifying other people's data.
- Avoid disrupting services or application availability.
- Avoid exploiting vulnerabilities beyond what is necessary to demonstrate them.
- Keep vulnerability details private until coordinated disclosure.

We appreciate everyone who helps make JarvisX safer.

---

## 📌 Security Disclaimer

No software can guarantee complete security. JarvisX users should keep their application, dependencies, and operating systems updated and carefully review permissions granted to plugins and integrations.

**JarvisX — Built with security and user control in mind.**
