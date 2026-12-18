"""全鎮地圖的投影：經緯度 ↔ 底圖像素（1024x1536，北朝上）。網頁放景點也用同一組數字。"""
import math
W, H = 1024, 1536
LAT0, LNG0 = 24.4890, 120.7068      # 圖中心
PXKM = 1536 / 20.8                  # 每公里像素
KLAT = 110.77; KLNG = 111.32 * math.cos(math.radians(LAT0))
def xy(lat, lng): return W/2 + (lng-LNG0)*KLNG*PXKM, H/2 - (lat-LAT0)*KLAT*PXKM
def ll(x, y): return LAT0 - (y-H/2)/PXKM/KLAT, LNG0 + (x-W/2)/PXKM/KLNG
