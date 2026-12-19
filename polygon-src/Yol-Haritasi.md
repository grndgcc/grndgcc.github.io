# Designer Elite · Polygon / Blender benzeri web atölyesi

## Hedef ve kabul ölçütü

İlk ürün bir 3B model görüntüleyicisi değil, topolojiyi elle değiştiren bir editördür. Elowen için ön ve yan paftaları aynı koordinat sistemine hizala; tarayıcıda göz çevresine noktaları yerleştir, kenarları oluştur, dörtgen yüzü kapat, yüzü extrude et, seçimleri eksende taşı, projeyi kaydet ve aç. OBJ’yi Blender’da açabilir olmak çıkış ölçütüdür; bu, Blender’ın .blend formatı ve bütün özellikleriyle uyum iddiası değildir. Kod veya dağıtım boyutu değil, tamamlanmış iş akışı ölçülür.

## Uygulama sırası

| Aşama | Yapılacak | Kabul testi |
|---|---|---|
| 1 · Poligon çekirdeği | Nokta, kenar ve n-gon yüzleri ayrı tut; çizimde yüzleri üçgenleştir ama düzenleme verisini bozma. Ortografik görünüşler, ayrı ön/yan paftalar, seçim, eksenli taşıma/döndürme/ölçekleme, yüz ve kenar oluşturma, extrude, bölme, birleştirme ve undo/redo. JSON sahne ve OBJ aktarımı. Mevcut sculpt ekranı ayrı kalsın. | Boş sahnede dörtgen kur; kenar extrude et; yüzü böl; geri al; dosyayı kapatıp aç. Küpün üst yüzünü extrude edince kapalı bağlantı kalsın. |
| 2 · Karakter topolojisi | Yarım yüzü sıfır dikişinde birleştiren canlı Mirror, kenar döngüsü seçimi ve Loop Cut, destek halkaları, inset, bevel, bridge, yüzeye yapışan retopoloji; aynı anda ön ve yan iki viewport. | Bir göz çevresi, ağız çevresi ve burun geçişi dörtlü topolojiyle oluşturulur; ayna dikişinde çift nokta yoktur. |
| 3 · Üretim altyapısı | Mesh işlemlerini ayrı worker’a taşı, gerekirse yarı-kenar/yönlü topoloji çekirdeğini Rust/WASM ile hızlandır. Büyük sahnelerde uzamsal indeks ve GPU seçimi; WebGPU/WebGL2 hızlandırma, CPU ile temel fallback. IndexedDB yedekleri ve geri dönüş; sahne sürümleri ve dönüştürücüler. | Büyük model, arayüzü dondurmadan düzenlenir; çökme sonrası son kayıt açılır. Ölçümler referans cihazlarda kayda alınır. |
| 4 · Varlık üretimi | Nesne koleksiyonları, modifier yığını ve geri alınabilir uygulama, yüz materyal ataması, UV ayırma ve paketleme, PBR ve anime ışık paleti, glTF aktarımı. | Ayrı yüz, saç, kıyafet malzemeleriyle bir karakter, dokulu glTF olarak Blender ve Godot’ta açılır. |
| 5 · Hareket ve çıktı | İskelet, ağırlık boyama, IK/FK, yüz ifadeleri ve anahtar kare; kamera, ışık, render ve animasyon önizleme. | Önceden belirlenen animasyonlar tekrar açılır; eklem ve ihracat sınamaları geçer. |
| 6 · Parite çalışması | Blender sürümü sabitlenerek araç bazında parite tablosu tutulur. Geometri Düğümleri, fizik, kompozit, Blender eklentileri ve .blend ayrı projelerdir; her biri için uyum, performans ve lisans kararı verilir. | Her araç için küçük örnek sahne ve beklenen çıktı vardır. Tabloda “uyumlu”, “kısmi” veya “yok” açıkça yazılır. |

## Teknik sınırlar

- İlk sürüm çevrimdışı çalışabilen tek HTML dağıtımıdır. Düzenlenebilir kaynak ayrı modüllerde tutulur. Hesap açma veya referans yüklemek için uzak sunucu gerekmez.
- Düzenleme verisinde n-gon korunur. Yüz oluşturma düzlemsel, basit poligon içindir. İçe aktarılan geçersiz veya iç içe yüzler otomatik onarılmaz. İlk sürümün çizimi CPU üzerinde; Blender ile aynı görüntüleme performansı beklenmemeli.
- Elowen’in resmi veya proje dosyaları public GitHub deposuna konmaz. Public dağıtım yalnızca uygulama kodu içerir.
- Blender’ın kendi kaynak kodunu uyarlamak ayrı bir mimari ve lisans çalışmasıdır. Bu uygulama bağımsızdır; Blender adını yalnızca iş akışını açıklamak için kullanır.
