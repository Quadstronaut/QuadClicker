# Packaging (QCLK-9 wave 1)

Maintainer reference. Install instructions for users are in the README.

## Decisions (ticket QCLK-9, comment 12458, section 10)

Operator on 2026-11-23: "Start wave 1". Wave 1 = everything that needs no code-signing identity, no paid certificate, no new third-party account. Where the ticket left an item open, the recommendation was followed:

| # | Open item | Choice in this change |
|:--|:--|:--|
| 1 | Order vs STAR-306 | Build workflow and own packaging now. No catalogue submissions. |
| 2 | Windows signing | Out of wave 1. Binaries unsigned and documented as such. |
| 3 | Org and package identity | Unchanged (`Quadstronaut/QuadClicker`, `com.quadstronaut.quadclicker`). Revisit with STAR-306: a rename means touching `bucket/`, `packaging/aur/`, `README.md`, and the repo base URL in `packaging/repo/`. |
| 4 | apt/dnf hosting | Own signed static repos built in CI. Default URL `https://quadstronaut.github.io/QuadClicker/{apt,rpm}` (GitHub Pages of this repo; no new repo). Enabling Pages is an operator step. |
| 5 | GPG custody | Offline primary key, signing subkey as CI secrets. Key not created here. |
| 6 | macOS | Unsigned zip attached to the draft only, job is non-blocking, documented as never run on a real Mac. No tap. |
| 7 | Flatpak/Snap | Skipped. |
| 8 | Windows updater | Kept for direct downloads; auto-off for installs under Scoop/Chocolatey/winget paths (`PackageManagerInstall`). |
| 9 | Microsoft Store | Not in wave 1. |
| 10 | Official Homebrew / Scoop Extras | Not pursued; own Scoop bucket is this repo (`bucket/`). |

Also decided here:

- **Version source:** `VERSION` (0.2.3, the Windows project's number). csproj and CMake read it directly; `scripts/set-version.sh X.Y.Z` syncs Xcode and AppStream; `scripts/check-version.sh` (run first in the workflow) fails on drift or tag mismatch.
- **Pre-release per push to master: dropped.** The workflow triggers on `vX.Y.Z` tags only.
- **Windows installer:** none (would need signing to be useful). Portable zip and bare exe. The bare `QuadClicker.exe` stays because the in-app updater and Scoop fetch that exact name.
- **Linux builds on Ubuntu 24.04** (the verified toolchain). `dpkg-shlibdeps` writes 24.04 library names into the `.deb`; `packaging/linux/build.sh` adds the un-suffixed name as an alternative to each `t64` name so Debian 13 can satisfy them. The `.rpm` builds natively in a Fedora container.
- **Release visibility:** the repo is public. The workflow only creates a *draft*; drafts are visible to maintainers only until Publish is clicked.

## Cutting a release

```bash
scripts/set-version.sh 0.3.0            # edits VERSION, Xcode, AppStream; runs the check
git commit -am "QCLK-9 Release 0.3.0"   # on a branch, merged via PR
git tag v0.3.0 && git push origin v0.3.0
```

The workflow opens a draft release with every asset and `SHA256SUMS.txt`. Review it and click **Publish**. Publishing starts `.github/workflows/update-manifests.yml`, which opens a pull request that points the Scoop manifest and the AUR PKGBUILD at the new release. Merge it. (That needs the repository setting Actions > "Allow GitHub Actions to create and approve pull requests".)

If the workflow fails, do the same by hand:

```bash
gh release download v0.3.0 -p SHA256SUMS.txt
scripts/update-manifests.sh v0.3.0 SHA256SUMS.txt   # Scoop manifest + AUR PKGBUILD
git diff && git commit -am "QCLK-9 Point manifests at v0.3.0"   # via PR
```

> [!IMPORTANT]
> `scripts/update-manifests.sh` MUST run (and be merged) before the PKGBUILD goes to the AUR. Until then `sha256sums` is `SKIP`, which AUR users would install unverified.

AUR: copy `packaging/aur/PKGBUILD` to the AUR git repo and run `makepkg --printsrcinfo > .SRCINFO` (operator, needs an AUR account).

## Signing key (created 2026-12-01)

| | |
|:--|:--|
| User ID | `QuadClicker Releases <quadstronaut@users.noreply.github.com>` |
| Main key (certify only, never expires) | `CF73 61BB 4D33 9E31 10EA F606 1985 A90F 509E 0F2C` |
| Signing subkey (expires 2028-11-30) | `AF84 4BAF 41CB 1019 DA2D CCF8 07CE 039F D93F 1AF7` |

- **CI holds only the signing subkey**: secrets `QUADCLICKER_GPG_PRIVATE_KEY` (subkey export, the main secret key is absent from it) and `QUADCLICKER_GPG_KEY_ID` (`<subkey fingerprint>!`).
- **The main secret key and its revocation certificate are not on any machine.** One copy exists, encrypted with `age` to the maintainer's key, in the maintainer's private off-site backup (location on ticket QCLK-9). The key has no passphrase; the `age` file is its protection.
- **Before 2028-11-30:** restore the main key into a temporary `GNUPGHOME`, then either extend the subkey (`gpg --quick-set-expire <MAIN-FPR> 2y <SUBKEY-FPR>`) or add a new one, re-export the subkey, update both secrets, and rebuild the repository trees so the published public key carries the new expiry. Users keep the same main key.
- **If the subkey leaks:** restore the main key, revoke the subkey, add a new one, update the secrets and republish. **If the main key leaks:** publish the revocation certificate; every user must then trust a new key.

The commands in step 1 below are how the key was made; they are kept for a future replacement.

## Publishing steps

1. **GPG signing key** (for the apt/dnf repos). Done 2026-12-01, see above. To make a replacement, run on a trusted machine in a temporary `GNUPGHOME`:

   ```bash
   gpg --quick-generate-key "QuadClicker Releases <quadstronaut@users.noreply.github.com>" ed25519 cert never
   gpg --list-keys --keyid-format long          # note the primary KEYID
   gpg --quick-add-key <FULL-FINGERPRINT> ed25519 sign 2y
   gpg --list-secret-keys --keyid-format long   # note the signing subkey id, the one marked [S]
   # export ONLY the signing subkey (the "!" is required):
   gpg --armor --export-secret-subkeys <SUBKEY-ID>! > quadclicker-signing-subkey.asc
   gpg --armor --export <KEYID> > quadclicker-public.asc
   gpg --armor --gen-revoke <KEYID> > quadclicker-revoke.asc     # store offline
   ```

   Keep the primary secret key offline; never commit any `.asc` secret. Then:

   ```bash
   gh secret set QUADCLICKER_GPG_PRIVATE_KEY < quadclicker-signing-subkey.asc
   gh secret set QUADCLICKER_GPG_KEY_ID --body "<SUBKEY-ID>!"
   ```

   Until both secrets exist the `repos` job skips itself with a notice; the `.deb`/`.rpm` files are still released.
2. **Publish the repos (by hand, every release).** The `repos` job uploads the artifact `dist-repos` and the draft carries `quadclicker-repos-<ver>.tar.gz` (trees `apt/` and `rpm/`). Put them on the branch GitHub Pages serves:

   ```bash
   git worktree add ../qclk-pages gh-pages
   git -C ../qclk-pages config core.autocrlf false   # signed files must stay byte-identical
   tar -xzf quadclicker-repos-<ver>.tar.gz -C ../qclk-pages
   git -C ../qclk-pages add apt rpm && git -C ../qclk-pages commit -m "QCLK-9 Publish repos for vX.Y.Z" && git -C ../qclk-pages push
   ```

   Pages serves `gh-pages` at <https://quadstronaut.github.io/QuadClicker/>; `index.html` there shows the install commands and the fingerprint (update its version line). v0.2.2 was published this way on 2026-12-01 and v0.2.3 on 2026-12-10. Each release's tree contains only that release's packages; to keep older versions, merge into the existing `pool/` and `x86_64/` before running the builders locally (`packaging/repo/build-*-repo.sh <dir-with-all-packages> <out>`).
3. **AUR account** and SSH key (aur.archlinux.org), then push the PKGBUILD.
4. **Review and publish each draft** (check the macOS zip is acceptable, or delete it from the draft).

## Proven and not proven

The tag workflow has produced the v0.2.2 and v0.2.3 releases, so the `.rpm` build, the AppImage build, the macOS zip and the draft-release job all run. AppImage tools are still fetched unpinned.
- ~~Signed apt/dnf repos end to end.~~ Proven 2026-12-01 from the live Pages site in clean containers: `apt install quadclicker` on Ubuntu 24.04 and `dnf install quadclicker` on Fedora 45 (key imported, `repo_gpgcheck=1`), both print `QuadClicker 0.2.2` (v0.2.2; not rerun for v0.2.3). The live repository serves v0.2.3 since 2026-12-10: the `InRelease` signature verifies with the published keyring and the served `.deb` hash matches the signed index.
- ~~`.deb` on Debian 13.~~ v0.2.2 did not install (`libqt6dbus6t64` does not exist there). Proven 2026-12-10 in WSL Debian 13.7: the v0.2.3 `.deb` from the release installs and `quadclicker --version` prints `QuadClicker 0.2.3` (Depends uses alternatives such as `libqt6core6t64 | libqt6core6`). Not run: `apt install quadclicker` from the live repository on Debian 13 (only the file install and the signature/hash check).
- Not verified: running the released AppImage's GUI (CI only runs its `--version`); the Scoop `autoupdate` hash regex against a real `SHA256SUMS.txt`.
- Not verified: AUR package build (`makepkg` not available where this was written).
