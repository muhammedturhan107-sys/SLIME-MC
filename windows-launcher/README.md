# SLIME MC Windows Launcher

Windows desktop launcher for SLIME MC. The Android MojoLauncher project remains separate; this Windows app uses Minecraft Launcher Core because MojoLauncher is designed for Android.

## Build locally (Windows 10/11 x64)

Requirements:
- Node.js 22+
- Internet connection
- A Microsoft account that owns Minecraft: Java Edition

Commands:

    npm install
    npm start
    npm run dist

Outputs are written to release/:
- NSIS installer: SLIME-MC-1.1.0-x64.exe
- Portable executable: SLIME-MC-Portable-1.1.0-x64.exe

## Included

- Microsoft sign-in through MSMC; SLIME MC never asks for the Microsoft password.
- Encrypted local account-token storage through Electron safeStorage.
- Official Mojang release manifest for version selection.
- Automatic compatible Eclipse Temurin JRE download when Java is not configured.
- Minecraft installation and launch through Minecraft Launcher Core.
- Extended download timeout and a persistent game cache to reduce interrupted-download problems.
- Download progress and retry-friendly error messages.
- RAM settings, optional Java path and quick-play server address.
- Live connection check and announcements from https://slime-mc-backend.onrender.com
- Website links restricted to the official SLIME MC HTTPS origin.

## Important test notes

- Minecraft Java Edition entitlement is required.
- The first Java and Minecraft downloads require internet access and sufficient free disk space.
- Java is downloaded from the Eclipse Adoptium API. Minecraft files are downloaded by Minecraft Launcher Core from Mojang/Minecraft metadata and asset hosts.
- The build workflow checks JavaScript syntax, creates the Windows x64 installer and portable EXE, verifies both outputs, and uploads them as a GitHub Actions artifact.
- A successful CI build verifies packaging, not Microsoft sign-in or a real Minecraft session. Those still require a Windows PC and a licensed account for end-to-end testing.
- The executable is unsigned unless a Windows code-signing certificate is configured. Windows SmartScreen may show an unknown-publisher warning.

Minecraft is a trademark of Mojang Studios. SLIME MC is an independent launcher and is not affiliated with Mojang or Microsoft.
