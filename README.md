# SLIME MC V3.0.0 — Android Minecraft Java Launcher

SLIME MC, MojoLauncher tabanlı Android Minecraft Java başlatıcısıdır. V3 sürümü, mevcut V2 arayüzünü ve servislerini koruyarak cihaz tanılama ve profil yedekleme araçlarını ekler.

## V3 yenilikleri
- Cihaz Analiz Merkezi: Android sürümü, desteklenen CPU ABI'leri, RAM durumu, launcher heap sınırı ve Android OpenGL ES üretici/renderer/sürüm bilgisini gösterir.
- Tanı raporu: Cihaz ve seçili Minecraft profili hakkındaki teknik bilgileri tek dokunuşla panoya kopyalar.
- Profil ayar yedeği: Seçili profilde bulunan options.txt, servers.dat, optionsof.txt ve optionsshaders.txt dosyalarını uygulamanın özel yedek klasörüne ZIP olarak kaydeder. Dünya kayıtları ve mod JAR dosyaları bu yedeğe dahil edilmez.
- Türkçe arayüz, özel kontroller, duyurular, sunucu durumu ve Modrinth/CurseForge kataloğu korunur.

## Uyumluluk notu
Cihaz Analiz Merkezi Android OpenGL ES bağlamını ölçer. Minecraft'ın kendi LWJGL/GL4ES katmanı, LTW (load-time weaving) veya belirli bir Minecraft sürümü için çalışma garantisi vermez. Bu alanlar gerçek oyun başlatma testi gerektirir.

## Derleme ve test
GitHub Actions içindeki SLIME MC Android APK iş akışı tam runtime APK'sını üretir; ZIP bütünlüğü, APK imzası ve paket metaverisi kontrol edilir. SLIME MC Backend Check Node.js sözdizimi ve API duman testlerini çalıştırır.

## Backend ve sunucu oluşturma
Yönetim paneli, duyurular, yetkili erişimi, çökme raporları, CurseForge proxy ve Pterodactyl yönetimi backend'de bulunur. Gerçek sunucu tahsisi için backend/README.md içindeki sağlayıcı ortam değişkenleri gerekir. Pterodactyl/Cloudflare yapılandırması yoksa uygulama sahte sunucu veya IP üretmez.
