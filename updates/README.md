# SLIME MC Mini Update altyapısı

Bu klasör, launcher'ın küçük güncellemeleri için kullanılan sürüm manifestini tutar.

## Güncelleme politikası

- Kontrol profilleri, sunucu listesi, tema ayarları, arka plan/görsel varlıkları ve metin yapılandırmaları ayrı ZIP paketleri olarak yayınlanabilir.
- Her paket için SHA-256, hedef sürüm, paket boyutu ve indirme adresi manifestte tanımlanmalıdır.
- Launcher paketi indirmeden önce manifesti almalı; indirme bitince SHA-256 kontrolü yapmalı ve dosyayı atomik biçimde etkinleştirmelidir.
- Küçük içerik güncellemeleri otomatik indirilebilir.
- APK, yerel kod, Java/native kitaplık veya Android manifest değişiklikleri içeren güncellemeler tam uygulama güncellemesi gerektirir ve kullanıcı onayı ister.
- Eski ayarlar için yedek tutulmalı; başarısız uygulamada önceki paket geri yüklenmelidir.

## Güvenlik

- APK içine GitHub kişisel erişim anahtarı, parola veya yönetici token'ı gömülmez.
- Yönetici yayınlama yetkisi sunucu tarafında tutulmalıdır. İstemciye yalnızca salt okunur manifest ve indirme bağlantıları verilir.
- İndirilen her paket SHA-256 ile doğrulanır. Manifest HTTPS üzerinden alınır.

## Yönetici yayınlama akışı

1. Güncellenecek dosyaları updates/payload klasörüne ekle.
2. Paket içeriğini ve değişen dosyaları kontrol et.
3. Paket ZIP'ini yayınla; SHA-256 ve boyutunu manifestte tanımla.
4. Manifesti güncelle ve sürümü yayınla.

Bu ilk aşama manifest ve güvenli yayın politikasını kurar. Otomatik indirme/uygulama istemcisi ve uygulama içi yönetici yayınlama paneli henüz etkin değildir; ayrı kod aşamasında tamamlanacaktır.
