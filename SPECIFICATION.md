# QuadClicker - SPECIFICATION

- Repo: QuadClicker
- GitHub remote: https://github.com/Quadstronaut/QuadClicker.git
- Commit described: 4b7479c (origin/master)
- Date: 2026-12-09 (first written 2026-12-01 from 0b89dfb, re-checked against the code at 4b7479c)
- Describes the code as it is, not as planned.

Evidence depth: Windows app, CLI, updater, release workflow, packaging docs and scripts were read in full. Linux and macOS sources were read in part (entry points, CLI parser, injector factory, hotkey manager, close handling, parser bounds). Linux/macOS behaviour not read is marked UNVERIFIED.

## 1. Summary

QuadClicker is a native auto-clicker. Three separate apps share one repo: Windows (C# / .NET 10 / WPF), macOS (Swift / SwiftUI), Linux (C++ / Qt6). Each app has a GUI and a headless CLI in the same binary. Settings persist as JSON.

For: the operator (personal tool, not a Starhold product) and anyone installing the open-source (MIT) release.

Status: public GitHub repo. Latest published release v0.2.3 (per README; the published state is not checkable from the repo). Windows exe/zip, Linux .deb/.rpm/AppImage/tarball and an unsigned macOS zip are released. Signed apt/dnf repo is live on GitHub Pages (gh-pages branch) and serves v0.2.3 (per README and docs/PACKAGING.md). AUR is not published. All binaries are unsigned. macOS has never run on a physical Mac (CI only).

Version: 0.2.3 (`VERSION`).

## 2. Scope and non-goals

In scope: click injection (left/right/middle, single/double), rate parsing, fixed/cursor/picked location, stop conditions, idle wait, hotkeys, tray, settings persistence, CLI, Windows self-update, tag-driven release and package manifests.

Non-goals (RELEASE_BAR.md, README): code signing, notarization, winget, Chocolatey, Microsoft Store, Homebrew, Flatpak, Snap, COPR, OBS, a Windows installer, cross-platform UI frameworks. No storefront, pricing or accounts.

## 3. Users and use cases

- Desktop user: set a rate, button and location, press a hotkey, clicks repeat until stopped.
- Scripter: run `quadclicker --rate ...` headless with stop limits and exit codes.
- Windows installer user: Scoop or direct download, with or without the in-app updater.
- Linux user: .deb, .rpm, AppImage, apt/dnf repo, or build from source.
- Maintainer: tag a version, review a draft release, publish, merge manifest PR, publish repos by hand.

## 4. Architecture

Three independent native codebases with the same layout: Core (engine, rate parser, idle detector, injector, hotkeys, location picker, tray), Models (settings, session, enums), Cli, and a main window. No shared code across platforms; shared contract is behaviour and the settings JSON shape.

```mermaid
flowchart LR
  A[Program.Main / main.cpp] -->|only GUI-compatible flags| G[GUI MainWindow]
  A -->|any other arg| C[CliEntryPoint]
  G --> E[ClickEngine]
  C --> E
  E --> I[InputInjector: SendInput / X11 / uinput]
  E --> D[IdleDetector]
  G --> H[HotkeyManager]
  G --> S[(settings.json)]
  G --> U[UpdateChecker + Updater, Windows only]
  U -->|GitHub releases API| R[(GitHub Release)]
```

Click loop (Windows `ClickEngine.Loop`): optional idle wait once, then loop on a fixed time grid (monotonic Stopwatch), checking stop limits before and after each click. Engine runs on a background thread; events fire on that thread.

## 5. Repository map

| Path | Purpose |
|:--|:--|
| `windows/` | WPF app: `Program.cs`, `App.xaml.cs`, `MainWindow.xaml(.cs)`, `Core/`, `Models/`, `Cli/`, `PInvoke/`, `Assets/quadclicker.ico`, `QuadClicker.csproj` |
| `windows/Tests/` | xUnit 2.9.3 test project (9 test files) |
| `macos/` | SwiftUI app, Xcode project (asset catalog with app icon), `QuadClickerTests/`, `ci/` input probe, SIGINT script and `check-icon.sh` |
| `linux/` | Qt6/CMake app, `src/`, `tests/`, `assets/` (desktop file, AppStream, icon) |
| `packaging/linux/` | `build.sh` (.deb + tarball), `build-appimage.sh`, `quadclicker.spec` (rpm), udev rule, module-load conf |
| `packaging/repo/` | `build-apt-repo.sh`, `build-rpm-repo.sh` (signed repo trees) |
| `packaging/aur/PKGBUILD` | Arch recipe (not published) |
| `bucket/quadclicker.json` | Scoop manifest (repo is its own bucket) |
| `Chocolatey/` | nuspec + install script, pinned v0.1.1, not offered |
| `scripts/` | `check-version.sh`, `set-version.sh`, `update-manifests.sh`, `generate-icons.mjs` (regenerates every icon from `assets/icon/*.svg`; needs Playwright and Pillow, not run in CI) |
| `assets/icon/` | icon source SVGs, PNG sizes and `.ico` |
| `.github/release-notes.md` | body text of the draft release (unsigned warning) |
| `.github/workflows/` | `build-windows|linux|macos.yml`, `release.yml`, `update-manifests.yml` |
| `docs/PACKAGING.md`, `RELEASE_BAR.md`, `CODE_SIGNING.md` | maintainer docs |
| `VERSION` | single version source |
| `renovate.json` | dependency update config: only `config:recommended`, no custom rules |

## 6. Functional requirements

### Click rate (FR-RATE)
- FR-RATE-01: Rate text is trimmed and lower-cased; empty input is rejected with "Click rate is required." `windows/Core/ClickRateParser.cs:20` [implemented]
- FR-RATE-02: Delay formats accepted: bare number (ms), `ms`, `s/sec/secs/second/seconds`, `m/min/mins/minute/minutes`. `ClickRateParser.cs:33-64,100` [implemented]
- FR-RATE-03: Frequency formats accepted: `/s`, `cps`, "times per second"; `/min`, `cpm`, "times per minute"; `/h`, `cph`, "times per hour". `ClickRateParser.cs:67-97` [implemented]
- FR-RATE-04: Resulting delay must be 1 ms to 360 min inclusive; outside is rejected with a message. `ClickRateParser.cs:109-130` [implemented]
- FR-RATE-05: Numbers parse with invariant culture, no thousands separators; "1,5" is rejected, not read as 15. NaN/Infinity rejected. `ClickRateParser.cs:132-135` [implemented]
- FR-RATE-06: Linux and macOS have their own `ClickRateParser` with the same documented formats. `linux/src/core/ClickRateParser.cpp`, `macos/.../ClickRateParser.swift` [implemented] Linux checked: same suffix lists and 1 ms to 360 min bounds, but it keeps sub-millisecond precision (microseconds) and parses with Qt `toDouble`; macOS not read line by line. UNVERIFIED full parity.

### Click engine (FR-ENG)
- FR-ENG-01: Clicks are scheduled on a fixed grid: next deadline = previous + period; if more than one period behind, the grid restarts from now (no catch-up burst). `windows/Core/ClickTiming.cs:32` [implemented]
- FR-ENG-02: First click fires immediately after start (or after idle wait). `ClickEngine.cs:47` [implemented]
- FR-ENG-03: Stop after N clicks (N>0) or after S seconds (S>0); 0 means unlimited; either condition stops. Checked before and after each click so the last click ends the run without an extra wait. `ClickTiming.cs:21`, `ClickEngine.cs:52,64` [implemented]
- FR-ENG-04: Waits are capped at the stop-after-seconds limit and rounded up to whole ms. `ClickTiming.cs:43` [implemented]
- FR-ENG-05: Idle wait: if >0, engine reports WaitingForIdle and polls every 100 ms until system idle time reaches the threshold, once, before clicking. Cancel during wait ends with Stopped. `ClickEngine.cs:28-40` [implemented]
- FR-ENG-06: Fixed location moves the cursor with `SetCursorPos` before every click; otherwise clicks at the current position. `ClickEngine.cs:56` [implemented]
- FR-ENG-07: Engine reports status Stopped / WaitingForIdle / Clicking and a running click count; a double click counts as one click. `ClickEngine.cs:7,61` [implemented]
- FR-ENG-08: Windows clicks use `SendInput` (down+up). `SendInput` returning 0 throws an error citing UIPI. `windows/Core/InputInjector.cs:39` [implemented]
- FR-ENG-09: Double click sends two clicks separated by min(max(systemDoubleClickTime/4,1),50) ms; second click skipped if cancelled. `ClickTiming.cs:17`, `InputInjector.cs:14` [implemented]
- FR-ENG-10: Mouse buttons supported: left, right, middle. `InputInjector.cs:26` [implemented]

### CLI (FR-CLI)
- FR-CLI-01: On Windows and Linux, any argument other than `--minimized` (Windows also `--no-update-check`, `--post-update [version]`) selects headless CLI mode. `windows/Program.cs:27-44`, `linux/src/main.cpp:68-81` [implemented]
- FR-CLI-02: `--rate <value>` is required in CLI mode; missing gives exit 1. `windows/Cli/CliEntryPoint.cs:205` [implemented]
- FR-CLI-03: `--button left|right|middle` (default left), `--type single|double` (default single), case-insensitive; other values exit 1. `CliEntryPoint.cs:133-154` [implemented]
- FR-CLI-04: `--location X,Y` takes two integers; otherwise exit 1. Omitted means cursor position. `CliEntryPoint.cs:155` [implemented]
- FR-CLI-05: `--stop-after-clicks` must be an integer >= 0. `--stop-after-seconds` and `--idle-wait` must be finite numbers >= 0, dot decimal. `CliEntryPoint.cs:166-187,214` [implemented]
- FR-CLI-06: Unknown argument or missing option value exits 1 with "Run 'quadclicker --help' for usage." `CliEntryPoint.cs:199,128` [implemented]
- FR-CLI-07: `--help`/`-h` and `--version`/`-v` print and exit 0, but only when they are the sole argument (Windows). `CliEntryPoint.cs:11,17` [implemented]
- FR-CLI-08: `--no-gui`, `--minimized`, `--no-update-check` are accepted and ignored in CLI mode. `CliEntryPoint.cs:188` [implemented]
- FR-CLI-09: Exit codes: 0 done, 1 invalid argument, 2 runtime error, 130 cancelled (Ctrl+C). `CliEntryPoint.cs:56-94` [implemented]
- FR-CLI-10: Ctrl+C cancels the session cleanly and prints total clicks. `CliEntryPoint.cs:47` [implemented]
- FR-CLI-11: Progress prints every 50 clicks and on status changes. `CliEntryPoint.cs:63` [implemented]
- FR-CLI-12: `--check-update` (Windows only) prints update availability and exits 0, or 2 on failure. `CliEntryPoint.cs:24,218` [implemented]
- FR-CLI-13: Linux CLI supports the same click flags with these differences: `--check-update`, `--no-update-check` and `--post-update` are not known, so they exit 1 "Unknown argument" (and, being not `--minimized`, they also select CLI mode); `--button` is case-sensitive (lowercase only); `--help`/`-h`/`--version`/`-v` work anywhere in the arguments, not only as the sole one. `linux/src/cli/CliEntryPoint.cpp:87-148,194-201`, `linux/src/main.cpp:69-82` [implemented]
- FR-CLI-14: macOS CLI has the same click flags (case-insensitive button and type), no `--check-update`, `--no-update-check` or `--post-update` (exit 1 as unknown), `--help`/`--version` only as the sole argument. GUI mode only when the sole user argument is `--minimized`; AppKit `-NS*`/`-Apple*` pairs are ignored. Exit codes match Windows. `macos/QuadClicker/Cli/CliEntryPoint.swift:22-66,173-256`, `macos/QuadClicker/QuadClickerApp.swift:19-26` [implemented]
- FR-CLI-15: `--version` on Windows prints `QuadClicker <major.minor.patch>` from assembly version. `CliEntryPoint.cs:19` [implemented]

### GUI and hotkeys (FR-GUI)
- FR-GUI-01: GUI launches when no CLI args are present; `--minimized` starts hidden in the tray. `windows/Program.cs:46-56`, `linux/src/main.cpp:101` [implemented]
- FR-GUI-02: GUI detaches from the console via `FreeConsole`. `Program.cs:47` [implemented]
- FR-GUI-03: Start and stop hotkeys are global, independently configurable by key capture; Start default empty, Stop default F10. `AppSettings.cs:27-28`, `MainWindow.xaml.cs:303-356` [implemented]
- FR-GUI-04: Start and stop hotkeys may not be identical; pressing Escape in a hotkey box empties it. `MainWindow.xaml.cs:321,342` [implemented]
- FR-GUI-05: A hotkey already taken by another app shows "Hotkey X is already in use by another app." `MainWindow.xaml.cs:493` [implemented]
- FR-GUI-06: Windows hotkeys use `RegisterHotKey` ids from 0x2000, unregistered on dispose. `windows/Core/HotkeyManager.cs` [implemented]
- FR-GUI-07: Windows: the close button quits the app (`ShutdownMode=OnMainWindowClose`; `Window_Closing` allows the close; the `Window Close -> Tray` comment is stale); minimizing hides the window to the tray, tray icon is shown from startup, and the tray menu or double-click restores it. Linux: close hides to tray, quit only via the tray menu (`m_quitting`). macOS: closing the last window keeps the app running (menu-bar app). `windows/MainWindow.xaml.cs:359-382`, `windows/App.xaml:5`, `linux/src/MainWindow.cpp:877-897`, `macos/QuadClicker/AppDelegate.swift:32` [implemented]
- FR-GUI-08: Always-on-top option sets `Topmost`. `MainWindow.xaml.cs:299` [implemented]
- FR-GUI-09: Location modes: current cursor, fixed X/Y, visual overlay picker (full-screen overlay with a low-level mouse hook; Esc cancels; writes a debug log `picker.log` next to the settings). `windows/Core/LocationPicker.cs:55-114,196` [implemented]
- FR-GUI-10: Tray icon shows the app icon (`Assets/quadclicker.ico`, frame sized for the tray; falls back to the stock icon) with a show-window action and a tooltip that changes while clicking; animated icon not done (TODO). `windows/Core/TrayManager.cs:22,35-55,73` [partial]
- FR-GUI-11: Click rate chosen as Delay (ms/sec/min) or Frequency (per_sec/per_min/per_hour) mode. `AppSettings.cs:9-15` [implemented]
- FR-GUI-12: Linux Wayland: global hotkeys disabled entirely (`m_supported=false`); start/stop via button or tray. `linux/src/core/HotkeyManager.cpp:36-41` [implemented]
- FR-GUI-13: Linux Wayland: fixed location unsupported (pointer cannot be moved), message shown. `InputInjectorFactory.cpp:26-35` [implemented]
- FR-GUI-14: Linux Wayland clicks go through `/dev/uinput`; failure to open raises an error naming the module and permission. `InputInjectorWayland.cpp:19` [implemented]
- FR-GUI-15: Linux X11 clicks use X11 injector; injector chosen by Qt platform name ("wayland" vs other). `InputInjectorFactory.cpp:13` [implemented]
- FR-GUI-16: Linux calls `XInitThreads()` first; Qt Fusion dark palette with accent #50C878. `linux/src/main.cpp:62,14,37` [implemented]

### Settings (FR-SET)
- FR-SET-01: Settings load from `%APPDATA%\QuadClicker\settings.json`; missing or corrupt file gives defaults silently. `AppSettings.cs:43-52` [implemented]
- FR-SET-02: Settings save as indented JSON on close, plus a safety save on app exit; save errors are swallowed. `AppSettings.cs:62`, `App.xaml.cs:16` [implemented]
- FR-SET-03: Legacy units `/s` and `/min` migrate to Frequency mode `per_sec`/`per_min`; `ms` forces Delay mode; migration is idempotent. `AppSettings.cs:76` [implemented]
- FR-SET-04: Defaults: Delay 100 ms, left, single, cursor position, no limits, not always on top, update check on. `AppSettings.cs:13-31` [implemented]
- FR-SET-05: macOS path `~/Library/Application Support/QuadClicker/settings.json` (`macos/QuadClicker/Models/AppSettings.swift:4,107`); Linux `~/.config/quadclicker/settings.json` (`linux/src/models/AppSettings.cpp:41-48`) [implemented]. JSON shape identical across platforms is a README claim only. UNVERIFIED

### Windows self-update (FR-UPD)
- FR-UPD-01: At GUI launch the app checks GitHub `releases/latest` unless `--no-update-check`, `UpdateCheckEnabled=false`, a package-manager install, or the last check was under 6 hours ago. `MainWindow.xaml.cs:123-131` [implemented]
- FR-UPD-02: Update check never throws; any failure means "no update". 10 s timeout. `UpdateChecker.cs:29-61` [implemented]
- FR-UPD-03: Update is offered only if latest tag is strictly newer by Major.Minor.Patch; pre-release suffixes ignored. `UpdateChecker.cs:124` [implemented]
- FR-UPD-04: Asset used is `QuadClicker.exe`; checksum file is `SHA256SUMS.txt`. `UpdateChecker.cs:31,94` [implemented]
- FR-UPD-05: Install refuses if the release lacks the asset or `SHA256SUMS.txt`, or the hash is not listed or mismatches. `Updater.cs:33-57` [implemented]
- FR-UPD-06: After verify, a PowerShell script waits up to 30 s for the app PID, copies the new exe over the old, relaunches with `--post-update <version>`, and deletes the staged file and itself. On failure it logs to `update.log` and relaunches the old exe. `Updater.cs:106-147` [implemented]
- FR-UPD-07: Installs under `\scoop\apps\`, `\scoop\persist\`, `\chocolatey\lib\`, `\winget\packages\`, `\winget\links\` turn the updater off. `PackageManagerInstall.cs:10-26` [implemented]
- FR-UPD-08: A skipped version is remembered (`SkippedVersion`); an update banner is shown with a dismiss ("not now", asked again next check) and a "skip this version" button that stores the version and suppresses the banner for that exact version only. `AppSettings.cs:32`, `MainWindow.xaml.cs:148-155,195-209` [implemented]
- FR-UPD-09: Linux and macOS have no self-updater. [implemented] (README "Windows only")

### Release and packaging (FR-REL)
- FR-REL-01: Pushing tag `vX.Y.Z` runs `release.yml`; first job fails unless tag equals `VERSION` and all version files agree. `release.yml:6-20`, `scripts/check-version.sh` [implemented]
- FR-REL-02: Release builds Windows exe + portable zip (self-contained single-file, after running tests), Linux .deb/.tar.gz/AppImage (smoke-tested), Fedora .rpm (smoke-tested), unsigned macOS zip (the macOS job also fails if the built .app has no icon, `macos/ci/check-icon.sh`). `release.yml:22-144` [implemented]
- FR-REL-03: macOS job is `continue-on-error`; `repos` job skips with a notice if GPG secrets are absent. `release.yml:125,146-162` [implemented]
- FR-REL-04: `draft-release` writes `SHA256SUMS.txt` (excluding itself) and creates a DRAFT release; re-run on a draft uploads with clobber; on a published release it errors and never overwrites. `release.yml:192-228` [implemented]
- FR-REL-05: When a release is published, `update-manifests.yml` downloads `SHA256SUMS.txt`, runs `scripts/update-manifests.sh`, and opens a PR updating `bucket/quadclicker.json` and `packaging/aur/PKGBUILD`. `update-manifests.yml` [implemented]
- FR-REL-06: Scoop manifest installs the bare `QuadClicker.exe` with sha256 and has `checkver`/`autoupdate` from GitHub. `bucket/quadclicker.json` [implemented]
- FR-REL-07: `scripts/set-version.sh X.Y.Z` edits `VERSION`, Xcode `MARKETING_VERSION` and AppStream (new top `<release>` entry), then runs `check-version.sh`. `scripts/set-version.sh` [implemented]
- FR-REL-08: Linux packages install udev rule `70-quadclicker-uinput.rules` and a modules-load conf so `uinput` loads at boot. `packaging/linux/` [implemented]
- FR-REL-12: The `.deb` is built on Ubuntu 24.04; `build.sh` rewrites each `libfooNt64` dependency into `libfooNt64 | libfooN` so Debian 13 can install it (fixed in v0.2.3). `packaging/linux/build.sh:39-59` [implemented]
- FR-REL-09: apt/dnf signed repo trees are built by `packaging/repo/build-*-repo.sh`; publishing to `gh-pages` is manual per release. `docs/PACKAGING.md` "Publishing steps" 2 [partial]
- FR-REL-10: Chocolatey package exists at v0.1.1 and is not offered. `Chocolatey/` [flag-off]
- FR-REL-11: AUR PKGBUILD exists; AUR package not published. `packaging/aur/PKGBUILD` [docs-only]

## 7. Interfaces

CLI (Windows detail verified; Linux and macOS differences in FR-CLI-13/14):

| Arg | Input | Output / effect |
|:--|:--|:--|
| `--rate <v>` | rate text | required in CLI mode |
| `--button`, `--type` | enum | see FR-CLI-03 |
| `--location x,y` | int pair | fixed point |
| `--stop-after-clicks n`, `--stop-after-seconds n`, `--idle-wait n` | number >= 0 | limits |
| `--no-gui`, `--minimized`, `--no-update-check` | flag | GUI/CLI mode selectors (`--no-update-check` Windows only) |
| `--post-update [ver]` | flag + optional version | internal, set by updater (Windows only) |
| `--check-update` | none | stdout result, exit 0/2 (Windows) |
| `--version`, `--help` | none | print, exit 0 |

Exit codes: 0, 1, 2, 130.

External HTTP (client only): `GET https://api.github.com/repos/Quadstronaut/QuadClicker/releases/latest` with User-Agent `QuadClicker/<version>`. No server routes. No webhooks. Release events: tag push `v[0-9]+.[0-9]+.[0-9]+`; `release: published`.

File formats: `settings.json` (section 8); `SHA256SUMS.txt` lines `<hex>  <filename>`; apt/dnf repo trees.

## 8. Data model and storage

`settings.json` fields (Windows `AppSettings`): ClickRateMode, ClickRateValue, ClickRateUnit, Button, ClickType, UseCurrentPosition, X, Y, StopAfterClicks, StopAfterSeconds, IdleWaitSeconds, AlwaysOnTop, StartHotkeyText, StopHotkeyText, UpdateCheckEnabled, SkippedVersion, LastCheckUtc. Paths in FR-SET-01 and FR-SET-05. No retention rules. No backups. Staged updates live in `%TEMP%\QuadClicker-update\` (script and exe deleted after the swap; `update.log` kept on failure). No database.

## 9. Configuration

No environment variables read by the app. Build-time: `VERSION` file. CI secrets (names only): `QUADCLICKER_GPG_PRIVATE_KEY`, `QUADCLICKER_GPG_KEY_ID`; `GITHUB_TOKEN` (`github.token`). Runtime env used in CI smoke tests: `QT_QPA_PLATFORM=offscreen`, `APPIMAGE_EXTRACT_AND_RUN`. User settings are the config (section 8).

## 10. External dependencies and integrations

- .NET 10 (`net10.0-windows`, WPF + WinForms, x64, win-x64 RID); CI uses 10.0.x preview quality. Test project: xUnit 2.9.3, Microsoft.NET.Test.Sdk 18.8.1.
- Qt 6.2+ (verified 6.4.2), CMake 3.20+, libXtst, libXss, libX11, Linux uinput.
- Swift / SwiftUI, Xcode 15+, macOS 13+.
- GitHub Actions: checkout v7, setup-dotnet v6, upload-artifact v7, download-artifact v8.
- GitHub Releases API, GitHub Pages (`gh-pages`), Scoop, Fedora container, createrepo-c, apt-utils, gnupg, linuxdeploy (unpinned).

## 11. Security and privacy

- No accounts, no telemetry in code read. Only network call: GitHub update check (Windows).
- Updater verifies SHA-256 from the same release before replacing the exe; the checksum file comes from the same host as the binary, so it guards corruption, not a compromised release. Staging runs `powershell.exe -ExecutionPolicy Bypass`.
- Binaries unsigned (SmartScreen, Smart App Control, Gatekeeper warnings; AV may flag auto-clickers).
- Release is draft-only; repo visibility never changed by CI. CI holds only the GPG signing subkey; main key is offline and age-encrypted (docs). Fingerprints are public in README/PACKAGING.
- Linux uinput udev rule uses `uaccess` (logged-in user only, no `input` group).
- macOS needs Accessibility (and maybe Input Monitoring) permission.
- No legal-text gates.

## 12. Non-functional requirements

- NFR-01: Min delay 1 ms, max 360 min. [implemented]
- NFR-02: Timing uses a monotonic clock, immune to wall-clock changes. [implemented]
- NFR-03: Windows 10 22H2+ x64; macOS 13+ (Apple Silicon zip only; Intel not covered; deployment target 13.0 in the Xcode project); Ubuntu 22.04 / Fedora 38 minimum per README, Qt 6.2 and CMake 3.20 minimum in `linux/CMakeLists.txt`; packages built on Ubuntu 24.04 (Debian 13 supported from v0.2.3).
- NFR-04: Windows release exe is self-contained, single-file, compressed, no runtime install. A code comment in `Updater.cs:142` says ~75 MB; size not measured here.
- NFR-05: Update check runs at most every 6 hours and never blocks launch.
- NFR-06: Accessibility: not addressed in code read. UNVERIFIED.
- NFR-07: Windows input can be blocked by UIPI for elevated target windows.

## 13. Build, test, deploy, operate

- Windows build: `dotnet build windows/QuadClicker.csproj -c Release`
- Windows test: `dotnet test windows/Tests/QuadClicker.Tests.csproj -c Release`
- Linux: `cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release linux/ && cmake --build build && ctest --test-dir build --output-on-failure` (ClickEngineTests need Xvfb).
- macOS: `xcodebuild test -project macos/QuadClicker.xcodeproj -scheme QuadClickerTests -destination 'platform=macOS'` (CI on `macos-26`).
- CI on push/PR to master: `build-windows`, `build-linux`, `build-macos`.
- Proof command (release bar): `scripts/check-version.sh && dotnet test windows/Tests/QuadClicker.Tests.csproj -c Release`.
- Release: `scripts/set-version.sh X.Y.Z`, PR, tag `vX.Y.Z`, push tag; review draft; Publish; merge the manifest PR; manually push repo trees to `gh-pages`; AUR push (operator).
- Deploy target: GitHub Releases and GitHub Pages. No servers, no service account, no SSH.

## 14. Release bar

Copied from `RELEASE_BAR.md` (QCLK-9, wave 1):
1. One version in `VERSION`; Windows, Linux, macOS, AppStream and the tag agree.
2. Pushing tag `vX.Y.Z` runs one workflow that builds Windows (exe + portable zip), Linux (.deb, .tar.gz, AppImage, .rpm) and an unsigned macOS zip, writes `SHA256SUMS.txt`, and attaches all to a draft GitHub release. Nothing publishes itself. Repo visibility never changes.
3. Package files exist: Scoop manifest, AUR PKGBUILD, apt/dnf repository builders, .rpm spec.
4. README tells each platform how to install and says binaries are unsigned.
5. Proof: `scripts/check-version.sh && dotnet test windows/Tests/QuadClicker.Tests.csproj -c Release`; full proof is the workflow green on a real tag with every asset in the draft.

Out of scope for wave 1: code signing; winget, Chocolatey, Store, Homebrew, Scoop Extras, Flatpak, Snap, COPR, OBS, nixpkgs, MacPorts, PPA, distro-proper, Mac App Store; a Windows installer; creating GPG key/accounts/new repos; moving or renaming the repo (STAR-306).

## 15. Known gaps, drift and debt

- Close behaviour differs by platform (FR-GUI-07): Windows close quits, Linux close hides to tray, macOS keeps running. README "close button quits" is true only for Windows. A stale `Window Close -> Tray` comment in `MainWindow.xaml.cs:359` says otherwise.
- README Phase 3 row still says "No `.deb` / AppImage published yet", but the Install section says v0.2.3 ships them. README is internally stale.
- README (feature table and design section) states macOS and Linux still use the old emerald palette; its Known Limitations note says Taneth is in all three sources. The code agrees with the note: `linux/src/MainWindow.cpp:38` and `macos/QuadClicker/ContentView.swift:5` define Taneth colours (Linux `main.cpp` only sets the base Fusion dark palette with a #50C878 highlight). The two README passages are stale.
- Debian 13: v0.2.2 `.deb` did not install; fixed in `packaging/linux/build.sh`, shipped in v0.2.3. Proven only by file install in WSL Debian 13; `apt install` from the live repo on Debian 13 not run (docs/PACKAGING.md).
- AUR not published. Chocolatey pinned at v0.1.1, not offered.
- macOS never run on real hardware; release job non-blocking.
- `docs/PACKAGING.md` "Unproven" list: AppImage tools fetched unpinned, Scoop autoupdate regex, AUR build, draft-release job.
- apt/dnf repo publish to `gh-pages` is manual and each tree holds only that release's packages.
- Windows tray animated icon TODO (`TrayManager.cs:73`).
- `--help`/`--version` only work as the sole argument on Windows and macOS (anywhere on Linux). `--check-update`, `--no-update-check`, `--post-update` exist on Windows only; Linux and macOS exit 1 on them.
- `docs/PACKAGING.md` "Unproven" list still names the draft-release job although v0.2.3 went through it.
- `LiveInputTests.swift` and macOS `ci/` scripts drive real input on a runner; no equivalent real-input test for Windows.
- `build-windows.yml` publishes framework-dependent (`--self-contained false`) while the release publishes self-contained; different artifacts.
- Checksum and binary come from the same release, so the updater cannot detect a tampered release.
- Linux/macOS parity of the parser and settings JSON shape not verified line by line. CLI flag differences are listed in FR-CLI-13/14.

Open Jira tickets (project QCLK, not Done; as listed on 2026-12-01, not re-read in this pass):
- QCLK-9: QuadClicker: binaries on GitHub and installable from the package managers (Scoop, Chocolatey, winget, Homebrew, apt, yum/dnf, others) - To Do

## 16. Open questions for the operator

Answered from code in this pass and removed: close behaviour (code: Windows quits, Linux and macOS hide, see FR-GUI-07; only the README wording is stale); palette (code: Taneth is in all three sources; only two README passages are stale); manual `gh-pages` publish (code and docs: manual, by design of the workflow, see FR-REL-09).

Policy questions that only the owner can settle:

1. Should the close button behave the same on all three platforms?
   - Options: (a) keep as is (Windows quits, Linux and macOS stay in the tray); (b) make Windows hide to tray like the others; (c) make Linux and macOS quit on close.
   - Recommendation: (a), and fix the README to say it per platform. Windows users get a quit button they expect; the tray-first behaviour on Linux and macOS matches menu-bar app habits.
   - Why code cannot settle it: the code shows what each platform does, not which behaviour the owner wants as the product rule.
2. When do wave 2 items (code signing, winget, Homebrew) start, and does STAR-306 (repo move or rename) come first?
   - Options: (a) STAR-306 first, then catalogue submissions; (b) signing first, repo move later; (c) stay with wave 1 for now.
   - Recommendation: (a), because a rename touches `bucket/`, `packaging/aur/`, README and the repo base URL in `packaging/repo/`, and catalogue entries would point at the old name.
   - Why code cannot settle it: it is a money (signing certificate), naming and timing decision.
3. Keep the unsigned macOS zip in releases while it has never run on a physical Mac?
   - Options: (a) keep, labelled preview (current); (b) drop it from the release until someone tests on a Mac; (c) keep but publish only after a manual test.
   - Recommendation: (a): the job is non-blocking and the README and release notes already warn.
   - Why code cannot settle it: it is a support-promise choice, not a code fact.
