# QuadClicker — Linux

**Status: released.** `.deb`, `.rpm`, AppImage and tarball are on the [releases page](https://github.com/Quadstronaut/QuadClicker/releases/latest); install steps are in the [main README](../README.md#install-linux). Binaries are unsigned; the apt and dnf repository metadata is GPG-signed.

## Stack

| | |
|---|---|
| Language | C++17 |
| Framework | Qt6 (Widgets, Core, Gui, Concurrent, DBus) |
| Build | CMake ≥ 3.20 + Ninja |
| Input injection (X11) | XTest extension (`XTestFakeButtonEvent`) |
| Input injection (Wayland) | uinput kernel interface |
| Runtime detection | `QGuiApplication::platformName() == "wayland"` |
| Idle detection | `XScreenSaverQueryInfo` (X11) / `org.freedesktop.ScreenSaver` D-Bus (Wayland) |
| Hotkeys (X11) | `XGrabKey` |
| Hotkeys (Wayland) | Not supported; use the Start/Stop button or the tray |
| Fixed location (Wayland) | Not supported; clicks go to the current cursor position |
| System tray | `QSystemTrayIcon` |
| Min OS | Ubuntu 22.04 / Fedora 38 |

## Build

```bash
sudo apt install build-essential cmake ninja-build pkg-config \
                 qt6-base-dev qt6-base-dev-tools qt6-tools-dev \
                 libqt6svg6-dev libxtst-dev libxss-dev libx11-dev libdbus-1-dev

cmake -B build -G Ninja -DCMAKE_BUILD_TYPE=Release linux/
cmake --build build
ctest --test-dir build --output-on-failure
```

## CLI smoke test

```bash
./build/quadclicker --version
./build/quadclicker --rate 100ms --stop-after-clicks 5 --location 800,500
```

## WSL2 / WSLg notes

- `wsl --install Ubuntu-24.04` provisions everything needed; WSLg supplies `DISPLAY=:0` and `WAYLAND_DISPLAY=wayland-0` automatically.
- The Qt app builds and runs as expected; the GUI renders through XWayland.
- XTEST events injected by the engine are not visible to other XInput observers under XWayland — this is a WSLg compositor quirk, not a bug in the engine. Click delivery on a real Linux desktop is unaffected.
- `uinput` is unavailable in WSL (no `/dev/uinput` from the host); use a real Linux session to exercise the Wayland injection path.

## Packaging

Package recipes are in [`packaging/`](../packaging); the release process is in [`docs/PACKAGING.md`](../docs/PACKAGING.md). Snap and Flatpak are not offered.
