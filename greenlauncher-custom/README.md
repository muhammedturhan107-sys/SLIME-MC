# SLIME MC Windows Launcher

This project builds a branded Windows edition of [GreenLauncher](https://github.com/Despical/GreenLauncher), an independent Minecraft Java launcher distributed under GPL-3.0.

## Build

The GitHub Actions workflow checks out the upstream source, applies the SLIME MC theme/branding patch, installs the pinned pnpm dependencies, runs upstream validation and builds the Windows NSIS installer.

The desktop layout uses a horizontal sidebar/content composition, with a compact green SLIME MC skin. The website menu points to the SLIME MC backend.

## License and attribution

GreenLauncher is Copyright (c) its upstream contributors and is licensed under GPL-3.0-only. This customization remains under GPL-3.0-only. The upstream source and its original license are included in the build workspace during CI: https://github.com/Despical/GreenLauncher
