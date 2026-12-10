"""음식 검색 사진에서 실제 음식과 빈 식기·겉포장을 구분합니다."""

import numpy as np

FOOD_PROMPTS = (
    'A photograph of actual cooked food on a plate or in a bowl, ready to eat.',
    'A close-up of real edible food, visible ingredients or a prepared snack ready to eat.',
    'A photograph of actual soup or a prepared drink with visible liquid in a bowl, cup or glass.',
    'A photograph of real food visibly exposed, even if an open container or some packaging is nearby.',
)
EMPTY_TABLEWARE_PROMPTS = (
    'A photograph of an empty clean plate, with an entirely bare food surface.',
    'A photo of an empty bowl, cup, drinking glass or dish with nothing inside it.',
    'A photograph of empty tableware or an empty table setting with cutlery, without any food or drink.',
    'A product photo of plain ceramic tableware, an empty dining plate or empty bowl.',
)
PACKAGING_PROMPTS = (
    'A retail product photo of a sealed food wrapper, unopened package, sealed plastic bag, carton or bottle.',
    'A photo of unopened instant noodles or a packaged snack, only the printed package and a brand label are visible.',
    'A photo of a closed food container, branded beverage carton, can or pouch with the contents hidden.',
    'A food photograph printed on product packaging, a store label or the side of an unopened cup of instant noodles.',
)
FOOD_PHOTO_PROMPTS = FOOD_PROMPTS + EMPTY_TABLEWARE_PROMPTS + PACKAGING_PROMPTS
FOOD_DETECTION_PROMPTS = (
    'A photograph of food or a drink served in a dish, bowl or glass.',
    'A photograph of a person, animal, building or object, not food.',
)
INPUT_PROMPTS = FOOD_PHOTO_PROMPTS + FOOD_DETECTION_PROMPTS

FOOD_PROMPT_END = len(FOOD_PROMPTS)
TABLEWARE_PROMPT_END = FOOD_PROMPT_END + len(EMPTY_TABLEWARE_PROMPTS)
PACKAGING_PROMPT_END = len(FOOD_PHOTO_PROMPTS)

EMPTY_TABLEWARE = 'EMPTY_TABLEWARE'
PACKAGED_FOOD = 'PACKAGED_FOOD'
FOOD_PHOTO_UNCLEAR = 'FOOD_PHOTO_UNCLEAR'

PHOTO_REJECTION_MESSAGES = {
    'FOOD_NOT_DETECTED': {
        'ko': '음식이 잘 보이는 사진으로 다시 시도해 주세요.',
        'en': 'Try again with a photo that clearly shows the food.',
        'ja': '料理がはっきり見える写真でもう一度お試しください。',
        'zh-CN': '请换一张能清楚看到食物的照片重试。',
        'zh-TW': '請換一張能清楚看到食物的照片重試。',
        'vi': 'Hãy thử lại bằng ảnh chụp rõ món ăn.',
        'th': 'โปรดลองอีกครั้งด้วยภาพที่เห็นอาหารชัดเจน',
        'id': 'Coba lagi dengan foto yang memperlihatkan makanan dengan jelas.',
    },
    EMPTY_TABLEWARE: {
        'ko': '빈 접시나 그릇이 보여요. 음식이나 음료가 담긴 모습을 찍어 주세요.',
        'en': 'The plate or bowl looks empty. Take a photo with the food or drink visible.',
        'ja': '空のお皿や器が写っています。料理や飲み物が見えるように撮影してください。',
        'zh-CN': '照片里像是空餐具。请拍一张能看见食物或饮料的照片。',
        'zh-TW': '照片裡像是空餐具。請拍一張能看見食物或飲料的照片。',
        'vi': 'Đĩa hoặc bát có vẻ trống. Hãy chụp lại sao cho thấy thức ăn hoặc đồ uống.',
        'th': 'จานหรือชามดูเหมือนจะว่างเปล่า กรุณาถ่ายให้เห็นอาหารหรือเครื่องดื่ม',
        'id': 'Piring atau mangkuk tampak kosong. Ambil foto yang memperlihatkan makanan atau minuman.',
    },
    PACKAGED_FOOD: {
        'ko': '포장이 주로 보이는 사진이에요. 편의점 상품 검색을 이용하거나 내용물이 보이는 사진을 올려 주세요.',
        'en': 'The packaging fills the photo. Use convenience store product search or take a photo with the food visible.',
        'ja': 'パッケージが主に写っています。コンビニ商品検索を使うか、中身が見える写真を撮影してください。',
        'zh-CN': '照片主要拍到包装。请使用便利店商品搜索，或拍一张能看见内容物的照片。',
        'zh-TW': '照片主要拍到包裝。請使用便利商店商品搜尋，或拍一張能看見內容物的照片。',
        'vi': 'Ảnh chủ yếu thấy bao bì. Hãy tìm sản phẩm cửa hàng tiện lợi hoặc chụp để thấy phần bên trong.',
        'th': 'ภาพนี้เห็นบรรจุภัณฑ์เป็นหลัก ใช้การค้นหาสินค้าร้านสะดวกซื้อหรือถ่ายให้เห็นอาหารด้านใน',
        'id': 'Foto terutama memperlihatkan kemasan. Gunakan pencarian produk minimarket atau foto isi makanan yang terlihat.',
    },
    FOOD_PHOTO_UNCLEAR: {
        'ko': '사진에서 음식을 확인하기 어려워요. 음식이나 음료가 잘 보이도록 다시 찍어 주세요.',
        'en': 'The food is hard to identify in this photo. Retake it with the food or drink clearly visible.',
        'ja': '写真から食べ物を確認できません。料理や飲み物がはっきり見えるように撮り直してください。',
        'zh-CN': '照片中的食物难以辨认。请重新拍摄，让食物或饮料清晰可见。',
        'zh-TW': '照片中的食物難以辨識。請重新拍攝，讓食物或飲料清晰可見。',
        'vi': 'Khó nhận ra thức ăn trong ảnh. Hãy chụp lại để thấy rõ thức ăn hoặc đồ uống.',
        'th': 'มองเห็นอาหารในภาพได้ไม่ชัด กรุณาถ่ายใหม่ให้เห็นอาหารหรือเครื่องดื่มชัดเจน',
        'id': 'Makanan sulit dikenali dalam foto ini. Ambil ulang foto dengan makanan atau minuman terlihat jelas.',
    },
}


def margins(scores):
    """사진별 음식 평균과 부류별 평균의 차이를 비교합니다."""
    food = float(np.mean(scores[:FOOD_PROMPT_END]))
    tableware = float(np.mean(scores[FOOD_PROMPT_END:TABLEWARE_PROMPT_END])) - food
    packaging = float(np.mean(scores[TABLEWARE_PROMPT_END:PACKAGING_PROMPT_END])) - food
    sealed_package = float(scores[TABLEWARE_PROMPT_END]) - food
    return tableware, packaging, sealed_package


def requires_original_view(scores):
    """전처리된 화면에 차단 단서가 있으면 종횡비를 바꾸지 않은 입력과도 비교합니다."""
    tableware, packaging, sealed_package = margins(scores)
    return tableware >= .006 or packaging >= -.018 or sealed_package >= .012


def photo_rejection(prepared_scores, original_scores):
    """두 입력의 유사도 차이와 일반 물체 판정을 함께 확인합니다."""
    original_food_margin = original_scores[-2] - original_scores[-1]
    prepared_food_margin = prepared_scores[-2] - prepared_scores[-1]
    food_margin = max(original_food_margin, prepared_food_margin)
    tableware, packaging, sealed_package = margins((prepared_scores + original_scores) / 2)
    # 얕은 그릇·포장 단서만으로 풍경과 일반 물체까지 식기나 상품으로 안내하지 않습니다.
    if packaging >= .005 and food_margin >= -.04:
        return PACKAGED_FOOD
    if tableware >= .012 and food_margin >= -.012:
        return EMPTY_TABLEWARE
    if packaging >= -.010 and sealed_package >= .015 and food_margin >= 0:
        return FOOD_PHOTO_UNCLEAR
    return None
