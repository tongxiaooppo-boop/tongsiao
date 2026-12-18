"""海報放上網站：.cache/poster.png → 下載用的 JPG（標好 A3 尺寸）和選路線頁的縮圖。重出海報後跑一次。"""
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
im = Image.open(ROOT / '.cache/poster.png').convert('RGB')
dpi = im.width / (297 / 25.4)
im.save(ROOT / 'src/file/tongxiao-a3.jpg', quality=88, dpi=(dpi, dpi))
w = 440
im.resize((w, round(w * im.height / im.width)), Image.LANCZOS).save(ROOT / 'src/img/poster-a3.webp', quality=82)
