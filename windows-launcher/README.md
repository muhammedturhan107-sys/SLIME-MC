# SLIME MC Windows Launcher

Separate Windows desktop launcher project. It does not replace or modify the Android MojoLauncher/APK build.

## Local development

Requirements:
- Windows 10/11 x64
- Node.js 22+
- Java 21 for Minecraft 1.20.5+ (or a compatible Java runtime for the selected game version)
- A Microsoft account that owns Minecraft: Java Edition

Commands:

```powershell
npm install
npm start
```

Build Windows installer and portable executable:

```powershell
npm run dist
```

Outputs are written to `release/`:
- NSIS installer: `SLIME-MC-1.0.0-x64.exe`
- Portable executable: `SLIME-MC-Portable-1.0.0-x64.exe`

## Current implementation

- Microsoft account sign-in through MSMC; no Microsoft password is requested by SLIME MC.
- The Minecraft account token is encrypted with Electron safeStorage on the local Windows account.
- Official Mojang release manifest is used for the version list.
- Vanilla release downloads and launch are handled by Minecraft Launcher Core.
- RAM selection, optional Java executable path, and optional quick-play server address.
- Context-isolated renderer; game launch and account operations are handled in the main process.

## Limitations to test before public release

- A Microsoft account that owns Minecraft: Java Edition is required. Offline/cracked authentication is not provided.
- Java is not bundled. The selected Minecraft version needs a compatible Java runtime installed on the PC; Java 21 is recommended for modern versions.
- This first Windows build targets x64 only. Windows ARM64 is not included.
- Microsoft sign-in and first game download require internet access.
- The executable is unsigned unless a Windows code-signing certificate is configured. Windows SmartScreen may show an unknown-publisher warning.
- Real-world Microsoft authentication and Minecraft launch tests must be completed on a Windows PC before calling the build production-ready.

Minecraft is a trademark of Mojang Studios. SLIME MC is an independent launcher and is not affiliated with Mojang or Microsoft.
