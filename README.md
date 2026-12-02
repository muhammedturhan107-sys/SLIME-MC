# SLIME MC V3.0.0 — Özel launcher ve yönetim platformu

SLIME MC, MojoLauncher tabanlı Android Minecraft Java başlatıcısıdır. Bu depo, ilk halka açık V1.0.0 sürümünün kaynaklarını ve sunucu tarafı servislerini içerir.

## V1.0.0 temel paketi
- SLIME MC marka kimliği, koyu tema ve özel ana ekran.
- Türkçe launcher kaynakları.
- Minecraft Java 1.21.11 için Türkçe kaynak paketi kurulumu.
- Özel mobil kontrol haritası ve mevcut kontrol dosyasını yedekleyerek yükseltme.
- SLIME MC duyuru servisi ve yönetim paneli.
- Sunucu/oyun kataloğu için Modrinth ve CurseForge arama istemcisi altyapısı.

## Yönetim ve destek servisleri
- Web panelinden admin.txt dosyası veya ayrı uzun yönetici koduyla ana yönetici girişi.
- Yetkili hesapları için tek seferlik erişim kodu oluşturma ve yetki iptali.
- Oyuncu çökme raporlarını alma ve web panelinde inceleme.
- Launcher sürüm manifesti yayınlama.

## Önemli kapsam notu
Pterodactyl ve DNS sağlayıcı bilgileri sunucu ortamında yapılandırılmadan gerçek sunucu tahsisi ve .slimc.net DNS kaydı çalışmaz. Modpack'lerin otomatik kurulumu, plugin'lerin uzak sunucuya yüklenmesi, tam otomatik APK güncellemesi ve cihaz üzerinde performans/stabilite testleri henüz tamamlanmış özellikler değildir. Bunlar ayrı entegrasyon, altyapı ve gerçek cihaz testleri gerektirir. Bu nedenle V1.0.0 etiketi ilk halka açık paket kimliğidir; her planlanan modülün hazır olduğu iddiası değildir.

## Derleme
GitHub Actions içindeki `SLIME MC Android APK` iş akışı `:app_mojo:assembleDebug` göreviyle APK üretir. Backend için `SLIME MC Backend Check` iş akışı sözdizimi ve API duman testleri çalıştırır.


## Web yönetim paneli ve sunucu yönetimi
Web yönetim panelinde admin.txt girişi, duyuru yönetimi, güncelleme manifesti, yetkili hesapları, çökme raporları ve Pterodactyl üzerinden sunucu oluşturma/başlatma/durdurma/silme arayüzü bulunur. Gerçek sunucu oluşturma için `backend/README.md` içindeki sağlayıcı ortam değişkenleri gerekir. Sağlayıcı bağlanmadığında sistem sahte IP veya sahte sunucu üretmez.


## V3.0.0
- Yönetici paneli ve sunucu oluşturma kısayolları sürüm/profil seçiminin hemen altına, OYNA düğmesinden önce taşındı.
- LTW desteklenmediğinde, yalnızca cihazda Mesa kitaplıkları ve Vulkan gerçekten mevcutsa Zink'e otomatik geçiş denenir. Uyumluluk kontrolü devre dışı bırakılmaz.
- APK derlemesi ve cihazda gerçek oyun açılışı ayrı doğrulamalardır; cihaz testi yapılmadan kesin uyumluluk iddiası verilmez.
