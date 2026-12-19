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
