# SLIME MC V1.0.0 — İlk halka açık sürüm

SLIME MC, MojoLauncher tabanlı Android Minecraft Java başlatıcısıdır. Bu depo, ilk halka açık V1.0.0 sürümünün kaynaklarını ve sunucu tarafı servislerini içerir.

## V1.0.0 temel paketi
- SLIME MC marka kimliği, koyu tema ve özel ana ekran.
- Türkçe launcher kaynakları.
- Minecraft Java 1.21.11 için Türkçe kaynak paketi kurulumu.
- Özel mobil kontrol haritası ve mevcut kontrol dosyasını yedekleyerek yükseltme.
- SLIME MC duyuru servisi ve yönetim paneli.
- Sunucu/oyun kataloğu için Modrinth ve CurseForge arama istemcisi altyapısı.

## Yönetim ve destek servisleri
- Web panelinden admin.txt ile ana yönetici girişi.
- Yetkili hesapları için tek seferlik erişim kodu oluşturma ve yetki iptali.
- Oyuncu çökme raporlarını alma ve web panelinde inceleme.
- Launcher sürüm manifesti yayınlama.

## Önemli kapsam notu
Sunucu barındırma/orkestrasyon, tam mod indirme-kurulum arayüzü, launcher içindeki yetkili ekranı, otomatik çökme raporu gönderimi ve güvenli önbellek temizleme akışı henüz tamamlanmış özellikler olarak kabul edilmez. Bunlar ayrı entegrasyon, altyapı ve gerçek cihaz testleri gerektirir. Bu nedenle V1.0.0 etiketi ilk halka açık paket kimliğidir; her planlanan modülün hazır olduğu iddiası değildir.

## Derleme
GitHub Actions içindeki `SLIME MC Android APK` iş akışı `:app_mojo:assembleDebug` göreviyle APK üretir. Backend için `SLIME MC Backend Check` iş akışı sözdizimi ve API duman testleri çalıştırır.
