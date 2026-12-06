# SLIME MC for iOS

This build target packages an iOS Minecraft: Java Edition launcher using the
open-source Amethyst iOS engine.

## Upstream and license

- Engine: [AngelAuraMC/Amethyst-iOS](https://github.com/AngelAuraMC/Amethyst-iOS)
- Pinned source revision: `9212a1894865e7ac0466029e25ddb0d895544c76`
- Engine license: GNU GPL v3.0. Keep the upstream license and notices with
  redistributed source and binaries. This customization is also GPL-3.0.
- The engine is derived from PojavLauncher/Boardwalk and includes third-party
  components with their own licenses; see the upstream README.

## Build

The GitHub Actions workflow `.github/workflows/slime-ios.yml` builds on a
macOS runner, packages standard and TrollStore/JIT variants, and uploads the
verified IPA/TIPA files as the `SLIME-MC-iOS-IPA` artifact.

The build is not guaranteed: the upstream project currently has active native
build dependencies and its latest development commit explicitly notes a build
regression, so this workflow pins the preceding source revision. The workflow
must complete successfully before an IPA can be considered available.

## iPhone installation notes

- This is a sideloaded app, not an App Store release.
- No Apple Developer signing certificate or provisioning profile is included.
- Minecraft Java on iOS requires JIT for practical performance. JIT availability
  depends on the iOS version and installation method; some methods require a
  computer and/or a compatible TrollStore setup.
- The app may not install or launch on every iPhone/iOS combination. Test on a
  compatible device before relying on it.
- Minecraft/Microsoft account access and gameplay require the user's own
  legitimate account and game entitlement.
