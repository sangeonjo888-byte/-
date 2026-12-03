"""반복되는 조리 안내는 검토한 표현으로 제공해 모델의 의미 변형을 줄입니다."""
import re

PHRASES=[
 (r'곱빼기\s*추가\s*(\d+)\s*인분\.?',{
  'ja':'大盛りを{0}人前追加','zh-CN':'加大份{0}份','zh-TW':'加大份{0}份',
  'vi':'Thêm {0} suất cỡ lớn','th':'เพิ่มขนาดพิเศษ {0} ที่','id':'Tambah {0} porsi besar'}),
 (r'Mix tomato juice and honey water in a (\d+:\d+) ratio\.?',{
  'ko':'토마토 주스와 꿀물을 {0} 비율로 섞으세요.','ja':'トマトジュースとはちみつ水を{0}の割合で混ぜます。',
  'zh-CN':'将番茄汁和蜂蜜水按{0}的比例混合。','zh-TW':'將番茄汁和蜂蜜水按{0}的比例混合。',
  'vi':'Trộn nước ép cà chua với nước pha mật ong theo tỷ lệ {0}.','th':'ผสมน้ำมะเขือเทศกับน้ำผสมน้ำผึ้งในอัตราส่วน {0}',
  'id':'Campurkan jus tomat dan air madu dengan perbandingan {0}.'}),
 (r'Heat in a microwave-safe container for (\d+) seconds\.?',{
  'ko':'전자레인지용 용기에 담아 {0}초 동안 데우세요.','ja':'電子レンジ対応の容器に入れ、{0}秒間温めます。',
  'zh-CN':'放入微波炉适用容器中，加热{0}秒。','zh-TW':'放入微波爐適用容器中，加熱{0}秒。',
  'vi':'Cho vào hộp dùng được trong lò vi sóng và hâm nóng trong {0} giây.',
  'th':'ใส่ภาชนะที่ใช้กับไมโครเวฟได้แล้วอุ่นเป็นเวลา {0} วินาที','id':'Panaskan dalam wadah yang aman untuk microwave selama {0} detik.'}),
 (r'Do not heat the unopened package\.?',{
  'ko':'포장을 개봉하지 않은 채 가열하지 마세요.','ja':'未開封のまま加熱しないでください。',
  'zh-CN':'未开封时不要加热。','zh-TW':'未開封時不要加熱。','vi':'Không hâm nóng khi chưa mở bao bì.',
  'th':'ห้ามอุ่นขณะที่ยังไม่ได้เปิดบรรจุภัณฑ์','id':'Jangan panaskan kemasan yang belum dibuka.'}),
 (r'Drain the water, then add the sauce and mix well\.?',{
  'ko':'물을 뺀 뒤 소스를 넣고 잘 섞으세요.','ja':'湯を切ってからソースを加え、よく混ぜます。',
  'zh-CN':'沥干水分后加入酱料，充分拌匀。','zh-TW':'瀝乾水分後加入醬料，充分拌勻。',
  'vi':'Chắt hết nước, sau đó cho sốt vào và trộn đều.','th':'เทน้ำออก จากนั้นใส่ซอสแล้วคลุกให้เข้ากัน',
  'id':'Tiriskan air, lalu tambahkan saus dan aduk rata.'}),
 (r'Open the lid slightly before heating\.?',{
  'ko':'가열하기 전에 뚜껑을 살짝 여세요.','ja':'加熱する前にふたを少し開けてください。',
  'zh-CN':'加热前将盖子稍微打开。','zh-TW':'加熱前將蓋子稍微打開。',
  'vi':'Mở hé nắp trước khi hâm nóng.','th':'เปิดฝาเล็กน้อยก่อนอุ่น','id':'Buka sedikit tutupnya sebelum dipanaskan.'}),
 (r'Add water up to the marked line\.?',{
  'ko':'표시된 선까지 물을 부으세요.','ja':'目盛り線まで水を加えます。',
  'zh-CN':'加水至标示线。','zh-TW':'加水至標示線。','vi':'Đổ nước đến vạch đánh dấu.',
  'th':'เติมน้ำจนถึงเส้นที่กำหนด','id':'Tambahkan air hingga garis penanda.'}),
]

def reviewed_translation(text,language):
    for pattern,translations in PHRASES:
        match=re.fullmatch(pattern,text.strip(),re.I)
        if match and language in translations:return translations[language].format(*match.groups())
    return None
