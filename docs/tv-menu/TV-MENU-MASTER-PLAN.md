# Halfway Cafe TV Menü: Ana Plan

Son güncelleme: 22 Aralık 2026

| Faz | Durum |
|---|---|
| TV-01 Analiz ve plan | Onaylandı |
| TV-02 Temel yayın | Tamamlandı, tasarım incelemesi bekliyor |
| TV-03 Yönetim paneli | Onay bekliyor |
| TV-04 Medya ve diğer modlar | Başlamadı |
| TV-05 Gerçek cihaz ve yayına hazırlık | Başlamadı |

Bölüm 1–4, TV-01 sırasındaki durumu anlatır.

## Özet

- **TV-02 bu mimariyle tamamlandı.** Yeni tablo, migration, npm paketi veya Firebase gerekmiyor.
- **Fiyatlar tek kaynaktan gelir.** TV, QR menünün kullandığı `getQrMenuData()` fonksiyonunu kullanır. Admin panelindeki fiyat değişikliği en geç yaklaşık 20 saniyede TV'ye yansır.
- **Ayarlar `site_settings` tablosunda tek bir JSON satırı olarak durur.** Satır yokken TV varsayılan ayarlarla çalışır.
- **Cami TV App'ten mantık alınır, bileşenler kopyalanmaz.** En değerli parçalar slayt sayacı, bozuk görselden kurtarma ve ekran ölçekleme mantığıdır. Üç davranış bilerek değiştirilir (bölüm 3).
- **Yayın cihazı kararı verildi:** Android / Google TV üzerinde Fully Kiosk Browser (bölüm 5.8).
- **Bekleyen onay:** TV-03'te veritabanına yazma izni (bölüm 10).

## 1. Projelerin mevcut durumu

### 1.1 Halfway Cafe

İncelenen sürüm: `master`, `77bb98e` (GitHub ile aynı).

| Konu | Durum |
|---|---|
| Altyapı | Next.js 14.2.35 App Router, React 18, Tailwind 3, Supabase, Vercel (`dub1`) |
| Canlı menü | 11 aktif kategori, 108 aktif ürün |
| Fiyat yapısı | Tek fiyat. İstisna: 14 sandviç ürününün Roll, Sandwich ve Baguette fiyatları var |
| QR menü | `/qr-menu`, her istekte Supabase'den okur. Hata olursa eski veya sahte fiyat göstermez |
| Ayarlar | `site_settings`: `key` (benzersiz), `value` (text). Canlıda 11 anahtar var |
| Yetki | `/admin` middleware'i `app_metadata.role = halfway_admin` ister |
| Görsel yükleme | **Master'da yok.** Admin formları yalnızca URL veya `cloudinary/...` referansı kabul ediyor |
| Cloudinary | Paylaşılan hesap, Strict Transformations açık. Görsel adresleri sunucuda imzalanıyor |

Planı etkileyen üç bulgu:

1. **`supabase/schema.sql` güncel değil.** Üretimde kullanılan `resolve_public_image_asset` fonksiyonu ve ek fiyat sütunları dosyada yok. RLS'yi sıkılaştıran SQL yalnızca `release/phase-8s-o` dalında. Bu politikaların üretimde etkin olduğunu kod yorumları söylüyor, ancak doğrudan doğrulanmadı.
2. **Tamamlanmış bir yükleme hattı `release/phase-8s-o` dalında duruyor (`8cb975f`).** Olduğu gibi alınamaz: Next 16 ve React 19'a geçiş içeriyor, `sharp` ile `cloudinary` paketlerini ekliyor, animasyonlu dosyaları reddediyor, GIF kabul etmiyor ve dosyayı 4 MB ile sınırlıyor.
3. **`.env.local` canlı menü verisine bağlı.** Yerelde admin panelinden "Kaydet"e basmak üretim verisini değiştirir.

### 1.2 Cami TV App

İncelenen sürüm: `feature/tv-rotation-01`, `b7edbc0`. Yerel kopya GitHub'daki daldan (`75f9dcb`) ileride. Çalışma klasöründe `functions/` altında kaydedilmemiş değişiklikler var, ancak `src/` temiz. Projede hiçbir şey değiştirilmedi.

| İhtiyaç | Mevcut çözüm |
|---|---|
| Tam ekran | Sayfa kaydırması kilitleniyor. Tarayıcı tam ekranı ve ekran uyku engeli **yok**, kiosk tarayıcısına güveniliyor |
| Çözünürlük | 16:9 sahne JavaScript ile hesaplanıyor, **en fazla 1920 px** |
| Uzaktan mod | Firestore `onSnapshot`, hata olursa 1 saniyede yeniden abonelik |
| Rotasyon | Tek zamanlayıcılı, saati dışarıdan verilen, testli denetleyici |
| Slaytlar | Dizi sırası, slayt başına 3–300 saniye, sonraki görseli önceden yükleme |
| Bozuk görsel | Atlanıyor. 60 saniyede bir yeniden deneme **yalnızca rotasyon modunda** çalışıyor |
| QR | `qrcode.react` paketi |
| Eski sürüm | HTML için `no-cache`. Bu yalnızca sayfa yeniden açıldığında işe yarar, açık kalan TV kendini yenilemez |

## 2. Yeniden kullanılabilecek kodlar

### Halfway Cafe'den, değiştirmeden

| Kod | TV'deki görevi |
|---|---|
| `getQrMenuData()` | Aktif kategori, ürün ve fiyatların tek kaynağı |
| `getQrMenuPriceOptions()`, `formatQrMenuPrice()` | Fiyat çeşitleri ve £ biçimi |
| `createLivePublicServerClient()` | Önbelleksiz ayar okuma |
| `signCloudinaryDeliveryPath()` | Görsel adresi imzalama |
| `hasHalfwayAdminClaim()`, `createServerComponentClient()` | Kaydetme ve yükleme yetkisi |
| `AdminShell`, middleware | Mobil uyumlu admin çerçevesi ve giriş koruması |

### Cami TV App'ten, küçük değişiklikle

| Kod | Değişiklik |
|---|---|
| `createSlideClock` | Yok, doğrudan taşınabilir |
| `normalizeSlideImages`, süre sınırlama | Alan adları ve medya bilgileri |
| `useTvViewportLock` | `#root` yerine `html` ve `body` |

### `release/phase-8s-o` dalından

`requireHalfwayAdmin()` ve `sanitizeAssetFilename()` küçük ve bağımsız oldukları için alınabilir. Dalın geri kalanı alınmaz.

## 3. Uyarlanması gereken kodlar

| Cami kodu | Halfway'de değişecek davranış | Neden |
|---|---|---|
| `tvViewportLayout.ts:31` | 1920 px üst sınırı kaldırılır. Ölçüler `sahne genişliği / 1920` birimiyle hesaplanır | Mevcut haliyle 3840 px'lik görünümde sahne ortada küçük kalır |
| `tvFirestoreState.ts:154` | Hata olunca örnek veriye dönülmez, **son başarılı veri korunur** | Müşteriye yanlış fiyat gösterilmemeli |
| `DonationDisplayLayout.tsx:208` | Bozuk görseli yeniden deneme bütün modlarda çalışır | Geçici bir kesintide slayt kalıcı olarak kaybolmamalı |
| `DonationDisplayLayout.tsx:106` | Sonraki slayta, görsel gerçekten yüklendikten sonra geçilir | Yavaş internette boş ekran görünmesini önler |
| `tvRotationState.ts` | Tek zamanlayıcı ve test edilebilir saat yaklaşımı korunur, iki aşamalı yapı yerine oynatma listesi kullanılır | Dört modu tek mekanizma yönetir, slayt seti ortadan kesilmez |
| `startTvDisplayModeSync` | Firestore aboneliği yerine düzenli sorgulama | Firebase taşınmıyor |
| `TvDisplayControlSection.tsx` | Mod kartları fikri korunur, arayüz Halfway admin stiliyle yazılır | Farklı tasarım sistemi |

**Taşınmayacaklar:** Firebase ve Firestore, namaz vakitleri, hava durumu, hicri takvim, duyuru bandı, bağış tasarımı, imzasız Cloudinary yükleme ayarı ve service worker. Service worker bütün siteyi kapsadığı için ana siteyi de etkiler.

## 4. Yeni geliştirilecek bileşenler

1. **TV ayar modeli:** varsayılanlar, doğrulama ve bozuk JSON'a dayanıklılık.
2. **TV durum adresi:** `GET /api/tv/state`. Ayar, menü, imzalı medya adresleri ve uygulama sürümünü tek yanıtta verir.
3. **Menü sayfalama:** seçilen ürünleri okunabilir ekranlara böler.
4. **Oynatma listesi:** dört modu tek mekanizmayla yürütür.
5. **TV sahnesi:** hem `/tv` hem admin önizlemesi aynı bileşeni kullanır.
6. **Admin sayfası:** `/admin/tv-menu`.
7. **İmzalı medya yükleme:** tarayıcıdan doğrudan Cloudinary'ye.

## 5. Önerilen mimari

### 5.1 Veri akışı

```text
Admin (telefon)
  ├─ Ayarlar ── server action ──> site_settings ("tv_config:main")
  └─ Görsel ─── sunucudan imza ─> tarayıcı ──> Cloudinary (halfway-cafe/tv/...)

categories + menu_items ─┐
site_settings ───────────┼─> /tv (ilk açılış) ve /api/tv/state (20 saniyede bir) ─> TV
Cloudinary imzalama ─────┘
```

### 5.2 Ayarların saklanması

`site_settings` yeterli: benzersiz anahtarı var, `value` alanı JSON metni taşıyabilir ve admin paneli zaten bu tabloya yazıyor. Mevcut ayar sayfası yalnızca kendi anahtarlarını kaydettiği için TV satırını ezmez.

Tablo herkese açık okunur. Bu nedenle ayarlara gizli bilgi yazılmaz.

TV-02'de uygulanan model:

```ts
interface TvConfig {
  schemaVersion: 1;
  mode: "menu" | "menu-media" | "rotation" | "slideshow"; // şimdilik hepsi menü gösterir
  categorySlugs: string[];      // boş = bütün aktif kategoriler
  hiddenItemIds: string[];      // yeni ürünler kendiliğinden görünür
  showDescriptions: boolean;    // varsayılan: true
  showQr: boolean;              // varsayılan: true
  menuPageSeconds: number;      // 5–120, varsayılan: 20
}
```

Kullanılmayan alanlar önceden eklenmedi. TV-03 `template`, `textSize` ve `accent` alanlarını, TV-04 `slidesPerBreak` ile `slides` alanlarını ekler. Medya hazır olunca varsayılan mod `menu-media` olur.

Bir slayt kaydı `publicId`, `version`, `format`, `width`, `height`, `durationSeconds` (3–300) ve `enabled` alanlarını taşır. Dizi sırası gösterim sırasıdır.

**Birden fazla TV:** ileride `tv_config:bar` satırı ve `/tv?screen=bar` adresi yeterli olur. İlk sürümde yalnızca `main` desteklenir ve cihaz yönetimi yapılmaz.

### 5.3 Güncelleme yöntemi: 20 saniyelik sorgulama

| Seçenek | Değerlendirme |
|---|---|
| **Sorgulama (öneri)** | Veritabanı değişikliği gerektirmez. Ayar ve fiyatı birlikte günceller. İnternet dönünce kendiliğinden düzelir |
| Supabase Realtime | Daha hızlıdır, ancak üretimde yayın ayarı değişikliği ve ayrı bağlantı yönetimi ister |

12 saat açık bir TV günde yaklaşık 2.160 istek yapar. Yanıt öncekiyle aynıysa ekran yeniden çizilmez ve slayt sayaçları sıfırlanmaz.

### 5.4 Yayın modları

| Mod | Davranış |
|---|---|
| Menu Only | Menü sayfaları sırayla gösterilir |
| **Menu + Media** (varsayılan) | Solda yaklaşık %66 menü, sağda yaklaşık %34 medya. İki alanın sayaçları ayrıdır |
| Rotation | Menü turu, ardından `slidesPerBreak` kadar tam ekran slayt, sonra yeniden menü |
| Slideshow Only | Yalnızca slaytlar |

- Menu + Media modunda medya sabit boyutlu, kendi içinde kırpılan bir kutudadır. Hareket ve geçişler menüyü kaydırmaz.
- Gösterilebilecek slayt yoksa bütün modlar Menu Only'ye döner.
- **108 ürünün tamamı tek ekrana okunabilir şekilde sığmaz.** Açıklamalarla birlikte Menu Only modunda 8 sayfa eder, tam tur 160 saniye sürer. Menu + Media daha dar olduğu için daha fazla sayfa gerektirir. Menünün hiç değişmemesi istenirse az sayıda kategori seçilmelidir. Admin paneli sayfa sayısını gösterir.
- Sandviçler üç fiyat sütunlu tablo olarak gösterilir.
- Bir kategorinin bütün ürünlerinde aynı olan açıklama, başlığın altında bir kez gösterilir.
- QR menüdeki alerjen uyarısının kısa hali ekranın altında yer alır.

### 5.5 Medya ve animasyon

**Yükleme.** Sunucu, yetki kontrolünden sonra tek dosyalık bir imza üretir. Tarayıcı dosyayı doğrudan Cloudinary'ye gönderir. Böylece Vercel'in varsayılan 4,5 MB istek sınırına takılmaz ve yeni paket gerekmez. Dosya adı `halfway-cafe/tv/<ad>--<uuid>` olur ve var olan dosyanın üzerine yazılmaz.

**Mevcut görsel kayıt tablosu (`image_assets`) kullanılmaz.** Migration'a göre GIF'i ve 4 MB üzerini kabul etmiyor. Gerekli bilgiler TV ayarındaki slayt kaydında durduğu için migration ihtiyacı kalkar.

**Gösterim.** `c_limit,w_<genişlik>/q_auto/f_webp,fl_awebp` dönüşümü imzalanarak kullanılır. Cloudinary'nin herkese açık demo hesabında denendi:

| Kaynak | Sonuç |
|---|---|
| 6,6 MB GIF, 200 px'e küçültme | 389 KB animasyonlu WebP, 140 karenin tamamı korundu |
| Aynı GIF, `fl_awebp` olmadan | Aynı sonuç, animasyon yine korundu |
| Sabit JPG, aynı dönüşüm | Normal sabit WebP |

Mevcut `f_webp` animasyonu bozmuyor. `fl_awebp`, belgelenmiş davranış olduğu için açıkça ekleniyor. Halfway'in kendi hesabında imzalı adresle deneme TV-04'ün ilk adımıdır.

Görseller `next/image` üzerinden geçirilmez. Genişlik sabit görselde en fazla 1920 px, animasyonda en fazla 1280 px olur. Yazılar 4K'da tarayıcı tarafından net çizilir.

### 5.6 Kesinti ve sürüm yönetimi

- **İnternet kesilirse:** son doğrulanmış menü kalır. Art arda iki başarısız denemeden sonra küçük bir bildirim çıkar. Deneme 10 saniyede bir sürer.
- **Bir saat veri alınamazsa:** fiyatlar kaldırılır, müşteri personele yönlendirilir. Bağlantı dönünce menü kendiliğinden gelir.
- **İlk açılışta veri yoksa:** aynı personel yönlendirme ekranı görünür. `src/data/menu.ts` içindeki örnek fiyatlar asla kullanılmaz.
- **Yeni sürüm yayınlanırsa:** yanıttaki sürüm açık sayfanınkinden farklıysa TV bir kez yenilenir. Önce `/tv` sayfasının açılabildiği denenir. Her sürüm için en fazla bir yenileme yapılır, böylece döngü oluşmaz. Sürüm bilgisi Vercel'in `VERCEL_GIT_COMMIT_SHA` değişkeninden gelir.
- **Sınır:** TV internet yokken kapatılıp açılırsa sayfa yüklenmez. Fully Kiosk Browser'ın ağ dönünce yeniden yükleme ayarı bunun için kullanılır, TV-05'te doğrulanır.

### 5.7 Site arayüzünden ayırma

- `AppChrome` ve `CookieBanner`, `/tv` adresinde admin sayfalarında olduğu gibi devre dışı kalır. Kök düzeni bölmek bütün genel sayfaları taşımayı gerektirirdi, bu nedenle seçilmedi.
- `/tv`, `noindex` olur ve sitemap'e eklenmez.
- Google Analytics, TV sayfasında Google'ın devre dışı bırakma bayrağıyla kapatılır. Genel sayfaların analytics kodu değişmez.
- Marka yazı tipleri TV sayfasında ayrıca uygulanır. `globals.css` yazı tipi değişkenlerini ezdiği için genel sitede bu yazı tipleri şu anda yüklenmiyor. Genel siteye dokunulmadı.

### 5.8 Yayın cihazı: Fully Kiosk Browser

Cami TV App ile aynı yöntem kullanılır.

- Cihaz: Android / Google TV üzerinde Fully Kiosk Browser.
- Yayın adresi: `https://halfwaycafe.co.uk/tv`
- Tam ekran, otomatik açılış ve ekranı açık tutma Fully Kiosk Browser'ın görevidir. Web uygulamasında ayrıca geliştirilmez.
- Güncel Android WebView hedeflenir. Tizen veya webOS uygulaması ve eski TV tarayıcısı uyumluluğu kapsam dışıdır.
- Televizyonun marka ve modeli ön koşul değildir. Gerçek cihaz uyumluluğu TV-05'te doğrulanır.

## 6. Önerilen dosya yapısı

```text
src/
  app/
    tv/page.tsx                       TV-02
    api/tv/state/route.ts             TV-02
    admin/tv-menu/page.tsx            TV-03
    admin/tv-menu/actions.ts          TV-03: kaydetme, TV-04: yükleme imzası
  components/
    tv/TvClient.tsx                   TV-02: sorgulama, sürüm, sayfa sayacı
    tv/TvStage.tsx + .module.css      TV-02: ölçeklenen sahne ve ilk şablon
    tv/TvMediaPanel.tsx               TV-04
    admin/tv/...                      TV-03
    admin/AdminSidebar.tsx            TV-03: bir menü satırı
    layout/AppChrome.tsx              TV-02: /tv istisnası
    CookieBanner.tsx                  TV-02: /tv istisnası
  lib/tv/
    tv-config.ts        + test        TV-02: ayar ve doğrulama
    tv-menu-pages.ts    + test        TV-02: filtreleme ve sayfalama
    tv-sync.ts          + test        TV-02: bağlantı, bayat veri, sürüm
    tv-state.server.ts                TV-02: veri toplama
    tv-playlist.ts      + test        TV-04
    tv-media-core.ts    + test        TV-04
public/images/tv/qr-menu.svg          TV-02: sabit QR
```

QR hedefi sabit (`https://halfwaycafe.co.uk/qr-menu`) olduğu için tek bir SVG dosyası yeterlidir.

## 7. Uygulama fazları

Her faz sonunda durulur ve onay beklenir. Push ve deployment yapılmaz.

### TV-02: Temel yayın
- Ayar modeli, menü sayfalama, durum adresi, `/tv` sayfası, Menu Only modu, bir şablon ve QR.
- Site arayüzünden ayırma, son veriyi koruma, sürüm yenileme.
- **Kabul:** `/tv` canlı fiyatları gösterir, 720p, 1080p ve 4K'da taşma olmaz, kesintide içerik ekranda kalır. Veritabanına yazılmaz.

### TV-03: Yönetim paneli
- Mod, kategori, ürün gizleme, şablon, yazı boyutu, renk ve QR ayarları.
- Üç şablon, canlı önizleme ve kaydetme.
- **Kabul:** telefondan kaydedilen ayar en geç yaklaşık 20 saniyede TV'de görünür. Yetkisiz kullanıcı kaydedemez.

### TV-04: Medya ve diğer modlar
- Önce tek bir animasyonlu dosyayla Halfway Cloudinary hesabında deneme.
- Yükleme, sıralama, süreler, Menu + Media, Rotation ve Slideshow Only.
- **Kabul:** GIF ve Animated WebP hareketli oynar, bozuk görsel yayını durdurmaz, medya menüyü kaydırmaz.

### TV-05: Gerçek cihaz ve yayına hazırlık
- Gerçek TV'de okunabilirlik, bellek ve uzun süreli çalışma kontrolü.
- Kısa kullanım kılavuzu ve yayın kontrol listesi.
- **Kabul:** TV bir iş günü boyunca kesintisiz çalışır.

## 8. Gerçek teknik riskler

| Risk | Etki | Önlem |
|---|---|---|
| Cihazdaki Android WebView güncel olmayabilir | Düzen beklenenden farklı görünebilir | WebView güncel tutulur, TV-05'te gerçek cihazda kontrol edilir |
| Büyük animasyonlar TV belleğini zorlar | Takılma veya tarayıcının kapanması | 1280 px sınırı, aynı anda en fazla iki görsel, TV-05'te uzun süreli test |
| Cloudinary planının animasyon sınırları. İkincil kaynaklara göre ücretsiz plan 10 MB ve toplam 50 megapiksel | 1280×720 animasyon yaklaşık 54 karede sınıra ulaşır | TV-04 öncesi hesabın gerçek limitine bakmak. Öneri: 960×540, birkaç saniyelik döngü |
| Yerel geliştirme canlı veriye bağlı | Test kaydı üretimi değiştirir | TV-02 yalnızca okur. TV-03 için ayrı izin istenir |
| RLS yazma politikaları doğrulanmadı | Yetki varsayımı yanlış olabilir | TV-03'ten önce `pg_policies` salt okunur sorguyla kontrol edilir |
| Tek bir geçersiz fiyat bütün menü okumasını durdurur | TV eski veride kalır | Bilinçli olarak korunur: yanlış fiyat göstermekten güvenlidir. Admin paneli uyarı gösterir |
| `AppChrome` ortak bileşendir | Genel sayfalarda gerileme | Değişiklik yalnızca `/tv` koşuludur, ana sayfa ve QR menü kontrol edilir |

## 9. Test stratejisi

Yalnızca değişen ve doğrudan etkilenen kod test edilir.

| Tür | Kapsam |
|---|---|
| Birim (Node test runner) | Ayar doğrulama, sayfalama, oynatma sırası ve sayaç, bozuk görsel atlama, medya adresi ve yükleme kuralları |
| Tip ve lint | `tsc --noEmit` ve değişen dosyalarda ESLint |
| Tarayıcı | `/tv`: 1280×720, 1920×1080, 3840×2160. `/admin/tv-menu`: 390 px telefon |
| Kesinti | Ağ kapatılıp açılır, son içeriğin kaldığı ve kendiliğinden düzeldiği görülür |
| Gerileme | `/`, `/qr-menu` ve `/admin/dashboard` için kısa görsel kontrol |
| Gerçek cihaz | TV-05'te kullanılacak televizyonda |

Örnek komut:

```bash
node --no-warnings --experimental-strip-types --test src/lib/tv/*.test.ts
```

`next dev` ve `next build` aynı anda çalıştırılmaz, README'ye göre `.next` klasörünü bozabilir.

## 10. TV-02 sonucu ve sonraki kararlar

TV-02, Menu Only modunu canlı menüyle çalıştırır. Veritabanına ve Cloudinary'ye yazılmadı.

| Kontrol | Sonuç |
|---|---|
| QR menüyle karşılaştırma | 108 ürün, aynı sıra, ad ve fiyatlar |
| 1280×720, 1920×1080, 3840×2160 | Taşma ve kaydırma çubuğu yok |
| 960×540, 2x yoğunluk (Android TV'de sık görülen görünüm) | Taşma yok |
| Fiyat değişikliği | Sayfa sayacı sıfırlanmadan yansır |
| Kesinti, bir saat sınırı, toparlanma | Beklendiği gibi |
| Sürekli farklı sürüm bildiren sunucu | Tek yenileme |

| Karar | Ne zaman gerekli | Öneri |
|---|---|---|
| Test için veritabanına yazma izni | TV-03 öncesi | Canlı TV'yi etkilemeyen tek bir `tv_config:dev` satırı |
| Cloudinary'ye deneme dosyası yükleme izni | TV-04 öncesi | Tek küçük animasyonlu dosya |

## Kaynaklar

- [Cloudinary: Animated images](https://cloudinary.com/documentation/animated_images)
- [Cloudinary: Transformation reference](https://cloudinary.com/documentation/transformation_reference)
- [Cloudinary limitleri, ikincil kaynak](https://www.activepieces.com/blog/cloudinary-api-guide-rate-limits-and-credits-2026)
- [Vercel Functions limits](https://vercel.com/docs/functions/limitations)
