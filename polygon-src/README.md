# Designer Elite Polygon

`freepolyforai.html`: tarayıcıda çalışan tek dosyalık dağıtım. Eski Heykel sayfası ayrı kalır. Uygulama ağ bağlantısı veya WebGL istemez. Her açışta örnek dörtgenle başlar; farklı bir çalışmaya geçmeden önce **Proje kaydet** ile .despoly dosyası indir.

## Elowen için ilk iş akışı
1. Dörtgeni kaldır, **Boş ağ** ekle. Ön ve sağ paftaları ilgili açılarda ayrı yükle. **İki görünüş** ile yan yana aç; genişlik ve konum alanları aynı dünya koordinatlarını kullanır.
2. **V** ile ön görünüşte, göz çevresi gibi bir hat boyunca noktaları sırayla tıkla. Çizim derinliği, o görünüşün baktığı doğrultudaki işaretli koordinattır. Noktaları çevre boyunca seçip **F** ile kenar veya yüz yap. Shift tıklama seçime ekler/çıkarır.
3. **1/2/3** ile nokta/kenar/yüz moduna geç. **G/R/S** ile dönüşüm başlat; sonra **X/Y/Z** ile eksen seç. **E** ile extrude, fareyle veya sayı yazarak mesafeyi belirle. Enter onaylar, Esc iptal eder. Daha öngörülebilir eksenli taşıma / extrude için sağdaki sayısal paneli kullan.
4. Projeyi kaydet. OBJ topolojiyi, ayrı nesneleri ve boş kenarları taşır; paftalar yalnız **.despoly** içinde kalır. Uygulama Y-yukarıdır; Blender’a aktarırken OBJ yön ayarlarını kontrol et.

## Geliştirme
- `python3 build.py /mutlak/yol/freepolyforai.html` ile tek HTML üret.
- `node --test mesh.test.cjs` çekirdek topoloji testlerini çalıştırır.
- `CHROMIUM=/yol/chromium node browser.test.cjs` için Playwright kurulmuş olmalı ve derlenmiş HTML testin yanında bulunmalı.
- Aşamalar: [Yol-Haritasi.md](Yol-Haritasi.md).

## Kes ve aynala (v02)
1. Sağdan simetrikleştirilecek nesneyi seç. **Kes ve aynala** veya **Alt+X** ön görünüşe geçer.
2. Dikey çizgiyi fareyle yerleştirip tıkla. Dünya merkezinden kesmek için **0** tuşuna bas veya pencerede **X = 0**’ı seç. İstersen kesin X değerini yaz.
3. **Solu koru** (çizginin −X tarafı) ya da **Sağı koru** (+X) seç. Diğer yarı silinir, ayna kopyası kesim dikişinde aynı noktaları kullanır. Esc iptal, Ctrl+Z geri al.
4. Bu işlem yalnız seçilen nesneye uygulanır. Çizgiye değen dışbükey yüzler gerektiğinde kesilir; birden çok parçaya ayrılabilen içbükey yüzler yerel olarak üçgenleştirilebilir. Önceden açık veya üst üste binen geometri otomatik onarılmaz. Bu araç canlı bir modifier değil, tek seferlik simetrikleştirmedir.

Topoloji sınamaları: `node --test mesh.test.cjs symmetry.test.cjs`.

## Baz modeller (v03)

**Baz modeller → Baz paketi aç (.desbases)** ile kendi paketini içe aktar. Paketteki seçeneklerin önizlemesi ve yüz sayısı görünür. **Yeni sahnede başlat** mevcut sahnenin yerine seçilen modelin kopyasını koyar; **Sahneye ekle** mevcut nesneleri korur. Her iki işlem de geri alınabilir. Kataloğun aslına sahne düzenlemeleri yansımaz. Özel veriler sunucuya gönderilmez; tarayıcı izin verirse sonraki açılışlar için yerelde saklanır. Kaynağı olan özel HTML’de paket ayrıca açılamadan seçilebilir.
