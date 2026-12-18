# Sunucu Konsolu

Sunucularımı tek ekrandan izleyip yönetmek için bir araca ihtiyacım vardı, kendime yaptım.
Ortamınız benzerse **Ayarlar** sayfasından kendi sunucularınızı tanımlayıp siz de kullanabilirsiniz;
koda hiçbir sunucu adresi, alan adı ya da komut gömülü değildir.

![Genel Bakış](docs/ekran/genel-bakis.png)

| Yedeğe geçiş, adım adım | Başlangıçta bağlantı |
|---|---|
| ![Yedek & Geçiş – kuru deneme](docs/ekran/is-izleme.png) | ![Giriş](docs/ekran/giris.png) |
| **Yedek & Geçiş** | **Ayarlar** |
| ![Yedek & Geçiş](docs/ekran/yedek-gecis.png) | ![Ayarlar](docs/ekran/ayarlar.png) |

*Görüntülerdeki tüm adresler ve değerler örnektir.*

## Neler var

- **Genel Bakış**: ana ve yedek sunucunun durumu, gece yedeği, disk, sitelerin yanıt süreleri, canlı trafik şeması.
- **Yedek & Geçiş**: eşitlemeyi başlatma, devralma / geri dönüş kuru denemeleri, onay kelimesiyle gerçek geçiş; adımlar canlı izlenir.
- **Sistem İzleme**: sunucudaki Netdata, SSH tüneli üzerinden pencere içinde.
- **Bağlantı**: SSH anahtarı oluşturma, açık anahtarı kopyalama, tünel.
- **Sürüm Yayınla**: kurulum paketini harici bir betikle imzalayıp sunucuya gönderme.
- **Yönetim Paneli**: sunucuda yalnız `127.0.0.1`'e açık bir web panelini tünelden gösterme.
- **Ayarlar**: sunucular, izlenen siteler, uzak komutlar ve ürünler; "Kaydet ve dene" ile hemen sınama.

**Derlemeden bakmak için:** `src/arayuz/index.html` dosyasını tarayıcıda açın; köprü olmadığında arayüz örnek veriyle
çalışır. Belirli bir ekranı açmak için adrese `#sayfa=yedek&bagli=1&is=devralKuru` ekleyin.

## Hızlı başlangıç

1. Programı derleyip açın (aşağıda). İlk açılışta **Ayarlar** sayfası gelir.
2. Ana sunucunun adresini ve SSH kullanıcısını yazıp **Kaydet**.
3. **Bağlantı** → **Yeni anahtar**. Açık anahtar panoya kopyalanır; sunucuda `~/.ssh/authorized_keys` dosyasına ekleyin.
4. **Bağlan**. Netdata ve panel (varsa) tünelden açılır.
5. İsterseniz izlenecek siteleri ekleyin; yanıt süreleri Genel Bakış'ta görünür.
6. Durum ve yedek bilgileri için [örnek durum betiğini](#örnek-durum-betiği) sunucuya kurun, Ayarlar → **Örnek betik komutlarını doldur** → **Kaydet ve dene**.

## Gereksinimler

- Windows 10/11, [.NET 9 SDK](https://dotnet.microsoft.com/download) (derlemek için), WebView2 Runtime (Windows 11'de hazır gelir)
- Windows OpenSSH istemcisi (`C:\Windows\System32\OpenSSH\ssh.exe`)
- Sunucuda: anahtarla SSH girişi; isteğe bağlı olarak Netdata ve aşağıdaki sözleşmeye uyan durum komutları

## Derleme ve çalıştırma

```powershell
cd src
dotnet run -c Release
```

Tek dosyalık sürüm:

```powershell
dotnet publish src -c Release -r win-x64 --self-contained false -p:PublishSingleFile=true -p:IncludeNativeLibrariesForSelfExtract=true -o yayin
```

Sınamalar (arayüz açmadan; sonuç `%TEMP%\sunucu-konsolu-*.txt`):

```powershell
.\yayin\SunucuKonsol.exe --selftest   # SSH argümanları, askpass, tünel, imza betiği çağrısı (geçici anahtarlarla)
.\yayin\SunucuKonsol.exe --webtest    # WebView2 bileşeni
.\yayin\SunucuKonsol.exe --uitest     # arayüz ve köprü
```

## Ayarlar

Tüm ayarlar uygulamadaki **Ayarlar** sayfasından düzenlenir ve kaydedilmeden önce denetlenir
(adres biçimi, port aralığı, http/https site adresleri, tek satır komutlar, ürün kodları).
Kayıt yeri `%APPDATA%\SunucuKonsol\ayar.json`; elle düzenlemek isterseniz Bağlantı → **Ayar dosyası**
(örnek: [`ayar.example.json`](ayar.example.json)).

| Alan | Anlamı |
|---|---|
| `Sunucu`, `Kullanici` | Ana sunucu ve SSH kullanıcısı |
| `YedekSunucu` | Yedek sunucu (boşsa yedek bölümleri "tanımlı değil" gösterir) |
| `PanelUzak` / `PanelYerel` | Sunucudaki panel portu → bu bilgisayardaki tünel portu |
| `NetdataPort` | Netdata portu (iki uçta aynı) |
| `PanelAdi`, `AnaEtiket`, `AnaAltEtiket`, `YedekEtiket`, `YedekAltEtiket` | Arayüzde görünen adlar |
| `AnahtarOneki` | `~\.ssh` içinde listelenecek anahtarların ad öneki; boşsa `.pub` eşi olan tüm özel anahtarlar |
| `Siteler` | `{ "Ad", "Adres" }` — yanıt süresi ölçülecek adresler (http/https) |
| `Komutlar` | Sunucularda çalışacak **sabit** komutlar (aşağıda). Boş bırakılanın düğmesi pasif olur |
| `Urunler` | Sürüm Yayınla'daki ürünler: `{ "Kod", "Ad", "Klasor" }`; boşsa ürün kodu elle yazılır |
| `ImzaBetigi`, `ImzaAnahtari` | Sürüm imzalama betiği ve varsayılan anahtar dosyası |

### Güvenlik ilkeleri

- Uzak komutlar yalnız bu bilgisayardaki ayardan gelir (Ayarlar sayfası ya da dosya). Sunucudan, sitelerden
  ya da gömülü panellerden gelen hiçbir metin komut satırına girmez; gömülü paneller ayrı bir bileşendedir ve köprüye erişemez.
  Komut metni yalnız Ayarlar sayfasına gider; diğer sayfalar yalnız "tanımlı mı" bilgisini görür.
- Geçiş komutları (`Devral`, `Geri`) C# tarafında onay kelimesi denetlenmeden çalışmaz.
- SSH anahtar parolası yalnız bellekte tutulur, `SSH_ASKPASS` üzerinden verilir; komut satırına, diske, günlüğe yazılmaz.
  Parola yokken SSH `BatchMode=yes` ile çalışır (gizli bir parola sorusunda takılmaz).
- Tünel yalnız `127.0.0.1`'e bağlanır; arayüz kendi kökü dışındaki adreslere gidemez.

## Örnek durum betiği

[`ornekler/konsol-durum.sh`](ornekler/konsol-durum.sh) yalnız bash ve temel araçlarla çalışır, hiçbir şeyi değiştirmez.
Bulamadığı parçaları (systemd, PostgreSQL, yedek klasörü) atlar.

```powershell
scp ornekler/konsol-durum.sh root@SUNUCU:/usr/local/sbin/konsol-durum
ssh root@SUNUCU "chmod 755 /usr/local/sbin/konsol-durum && konsol-durum"
```

Ayar gerekmez; disk doluluğu hemen görünür. Gece yedeğini de göstermek için sunucuda `/etc/konsol-durum.conf`:

```bash
YEDEK_DIZINI=/var/backups/gece      # her yedek bu klasörde bir dosya ya da klasör
YEDEK_DESENI="20*"
YEDEK_ZAMANLAYICI=yedek.timer       # sonraki çalışma saati için
```

Yedek klasöründe `SHA256SUMS` varsa bütünlük de denetlenir. Yedek sunucuda (`konsol-durum --yedek`) ayrıca
`ESITLEME_DAMGASI` (eşitleme her başarılı turda `touch` eder), `ESITLEME_SERVISI`, `ESITLEME_ZAMANLAYICI`,
`TUNEL_SERVISI`, `ANA_SUNUCU`, `UYGULAMALAR` ve `KIP_DOSYASI` kullanılabilir; açıklamalar betiğin başında.
Eşitleme, devralma ve geri dönüş işlerinin kendisi ortama göre değiştiği için örneklenmedi; kendi betiklerinizi
Ayarlar → Uzak komutlar'a yazarsınız.

## Durum komutlarının sözleşmesi

`Komutlar.Durum` ana sunucuda, `Komutlar.YedekDurum` yedek sunucuda çalışır. Çıktının **son JSON satırı** okunur
(öncesindeki uyarı satırları yok sayılır). Tüm alanlar isteğe bağlıdır; olmayan "—" görünür.

Ana sunucu:

```json
{
  "disk": { "dolu_yuzde": 41, "bos_gb": 36 },
  "gece_yedegi": { "son": "2026-01-15_0200", "son_bilgi": { "yas_dk": 380 }, "son_boyut_mb": 312,
                   "adet": 7, "butunluk": true, "sonuc": "tamam", "zamanlayici": "active", "sonraki": "02:00" }
}
```

Yedek sunucu:

```json
{
  "disk": { "dolu_yuzde": 18 },
  "yedek_sunucu": {
    "kip": "edilgin",
    "bakim": false,
    "son_basari": { "yas_dk": 6 },
    "son_hata": null,
    "esitleme_calisiyor": false,
    "zamanlayici": "enabled",
    "sonraki_tur": "10:30",
    "tunel_servis": "active",
    "tunel_baglayici": 2,
    "ana_baglanti": true,
    "db_sayisi": 6,
    "uygulamalar": { "web": "inactive" },
    "dns": { "ornek.com": "ana" }
  }
}
```

- `kip`: `edilgin` (yedek bekliyor) ya da `etkin` (canlı hizmet yedekte).
- `dns`: her alan adının yönü; `"ana"` dışındaki her değer "trafik yedekte" sayılır.

### İş çıktısı

Eşitleme / devral / geri dönüş komutlarının çıktısı canlı olarak çekmecede gösterilir. `== 1. Başlık` biçimindeki
satırlar adım izleyicide ayrı adım olarak görünür. Çıkış kodu 0 = başarılı.

## Sürüm imzalama betiği

`ImzaBetigi` `.mjs`/`.js` ise Node.js ile (exe'nin yanında `araclar\node\node.exe` varsa o, yoksa PATH), değilse doğrudan çalıştırılır.
Argümanlar:

```
imzala  --anahtar <dosya> --urun <kod> --surum <x.y.z> --dosya <kurulum> [--zorunlu] [--asgari <x.y.z>] [--not <metin>]
yayinla --anahtar <dosya> --urun <kod> --surum <x.y.z> --dosya <kurulum> [...] --sunucu <kullanici@sunucu> [--ssh-anahtar <dosya>]
```

İmza parolası `KONSOL_IMZA_PAROLA` ortam değişkeniyle gelir. SSH parolası girildiyse alt süreç `SSH_ASKPASS` ortamını
devralır; betiğin çağırdığı `ssh`/`scp` parolayı oradan alır. Çıkış kodu 0 = başarılı; çıktının her satırı çekmecede görünür.

## Sınırlar

- Yalnız **Windows** (WebView2 ve Windows OpenSSH kullanır).
- SSH girişi yalnız **anahtarla**. Parolayla giriş bilinçli olarak desteklenmiyor; anahtarı konsol oluşturur.
- Yedek ve geçiş işlerinin kendisi (eşitleme, devralma, geri dönüş) ortama özgüdür ve bu depoda yoktur.
- Arayüz Türkçedir.
- Kendi kullanımım için yazıldı; hata bildirimlerine bakarım ama destek sözü vermiyorum.

## Lisans

[MIT](LICENSE)
