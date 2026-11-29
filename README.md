# 🤖 JARVISX

### Your Personal AI Desktop Assistant — Built for Intelligence, Automation, and Extensibility

> A smarter way to interact with your computer. Powered by AI, native desktop capabilities, and an extensible plugin ecosystem.

**JarvisX** is an AI-powered desktop assistant designed to bring intelligent automation directly to your computer. Combining a modern Tauri 2 desktop application, Rust-powered system integration, and a Node.js AI agent, JarvisX aims to make your computer more interactive, capable, and intelligent.

From natural-language commands to desktop interaction, browser automation, voice capabilities, and custom plugins, JarvisX is designed to become more than just another AI chatbot.

It's your computer assistant — ready to help you get things done.

---

## ✨ Overview

Traditional AI assistants are mostly limited to conversations. JarvisX takes a different approach: connecting AI intelligence with your actual desktop environment.

Instead of simply telling you how to perform a task, JarvisX is designed to interact with your computer and help execute workflows.

Its architecture combines three major components:

| Component | Responsibility |
|---|---|
| Tauri 2 | Native desktop application and frontend integration |
| Rust | System-level operations and native capabilities |
| Node.js Sidecar | AI agent runtime, tools, plugins, and automation |

The plugin architecture makes JarvisX extensible. New abilities can be introduced without having to rebuild the entire application around every new feature.

The goal is simple:

**Make AI useful beyond the chat window.**

---

## 🚀 Capabilities

### Core Features

| Feature | Description |
|---|---|
| 🧠 AI Assistant | Intelligent assistant powered by an AI agent runtime |
| 💬 Natural Language | Interact with the assistant using natural-language instructions |
| 🎙️ Voice Interaction | Voice-related capabilities with platform-specific helpers |
| 🖥️ Desktop Automation | Interact with desktop applications and system interfaces |
| 🖱️ Mouse & Keyboard | Computer interaction and input automation |
| 👁️ Screen Awareness | Screen capture, visual inspection, and OCR capabilities |
| 🌐 Browser Automation | Browser-based interaction and automated workflows |
| 📂 File Operations | Work with files through supported assistant tools |
| 🧩 Plugin Architecture | Extend the assistant with custom functionality |
| ⚙️ Native Integration | Native system capabilities through Rust and Tauri |
| 🔐 Permission System | Control access to sensitive plugin and system operations |
| 🛡️ Safety Validation | Validate potentially sensitive actions before execution |

### 🧩 Extensible Plugin System

One of the main ideas behind JarvisX is extensibility.

Rather than keeping every capability inside the core application, JarvisX provides a plugin architecture that allows additional functionality to be introduced independently.

**Plugin capabilities include:**

- Install plugins from ZIP archives or folders.
- Create plugins using natural-language requests.
- Add custom tools and assistant capabilities.
- Create custom plugin pages and interface components.
- Configure plugin settings.
- Enable and disable installed plugins.
- Manage plugin permissions.
- Maintain plugin version history and rollback.
- Execute background tasks.
- Schedule plugin operations.

A plugin can introduce new functionality without requiring changes to the main application.

### 🎙️ Voice & Interaction

JarvisX includes platform-specific voice integration.

- Windows voice helper integration.
- Parakeet-based voice processing.
- Linux beta voice support.
- Native macOS voice helpers.
- Voice-related assistant controls.

The goal is to make interacting with JarvisX more natural than relying exclusively on keyboard input.

### 🖥️ Computer Interaction

JarvisX connects AI capabilities with desktop operations.

Supported integration areas include:

- Mouse and keyboard interaction.
- Window and application interaction.
- Screen capture.
- OCR and text extraction.
- UI Automation.
- Browser interaction.
- File and system operations.

These capabilities allow the assistant to work with the desktop environment rather than remaining limited to text responses.

### 🌐 Browser Automation

Browser interaction provides another way for JarvisX to perform useful tasks.

Its browser automation capabilities are designed to support:

- Browser-based workflows.
- Website navigation.
- Web interface interaction.
- Automated browser operations.
- AI-assisted web tasks.

### 🔐 Security & Safety

JarvisX is designed with safety controls around plugin execution and system interaction.

Security-related capabilities include:

- Permission-based plugin architecture.
- Sensitive-action confirmation.
- Plugin installation validation.
- Restricted Node.js execution permissions.
- Protected application files.
- Command and file-operation validation.
- URL safety checks.
- Plugin failure protection.
- Safe Mode.

The objective is to make extensibility useful without giving every plugin unrestricted access to the system.

---

## 🏗️ Architecture

JarvisX uses a hybrid desktop architecture.

```text
                  ┌──────────────────────┐
                  │       JarvisX        │
                  │   Desktop Assistant │
                  └──────────┬───────────┘
                             │
                  ┌──────────▼───────────┐
                  │       Tauri 2        │
                  │   Desktop Framework  │
                  └──────────┬───────────┘
                             │
              ┌──────────────┴──────────────┐
              │                             │
     ┌────────▼────────┐           ┌────────▼────────┐
     │   Rust Backend  │           │  Node.js Agent  │
     │                 │           │     Sidecar     │
     └────────┬────────┘           └────────┬────────┘
              │                             │
     ┌────────▼────────┐           ┌────────▼────────┐
     │ Native System   │           │ AI Tools &      │
     │ Integrations    │           │ Plugin Runtime  │
     └─────────────────┘           └────────┬────────┘
                                            │
                                  ┌─────────▼─────────┐
                                  │ External Services │
                                  │ & AI Integrations │
                                  └───────────────────┘
```

### Technology Stack

| Technology | Purpose |
|---|---|
| Tauri 2 | Desktop application framework |
| Rust | Native backend and system integration |
| Node.js | AI agent sidecar |
| JavaScript | Agent logic and plugin functionality |
| Swift | macOS native helpers |
| Parakeet | Voice processing integration |
| Playwright / Browser tooling | Browser automation |
| OCR | Text recognition |
| UI Automation | Desktop interaction |

---

## 📦 Installation & Setup

### Requirements

Before building JarvisX, install the following:

- Git
- Node.js 22 or newer
- npm
- Rust and Cargo
- Tauri 2 prerequisites
- Platform-specific native build dependencies

Official documentation:

- [Node.js](https://nodejs.org/)
- [Rust](https://www.rust-lang.org/tools/install)
- [Tauri Prerequisites](https://v2.tauri.app/start/prerequisites/)

### 1. Clone the Repository

```bash
git clone https://github.com/Chivaspro/JarvisX.git
```

Enter the project directory:

```bash
cd JarvisX
```

### 2. Install Sidecar Dependencies

```bash
cd showcase/tauri/sidecar
npm ci
```

### 3. Run Tests

```bash
npm test
```

### 4. Build for Development

Navigate to the Tauri directory:

```bash
cd ..
```

Run the development build:

```bash
./build.sh dev
```

### 5. Build for Production

```bash
./build.sh
```

The build script handles the application build process, including the Node.js sidecar and applicable platform-specific components.

---

## 🛠️ Development

### Node.js Sidecar

The sidecar contains the agent runtime and supporting functionality.

Navigate to the sidecar:

```bash
cd showcase/tauri/sidecar
```

Install dependencies:

```bash
npm ci
```

Run tests:

```bash
npm test
```

Build:

```bash
npm run build
```

### Tauri Application

Navigate to:

```bash
cd showcase/tauri
```

Development:

```bash
./build.sh dev
```

Production:

```bash
./build.sh
```

---

## 🧩 Plugin Development

JarvisX provides an extensible plugin architecture.

Plugins can introduce new assistant tools, background functionality, interface components, and integrations.

### Example Plugin Locations

```text
examples/
└── plugins/
    ├── system-monitor/
    └── github-limits/
```

### Plugin Documentation

For additional information, see:

- [Plugin Documentation](docs/PLUGINS.md)
- [Plugin SDK](docs/PLUGIN_SDK.md)
- [Plugin UI](docs/PLUGIN_UI.md)
- [Plugin Permissions](docs/PLUGIN_PERMISSIONS.md)

### Installing a Plugin

1. Launch JarvisX.
2. Navigate to **Abilities → Plugins**.
3. Select the plugin upload option.
4. Choose a ZIP archive or plugin folder.
5. Review the requested permissions.
6. Approve and install the plugin.

---

## 🔒 Security

JarvisX includes security mechanisms designed to protect the desktop environment and control plugin behavior.

Important security considerations:

- Review plugin permissions before installation.
- Install plugins from trusted sources.
- Keep safety validation enabled.
- Avoid exposing API keys and sensitive credentials.
- Review sensitive operations before approval.
- Use Safe Mode when troubleshooting plugin issues.

For vulnerability reporting and security information, see [SECURITY.md](SECURITY.md).

---

## 📁 Project Structure

```text
JarvisX/
│
├── docs/
│   ├── PLUGINS.md
│   ├── PLUGIN_SDK.md
│   ├── PLUGIN_UI.md
│   └── PLUGIN_PERMISSIONS.md
│
├── examples/
│   └── plugins/
│       ├── system-monitor/
│       └── github-limits/
│
├── showcase/
│   ├── jarvis/
│   ├── desktop.html
│   │
│   └── tauri/
│       ├── sidecar/
│       │   ├── plugins.mjs
│       │   ├── safety.mjs
│       │   ├── package.json
│       │   └── test/
│       │
│       ├── src-tauri/
│       │   ├── src/
│       │   ├── voice-win/
│       │   ├── hands-win/
│       │   └── build.rs
│       │
│       └── build.sh
│
├── slides/
│
├── AGENTS.md
├── LICENSE.md
├── PRIVACY.md
├── SECURITY.md
└── README.md
```

---

## 🛡️ Platform Support

| Platform | Status |
|---|---|
| Windows | Platform-specific integrations available |
| macOS | Native helper integrations available |
| Linux | Beta voice integration |

Some functionality depends on operating-system permissions, installed dependencies, and platform-specific capabilities.

---

## 🧪 Testing

Run the sidecar test suite:

```bash
cd showcase/tauri/sidecar
npm test
```

Testing areas include:

- Reply streaming.
- Storage.
- Pointing and interaction.
- Safety validation.
- Voice model downloads.

Refer to `AGENTS.md` for additional development and testing instructions.

---

## 🗺️ Project Direction

JarvisX is an evolving AI desktop assistant.

Its development focuses on:

- Improving AI agent capabilities.
- Expanding desktop automation.
- Improving voice interaction.
- Growing the plugin ecosystem.
- Enhancing platform integrations.
- Strengthening application security.
- Making AI-assisted workflows more accessible.

---

## 🤝 Contributing

Contributions are welcome!

If you want to improve JarvisX, add new functionality, fix bugs, or develop plugins, feel free to contribute.

1. Fork the repository.
2. Create a new branch.
3. Implement your changes.
4. Test your implementation.
5. Submit a pull request.

Please review `AGENTS.md` before contributing.

---

## 📜 License

Please review the repository's [LICENSE.md](LICENSE.md) for licensing terms and conditions.

---

## ⭐ Support JarvisX

If you like the project, consider giving it a star on GitHub!

- ⭐ [Star JarvisX](https://github.com/Chivaspro/JarvisX)
- 🐛 [Report an Issue](https://github.com/Chivaspro/JarvisX/issues)
- 💡 [Request a Feature](https://github.com/Chivaspro/JarvisX/issues)
- 📂 [Explore the Source Code](https://github.com/Chivaspro/JarvisX)

Every star, contribution, and suggestion helps the project grow.

---

<p align="center">

### 🤖 JARVISX

**Your Desktop. Your Assistant. Your Intelligence.**

*Built to make your computer work smarter.*

</p>
