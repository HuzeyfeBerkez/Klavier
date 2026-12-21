# Klavier

Minimalist, siyah-beyaz tasarımlı, tamamen **offline** çalışan interaktif piyano eğitmeni ve Windows masaüstü uygulaması.

## Özellikler

- **88 Tuşlu Çok Katmanlı Grand Piano Sesi**: `darosh/samples-piano` (Salamander Grand Piano V3 — OGG) kaynağından 5 gerçek dinamik katman (`v2`, `v5`, `v8`, `v12`, `v15` — 150 orijinal OGG kaydı) ile tuş basma şiddetine (velocity) duyarlı, filtresiz doğal piyano sesi ve Sustain Pedal (MIDI CC 64) desteği.
- **Web MIDI API Desteği**: USB-MIDI dijital piyanoları (tüm kanallar) otomatik algılar; canlı nota monitörü ve gerçek zamanlı tepki sunar.
- **Bekleme Modu (Wait Mode) & El Seçimi**: Doğru tuşa basana kadar akışı bekletme, **İki El / Sağ El / Sol El** seçimi ve tek el modunda diğer elin otomatik eşliğini açıp kapatabilme.
- **Şelale & Porte Görünümleri**: Parıltılı düşen notalar (**Şelale**) ve Sol/Fa anahtarlı klasik Büyük Porte (**Porte**) nota okuma görünümü.
- **Değiştirilebilir Nota Gösterimi**: `C D E` ve `Do Re Mi` arasında anında geçiş.
- **BPM / Hız Kontrolü & Kalıcı MIDI Kütüphanesi**: `%25`–`%150` arası perde bozulmadan hız ayarı ve sürükle-bırak `.mid` dosyalarını tarayıcının IndexedDB deposunda kalıcı saklama.
- **Ses Modu & Dahili Discord Mikseri**: `Uygulama Sesi / Piyano Sesi` geçişi ve VB-Cable üzerinden tek tıkla mikrofon + piyano yayını (`DC Yayın`).
- **%100 Offline Masaüstü Uygulaması**: [Klavier.exe](./Klavier.exe), Microsoft Edge WebView2 ile yerel sunucu gerektirmeden doğrudan çalışır.

## Çalıştırma

Windows'ta doğrudan `Klavier.exe` dosyasına çift tıklayarak başlatabilirsiniz (Microsoft Edge WebView2 Runtime gerektirir).

## Proje Yapısı

- `Klavier.exe` — Sunucusuz Windows WebView2 masaüstü başlatıcısı (`libs/desktop/KlavierApp.cs`)
- `index.html`, `style.css` — Ana arayüz ve monokrom tasarım
- `audio.js` — 5 katmanlı 88 tuşlu Tone.js OGG piyano motoru ve dahili Discord mikseri
- `midi.js` — Standart MIDI (.mid) ayrıştırıcısı, hazır demo parçalar ve Web MIDI API denetleyicisi
- `canvas.js` — Şelale görünümü ve interaktif piyano klavyesi
- `sheet.js` — Akan Büyük Porte (Grand Staff) motoru
- `storage.js` — IndexedDB MIDI kütüphanesi ve yerel ayar kalıcılığı
- `assets/piano/` — 5 dinamik katmanlı Salamander Grand Piano V3 OGG örnekleri (`CC BY 3.0`, Alexander Holm)
- `libs/` — Yerel `Tone.js`, `tailwind.js`, WebView2 bileşenleri ve masaüstü kaynak kodu
