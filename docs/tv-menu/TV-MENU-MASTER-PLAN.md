# Halfway Cafe TV Menü: Ana Plan

Son güncelleme: 22 Aralık 2026

| Faz | Durum |
|---|---|
| TV-01 Analiz ve plan | Onaylandı |
| TV-02 Temel yayın | Tamamlandı. Sayfalama ve rotasyonu TV-03'te kaldırıldı |
| TV-03 Üç ekranlı sabit menü ve yönetim paneli | Tasarım yönü onaylandı |
| TV-04 Hareketli görseller ve son tasarım | Yerelde hazır |
| TV-04B Admin kontrolleri ve gerçek Cloudinary denemesi | Admin kontrolleri yerelde hazır. Deneme onaylandı, ancak yapılamadı: `.env.local` içindeki Cloudinary anahtarları boş |
| TV-05 Reklam ve slayt sistemi | İşlevsel kapsamı onaylandı. Dönüşümlü reklam eklendi, yerelde hazır. Yeni özellik geliştirme durduruldu |
| TV-06 Gerçek cihaz ve yayına hazırlık | Başlamadı |

Bölüm 1–4, TV-01 sırasındaki durumu anlatır. Aşağıdaki kesin gereksinimlerle çelişen her ifadede bu gereksinimler geçerlidir.

## Kesin işletme gereksinimleri

İşletme sahibinin 22 Aralık 2026 tarihli düzeltmeleri ve TV-05 kararları:

- **Üç yatay televizyon vardır:** TV 1 85 inç, TV 2 ve TV 3 43 inç. Üçü birlikte bütün aktif ürünleri aynı anda ve sürekli gösterir.
- Her TV **sabit bir dijital menü panosudur**. Kategoriler, ürün adları, açıklamalar, fiyatların yeri ve kolonlar yerinde kalır. Menü hiçbir TV'de sayfa değiştirmez veya kaymaz.
- **Reklam yalnızca TV 2 ve TV 3'te gösterilebilir** (TV-05). TV 1 her zaman menüyü gösterir, bu nedenle menü üç ekrandan birden kalkamaz. İstenirse TV 2 ve TV 3 reklamı sırayla gösterir (Alternate Promotions).
- **Önce içerik gelir.** Ekranın yaklaşık %85–90'ı menü bilgisine ayrılır. Büyük dekoratif görsel, büyük logo ve gereksiz boşluk yoktur. Zemin koyu, kontrast yüksek, fiyatlar belirgin ve hizalıdır.
- Hareket eden tek şey küçük yemek fotoğrafı alanlarıdır. GIF ve Animated WebP daha sonra bu alanlara eklenir. Hareket metni, fiyatı ve yerleşimi etkilemez.
- **TV tasarımlarında QR kod yoktur.**
- Her TV'nin kendi yayın adresi ve admin panelinden değiştirilebilen kendi menü dağılımı vardır.
- Fiyatlar canlı menüden gelir. Veritabanında olmayan ürün veya fiyat kendiliğinden oluşturulmaz, işletme sahibine raporlanır.

## Özet

- **TV-02 bu mimariyle tamamlandı.** Yeni tablo, migration, npm paketi veya Firebase gerekmiyor.
- **Fiyatlar tek kaynaktan gelir.** TV, QR menünün kullandığı `getQrMenuData()` fonksiyonunu kullanır. Admin panelindeki fiyat değişikliği en geç yaklaşık 20 saniyede TV'ye yansır.
- **108 ürün üç sabit ekrana dağılır:** TV 1'de 60, TV 2'de 23, TV 3'te 25. Menüde sayfalama ve rotasyon yoktur (bölüm 5.4). TV 2 ve TV 3 isteğe bağlı olarak menüyle dönüşümlü reklam gösterebilir (bölüm 5.9).
- **Her TV'nin ayarı `site_settings` tablosunda ayrı bir JSON satırıdır.** Satır yokken TV varsayılan dağılımla çalışır.
- **Cami TV App'ten mantık alınır, bileşenler kopyalanmaz.** En değerli parçalar slayt sayacı, bozuk görselden kurtarma ve ekran ölçekleme mantığıdır. Üç davranış bilerek değiştirilir (bölüm 3).
- **Yayın cihazı kararı verildi:** Android / Google TV üzerinde Fully Kiosk Browser (bölüm 5.8).
- **Bekleyenler:** Cloudinary anahtarları (tek GIF denemesi onaylandı), gerçek kaydetme ve televizyon denemesi onayı (bölüm 10).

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
| `tvRotationState.ts` | Taşınmaz | Menü sabittir, rotasyon yoktur |
| `startTvDisplayModeSync` | Firestore aboneliği yerine düzenli sorgulama | Firebase taşınmıyor |
| `TvDisplayControlSection.tsx` | Mod kartları fikri korunur, arayüz Halfway admin stiliyle yazılır | Farklı tasarım sistemi |

**Taşınmayacaklar:** Firebase ve Firestore, namaz vakitleri, hava durumu, hicri takvim, duyuru bandı, bağış tasarımı, imzasız Cloudinary yükleme ayarı ve service worker. Service worker bütün siteyi kapsadığı için ana siteyi de etkiler.

## 4. Yeni geliştirilecek bileşenler

1. **TV ayar modeli:** varsayılanlar, doğrulama ve bozuk JSON'a dayanıklılık.
2. **TV durum adresi:** `GET /api/tv/state`. Ayar, menü, imzalı medya adresleri ve uygulama sürümünü tek yanıtta verir.
3. **Pano yerleşimi:** her TV'nin ürünlerini kendi ekranına yerleştirir.
4. **Görsel alanı:** yemek görsellerini sabit bir çerçeve içinde oynatır.
5. **TV sahnesi:** hem `/tv/1`–`/tv/3` hem admin önizlemesi aynı bileşeni kullanır.
6. **Admin sayfası:** `/admin/tv-menu`.
7. **İmzalı medya yükleme:** tarayıcıdan doğrudan Cloudinary'ye.

## 5. Önerilen mimari

### 5.1 Veri akışı

```text
Admin (telefon)
  ├─ Ayarlar ── server action ──> site_settings ("tv_config:1", "tv_config:2", "tv_config:3", "tv_promotions")
  └─ Görsel ─── sunucudan imza ─> tarayıcı ──> Cloudinary (halfway-cafe/tv/...)

categories + menu_items ─┐
site_settings ───────────┼─> /tv/N (ilk açılış) ve /api/tv/state?screen=N (20 saniyede bir) ─> TV N
Cloudinary imzalama ─────┘
```

### 5.2 Ayarların saklanması

`site_settings` yeterli: benzersiz anahtarı var, `value` alanı JSON metni taşıyabilir ve admin paneli zaten bu tabloya yazıyor. Mevcut ayar sayfası yalnızca kendi anahtarlarını kaydettiği için TV satırını ezmez.

Tablo herkese açık okunur. Bu nedenle ayarlara gizli bilgi yazılmaz.

Uygulanan model:

```ts
interface TvConfig {
  schemaVersion: 1;
  displayMode: "menu" | "slideshow" | "both"; // TV 1'de her zaman "menu"
  menuSeconds: number;          // reklamlar arasında menünün süresi, 10-900 saniye
  categorySlugs: string[];      // bu TV'deki kategoriler, pano sırasıyla
  itemOrder: string[];          // yalnızca TV'ye özel ürün sırası
  hiddenItemIds: string[];
  template: "charcoal" | "green" | "black";
  accent: "gold" | "orange" | "green";       // başlık rengi, "green" turkuazdır
  nameColor: "white" | "cream";
  priceColor: "gold" | "yellow" | "white";
  columns: 2 | 3 | 4 | null;    // null: en büyük yazıyı veren sayı seçilir
  columnWidths: number[];       // kolonların göreli genişliği, 80-130
  textSizes: { heading: number; name: number; description: number; price: number }; // 80-130
  photoSize: number;            // 80-130
  photoSide: "right" | "left";  // başlık yanındaki fotoğrafın tarafı
  showLogo: boolean;
  showDescriptions: boolean;
  showPhotoCards: boolean;      // set kahvaltılar, yoksa ilk 7 ürün fotoğraflı kart olur
  splitDrinks: boolean;         // içecekler Hot Drinks ve Cold Drinks olarak ayrılır
  media: TvMedia[];             // bu TV'ye yüklenen görseller ve atandıkları yer
  animate: boolean;             // kapalıyken yalnızca ilk kare gösterilir
  photoSeconds: number;         // aynı alanı paylaşan görsellerin süresi, 3-60 saniye
}
```

Başlangıç dağılımı:

| TV | Adres | Ayar anahtarı | Kategoriler | Ürün |
|---|---|---|---|---|
| TV 1, 85 inç | `/tv/1` | `tv_config:1` | Breakfast, Omelettes, Pancakes & Eggs, Lunch, Jacket Potatoes, Sides & Extras | 60 |
| TV 2, 43 inç | `/tv/2` | `tv_config:2` | Sandwiches, Burgers | 23 |
| TV 3, 43 inç | `/tv/3` | `tv_config:3` | Panini, Kids Menu, Drinks | 25 |

- `/tv` adresi `/tv/1` sayfasını açar. Başka ekran numaraları 404 döner.
- Üç TV ayarı ve reklam listesi (`tv_promotions`) tek istekte birlikte yazılır. Böylece bir kategori bir TV'den diğerine taşınırken yarım kayıt oluşmaz.
- Admin panelinde bir kategoriyi bir TV'de seçmek onu diğerlerinden kaldırır. Yüklenen görselleri ve gizlenen ürünleri de yeni TV'ye taşınır.
- Hiçbir TV'de görünmeyen aktif ürünler admin panelinde sayı ve adlarıyla listelenir. Siteye eklenen yeni bir **kategori** TV'ye kendiliğinden gelmez, bu listede görünür. TV'de olan bir kategoriye eklenen yeni **ürün** kendiliğinden görünür.

### 5.3 Güncelleme yöntemi: 20 saniyelik sorgulama

| Seçenek | Değerlendirme |
|---|---|
| **Sorgulama (öneri)** | Veritabanı değişikliği gerektirmez. Ayar ve fiyatı birlikte günceller. İnternet dönünce kendiliğinden düzelir |
| Supabase Realtime | Daha hızlıdır, ancak üretimde yayın ayarı değişikliği ve ayrı bağlantı yönetimi ister |

**Ocak 2027 değişikliği:** bu istekler artık veritabanına gitmez. Sunucu son gönderilen menüyü saklar. Fiyat ve ürün değişiklikleri TV'ye ancak Menu Items sayfasındaki **Send menu to TVs** düğmesine basılınca ya da TV ayarları kaydedilince gider. Yeni sürüm yayınlanınca menü bir kez yeniden okunur.

12 saat açık bir TV günde yaklaşık 2.160 istek yapar. Yanıt öncekiyle aynıysa ekran yeniden çizilmez ve slayt sayaçları sıfırlanmaz.

### 5.4 Sabit panolar

```text
TV 1 (85 inç)                              TV 2 ve TV 3 (43 inç)
┌ logo, ad ─────────── alerjen notu ┐      ┌ logo, ad ───── alerjen notu ┐
│ SET BREAKFASTS  Set 1 ... Set 7   │      │ BAŞLIK  [foto]│ BAŞLIK [foto]│
├────────┬────────┬────────┬────────┤      │ ürün ... fiyat│ ürün ... fiyat│
│ BAŞLIK │ BAŞLIK │ BAŞLIK │ BAŞLIK │      │ ürün ... fiyat│ ürün ... fiyat│
│ ürünler│ ürünler│ ürünler│ ürünler│      │ ...           │ foto şeridi  │
└────────┴────────┴────────┴────────┘      └───────────────┴──────────────┘
```

- **Yerleşim:** kategoriler bölünmeden 2–4 kolona dizilir. Sığan en büyük yazı seçilir, eşitlikte en az boşluk bırakan kolon sayısı kullanılır. Admin kolon sayısını ve genişliklerini kendisi de seçebilir. Yazı boyutu ayarları görelidir: yazı her zaman ekranı doldurur, bir bölüm büyüyünce diğerleri biraz küçülebilir.
- **Yazı boyutu:** ürün adları 1080p tasarımda TV 1'de 22, TV 2'de 39, TV 3'te 42 px'tir. Bu, gerçek ekranlarda yaklaşık 2,2 cm, 1,9 cm ve 2,1 cm yazı boyutu eder. Set Breakfasts başlığı TV 1'deki adları 24'ten 22 px'e indirdi. Alt sınır TV 1'de 20 (yaklaşık 2,0 cm), diğerlerinde 28 px'tir (yaklaşık 1,4 cm). Böylece TV 1'e yeni ürün eklemek için pay kalır.
- **Sığmayan kategori** panoya konmaz, admin paneli adını söyler ve kaydetmeyi engeller. TV 1 Canva modundayken yalnızca uyarı gösterilir (`tv-room.ts`). Kayıttan sonra menü büyürse geri kalan pano yayında kalır.
- **Fotoğraflar:** başlık yanında küçük bir fotoğraf, metnin altında yer kalırsa üçlü bir şerit bulunur. Fotoğraflar ekranın yaklaşık %8–9'unu kaplar. Her alan kendi zamanlayıcısıyla en fazla üç fotoğrafı yumuşak geçişle değiştirir. Stok fotoğraflar kullanılmaz.
- **Set Breakfasts:** set kahvaltılar ortak başlık altında "Set 1"–"Set 7" kısa adlarıyla gösterilir. Başlığın yanındaki "All set breakfasts include tea or coffee and 1 toast or bread." cümlesi, sitenin mobil kahvaltı sayfasında zaten yayında olan bilgidir. İki yer de `src/lib/menu-notes.ts` dosyasındaki aynı metni kullanır.
- **Sandviçler** tek satırda Roll, Sandwich ve Baguette sütunlarıyla gösterilir.
- **Renkler:** önerilen ve varsayılan görünüm antrasit zemin, turkuaz-yeşil başlık, beyaz ürün adı ve altın sarısı fiyattır. Diğer zeminler (koyu yeşil, siyah), başlık (altın, turuncu), ürün adı (krem) ve fiyat (açık sarı, beyaz) renkleri seçilebilir. Bütün birleşimlerde kontrast en az 4,5:1'dir.
- **Admin önizlemesi:** tek TV büyütülebilir veya üç TV 85:43 gerçek oranıyla birlikte görülebilir. "Use the recommended design on this TV" düğmesi tasarımı varsayılana döndürür; kategoriler, ürünler ve yüklenen görseller kalır.
- **İçecekler:** tek "Drinks" kategorisi TV'de Hot Drinks ve Cold Drinks başlıklarıyla gösterilir. Ayrım ürün adındaki kelimelere göre yapılır (tea, coffee, latte, hot ve benzeri; "iced" soğuk sayılır). Tanınmayan yeni bir içecek soğuk listede görünür. Veritabanı kategorisi değişmez ve ayar kapatılabilir.
- **Kısa adlar:** başlığın zaten söylediği kelime tekrarlanmaz, duvardaki menüde olduğu gibi ("Sandwiches" altında "Egg Sandwich" yerine "Egg"). Veritabanındaki ad değişmez.
- **Açıklamalar:** bütün ürünlerde aynı olan açıklama başlığın altında bir kez yazılır. Yalnızca adı tekrar eden açıklama gösterilmez. TV 3'te açıklamalar kapalıdır, çünkü genel ifadelerdir ("Cold canned drink.").

#### TV-DESIGN-V2 (tasarım onaylandı, yerelde, yayın onayı bekliyor)

`345096a` sürümü canlıdadır. Bu bölüm, yukarıdaki yerleşim, yazı boyutu, fotoğraf ve renk maddelerinin yerine geçecek yeni tasarımı anlatır.

- **Yerleşim:** noktalı çizgi yoktur. Fiyatlar ürün adına yaklaştırılır, artan genişlik fotoğraf sütunu olur (`listWidth`, `rail`). Sütuna yer kalmayan listelerde fotoğraflar satırların boş kısmına yerleşir (`spots`), kolonun altında yer kalırsa bir şerit eklenir. Boş yer, yazı genişliği tablosuyla hesaplanır (`tv-text.ts`).
- **Yazı boyutu:** ürün adları TV 1'de 22, TV 2'de 43, TV 3'te 44 px.
- **Set tabakları:** yuvarlak tabak görselleri CSS ile döner. Yazılar dönen öğenin dışındadır. Hız, yön ve açma/kapatma admin panelindedir.
- **Arka plan:** `TvBackdrop` tek küçük duman görselini büyütür ve yalnızca `transform` ile hareket ettirir. Hareket, yoğunluk ve isteğe bağlı kendi arka plan görseli (Canva) TV başına ayarlanır.
- **Görseller:** `public/tv` içindeki şeffaf görseller sitedeki fotoğraflardan yerelde üretildi, eşleşme `src/data/tv-cutouts.v1.json` dosyasındadır. Set tabakları üstten görünecek şekilde perspektif olarak düzeltildi. Birleştirilmiş görsel kullanılmaz: Set 5, kendi fotoğrafı eklenene kadar kafe logosunu gösterir. Üründe fotoğraf admin panelinden değişirse şeffaf görsel kullanılmaz, yeni fotoğraf gösterilir.
- **Yüklenen görseller:** her biri için çerçeveli, çerçevesiz veya yuvarlak tabak seçilir. Şeffaf PNG ve WebP kendiliğinden çerçevesiz gelir.
- **Kendi fotoğraflarımız:** 16 ürünün gerçek fotoğrafı `public/tv/own` içindedir. Yalnızca arka plan, ışık, renk ve kadraj düzenlendi. Diğer ürünler geçici olarak sitedeki görseli kullanır. Liste: [TV-MISSING-PHOTOS.md](TV-MISSING-PHOTOS.md).
- **Ürün fotoğrafları:** Media bölümündeki "Photo of each product" panelinde 108 ürünün her birinin görseli ayrı ayrı değiştirilir ve geri alınır.
- **İki Canva resmi:** TV 1'de Picture 1 ve isteğe bağlı Picture 2 vardır. Yalnız biri gösterilir veya 1, 5, 10 ya da 30 dakikada bir dönüşürler (varsayılan 1). Yeni resim tabaklarıyla birlikte tamamen yüklenmeden geçiş olmaz; yüklenemezse ekrandaki kalır ve dakikada bir yeniden denenir (`tv-canva-show.ts`). Dosyalar bir kez indirilir ve resim değiştirilene kadar bellekte tutulur. Tabakların açısı ortak saatten gelir, bu yüzden geçişte iki resmin tabakları aynı açıdadır. Önceden kayıtlı tek resim Picture 1 olur.
- **Varsayılan tema:** Petrol. Yeni tasarımdan önce kaydedilmiş `charcoal` ayarı kendiliğinden Petrol olur. Sonradan seçilen Charcoal korunur.

### 5.5 Medya ve animasyon

**Yükleme.** Admin panelinin Media bölümünden yapılır:

1. Tarayıcı dosyanın içeriğine bakar. GIF, WebP, JPG ve PNG dışındakiler, adı değiştirilmiş videolar dahil, reddedilir. Üst sınır 10 MB'dir.
2. Sunucu admin yetkisini kontrol eder ve yalnızca tek bir yeni dosya için geçerli imza verir. İmza dosya adını ve biçimleri sabitler, var olan dosyanın üzerine yazılmasını engeller.
3. Tarayıcı dosyayı doğrudan Cloudinary'ye gönderir. Vercel'in istek boyutu sınırına takılmaz ve yeni paket gerekmez. Dosya `halfway-cafe/tv/<uuid>` adını alır.
4. Sunucu, Cloudinary yanıtının imzasını doğrular ve imzalı gösterim adreslerini üretir.

Yükleme tek başına yayını değiştirmez. Görsel önce önizlemede görünür, TV'ler ancak "Save to TVs" sonrasında güncellenir.

**Atama.** Bir görsel, kategori başlığına veya tek bir ürüne atanır. Yüklenen görsel olan alanda site fotoğrafı gösterilmez. Bir başlıkta en fazla üç görsel sırayla oynar, bir ürünün tek görseli olur. Panel her görselin şu anda panoda görünüp görünmediğini yazar.

**Kaldırma.** Görsel TV'den kalkar, Cloudinary'deki dosya silinmez. Kullanılmayan dosyalar gerekirse Cloudinary panelinden temizlenir.

**Gösterim.** `c_limit,w_640/q_auto/f_webp,fl_awebp` animasyonu korur. Hareket kapalıyken `pg_1` ile yalnızca ilk kare istenir. İki dönüşüm de Cloudinary'nin herkese açık demo hesabında denendi:

| Kaynak: 6,6 MB, 140 karelik GIF | Sonuç |
|---|---|
| Animasyonlu, 200 px | 389 KB WebP, 140 karenin tamamı korundu |
| `pg_1`, 200 px | 4 KB, tek kare |

**Yarım görsel sorunu.** Sebebi doğrulandı: fotoğraf dosyası tamamen inmeden beyaz zeminli çerçeveye konuyordu ve satır satır çiziliyordu. Şimdi görsel arka planda tamamen indirilip çözülür, ancak ondan sonra eskisinin üzerine yumuşakça gelir. İlk görsel hazır olana kadar çerçeve görünmez. Açılmayan görselde mevcut görsel kalır ve bir dakika sonra yeniden denenir.

**Önerilen biçim: Animated WebP.** Aynı animasyon (480×321, 40 kare, 4 saniye) kayıpsız kaynağıyla karşılaştırıldı:

| Dosya | Boyut | Kare | Kalite (PSNR, yüksek daha iyi) |
|---|---|---|---|
| GIF, 128 renk (deneme dosyası) | 2.905 KB | 40 | 28,1 dB |
| GIF, 256 renk, kare başına palet | 2.749 KB | 40 | 34,9 dB |
| Animated WebP, kalite 80 | 607 KB | 40 | 36,3 dB |
| Animated WebP, kalite 90 | 958 KB | 40 | 39,1 dB |

WebP en iyi GIF'in yaklaşık %22'si boyutunda ve daha nettir. Admin paneli WebP önerir, GIF desteklenmeye devam eder. Yüklenen GIF'ler TV'ye zaten WebP olarak gönderilir. Kullanılacak TV'lerdeki WebView'ün oynatması TV-06'te doğrulanır.

**Set Breakfast 5.** Veritabanı bu ürün için yanlışlıkla `set1.png` dosyasını gösteriyor. Doğru fotoğraf kafenin depolamasında duruyor (`set breakfast/set5.png`). Kodda bu ürüne özel kural yoktur. Genel kural şudur: önceki bir kartta kullanılan fotoğraf ikinci kez gösterilmez. Bu nedenle Set 5, Media bölümünden görsel eklenene veya ürünün fotoğrafı menü panelinden düzeltilene kadar fotoğrafsız görünür. Panel fotoğrafsız kartları adıyla bildirir.

### 5.6 Kesinti ve sürüm yönetimi

- **İnternet kesilirse:** son doğrulanmış menü kalır. Art arda iki başarısız denemeden sonra küçük bir bildirim çıkar. Deneme 10 saniyede bir sürer.
- **Bir saat veri alınamazsa:** fiyatlar kaldırılır, müşteri personele yönlendirilir. Bağlantı dönünce menü kendiliğinden gelir.
- **İlk açılışta veri yoksa:** aynı personel yönlendirme ekranı görünür. `src/data/menu.ts` içindeki örnek fiyatlar asla kullanılmaz.
- **Yeni sürüm yayınlanırsa:** yanıttaki sürüm açık sayfanınkinden farklıysa TV bir kez yenilenir. Önce açık olan TV adresinin açılabildiği denenir. Her sürüm için en fazla bir yenileme yapılır, böylece döngü oluşmaz. Sürüm bilgisi Vercel'in `VERCEL_GIT_COMMIT_SHA` değişkeninden gelir.
- **Sınır:** TV internet yokken kapatılıp açılırsa sayfa yüklenmez. Fully Kiosk Browser'ın ağ dönünce yeniden yükleme ayarı bunun için kullanılır, TV-06'te doğrulanır.

### 5.7 Site arayüzünden ayırma

- `AppChrome` ve `CookieBanner`, `/tv/` ile başlayan adreslerde admin sayfalarında olduğu gibi devre dışı kalır. Kök düzeni bölmek bütün genel sayfaları taşımayı gerektirirdi, bu nedenle seçilmedi.
- TV sayfaları `noindex` olur ve sitemap'e eklenmez.
- Google Analytics, TV sayfasında Google'ın devre dışı bırakma bayrağıyla kapatılır. Genel sayfaların analytics kodu değişmez.
- TV panoları dar ve okunaklı Barlow Semi Condensed yazı tipini kullanır (`next/font`, yeni paket yok). `globals.css` yazı tipi değişkenlerini ezdiği için genel sitede bu yazı tipleri şu anda yüklenmiyor. Genel siteye dokunulmadı.

### 5.8 Yayın cihazı: Fully Kiosk Browser

Cami TV App ile aynı yöntem kullanılır.

- Cihaz: Android / Google TV üzerinde Fully Kiosk Browser.
- Yayın adresleri: `https://halfwaycafe.co.uk/tv/1`, `/tv/2` ve `/tv/3`. Her cihaza kendi adresi girilir.
- Tam ekran, otomatik açılış ve ekranı açık tutma Fully Kiosk Browser'ın görevidir. Web uygulamasında ayrıca geliştirilmez.
- Güncel Android WebView hedeflenir. Tizen veya webOS uygulaması ve eski TV tarayıcısı uyumluluğu kapsam dışıdır.
- Televizyonların marka ve modeli ön koşul değildir. Gerçek cihaz uyumluluğu TV-06'te doğrulanır.

### 5.9 Reklamlar ve slayt gösterimi

**Gösterim modları.** TV 2 ve TV 3 birbirinden bağımsız olarak Menu only, Menu + slideshow veya Slideshow only modunda çalışır. Dönüşümlü modda sıra şudur: menü, reklam, menü, sonraki reklam. Menü süresi TV'ye, reklam süresi her reklama özeldir. TV 1'e başka bir mod gönderilse bile sunucu onu "menu" olarak kaydeder.

**Alternate Promotions.** Seçenek açıkken ve iki TV de Menu + slideshow modundayken TV 2 ve TV 3 sırayla reklam gösterir; biri reklamdayken diğeri menüdedir. Kapalıyken veya TV'lerden biri başka moddayken her TV kendi tercihine göre bağımsız çalışır. Seçenek hiçbir modu değiştirmez.

- **Birbirine bağlanmazlar:** her TV, kayıtlı ayarlardan aynı planı çıkarır ve sunucu saatine göre kendi sırasını bilir. Saati kesinleşene kadar menüde kalır.
- **Tur süresi:** en uzun reklam + iki menü süresinin uzunu; en az 2 × (en uzun reklam + 6 saniye). Uzun reklamlarda menü bu yüzden seçilen süreden daha uzun kalabilir. İki sıra arasındaki en az 6 saniyede iki TV de menüdedir, bu pay saat farklarını karşılar.
- **Geç yüklenen görsel** kendi sırasını kısaltır veya atlatır, diğer TV'nin sırasına taşmaz.
- **Kaydettikten sonra** dönüşüm 45 saniye sonra başlar, böylece iki TV de yeni ayarı almış olur.
- **Sınır:** kayıt sırasında interneti kesik olan TV, bağlantı dönene kadar eski planla çalışır. Bu sürede iki reklam aynı anda görünebilir.

**Cami TV App'ten alınan mantık:** tek zamanlayıcılı ve saati dışarıdan verilen denetleyici, değişmeyen bölümün süresini koruyan güncelleme, altta hep bağlı kalan ana ekran. Halfway'de farklı olarak ekrandaki içerik, sonraki görsel tamamen yüklenene kadar kalır. Kod kopyalanmadı, Cami projesinde değişiklik yapılmadı.

**Menü her zaman yedektir.** Gösterilecek reklam yoksa, görseli açılmıyorsa veya bir reklam kapatılırsa ekranda menü olur. Bir reklamın görseli açılmazsa sıradaki reklama geçilir.

**Reklam kaydı** (`site_settings` içinde `tv_promotions`: `{ alternate, promotions }`, en fazla 50 reklam): şablon, isteğe bağlı menü ürünü, başlık, alt başlık, açıklama, fiyat, görsel, TV 2 ve/veya TV 3, süre (5–300 saniye), başlangıç, bitiş, aktif/pasif. Sıra listedeki sıradır.

- **Fiyat:** menü ürünü seçilen reklamda fiyat her zaman canlı menüden gelir ve kayda yazılmaz. Birden fazla fiyatı olan üründe "From £2.20" gösterilir. Elle fiyat yalnızca ürün seçilmeyen, serbest metinli reklamda girilebilir.
- **Menüden kalkan ürünün** reklamı kendiliğinden durur, panel nedenini yazar.
- **Tarihler** kafenin saatidir (Europe/London, yaz saati dahil). TV'nin saati yanlışsa sunucu saatine göre düzeltilir.
- **Görsel sırası:** yüklenen görsel, seçilen site fotoğrafı, ürünün kendi fotoğrafı.

**Şablonlar:** New on the Menu, Today's Special, Try Something New, Food & Drink Promotion. Hepsi 16:9'dur ve menünün renklerini kullanır. Başlık, sığan en büyük boyutta yazılır.

**Animasyon üretimi için ölçüler.** Animasyonlar ayrıca üretilir, panelden yüklenir. Kamera sabit, zemin sade, döngü dikişsiz olmalıdır. Biçim Animated WebP, kalite 80, saniyede 10–12 karedir. Üst sınır 10 MB'dir; genişlik × yükseklik × kare sayısı 50 milyonu aşmamalıdır (Cloudinary ücretsiz plan sınırı, ikincil kaynaklara göre).

| İçerik | Yeri | Ölçü | Döngü |
|---|---|---|---|
| Dönen kahvaltı tabağı | TV 1 set kartı (daire), Today's Special (daire) | 800×800, tepeden, tabak ortada | 5–6 sn, tam tur |
| Dönen burger | Burgers başlığı, reklam | 960×540 veya 960×960 | 4–5 sn, tam tur |
| Buharı tüten yemek | Lunch başlığı, reklam | 960×540 | 3–4 sn |
| Fincana akan kahve | Hot Drinks başlığı, reklam | 960×540 veya 960×960 | 4–5 sn |
| Eriyen peynir | Panini veya Jacket Potatoes başlığı, reklam | 960×540 | 3–4 sn |
| Bardağa dökülen soğuk içecek | Cold Drinks başlığı, reklam | 960×540 veya 960×960 | 4–5 sn |

Başlık yanındaki alan küçüktür (yaklaşık 145×75 tasarım pikseli). Akış ve buhar gibi ince hareketler reklamda ve TV 1 kartlarında daha iyi görünür.

### 5.10 Canva menüsü (TV 1, TV 2 ve TV 3)

- Panelde her TV için "Live menu" (varsayılan) veya "Canva menu" seçilir. Ayar `tv_config:<ekran>` kaydındadır, migration gerekmez.
- Resim tam 3840×2150 JPG, PNG veya WebP olmalıdır (en çok 10 MB). `c_limit,w_3840/q_90:444/f_jpg` ile kendi boyutunda gösterilir. 4K ekranda üstte ve altta 5'er px boşluk kalır.
- TV 2 ve TV 3 resimlerinde dönen tabak yoktur. Bunun yerine isteğe bağlı bir MP4 yüklenir (en çok 60 MB). Video bir kez indirilir, sessiz ve sürekli döner, resmin üstünde görünür. Yüklenemezse resim kalır ve dakikada bir yeniden denenir. Gerçek Cloudinary ve gerçek TV denemesi yapılmadı.
- TV 1: 7 tabak Cloudinary'de aynı resimden 344×344 kesilir (ölçülen çap 352, her yandan 4 px küçük) ve yalnızca `transform` ile döner. Konumlar `src/lib/tv/tv-canva.ts` içindedir. Tasarımda tabaklar yer değiştirirse bu dosya güncellenir.
- Tabak tam yuvarlak olmalı ve yemek kenardan taşmamalıdır. Taşan kısım sabit resimde kalır ve dönerken görünür.
- Resim yüklenemezse canlı menü görünür ve her dakika yeniden denenir. Resimdeki fiyatlar veritabanını izlemez.
- `/tv/1?debug=1` ekran ölçüsünü ve `devicePixelRatio` değerini gösterir.
- Yerelde sahte Cloudinary ve sahte veritabanıyla denendi. Gerçek Cloudinary yüklemesi ve gerçek TV denemesi yapılmadı.

## 6. Önerilen dosya yapısı

```text
src/
  app/
    tv/page.tsx                       TV-03: /tv/1 yönlendirmesi
    tv/[screen]/page.tsx              TV-02, TV-03: ekran başına sayfa
    api/tv/state/route.ts             TV-02
    admin/tv-menu/page.tsx            TV-03
    admin/tv-menu/actions.ts          TV-03: kaydetme, TV-04: yükleme
  components/
    tv/TvClient.tsx                   TV-02: sorgulama ve sürüm
    tv/TvStage.tsx + .module.css      TV-03: sabit pano, üç koyu şablon
    tv/TvPhotoSlot.tsx                TV-03, TV-04: hareketli görsel alanı
    tv/TvPlayer.tsx + .module.css     TV-05: menü ve reklam geçişleri
    tv/TvPromotionStage.tsx + .css    TV-05: dört reklam şablonu
    admin/tv/...                      TV-03
    admin/tv/TvPromotionsPanel.tsx    TV-05: modlar ve reklam listesi
    admin/tv/TvPromotionEditor.tsx    TV-05: reklam düzenleme
    admin/tv/TvMediaPanel.tsx         TV-04: medya yönetimi
    admin/tv/upload-tv-image.ts       TV-04: tarayıcıdan yükleme
    admin/AdminSidebar.tsx            TV-03: bir menü satırı
    layout/AppChrome.tsx              TV-02: /tv istisnası
    CookieBanner.tsx                  TV-02: /tv istisnası
  lib/tv/
    tv-config.ts        + test        TV-02: ayar ve doğrulama
    tv-board.ts         + test        TV-03: seçim ve ekran başına yerleşim
    tv-theme.ts         + test        TV-03: şablon renkleri
    tv-save-core.ts     + test        TV-03: yetki ve kaydetme
    tv-photos.server.ts               TV-03: mevcut site fotoğrafları
    tv-sync.ts          + test        TV-02: bağlantı, bayat veri, sürüm
    tv-state.server.ts                TV-02: veri toplama
    tv-media.ts         + test        TV-04: görsel kaydı ve dosya kontrolü
    tv-media-core.ts                  TV-04: imzalama ve doğrulama
    tv-promotions.ts    + test        TV-05: reklam kaydı, tarih, fiyat
    tv-show.ts          + test        TV-05: menü ve reklam sırası
scripts/dev/tv-mock-supabase.mjs      TV-03: bellekte çalışan sahte veritabanı
```

## 7. Uygulama fazları

Her faz sonunda durulur ve onay beklenir. Push ve deployment yapılmaz.

### TV-02: Temel yayın
- Canlı veri, durum adresi, `/tv`, ölçekleme, kesinti ve sürüm yönetimi. Tamamlandı. QR kod TV-03'te kaldırıldı.

### TV-03: Üç ekranlı sabit menü ve yönetim paneli
- Sayfalama, rotasyon ve QR kaldırıldı. Bütün menüyü gösteren üç sabit pano yapıldı.
- `/admin/tv-menu`: TV seçimi, kategorileri TV'ler arasında taşıma, ürün gizleme ve sıralama, üç şablon, başlık rengi, logo, açıklama ve fotoğraflı kart ayarları, canlı önizleme, hiçbir TV'de olmayan ürün uyarısı.
- **Kabul:** menü metni ve fiyatlar yerinden oynamaz, yalnızca fotoğraflar değişir. Bütün aktif ürünler üç ekranda görünür. Telefondan kaydedilen ayar yaklaşık 20 saniyede TV'de görünür. Yetkisiz kullanıcı kaydedemez.

### TV-04: Hareketli görseller ve son tasarım
- Antrasit ve turkuaz görünüm, daha hafif fiyat çizgileri, Hot Drinks ve Cold Drinks.
- Her TV için ayrı görsel yükleme, atama, değiştirme, kaldırma, süre ve hareket ayarı.
- Yarım yüklenen görsel sorununun giderilmesi, Set Breakfast 5 fotoğrafı.
- **Kabul:** animasyonlar yalnızca kendi alanlarında oynar, bozuk görsel yayını durdurmaz, menü kıpırdamaz.

### TV-04B: Admin kontrolleri ve gerçek Cloudinary denemesi
- Eklenenler: kolon sayısı ve genişlikleri, dört yazı boyutu, ürün adı ve fiyat rengi, fotoğraf boyutu ve tarafı, üç TV'nin birlikte önizlemesi, önerilen tasarıma dönüş, Set Breakfasts başlığı.
- Zaten vardı, değiştirilmedi: TV'ye göre kategori ve ürün dağılımı, sıralama, açıklama, logo ve hareket ayarları, görsel süresi, GIF ve WebP yükleme, tek TV önizlemesi.
- **Kalan:** Cloudinary anahtarları `.env.local` dosyasına girildikten sonra `halfway-cafe/tv` klasörüne tek GIF yüklenir ve 40 karenin tamamının korunduğu doğrulanır.

### TV-05: Reklam ve slayt sistemi
- TV 2 ve TV 3 için üç gösterim modu, reklam yönetimi, dört şablon, zamanlama, canlı önizleme (bölüm 5.9).
- **Kabul:** TV 1 menüden ayrılmaz, TV 2 ve TV 3 bağımsız çalışır, geçişlerde boş veya yarım görsel görünmez, menü yazıları yerinden oynamaz, menü ürününün fiyatı canlı menüden gelir. Alternate Promotions açıkken TV 2 ve TV 3 aynı anda reklam göstermez.

### TV-06: Gerçek cihaz ve yayına hazırlık
- Üç gerçek TV'de, müşterinin durduğu yerden okunabilirlik, bellek ve uzun süreli çalışma kontrolü.
- Kısa kullanım kılavuzu ve yayın kontrol listesi.
- **Kabul:** üç TV bir iş günü boyunca kesintisiz çalışır.

## 8. Gerçek teknik riskler

| Risk | Etki | Önlem |
|---|---|---|
| Cihazdaki Android WebView güncel olmayabilir | Düzen beklenenden farklı görünebilir | WebView güncel tutulur, TV-06'te gerçek cihazda kontrol edilir |
| Büyük animasyonlar TV belleğini zorlar | Takılma veya tarayıcının kapanması | 960 px sınırı, küçük alanlar ve alan başına en fazla üç görsel, TV-06'te uzun süreli test |
| Cloudinary planının animasyon sınırları. İkincil kaynaklara göre ücretsiz plan 10 MB ve toplam 50 megapiksel | 1280×720 animasyon yaklaşık 54 karede sınıra ulaşır | Cloudinary'nin ret nedeni admin panelinde gösterilir. Öneri: 960×540, birkaç saniyelik döngü |
| Yerel geliştirme canlı veriye bağlı | Test kaydı üretimi değiştirir | Kaydetme, `scripts/dev/tv-mock-supabase.mjs` ile denenir. Gerçek kayıt için ayrı izin istenir |
| RLS yazma politikaları doğrulanmadı | Yetki varsayımı yanlış olabilir | Gerçek kaydetme denemesinden önce `pg_policies` salt okunur sorguyla kontrol edilir |
| Tek bir geçersiz fiyat bütün menü okumasını durdurur | TV eski veride kalır | Bilinçli olarak korunur: yanlış fiyat göstermekten güvenlidir. Admin paneli uyarı gösterir |
| `AppChrome` ortak bileşendir | Genel sayfalarda gerileme | Değişiklik yalnızca `/tv/` koşuludur, ana sayfa ve QR menü kontrol edilir |

## 9. Test stratejisi

Yalnızca değişen ve doğrudan etkilenen kod test edilir.

| Tür | Kapsam |
|---|---|
| Birim (Node test runner) | Ayar doğrulama, pano yerleşimi, renk kontrastı, yetki ve kaydetme, bağlantı yönetimi |
| Tip ve lint | `tsc --noEmit` ve değişen dosyalarda ESLint |
| Tarayıcı | `/tv/1`–`/tv/3`: 1280×720, 1920×1080, 3840×2160. `/admin/tv-menu`: 390 px telefon |
| Kesinti | Ağ kapatılıp açılır, son içeriğin kaldığı ve kendiliğinden düzeldiği görülür |
| Gerileme | `/`, `/qr-menu` ve `/admin/dashboard` için kısa görsel kontrol |
| Gerçek cihaz | TV-06'te kullanılacak televizyonda |

Örnek komut:

```bash
node --no-warnings --experimental-strip-types --test src/lib/tv/*.test.ts
```

`next dev` ve `next build` aynı anda çalıştırılmaz, README'ye göre `.next` klasörünü bozabilir.

## 10. Sonuçlar ve bekleyen kararlar

Veritabanına ve Cloudinary'ye yazılmadı. Kaydetme, gerçek menünün kopyasını bellekte tutan yerel sahte veritabanında denendi.

| TV-03 kontrolü | Sonuç |
|---|---|
| Ürün kapsamı | 60 + 23 + 25 = 108. Her ürün bir kez görünüyor, eksik yok |
| 28 saniye izleme (TV 1) | 269 metin öğesinin tamamı aynı yerde, fotoğraflar değişti |
| Yayın sırasında fiyat değişikliği | Yeni fiyat göründü, satırlar kaymadı |
| Üç şablon, TV 1 3840×2160, TV 2 ve TV 3 1920×1080 | Taşma yok |
| 14 farklı içerik ve ayar seçimi | Taşma ve kesilen yazı yok |
| Bozuk fotoğraf, internet kesintisi | Menü etkilenmedi |
| Yetki | Girişsiz ve admin olmayan kullanıcı reddedildi |
| Kaydetme | Yalnızca üç `tv_config` satırı, tek istekte yazıldı. Açık TV 17 saniyede güncellendi |
| Kaydedilmemiş değişiklik, başarısız kayıt, düşen oturum | TV'yi etkilemedi |
| Boş veya sığmayan TV | Kaydetme engellendi |
| 390 px telefon | Yana kayma yok, önizleme ve kaydet çubuğu görünür kalıyor |
| QR menü, ana sayfa ve canlı menü verisi | Değişmedi |

TV-04 kontrolleri, kafenin kendi fotoğraflarından yapılan deneme animasyonlarıyla ve Cloudinary'yi taklit eden yerel bir yanıtlayıcıyla yapıldı. **Gerçek Cloudinary hesabına dosya gönderilmedi.**

| TV-04 kontrolü | Sonuç |
|---|---|
| GIF (TV 2) ve Animated WebP (TV 1, TV 3) | Üçü de oynuyor, bütün metinler aynı yerde |
| Üç ekranın bağımsızlığı | Her TV yalnızca kendi görselini ve süresini kullanıyor |
| GIF, WebP, JPG, PNG yükleme, değiştirme, taşıma, kaldırma | Çalışıyor, önizleme hemen güncelleniyor |
| Kaydetmeden önce | TV'ler değişmedi. Kayıttan sonra açık TV 20 saniyede güncellendi |
| Adı `.gif` yapılmış video, başarısız yükleme, düşen oturum | Reddedildi, menü ve taslak etkilenmedi |
| Yavaş ağ (yaklaşık 5,6 Mbit/s) | Önce: 5 çerçevenin 5'i yarım. Şimdi: hiç boş veya yarım çerçeve yok |
| Bozuk veya geciken yeni görsel | Hazır olana kadar mevcut görsel kaldı |
| Üç ekran × üç şablon × açıklamalı ve açıklamasız | Taşma yok, ürün toplamı 108 |

| TV-04B kontrolü | Sonuç |
|---|---|
| Üç TV'de kolon seçenekleri ve %80–130 yazı ve fotoğraf boyutları, 36 birleşim | Taşma ve kesilen yazı yok. Sığmayan 5 uç birleşimde panel uyardı ve kaydetmeyi engelledi |
| Başlık, ürün adı, fiyat rengi, fotoğraf tarafı, önerilen tasarıma dönüş | Önizlemede hemen uygulanıyor |
| Üç TV birlikte | 85:43 oranı doğru, 108 ürün. Telefonda da ekrana sığıyor |
| TV-04 yükleme ve yayın kontrolleri | Yeni derlemede yeniden geçti |
| Gerçek Cloudinary yüklemesi | **Yapılmadı**, anahtarlar boş |

| TV-05 kontrolü | Sonuç |
|---|---|
| Süreler | TV 2: menü 10 sn, reklam 5 sn. TV 3: menü 15 sn, reklam 5 sn. İkisi de kendi süresinde ve sırasında döndü |
| TV 1 | 38 saniye boyunca menüde kaldı, bütün metinler aynı yerde |
| Geçişler | Hiç boş veya yarım yüklenmiş reklam görünmedi |
| Yalnızca slayt | Reklamlar arasında menü görünmedi. Son reklam kaldırılınca menü döndü |
| Fiyat değişikliği | Reklam ekrandayken güncellendi, animasyon baştan başlamadı |
| Tarihler | TV saati üç gün ileriyken bile yalnızca süresi gelen reklam oynadı |
| Bozuk görsel, internet kesintisi | Bozuk reklam atlandı, kesintide menü ve reklamlar devam etti |
| Yönetim | Oluşturma, düzenleme, kaldırma, sıralama, kapatma ve yükleme çalışıyor. Kaydetmeden önce TV'ler değişmedi |
| 390 px telefon | Listede ve düzenlemede yana kayma yok |
| TV-04 ve TV-04B kontrolleri | Yeniden geçti |

| Alternate Promotions kontrolü | Sonuç |
|---|---|
| Üç TV birlikte, 58 saniye | TV 2 ve TV 3 sırayla reklam gösterdi, hiç çakışmadı. TV 3'ün saati bir saat ileriydi |
| TV 1 | Menüde kaldı |
| Slideshow only seçili TV | Tercihi değişmedi, dönüşüm uygulanmadı |
| Seçenek kapalı | TV'ler yine kendi menü süreleriyle bağımsız çalıştı |
| Yönetim | Kaydediliyor, yeniden açılışta korunuyor, 390 px telefonda yana kayma yok |

### Duvardaki menü ile veritabanı arasındaki farklar

Karşılaştırma, işletme sahibinin gönderdiği menü fotoğraflarından yapıldı. Hiçbir ürün veya fiyat eklenmedi ya da değiştirilmedi.

**Duvarda var, veritabanında yok:**

- Salad kategorisinin tamamı: Cheese, Ham, Tuna Mayo Sweetcorn, Chicken, Corned Beef, Prawn (£7.90) ve Prawn Avocado (£8.90)
- Breakfast Wrap (£6.80), Veggie 1 ve Veggie 2 (yaklaşık £10.90, fotoğraf bulanık). Veritabanında tek Veggie Breakfast var (£8.50)
- Tost üstü yemekler: corned beef, 3 scrambled eggs, 2 poached eggs, beans ve 2 eggs (fiyatlar okunmuyor)
- Bubble (£1.50) ve Burger (£1.80) ekstraları, burgerler için "Add chips" (£3.00), Coffee (Nescafe, £1.80)
- "Only 1 item can be changed on Set menu" ve çocuk menüsündeki "all with chips" notları

**Veritabanında var, fotoğraflarda görülmedi:** Milkshake.

**Fiyatlar farklı.** Örnekler:

| Ürün | Duvar | Veritabanı ve TV |
|---|---|---|
| Egg (Roll / Sandwich / Baguette) | £2.80 / £3.70 / £4.50 | £2.20 / £3.00 / £3.80 |
| Plain Burger | £3.00 | £2.80 |
| 1/4 Chicken | £11.90 | £10.90 |
| Plain Jacket Potato | £6.50 | £5.50 |
| Double Brunch | £10.00 | £9.50 |
| Ham Panini | £3.90 | £4.30 |
| Tea | £1.30 | £1.50 |

| Karar | Ne zaman gerekli |
|---|---|
| Cloudinary anahtarlarının `.env.local` dosyasına girilmesi (tek GIF denemesi onaylandı) | Şimdi |
| Güncel fiyatlar ve eksik ürünler | TV'ler yayına alınmadan önce |
| Set Breakfast 5 fotoğrafının admin panelinden düzeltilmesi (site ve QR menü için) | Uygun olduğunda |
| Gerçek veritabanında bir kaydetme denemesi | Cloudinary denemesiyle birlikte |
| Üç gerçek televizyonda deneme | TV-06 başında |

**Ayrı bakım işleri (TV kapsamı dışında):**

- Genel sitede marka yazı tipleri yüklenmiyor (`globals.css` değişkenleri eziyor).
- `/qr-menu` sayfasında React hydration uyarıları var. Canlı sitede de görülüyor.
- Çerez bildirimi, kapatılana kadar admin sayfalarının alt kısmını örtüyor.

## Kaynaklar

- [Cloudinary: Animated images](https://cloudinary.com/documentation/animated_images)
- [Cloudinary: Transformation reference](https://cloudinary.com/documentation/transformation_reference)
- [Cloudinary limitleri, ikincil kaynak](https://www.activepieces.com/blog/cloudinary-api-guide-rate-limits-and-credits-2026)
- [Vercel Functions limits](https://vercel.com/docs/functions/limitations)
