import fs from 'node:fs'
import path from 'node:path'

const root = path.resolve(process.argv[2] || '.')
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8')
const write = (file, value) => fs.writeFileSync(path.join(root, file), value, 'utf8')
const replaceRequired = (source, from, to, label) => {
  if (!source.includes(from)) throw new Error('Beklenen kaynak satırı bulunamadı: ' + label)
  return source.replace(from, to)
}

const pkg = JSON.parse(read('package.json'))
pkg.name = 'slime-mc-launcher'
pkg.version = '1.0.0'
pkg.description = 'SLIME MC - GreenLauncher tabanlı Minecraft Java Edition launcher'
pkg.author = 'SLIME MC contributors; based on GreenLauncher by Despical'
pkg.license = 'GPL-3.0-only'
pkg.build.appId = 'tr.slime.mc.launcher'
pkg.build.productName = 'SLIME MC'
pkg.build.executableName = 'SLIMEMC'
pkg.build.nsis.shortcutName = 'SLIME MC'
pkg.build.publish = []
write('package.json', JSON.stringify(pkg, null, 2) + '\n')

let html = read('src/renderer/index.html')
html = replaceRequired(html, '<title>Green Launcher</title>', '<title>SLIME MC</title>', 'HTML başlığı')
write('src/renderer/index.html', html)

let main = read('src/renderer/src/main.tsx')
main = replaceRequired(main, "import './ui-refinement.css'", "import './ui-refinement.css'\nimport './slime-theme.css'", 'tema CSS import')
write('src/renderer/src/main.tsx', main)

let menu = read('src/renderer/src/LauncherMenu.tsx')
menu = replaceRequired(menu, "aria-label={identity?.name ?? 'Green Launcher'}", "aria-label={identity?.name ?? 'SLIME MC'}", 'menü erişilebilir adı')
menu = replaceRequired(menu, '<strong>Green</strong><span>Launcher</span>', '<strong>SLIME</strong><span>MC</span>', 'marka metni')
menu = replaceRequired(menu, 'aria-label="Green Launcher"', 'aria-label="SLIME MC"', 'menü başlığı')
menu = replaceRequired(menu, '<strong>Green Launcher</strong><span>v{version} · Despical</span>', '<strong>SLIME MC</strong><span>v{version} · Community Edition</span>', 'menü sürüm metni')
menu = replaceRequired(menu, "external('https://launcher.despical.dev')", "external('https://slime-mc-backend.onrender.com')", 'web sitesi bağlantısı')
menu = replaceRequired(menu, "external('https://github.com/Despical/GreenLauncher')", "external('https://github.com/muhammedturhan107-sys/SLIME-MC')", 'kaynak kodu bağlantısı')
write('src/renderer/src/LauncherMenu.tsx', menu)

let slides = read('src/renderer/src/hero-slides.ts')
slides = slides.replaceAll('Yeni bir dünya', 'SLIME dünyasına').replaceAll('seni bekliyor.', 'hoş geldin!').replaceAll('Macerana kaldığın yerden devam et. Profilini seç ve oynamaya başla.', 'SLIME MC ile Minecraft macerana devam et. Profilini seç ve oyna.')
write('src/renderer/src/hero-slides.ts', slides)

const update = 'owner: muhammedturhan107-sys\nrepo: SLIME-MC\nprovider: github\nupdaterCacheDirName: slime-mc-launcher-updater\n'
write('src/main/app-update.yml', update)

console.log('SLIME MC marka ve yatay tema yamaları uygulandı.')
