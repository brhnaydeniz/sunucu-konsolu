#!/usr/bin/env bash
# Sunucu Konsolu için örnek durum betiği.
# Sunucunun durumunu tek satır JSON olarak basar; konsol çıktının son JSON satırını okur.
#
#   konsol-durum            ana sunucu durumu   (Ayarlar → Uzak komutlar → "Ana sunucu durumu")
#   konsol-durum --yedek    yedek sunucu durumu (Ayarlar → Uzak komutlar → "Yedek sunucu durumu")
#
# Kurulum (Windows PowerShell'den):
#   scp ornekler/konsol-durum.sh root@SUNUCU:/usr/local/sbin/konsol-durum
#   ssh root@SUNUCU "chmod 755 /usr/local/sbin/konsol-durum && konsol-durum"
#
# Ayarlar isteğe bağlıdır: /etc/konsol-durum.conf dosyasına aşağıdaki değişkenleri yazın (bash biçiminde).
# Bulunamayan her parça atlanır; betik hiçbir şeyi DEĞİŞTİRMEZ, yalnız okur.

# --- varsayılanlar ---------------------------------------------------------------
YEDEK_DIZINI=""              # gece yedeklerinin klasörü, ör. /var/backups/gece
YEDEK_DESENI="*"             # o klasörde yedek sayılacak adlar, ör. "*.tar.gz" ya da "20*"
YEDEK_ZAMANLAYICI=""         # yedeği alan systemd zamanlayıcısı, ör. yedek.timer
YEDEK_AZAMI_YAS_DK=1560      # son yedek bundan eskiyse sonuc="eski" (26 saat)

DISK_YOLU="/"                # disk doluluğu ölçülecek bağlama noktası

# yalnız --yedek için
KIP_DOSYASI="/etc/konsol/kip"                         # içinde "etkin" yazıyorsa canlı hizmet yedekte
BAKIM_DOSYASI="/etc/konsol/bakim"                     # varsa bakım kipinde sayılır
ESITLEME_DAMGASI="/var/lib/konsol/son-esitleme"       # eşitleme her başarılı turda: touch <bu dosya>
ESITLEME_HATA_DAMGASI="/var/lib/konsol/son-esitleme-hata"
ESITLEME_SERVISI=""          # eşitlemeyi yapan birim, ör. esitle.service
ESITLEME_ZAMANLAYICI=""      # ör. esitle.timer
TUNEL_SERVISI=""             # dış trafiği yedeğe taşıyan tünel, ör. tunel.service
ANA_SUNUCU=""                # ana sunucuya ulaşılıyor mu denetimi, ör. 10.0.0.1
ANA_PORT=22
UYGULAMALAR=""               # durumu gösterilecek birimler, boşlukla ayrılmış: "nginx php8.3-fpm"
VERITABANI_SAY=1             # PostgreSQL varsa veritabanı sayısını göster (0 = kapalı)

[[ -r /etc/konsol-durum.conf ]] && . /etc/konsol-durum.conf

# --- JSON yardımcıları -------------------------------------------------------------
js() {   # metni JSON dizgisine çevirir
  local s=${1//\\/\\\\}
  s=${s//\"/\\\"}; s=${s//$'\t'/\\t}; s=${s//$'\r'/}; s=${s//$'\n'/\\n}
  printf '"%s"' "$s"
}
sayi() { [[ $1 =~ ^-?[0-9]+(\.[0-9]+)?$ ]] && printf '%s' "$1" || printf 'null'; }
mantik() { [[ $1 == 1 || $1 == true ]] && printf 'true' || printf 'false'; }
var() { command -v "$1" >/dev/null 2>&1; }

simdi=$(date +%s)
yas_dk() { local m; m=$(stat -c %Y "$1" 2>/dev/null) || return 1; echo $(( (simdi - m) / 60 )); }

birim_durumu() {   # systemd birimi: active / inactive / failed / yok
  [[ -n $1 ]] && var systemctl || { echo ""; return; }
  systemctl is-active "$1" 2>/dev/null || true
}
sonraki_calisma() {   # zamanlayıcının sonraki çalışma saati (SS:DD)
  [[ -n $1 ]] && var systemctl || return 0
  local v; v=$(systemctl show -p NextElapseUSecRealtime --value "$1" 2>/dev/null)
  [[ -n $v && $v != "n/a" ]] && date -d "$v" +%H:%M 2>/dev/null || true
}

disk_json() {
  local satir dolu bos
  satir=$(df -P -k "$DISK_YOLU" 2>/dev/null | awk 'NR==2 {print $(NF-1), $(NF-2)}') || true
  dolu=${satir%% *}; dolu=${dolu%\%}; bos=${satir##* }
  if [[ $dolu =~ ^[0-9]+$ && $bos =~ ^[0-9]+$ ]]; then
    printf '{"dolu_yuzde":%s,"bos_gb":%s}' "$dolu" "$(( bos / 1048576 ))"
  else printf 'null'; fi
}

gece_yedegi_json() {
  [[ -n $YEDEK_DIZINI && -d $YEDEK_DIZINI ]] || { printf 'null'; return; }
  local liste son adet yas boyut butunluk sonuc zam
  liste=$(find "$YEDEK_DIZINI" -mindepth 1 -maxdepth 1 -name "$YEDEK_DESENI" -printf '%T@ %p\n' 2>/dev/null | sort -n)
  adet=$(printf '%s' "$liste" | grep -c . || true)
  son=$(printf '%s\n' "$liste" | tail -n 1 | cut -d' ' -f2-)
  zam=$(birim_durumu "$YEDEK_ZAMANLAYICI")
  if [[ -z $son ]]; then
    printf '{"adet":0,"sonuc":"yok","zamanlayici":%s}' "$(js "${zam:-?}")"; return
  fi
  yas=$(yas_dk "$son"); boyut=$(du -sm "$son" 2>/dev/null | cut -f1)
  butunluk=null
  if [[ -d $son && -f $son/SHA256SUMS ]] && var sha256sum; then
    (cd "$son" && sha256sum --quiet -c SHA256SUMS >/dev/null 2>&1) && butunluk=true || butunluk=false
  fi
  sonuc=tamam; (( ${yas:-999999} > YEDEK_AZAMI_YAS_DK )) && sonuc=eski
  [[ $butunluk == false ]] && sonuc=hatali
  printf '{"son":%s,"son_bilgi":{"yas_dk":%s},"son_boyut_mb":%s,"adet":%s,"butunluk":%s,"sonuc":%s,"zamanlayici":%s,"sonraki":%s}' \
    "$(js "$(basename "$son")")" "$(sayi "$yas")" "$(sayi "$boyut")" "$(sayi "$adet")" "$butunluk" "$(js "$sonuc")" \
    "$(js "${zam:-?}")" "$(js "$(sonraki_calisma "$YEDEK_ZAMANLAYICI")")"
}

damga_json() {   # dosya varsa {"yas_dk":N}, yoksa null
  local y; y=$(yas_dk "$1") && printf '{"yas_dk":%s}' "$y" || printf 'null'
}

veritabani_sayisi() {
  [[ $VERITABANI_SAY == 1 ]] && var psql && id postgres >/dev/null 2>&1 || { printf 'null'; return; }
  local n
  n=$(cd / && timeout 5 runuser -u postgres -- psql -w -Atqc "select count(*) from pg_database where not datistemplate and datname <> 'postgres'" </dev/null 2>/dev/null)
  sayi "$n"
}

yedek_sunucu_json() {
  local kip=edilgin bakim=0 calisiyor=0 tunel tb=0 ana=null uyg="" b
  [[ -r $KIP_DOSYASI ]] && [[ $(tr -d '[:space:]' < "$KIP_DOSYASI") == etkin ]] && kip=etkin
  [[ -e $BAKIM_DOSYASI ]] && bakim=1
  [[ $(birim_durumu "$ESITLEME_SERVISI") =~ ^(active|activating)$ ]] && calisiyor=1
  tunel=$(birim_durumu "$TUNEL_SERVISI"); [[ $tunel == active ]] && tb=1
  if [[ -n $ANA_SUNUCU ]]; then
    timeout 3 bash -c "</dev/tcp/$ANA_SUNUCU/$ANA_PORT" 2>/dev/null && ana=true || ana=false
  fi
  for b in $UYGULAMALAR; do uyg+="${uyg:+,}$(js "$b"):$(js "$(birim_durumu "$b")")"; done
  printf '{"kip":%s,"bakim":%s,"son_basari":%s,"son_hata":%s,"esitleme_calisiyor":%s,"zamanlayici":%s,"sonraki_tur":%s,"tunel_servis":%s,"tunel_baglayici":%s,"ana_baglanti":%s,"db_sayisi":%s,"uygulamalar":{%s}}' \
    "$(js "$kip")" "$(mantik $bakim)" "$(damga_json "$ESITLEME_DAMGASI")" "$(damga_json "$ESITLEME_HATA_DAMGASI")" "$(mantik $calisiyor)" \
    "$(js "$(birim_durumu "$ESITLEME_ZAMANLAYICI")")" "$(js "$(sonraki_calisma "$ESITLEME_ZAMANLAYICI")")" \
    "$(js "${tunel:-}")" "$tb" "$ana" "$(veritabani_sayisi)" "$uyg"
}

case ${1:-} in
  "")       printf '{"disk":%s,"gece_yedegi":%s}\n' "$(disk_json)" "$(gece_yedegi_json)" ;;
  --yedek)  printf '{"disk":%s,"yedek_sunucu":%s}\n' "$(disk_json)" "$(yedek_sunucu_json)" ;;
  *)        echo "kullanım: konsol-durum [--yedek]" >&2; exit 2 ;;
esac
