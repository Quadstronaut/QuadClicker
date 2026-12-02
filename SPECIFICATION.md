# QuadClicker - SPECIFICATION

- Repo: QuadClicker
- GitHub remote: https://github.com/Quadstronaut/QuadClicker.git
- Commit described: 0b89dfb66df693a7091ccccd1d199b21d57edffe (origin/master)
- Date: 2026-12-01
- Describes the code as it is, not as planned.

Evidence depth: Windows app, CLI, updater, release workflow, packaging docs and scripts were read in full. Linux and macOS sources were read in part (entry points, injector factory, CLI flag list). Linux/macOS behaviour not read is marked UNVERIFIED.

## 1. Summary

QuadClicker is a native auto-clicker. Three separate apps share one repo: Windows (C# / .NET 10 / WPF), macOS (Swift / SwiftUI), Linux (C++ / Qt6). Each app has a GUI and a headless CLI in the same binary. Settings persist as JSON.

For: the operator (personal tool, not a Starhold product) and anyone installing the open-source (MIT) release.

Status: public GitHub repo. Latest published release v0.2.2 (per README). Windows exe/zip, Linux .deb/.rpm/AppImage/tarball and an unsigned macOS zip are released. Signed apt/dnf repo is live on GitHub Pages (gh-pages branch). AUR is not published. All binaries are unsigned. macOS has never run on a physical Mac (CI only).

Version: 0.2.2 (`VERSION`).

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
| `windows/` | WPF app: `Program.cs`, `App.xaml.cs`, `MainWindow.xaml(.cs)`, `Core/`, `Models/`, `Cli/`, `PInvoke/`, `QuadClicker.csproj` |
| `windows/Tests/` | xUnit-style test project (9 test files) |
| `macos/` | SwiftUI app, Xcode project, `QuadClickerTests/`, `ci/` input probe and SIGINT script |
| `linux/` | Qt6/CMake app, `src/`, `tests/`, `assets/` (desktop file, AppStream, icon) |
| `packaging/linux/` | `build.sh` (.deb + tarball), `build-appimage.sh`, `quadclicker.spec` (rpm), udev rule, module-load conf |
| `packaging/repo/` | `build-apt-repo.sh`, `build-rpm-repo.sh` (signed repo trees) |
| `packaging/aur/PKGBUILD` | Arch recipe (not published) |
| `bucket/quadclicker.json` | Scoop manifest (repo is its own bucket) |
| `Chocolatey/` | nuspec + install script, pinned v0.1.1, not offered |
| `scripts/` | `check-version.sh`, `set-version.sh`, `update-manifests.sh` |
| `.github/workflows/` | `build-windows|linux|macos.yml`, `release.yml`, `update-manifests.yml` |
| `docs/PACKAGING.md`, `RELEASE_BAR.md`, `CODE_SIGNING.md` | maintainer docs |
| `VERSION` | single version source |
| `renovate.json` | dependency update config (contents not read: UNVERIFIED) |

## 6. Functional requirements

### Click rate (FR-RATE)
- FR-RATE-01: Rate text is trimmed and lower-cased; empty input is rejected with "Click rate is required." `windows/Core/ClickRateParser.cs:20` [implemented]
- FR-RATE-02: Delay formats accepted: bare number (ms), `ms`, `s/sec/secs/second/seconds`, `m/min/mins/minute/minutes`. `ClickRateParser.cs:33-64,100` [implemented]
- FR-RATE-03: Frequency formats accepted: `/s`, `cps`, "times per second"; `/min`, `cpm`, "times per minute"; `/h`, `cph`, "times per hour". `ClickRateParser.cs:67-97` [implemented]
- FR-RATE-04: Resulting delay must be 1 ms to 360 min inclusive; outside is rejected with a message. `ClickRateParser.cs:109-130` [implemented]
- FR-RATE-05: Numbers parse with invariant culture, no thousands separators; "1,5" is rejected, not read as 15. NaN/Infinity rejected. `ClickRateParser.cs:132-135` [implemented]
- FR-RATE-06: Linux and macOS have their own `ClickRateParser` with the same documented formats. `linux/src/core/ClickRateParser.cpp`, `macos/.../ClickRateParser.swift` [implemented] UNVERIFIED line-by-line parity.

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
- FR-CLI-13: Linux CLI supports the same click flags; has no `--check-update`/`--no-update-check` handling in the argument list read. `linux/src/cli/CliEntryPoint.cpp:87-143` [implemented] UNVERIFIED for unknown-flag behaviour of `--no-update-check`.
- FR-CLI-14: macOS CLI has the same flag set. `macos/QuadClicker/Cli/CliEntryPoint.swift` [implemented] UNVERIFIED (not read).
- FR-CLI-15: `--version` on Windows prints `QuadClicker <major.minor.patch>` from assembly version. `CliEntryPoint.cs:19` [implemented]

### GUI and hotkeys (FR-GUI)
- FR-GUI-01: GUI launches when no CLI args are present; `--minimized` starts hidden in the tray. `windows/Program.cs:46-56`, `linux/src/main.cpp:97` [implemented]
- FR-GUI-02: GUI detaches from the console via `FreeConsole`. `Program.cs:47` [implemented]
- FR-GUI-03: Start and stop hotkeys are global, independently configurable by key capture; Start default empty, Stop default F10. `AppSettings.cs:27-28`, `MainWindow.xaml.cs:303-356` [implemented]
- FR-GUI-04: Start and stop hotkeys may not be identical; Delete/clear empties the box. `MainWindow.xaml.cs:323,343` [implemented]
- FR-GUI-05: A hotkey already taken by another app shows "Hotkey X is already in use by another app." `MainWindow.xaml.cs:493` [implemented]
- FR-GUI-06: Windows hotkeys use `RegisterHotKey` ids from 0x2000, unregistered on dispose. `windows/Core/HotkeyManager.cs` [implemented]
- FR-GUI-07: Closing the window minimizes to tray (README says close quits; see section 15). `MainWindow.xaml.cs:359` [partial] UNVERIFIED which behaviour wins
- FR-GUI-08: Always-on-top option sets `Topmost`. `MainWindow.xaml.cs:299` [implemented]
- FR-GUI-09: Location modes: current cursor, fixed X/Y, visual overlay picker. `windows/Core/LocationPicker.cs` [implemented] UNVERIFIED details
- FR-GUI-10: Tray icon with show-window action; animated icon not done. `TrayManager.cs:51` [partial]
- FR-GUI-11: Click rate chosen as Delay (ms/sec/min) or Frequency (per_sec/per_min/per_hour) mode. `AppSettings.cs:9-15` [implemented]
- FR-GUI-12: Linux Wayland: global hotkeys disabled entirely; start/stop via button or tray. `linux/src/core/HotkeyManager.cpp` README Known Limitations [implemented] UNVERIFIED line
- FR-GUI-13: Linux Wayland: fixed location unsupported (pointer cannot be moved), message shown. `InputInjectorFactory.cpp:26-35` [implemented]
- FR-GUI-14: Linux Wayland clicks go through `/dev/uinput`; failure to open raises an error naming the module and permission. `InputInjectorWayland.cpp:19` [implemented]
- FR-GUI-15: Linux X11 clicks use X11 injector; injector chosen by Qt platform name ("wayland" vs other). `InputInjectorFactory.cpp:13` [implemented]
- FR-GUI-16: Linux calls `XInitThreads()` first; Qt Fusion dark palette with accent #50C878. `linux/src/main.cpp:61,15` [implemented]

### Settings (FR-SET)
- FR-SET-01: Settings load from `%APPDATA%\QuadClicker\settings.json`; missing or corrupt file gives defaults silently. `AppSettings.cs:37-52` [implemented]
- FR-SET-02: Settings save as indented JSON on close, plus a safety save on app exit; save errors are swallowed. `AppSettings.cs:62`, `App.xaml.cs:16` [implemented]
- FR-SET-03: Legacy units `/s` and `/min` migrate to Frequency mode `per_sec`/`per_min`; `ms` forces Delay mode; migration is idempotent. `AppSettings.cs:76` [implemented]
- FR-SET-04: Defaults: Delay 100 ms, left, single, cursor position, no limits, not always on top, update check on. `AppSettings.cs:13-31` [implemented]
- FR-SET-05: macOS path `~/Library/Application Support/QuadClicker/settings.json`; Linux `~/.config/quadclicker/settings.json`; JSON shape identical across platforms (README claim). [docs-only] UNVERIFIED

### Windows self-update (FR-UPD)
- FR-UPD-01: At GUI launch the app checks GitHub `releases/latest` unless `--no-update-check`, `UpdateCheckEnabled=false`, a package-manager install, or the last check was under 6 hours ago. `MainWindow.xaml.cs:123-131` [implemented]
- FR-UPD-02: Update check never throws; any failure means "no update". 10 s timeout. `UpdateChecker.cs:29-61` [implemented]
- FR-UPD-03: Update is offered only if latest tag is strictly newer by Major.Minor.Patch; pre-release suffixes ignored. `UpdateChecker.cs:124` [implemented]
- FR-UPD-04: Asset used is `QuadClicker.exe`; checksum file is `SHA256SUMS.txt`. `UpdateChecker.cs:31,94` [implemented]
- FR-UPD-05: Install refuses if the release lacks the asset or `SHA256SUMS.txt`, or the hash is not listed or mismatches. `Updater.cs:33-57` [implemented]
- FR-UPD-06: After verify, a PowerShell script waits up to 30 s for the app PID, copies the new exe over the old, relaunches with `--post-update <version>`, and deletes the staged file and itself. On failure it logs to `update.log` and relaunches the old exe. `Updater.cs:106-147` [implemented]
- FR-UPD-07: Installs under `\scoop\apps\`, `\scoop\persist\`, `\chocolatey\lib\`, `\winget\packages\`, `\winget\links\` turn the updater off. `PackageManagerInstall.cs:10-26` [implemented]
- FR-UPD-08: A skipped version is remembered (`SkippedVersion`); an update banner is shown. `AppSettings.cs:32`, `MainWindow.xaml.cs:157` [implemented] UNVERIFIED skip UI flow.
- FR-UPD-09: Linux and macOS have no self-updater. [implemented] (README "Windows only")

### Release and packaging (FR-REL)
- FR-REL-01: Pushing tag `vX.Y.Z` runs `release.yml`; first job fails unless tag equals `VERSION` and all version files agree. `release.yml:6-20`, `scripts/check-version.sh` [implemented]
- FR-REL-02: Release builds Windows exe + portable zip (self-contained single-file, after running tests), Linux .deb/.tar.gz/AppImage (smoke-tested), Fedora .rpm (smoke-tested), unsigned macOS zip. `release.yml:22-142` [implemented]
- FR-REL-03: macOS job is `continue-on-error`; `repos` job skips with a notice if GPG secrets are absent. `release.yml:125,145-160` [implemented]
- FR-REL-04: `draft-release` writes `SHA256SUMS.txt` (excluding itself) and creates a DRAFT release; re-run on a draft uploads with clobber; on a published release it errors and never overwrites. `release.yml:204-226` [implemented]
- FR-REL-05: When a release is published, `update-manifests.yml` downloads `SHA256SUMS.txt`, runs `scripts/update-manifests.sh`, and opens a PR updating `bucket/quadclicker.json` and `packaging/aur/PKGBUILD`. `update-manifests.yml` [implemented]
- FR-REL-06: Scoop manifest installs the bare `QuadClicker.exe` with sha256 and has `checkver`/`autoupdate` from GitHub. `bucket/quadclicker.json` [implemented]
- FR-REL-07: `scripts/set-version.sh X.Y.Z` edits `VERSION`, Xcode and AppStream, then runs the check. `docs/PACKAGING.md:33` [implemented] UNVERIFIED (script not read)
- FR-REL-08: Linux packages install udev rule `70-quadclicker-uinput.rules` and a modules-load conf so `uinput` loads at boot. `packaging/linux/` [implemented]
- FR-REL-09: apt/dnf signed repo trees are built by `packaging/repo/build-*-repo.sh`; publishing to `gh-pages` is manual per release. `docs/PACKAGING.md:89` [partial]
- FR-REL-10: Chocolatey package exists at v0.1.1 and is not offered. `Chocolatey/` [flag-off]
- FR-REL-11: AUR PKGBUILD exists; AUR package not published. `packaging/aur/PKGBUILD` [docs-only]

## 7. Interfaces

CLI (all platforms; Windows detail verified):

| Arg | Input | Output / effect |
|:--|:--|:--|
| `--rate <v>` | rate text | required in CLI mode |
| `--button`, `--type` | enum | see FR-CLI-03 |
| `--location x,y` | int pair | fixed point |
| `--stop-after-clicks n`, `--stop-after-seconds n`, `--idle-wait n` | number >= 0 | limits |
| `--no-gui`, `--minimized`, `--no-update-check` | flag | GUI/CLI mode selectors |
| `--post-update [ver]` | flag + optional version | internal, set by updater |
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

- .NET 10 (`net10.0-windows`, WPF + WinForms, x64, win-x64 RID); CI uses 10.0.x preview quality. Test project: xUnit presumed, versions UNVERIFIED (see `windows/Tests/QuadClicker.Tests.csproj`).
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
- NFR-03: Windows 10 22H2+ x64; macOS 13+ (Apple Silicon zip only; Intel not covered); Ubuntu 22.04 / Fedora 38 minimum per README; packages built on Ubuntu 24.04 (Debian 13 fixed in repo HEAD, not in v0.2.2).
- NFR-04: Windows exe is ~75 MB (staged copy comment), self-contained, no runtime install.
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

- README says "close button quits"; Windows code has a "Window Close -> Tray" section. Which is current is UNVERIFIED.
- README says repo has no `.deb`/AppImage "yet" in Phase 3 row, but Install section says v0.2.2 ships them. README is internally stale.
- README states macOS and Linux still use the old emerald palette; later Known Limitations note says Taneth is in all three sources. Contradiction. Linux `main.cpp` palette is neutral dark with #50C878 accent (not Taneth).
- Debian 13: v0.2.2 `.deb` does not install; fixed in `packaging/linux/build.sh`, ships in next release.
- AUR not published. Chocolatey pinned at v0.1.1, not offered.
- macOS never run on real hardware; release job non-blocking.
- `docs/PACKAGING.md` "Unproven" list: AppImage tools fetched unpinned, Scoop autoupdate regex, AUR build, draft-release job.
- apt/dnf repo publish to `gh-pages` is manual and each tree holds only that release's packages.
- Windows tray animated icon TODO (`TrayManager.cs:51`).
- Windows CLI `--help`/`--version` only work as the sole argument.
- `LiveInputTests.swift` and macOS `ci/` scripts drive real input on a runner; no equivalent real-input test for Windows.
- `build-windows.yml` publishes framework-dependent (`--self-contained false`) while the release publishes self-contained; different artifacts.
- Checksum and binary come from the same release, so the updater cannot detect a tampered release.
- Linux/macOS parity of CLI and parser not verified line by line.

Open Jira tickets (project QCLK, not Done):
- QCLK-9: QuadClicker: binaries on GitHub and installable from the package managers (Scoop, Chocolatey, winget, Homebrew, apt, yum/dnf, others) - To Do

## 16. Open questions for the operator

1. Should closing the Windows window quit or minimize to tray? README and code disagree.
2. Should Linux and macOS get the Taneth palette, or stay as-is?
3. Is the manual `gh-pages` publish step to stay manual, or be scripted?
4. When do wave 2 items (signing, winget, Homebrew) start, and does STAR-306 (repo move) come first?
5. Is the macOS zip worth keeping in releases while it has never run on a physical Mac?
