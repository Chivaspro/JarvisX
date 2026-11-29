# Security Policy

Jarvis prioritises user data security and privacy. This document outlines our security measures and protocols.

## Security Protocols
- **API Key Handling**: API keys are stored encrypted in the local OS keychain. They are never logged or exposed in plaintext.
- **Data Isolation**: Application data, cookies, and local files are isolated within secure partitions.
- **Code Execution**: Commands and scripts run in a restricted sandbox to prevent unauthorised system access.
- **Link Filtering**: All external URLs are validated against a safety list before access.
