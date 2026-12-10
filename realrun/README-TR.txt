GERÇEK ÇALIŞTIRICI - KURULUM (Windows, PowerShell)

Gerekenler: Node.js 20+, git, Claude Code (terminalde "claude" yazınca açılmalı ve Pro hesabınla giriş yapılmış olmalı).

1) Bu klasörü (realrun) projenin içine koy:  se4458-claude-sonnet-demo\realrun
   (Projede "demo-a" dalı yerelde olmalı: git fetch --all)
2) PowerShell:
     cd se4458-claude-sonnet-demo\realrun
     $env:BASE_REF="origin/demo-a"     # yerelde demo-a varsa: "demo-a"
     node server.js
3) Tarayıcıda http://localhost:4455 aç -> "Gerçek canlı" -> senaryo seç -> "Üçünü gerçekten çalıştır".
   İlk çalıştırma npm install yaptığı için birkaç dakika sürer.
4) Bitince sonuç recordings\ klasörüne JSON olarak kaydolur. Sunumda "Kayıt oynat" ile aynı sonucu gösterirsin.

Ayarlar (isteğe bağlı): $env:EFFORT="medium"  $env:MAX_BUDGET_USD="3"  $env:RUN_TIMEOUT_MIN="15"
Model kimlikleri tanınmazsa: $env:MODEL_HAIKU="haiku" ; $env:MODEL_SONNET="sonnet" ; $env:MODEL_OPUS="opus"
Sahte deneme (Claude çağırmaz): $env:MOCK="1"

EFFORT SEVİYELERİ (low, medium, high, xhigh, max)
- Sayfada üstteki beş düğme üç modele birden uygulanır; her panelden model başına da seçilir. Varsayılan medium.
- Süre / harcama sınırı seviyeye göre: low-medium 15 dk / $3, high 20 dk / $3, xhigh 30 dk / $6, max 45 dk / $10.
  RUN_TIMEOUT_MIN ve MAX_BUDGET_USD verirsen onlar geçerli olur.
- Claude Code güncel olmalı (Haiku 5.5 için en az v2.1.293):  claude update
- Kayıt dosyasının adında seviye yazar (ör. basit-high-....json).
