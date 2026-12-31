<div align="center">

<a id="top"></a>

<img src="assets/icon/png/quadclicker-128.png" alt="QuadClicker icon" width="96" height="96">

# ⚡ QuadClicker

**A fast, native, open-source auto-clicker for Windows, macOS, and Linux.**

[![Windows Build](https://github.com/Quadstronaut/QuadClicker/actions/workflows/build-windows.yml/badge.svg)](https://github.com/Quadstronaut/QuadClicker/actions/workflows/build-windows.yml)
[![macOS Build](https://github.com/Quadstronaut/QuadClicker/actions/workflows/build-macos.yml/badge.svg)](https://github.com/Quadstronaut/QuadClicker/actions/workflows/build-macos.yml)
[![Linux Build](https://github.com/Quadstronaut/QuadClicker/actions/workflows/build-linux.yml/badge.svg)](https://github.com/Quadstronaut/QuadClicker/actions/workflows/build-linux.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

[![Last Commit](https://img.shields.io/github/last-commit/Quadstronaut/QuadClicker?logo=git&logoColor=white)](https://github.com/Quadstronaut/QuadClicker/commits/master)
[![Repo Size](https://img.shields.io/github/repo-size/Quadstronaut/QuadClicker?logo=github)](https://github.com/Quadstronaut/QuadClicker)
[![Top Language](https://img.shields.io/github/languages/top/Quadstronaut/QuadClicker)](https://github.com/Quadstronaut/QuadClicker)
[![GitHub License](https://img.shields.io/github/license/Quadstronaut/QuadClicker)](LICENSE)

[![C#](https://img.shields.io/badge/C%23-.NET%2010-512BD4?logo=dotnet&logoColor=white)](https://dotnet.microsoft.com/)
[![Swift](https://img.shields.io/badge/Swift-SwiftUI-F05138?logo=swift&logoColor=white)](https://developer.apple.com/swift/)
[![C++](https://img.shields.io/badge/C++-Qt6-00979D?logo=qt&logoColor=white)](https://www.qt.io/)

---

[![Overview](https://img.shields.io/badge/Overview-0A1410?style=for-the-badge&logo=readme&logoColor=E8B547)](#overview)
[![Features](https://img.shields.io/badge/Features-0A1410?style=for-the-badge&logo=sparkles&logoColor=E8B547)](#features)
[![Building](https://img.shields.io/badge/Building-0A1410?style=for-the-badge&logo=hammer&logoColor=E8B547)](#building)
[![CLI](https://img.shields.io/badge/CLI_Reference-0A1410?style=for-the-badge&logo=terminal&logoColor=E8B547)](#cli-reference)
[![Install](https://img.shields.io/badge/Install-0A1410?style=for-the-badge&logo=download&logoColor=E8B547)](#releases--downloads)
[![Design](https://img.shields.io/badge/Design_System-0A1410?style=for-the-badge&logo=palette&logoColor=E8B547)](#design-system)

</div>

---

> [!IMPORTANT]
> **Full documentation:** [github.com/Quadstronaut/QuadClicker/wiki](https://github.com/Quadstronaut/QuadClicker/wiki) — Installation, CLI Reference, hotkey notes, troubleshooting, and building from source. This README is the quickstart and status overview; the wiki is the canonical deep reference.

---

<a id="overview"></a>

## 🗺️ Overview

QuadClicker is a fast, native, open-source auto-clicker: fully configurable, scriptable via CLI, and built as a monorepo with three separate **native** applications — no cross-platform frameworks, ever.

| Platform | Language | Framework | Min OS |
|:---|:---|:---|:---|
| 🪟 Windows 10/11 | C# / .NET 10 | WPF | Windows 10 22H2 |
| 🍎 macOS | Swift | SwiftUI | macOS 13 Ventura |
| 🐧 Linux | C++ | Qt6 | Ubuntu 22.04 / Fedora 38 |

---

<a id="features"></a>

## ✨ Features

| Feature | Description |
|:---|:---|
| **Click Rate** | Pick **Delay** (`ms` / `sec` / `min`) or **Frequency** (per sec / per min / per hour) via radio. CLI accepts free-form: `100ms`, `5s`, `2min`, `10/s`, `10cps`, `600/min`, `600cpm`, `60/h`, `60cph`, or a bare integer (ms). Bounds: 1 ms ≤ delay ≤ 360 min. |
| **Mouse Button** | Left, Right, or Middle |
| **Click Type** | Single or Double (the two clicks are sent ≤ 50 ms apart, well inside the OS double-click window; the pair counts as one click toward the rate and stop limits) |
| **Location Modes** | Current cursor position · Fixed XY coordinate · Visual overlay picker (Linux Wayland: current cursor position only) |
| **Stop Conditions** | After N clicks · After N seconds · Manual stop |
| **Idle Detection** | Wait for N seconds of system idle before starting |
| **Hotkeys** | Independently configurable start and stop hotkeys (global, works when minimized) |
| **System Tray** | Windows and Linux hide to the tray on minimize; on macOS the window goes to the Dock and the app also has a menu bar item. The close button quits on Windows; on Linux it hides the window and you quit from the tray menu; on macOS the app keeps running in the menu bar |
| **Always on Top** | Optional float above all windows |
| **Settings Persistence** | Settings saved and restored between launches |
| **CLI Mode** | Same binary, full headless execution |
| **Dark Theme** | The "Taneth" palette (deep-green hull, warm gold HUD accent) on all three platforms |

---

<a id="structure"></a>

## 📁 Repository Structure

```
QuadClicker/
├── windows/            ← WPF / C# / .NET 10
├── macos/              ← SwiftUI / Swift
├── linux/              ← Qt6 / C++
├── .github/workflows/  ← CI/CD per platform + release
├── Chocolatey/         ← Chocolatey package manifest (pinned at v0.1.1, waits for signing)
├── bucket/             ← Scoop bucket manifest (this repo is its own bucket)
├── packaging/          ← .deb, .rpm, AppImage, apt/dnf repo, AUR recipes
├── scripts/            ← version check/bump, manifest updater
├── VERSION             ← the one source of truth for the version
├── CODE_SIGNING.md     ← Signing and notarization guide
├── LICENSE
└── README.md
```

```mermaid
graph TD
    subgraph Monorepo["QuadClicker Monorepo"]
        W["🪟 windows/<br/>C# · .NET 10 · WPF"]
        M["🍎 macos/<br/>Swift · SwiftUI"]
        L["🐧 linux/<br/>C++ · Qt6"]
    end

    subgraph CI[".github/workflows/"]
        BW["build-windows.yml"]
        BM["build-macos.yml"]
        BL["build-linux.yml"]
        R["release.yml"]
    end

    subgraph Dist["Distribution"]
        EXE["QuadClicker.exe<br/>(self-contained)"]
        PKG["Scoop · .deb · .rpm · AppImage<br/>AUR (winget · Chocolatey · Homebrew<br/>wait for signing)"]
    end

    W --> BW --> EXE
    M --> BM
    L --> BL
    W & M & L -->|"tag vX.Y.Z"| R --> EXE
    EXE --> PKG
```

---

<a id="building"></a>

## 🔨 Building

<details>
<summary>🪟 <strong>Windows</strong> — C# / .NET 10 / WPF</summary>

**Requirements:** .NET 10 SDK, Windows 10 22H2+

```bash
# Build
dotnet build windows/QuadClicker.csproj -c Release

# Run tests
dotnet test windows/Tests/QuadClicker.Tests.csproj

# Publish self-contained single-file (matches release.yml)
dotnet publish windows/QuadClicker.csproj -c Release -r win-x64 --self-contained true \
  -p:PublishSingleFile=true \
  -p:IncludeNativeLibrariesForSelfExtract=true \
  -p:EnableCompressionInSingleFile=true \
  -o artifacts/windows
```

</details>

<details>
<summary>🍎 <strong>macOS</strong> — Swift / SwiftUI</summary>

**Requirements:** Xcode 15+, macOS 13+. An Apple Developer account is needed only for signing and notarization.

```bash
# Open in Xcode
open macos/QuadClicker.xcodeproj

# Build from command line
xcodebuild -project macos/QuadClicker.xcodeproj \
           -scheme QuadClicker \
           -configuration Release \
           -derivedDataPath artifacts/macos

# Run tests
xcodebuild test -project macos/QuadClicker.xcodeproj \
                -scheme QuadClicker \
                -destination 'platform=macOS'
```

> [!WARNING]
> `CGEventPost` and global hotkeys require **Accessibility permission**. The app prompts at every launch until the permission is granted. Code signing and notarization are required for distribution — see `CODE_SIGNING.md`.

</details>

<details>
<summary>🐧 <strong>Linux</strong> — C++ / Qt6 / CMake</summary>

**Requirements:** Qt 6.2+, CMake 3.20+, GCC 11+ or Clang 13+, libXtst, libXss, libX11

> [!NOTE]
> **Verified:** Ubuntu 24.04 LTS (Qt 6.4.2, GCC 13.3) — including under WSL2 with WSLg.

```bash
# Install dependencies (Ubuntu/Debian)
sudo apt install build-essential cmake ninja-build pkg-config \
                 qt6-base-dev qt6-base-dev-tools qt6-tools-dev \
                 libqt6svg6-dev libxtst-dev libxss-dev

# Configure and build
cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release linux/
cmake --build build

# Run tests
ctest --test-dir build --output-on-failure

# Install
sudo cmake --install build
```

</details>

---

<a id="cli-reference"></a>

## 💻 CLI Reference

When any argument other than `--minimized`, `--no-update-check`, or `--post-update` is passed, the app runs headless with no GUI. See the [wiki CLI Reference](https://github.com/Quadstronaut/QuadClicker/wiki/CLI-Reference) for the full flag table and examples.

```
quadclicker [OPTIONS]
```

<details>
<summary>📋 <strong>Full flag table</strong></summary>

| Argument | Type | Default | Description |
|:---|:---|:---|:---|
| `--rate <value>` | string | **required** | Click rate. Formats: `100ms` · `5s` · `2min` · `10/s` · `600/min` · `60/h` (1 ms – 360 min) |
| `--button <left\|right\|middle>` | enum | `left` | Mouse button |
| `--type <single\|double>` | enum | `single` | Click type (case-insensitive; any other value is rejected with exit code 1) |
| `--location <x,y>` | int pair | cursor | Fixed screen coordinate |
| `--stop-after-clicks <n>` | int ≥ 0 | 0 (unlimited) | Stop after N clicks |
| `--stop-after-seconds <n>` | float ≥ 0 | 0 (unlimited) | Stop after N seconds (decimal point, not comma; NaN/Infinity rejected) |
| `--idle-wait <n>` | float ≥ 0 | 0 (disabled) | Wait for N seconds of idle before starting (decimal point, not comma) |
| `--no-gui` | flag | auto | Force headless mode |
| `--minimized` | flag | off | Launch GUI minimized to tray (GUI-compatible — does not trigger CLI mode) |
| `--no-update-check` | flag | off | Skip the launch-time update check; GUI-compatible (Windows only) |
| `--check-update` | flag | — | Check for update, print result, exit 0 (Windows only) |
| `--version` | flag | — | Print version and exit 0 |
| `--help` | flag | — | Print usage and exit 0 |

</details>

**Exit codes:** `0` success · `1` invalid argument · `2` runtime error · `130` <kbd>Ctrl</kbd>+<kbd>C</kbd>

**Examples:**

```bash
# Click at cursor, 10 times/second
quadclicker --rate 10/s

# Right-click at (500,300), stop after 100 clicks
quadclicker --rate 10/s --location 500,300 --button right --stop-after-clicks 100

# Double-click every 2 seconds for 30 seconds
quadclicker --rate 2000ms --type double --stop-after-seconds 30

# One click per minute, for an hour (using the new units)
quadclicker --rate 60/h --stop-after-seconds 3600

# One click every 5 minutes
quadclicker --rate 5min

# Click after 5 seconds of idle
quadclicker --rate 1000ms --idle-wait 5

# Launch GUI minimized to tray
quadclicker --minimized
```

---

<a id="design-system"></a>

## 🎨 Design System

All three apps use the **Taneth** palette: a deep-green hull background with a warm gold HUD accent.

<details>
<summary>🖌️ <strong>Full Taneth token table</strong></summary>

| Token | Value | Usage |
|:---|:---|:---|
| Accent | `#E8B547` | Start button, focus rings, active status (gold) |
| Accent Hover | `#F5C75A` | Hover on accent elements |
| Accent Pressed | `#B88A2A` | Pressed state |
| Accent Foreground | `#0A1410` | Dark text on accent fills |
| Danger | `#E04030` | Stop button, errors |
| Danger Hover | `#C8331E` | Hover on danger elements |
| Background | `#0A1410` | Window background |
| Surface | `#13211C` | Input backgrounds |
| Surface Elevated | `#1B2E27` | Raised surfaces (small buttons, hover items) |
| Border | `#2D5448` | Input borders |
| Text Primary | `#E8DCB0` | Main text |
| Text Secondary | `#7A9088` | Labels, helpers |
| Text Disabled | `#3D5048` | Disabled text |
| Status Waiting | `#5BA89A` | Idle wait indicator |

</details>

---

<a id="settings"></a>

## ⚙️ Settings

Settings are saved automatically on exit and loaded on launch, as JSON. The key names match across platforms, but some values are encoded differently, so do not copy a settings file from one operating system to another.

| Platform | Settings Path |
|:---|:---|
| 🪟 Windows | `%APPDATA%\QuadClicker\settings.json` |
| 🍎 macOS | `~/Library/Application Support/QuadClicker/settings.json` |
| 🐧 Linux | `~/.config/quadclicker/settings.json` |

---

<a id="phase-status"></a>

## 🚦 Phase Status

| Phase | Description | Status |
|:---:|:---|:---:|
| 0 | Monorepo restructure + CI/CD skeleton | ✅ Done |
| 1 | Windows WPF — released; version label bottom-right of the window, tray tooltip "QuadClicker - now with 4x the clicks" | ✅ Done |
| 2 | macOS SwiftUI — code-complete; **compiles and passes its unit tests in CI** (`build-macos.yml`, `macos-26` runner, unsigned). CI also drives real input events (clicks, double-click, SIGINT) on the runner; never used on a physical Mac | 🔨 Builds in CI, never run |
| 3 | Linux Qt6/C++ — **build verified** on Ubuntu 24.04 (Qt 6.4.2) under WSL2/WSLg: clean compile, all unit tests pass, CLI happy + parse-error paths exercised, GUI launches and renders. CI (`build-linux.yml`) runs the real build, the unit tests, and the click-engine tests against a virtual X server (Xvfb). `.deb`, `.rpm`, AppImage and tarball are on the releases page. | ✅ Released |

### ⚠️ Known Limitations

> [!WARNING]
> **Linux Wayland:** Global hotkeys are **not supported** under Wayland. `XGrabKey` (X11) is used; the `HotkeyManager` detects the Wayland platform at startup and disables itself entirely. Use the Start/Stop button or the system tray instead. A compositor-side D-Bus shortcut API is not implemented. Fixed-coordinate clicking is also unavailable on Wayland (the app cannot move the pointer).

> [!NOTE]
> The mode-based **Click Rate** redesign and the **Taneth** palette are now in all three platforms' source. Linux is verified end-to-end; the macOS source has them and builds in CI, and CI drives its input paths on a macOS runner, but it has never been used on a physical Mac.

---

<a id="releases--downloads"></a>

## 📦 Install

[![Latest release](https://img.shields.io/github/v/release/Quadstronaut/QuadClicker?logo=github&label=latest%20release)](https://github.com/Quadstronaut/QuadClicker/releases/latest)
[![Releases](https://img.shields.io/badge/Releases-Draft_then_publish-0A1410?logo=github&logoColor=E8B547)](https://github.com/Quadstronaut/QuadClicker/releases)
[![Scoop](https://img.shields.io/badge/Scoop-own_bucket-5391FE?logo=windows&logoColor=white)](#install-windows)
[![apt](https://img.shields.io/badge/.deb-Debian%20%7C%20Ubuntu-A81D33?logo=debian&logoColor=white)](#install-linux)
[![dnf](https://img.shields.io/badge/.rpm-Fedora-51A2DA?logo=fedora&logoColor=white)](#install-linux)
[![AppImage](https://img.shields.io/badge/AppImage-any_distro-2C3E50?logo=linux&logoColor=white)](#install-linux)
[![AUR](https://img.shields.io/badge/AUR-quadclicker--bin-1793D1?logo=archlinux&logoColor=white)](#install-linux)

Builds come from [GitHub Releases](https://github.com/Quadstronaut/QuadClicker/releases/latest). Releases from v0.2.2 on carry a `SHA256SUMS.txt`.

> [!WARNING]
> **Every binary is unsigned.** No code-signing certificate or Apple identity is in place yet.
> - **Windows:** SmartScreen may show "Windows protected your PC" (click **More info**, then **Run anyway**). On Windows 11, Smart App Control can block unsigned apps outright; if it does, QuadClicker cannot run until you turn that feature off. Antivirus tools sometimes flag auto-clickers because they use the same `SendInput` call as malware.
> - **macOS:** Gatekeeper blocks unsigned, un-notarized apps (see [macOS](#install-macos)).
> - **Linux:** no signing prompt, but check the checksum.

> [!NOTE]
> **State today.** The latest release is **v0.2.3** (2026-12-10), published with the Windows exe and zip, Linux `.deb` / `.rpm` / AppImage / tarball, an unsigned macOS zip, and `SHA256SUMS.txt`. The Scoop manifest points at it, and so does the AUR recipe in this repo. The apt and dnf repositories serve v0.2.3. **AUR is not published:** there is no `quadclicker-bin` package on aur.archlinux.org yet, only the recipe in this repo. Chocolatey stays at v0.1.1 and is not offered until signing.

### 🧭 At a glance

| Platform | Pick | Status |
|:---|:---|:---:|
| 🪟 Windows x64 | Scoop · portable zip · bare `QuadClicker.exe` | ✅ v0.2.3 (Scoop, zip, exe) |
| 🐧 Ubuntu 24.04+ (Debian 13 supported from v0.2.3) | `.deb` · apt repository | ✅ v0.2.3 |
| 🐧 Fedora | `.rpm` · dnf repository | ✅ v0.2.3 |
| 🐧 any distro | AppImage | ✅ v0.2.3 |
| 🐧 Arch | AUR `quadclicker-bin` | ❌ not published (recipe only) |
| 🍎 macOS (Apple Silicon) | unsigned `.zip` | ⚠️ v0.2.3, never run on a physical Mac |

<a id="install-windows"></a>

### 🪟 Windows

**Scoop** (this repo is its own bucket, no extra repo needed):

```powershell
scoop bucket add quadclicker https://github.com/Quadstronaut/QuadClicker
scoop install quadclicker/quadclicker
```

**Portable:** download `QuadClicker-<version>-win-x64.zip` (or the bare `QuadClicker.exe`), extract, run. Self-contained, no .NET install needed. Settings live in `%APPDATA%\QuadClicker\`.

Installs through Scoop turn the in-app updater off (Scoop updates it: `scoop update quadclicker`). Direct downloads keep the in-app updater.

<a id="install-linux"></a>

### 🐧 Linux

Packages are built on **Ubuntu 24.04** (Qt 6.4+). Older distros: build from source (see [Building](#building)).

<details open>
<summary><b>.deb (Debian, Ubuntu)</b></summary>

```bash
sudo apt install ./quadclicker_0.2.3_amd64.deb
```

</details>

<details>
<summary><b>.rpm (Fedora)</b></summary>

```bash
sudo dnf install ./quadclicker-0.2.3-1.x86_64.rpm
```

</details>

<details>
<summary><b>AppImage (any distro)</b></summary>

```bash
chmod +x QuadClicker-0.2.3-x86_64.AppImage
./QuadClicker-0.2.3-x86_64.AppImage
```

Needs no root, but cannot install the Wayland `uinput` setup below; run that part once by hand.

</details>

<details>
<summary><b>Arch (AUR)</b></summary>

> Not published on the AUR yet, so `yay -S quadclicker-bin` fails. Build from the recipe in this repo:

```bash
cd packaging/aur
makepkg -si
```

The recipe is [`packaging/aur/PKGBUILD`](packaging/aur/PKGBUILD).

</details>

<details>
<summary><b>apt / dnf repository (signed)</b></summary>

Live at <https://quadstronaut.github.io/QuadClicker/> since 2026-12-01; serves v0.2.3 since 2026-12-10. Signing key fingerprint: `CF73 61BB 4D33 9E31 10EA F606 1985 A90F 509E 0F2C`.

> [!NOTE]
> Tested from the live repository on 2026-12-01 (with v0.2.2, not rerun for v0.2.3): apt on Ubuntu 24.04, dnf on Fedora 45. The v0.2.2 `.deb` did **not** install on Debian 13 (it asked for Ubuntu's package name `libqt6dbus6t64`). The v0.2.3 `.deb` does: it installs on Debian 13.7 and `quadclicker --version` prints `QuadClicker 0.2.3` (tested 2026-12-10 from the release file; its Depends line uses alternatives such as `libqt6core6t64 | libqt6core6`). The apt repository install path on Debian 13 was **not** run end to end; only the `.deb` file install and the repository signature and hash check were (the `InRelease` signature verifies with the published keyring and the served `.deb` hash matches the signed index).

```bash
# Debian / Ubuntu
sudo install -d /etc/apt/keyrings
sudo curl -fsSL https://quadstronaut.github.io/QuadClicker/apt/quadclicker-archive-keyring.gpg \
  -o /etc/apt/keyrings/quadclicker.gpg
echo "deb [signed-by=/etc/apt/keyrings/quadclicker.gpg] https://quadstronaut.github.io/QuadClicker/apt stable main" \
  | sudo tee /etc/apt/sources.list.d/quadclicker.list
sudo apt update && sudo apt install quadclicker

# Fedora
sudo curl -fsSL https://quadstronaut.github.io/QuadClicker/rpm/quadclicker.repo \
  -o /etc/yum.repos.d/quadclicker.repo
sudo dnf install quadclicker
```

</details>

> [!IMPORTANT]
> **Wayland needs `/dev/uinput`.** The `.deb`, `.rpm` and AUR packages load the `uinput` module at boot and install a udev rule (`uaccess`: the logged-in user only, no `input` group). After the **first install, reboot** (or run `sudo modprobe uinput && sudo udevadm trigger`). For an AppImage, do the same by hand:
>
> ```bash
> echo uinput | sudo tee /etc/modules-load.d/quadclicker.conf
> echo 'KERNEL=="uinput", SUBSYSTEM=="misc", TAG+="uaccess", OPTIONS+="static_node=uinput"' \
>   | sudo tee /etc/udev/rules.d/70-quadclicker-uinput.rules
> sudo modprobe uinput && sudo udevadm control --reload && sudo udevadm trigger
> ```
>
> **Global hotkeys do not work on Wayland** (X11 only). Wayland clicking is limited to what `uinput` allows.

<a id="install-macos"></a>

### 🍎 macOS

> [!CAUTION]
> The macOS build is **unsigned, not notarized, and has never been run on a physical Mac** (CI only). Treat it as a preview.

1. Download `QuadClicker-<version>-macos-arm64.zip`, unzip, drag `QuadClicker.app` to `/Applications`.
2. First launch is blocked by Gatekeeper. Either right-click the app, **Open**, **Open** again, or run: `xattr -dr com.apple.quarantine /Applications/QuadClicker.app`
3. Grant **Accessibility** (and Input Monitoring if asked) in System Settings, Privacy and Security.

Homebrew and Intel Macs are not covered yet.

### 🔐 Verify a download

```bash
sha256sum -c --ignore-missing SHA256SUMS.txt        # Linux
shasum -a 256 -c --ignore-missing SHA256SUMS.txt    # macOS
```

```powershell
(Get-FileHash .\QuadClicker.exe -Algorithm SHA256).Hash.ToLower()   # Windows: compare with SHA256SUMS.txt
```

### 🚢 How a release is made

```mermaid
flowchart LR
    V["VERSION<br/>(one source)"] --> T["git tag vX.Y.Z"]
    T --> CHK["check-version.sh<br/>tag = VERSION"]
    CHK --> WIN["Windows<br/>exe + zip"]
    CHK --> LIN["Linux<br/>.deb + .tar.gz + AppImage"]
    CHK --> RPM["Fedora<br/>.rpm"]
    CHK --> MAC["macOS<br/>unsigned zip"]
    WIN & LIN & RPM & MAC --> SUMS["SHA256SUMS.txt"]
    SUMS --> DRAFT["DRAFT release<br/>(maintainer publishes)"]
    DRAFT -->|published| MAN["update-manifests.yml<br/>opens Scoop + AUR PR"]
```

Maintainer steps and what is deliberately out of scope: [`docs/PACKAGING.md`](docs/PACKAGING.md) and [`RELEASE_BAR.md`](RELEASE_BAR.md).

> [!TIP]
> Not yet offered: winget, Chocolatey, Homebrew, Microsoft Store, Flatpak, Snap. They need code signing or a larger public footprint first; see QCLK-9.

---

<a id="contributing"></a>

## 🤝 Contributing

1. Fork the repo
2. Create a feature branch (`git checkout -b feature/my-feature`)
3. Commit your changes
4. Push and open a Pull Request

> [!TIP]
> Please open an issue first for major changes.

---

<a id="license"></a>

## 📄 License

Copyright © 2026 Quadstronaut.
Licensed under the [MIT License](LICENSE).

---

<a id="author"></a>

## 👤 Author

**Quadstronaut** — [github.com/Quadstronaut/QuadClicker](https://github.com/Quadstronaut/QuadClicker)

---

<a id="acknowledgements"></a>

## 🙏 Acknowledgements

Inspired by [Autoclick by Mahdi Bchatnia](https://mahdi.jp/apps/autoclick) (2011–2021, GNU GPLv2)

---

<div align="center">

[![Back to Top](https://img.shields.io/badge/Back_to_Top-0A1410?style=for-the-badge&logo=arrow-up&logoColor=E8B547)](#top)

</div>
