# Dishcovery API·테이블 인벤토리

로컬 소스에서 생성한 전체 라우트 및 ORM 목록입니다. 프론트 열은 URL 문자열의 정적 후보로, Method·실행 여부는 본 보고서를 참조하세요. 문자열을 조립하는 호출, 인증 프로토콜, 이미지 응답의 URL은 후보가 비어도 사용할 수 있습니다. FastAPI 문서 엔드포인트는 제외했습니다.

| Method | API | 백엔드 | 프론트 주소 후보 |
|---|---|---|---|
| POST | `/api/auth/forgot-password` | auth.py:225 | — |
| GET | `/api/auth/google/authorize` | google_login.py:57 | — |
| GET | `/api/auth/google/callback` | google_login.py:141 | — |
| POST | `/api/auth/google/complete` | google_login.py:194 | — |
| POST | `/api/auth/google/start` | google_login.py:44 | — |
| GET | `/api/auth/google/status` | google_login.py:184 | — |
| POST | `/api/auth/login` | auth.py:121 | — |
| POST | `/api/auth/logout` | auth.py:153 | 웹 backendApi.js:98, 모바일 AccountScreen.tsx:94 |
| GET | `/api/auth/me` | auth.py:158 | 웹 ProfileSidebar.jsx:105, 웹 MapPage.jsx:35, 웹 ProfileEditPage.jsx:48, 모바일 api.ts:59, 모바일 ui.tsx:38 |
| PUT | `/api/auth/me/nickname` | auth.py:189 | 웹 ProfileEditPage.jsx:78, 모바일 AccountScreen.tsx:86 |
| POST | `/api/auth/me/withdraw` | auth.py:162 | 모바일 AccountScreen.tsx:103 |
| POST | `/api/auth/refresh` | auth.py:141 | 웹 backendApi.js:109, 모바일 api.ts:73 |
| POST | `/api/auth/register` | auth.py:100 | — |
| POST | `/api/auth/resend-verification` | auth.py:233 | — |
| POST | `/api/auth/reset-password` | auth.py:238 | — |
| POST | `/api/auth/verify` | auth.py:209 | — |
| POST | `/api/challenge-records` | experience.py:486 | 웹 ChallengePage.jsx:388, 모바일 ChallengeScreen.tsx:20 |
| DELETE | `/api/challenge-records/{record_id}` | experience.py:570 | 웹 ChallengePage.jsx:342, 모바일 AccountScreen.tsx:124 |
| DELETE | `/api/challenge-records/{record_id}/photo` | experience.py:563 | 웹 ChallengePage.jsx:315, 웹 ChallengePage.jsx:333, 모바일 AccountScreen.tsx:124 |
| GET | `/api/challenge-records/{record_id}/photo` | experience.py:553 | 웹 ChallengePage.jsx:315, 웹 ChallengePage.jsx:333, 모바일 AccountScreen.tsx:124 |
| GET | `/api/challenges/today` | experience.py:431 | 웹 ChallengePage.jsx:243, 모바일 ChallengeScreen.tsx:17 |
| GET | `/api/combinations` | experience.py:364 | 웹 StoreComboPage.jsx:470, 웹 StoreComboPage.jsx:560, 웹 ReviewsPage.jsx:186, 모바일 ConvenienceScreen.tsx:11 |
| GET | `/api/combinations/{ident}/reviews` | combination_reviews.py:31 | 웹 StoreComboPage.jsx:85, 웹 StoreComboPage.jsx:106 |
| DELETE | `/api/combinations/{ident}/reviews/mine` | combination_reviews.py:54 | 웹 StoreComboPage.jsx:86, 웹 StoreComboPage.jsx:107, 웹 StoreComboPage.jsx:126, 웹 StoreComboPage.jsx:141, 웹 ReviewsPage.jsx:120, 웹 ReviewsPage.jsx:393, 웹 ReviewsPage.jsx:435 |
| GET | `/api/combinations/{ident}/reviews/mine` | combination_reviews.py:36 | 웹 StoreComboPage.jsx:86, 웹 StoreComboPage.jsx:107, 웹 StoreComboPage.jsx:126, 웹 StoreComboPage.jsx:141, 웹 ReviewsPage.jsx:120, 웹 ReviewsPage.jsx:393, 웹 ReviewsPage.jsx:435 |
| PUT | `/api/combinations/{ident}/reviews/mine` | combination_reviews.py:42 | 웹 StoreComboPage.jsx:86, 웹 StoreComboPage.jsx:107, 웹 StoreComboPage.jsx:126, 웹 StoreComboPage.jsx:141, 웹 ReviewsPage.jsx:120, 웹 ReviewsPage.jsx:393, 웹 ReviewsPage.jsx:435 |
| DELETE | `/api/community/comments/{comment_id}` | community.py:162 | — |
| PUT | `/api/community/comments/{comment_id}` | community.py:150 | — |
| GET | `/api/community/posts` | community.py:74 | — |
| POST | `/api/community/posts` | community.py:84 | — |
| DELETE | `/api/community/posts/{post_id}` | community.py:108 | — |
| GET | `/api/community/posts/{post_id}` | community.py:92 | — |
| PUT | `/api/community/posts/{post_id}` | community.py:98 | — |
| GET | `/api/community/posts/{post_id}/comments` | community.py:117 | — |
| POST | `/api/community/posts/{post_id}/comments` | community.py:123 | — |
| GET | `/api/convenience/brands` | experience.py:329 | 모바일 ConvenienceScreen.tsx:11 |
| GET | `/api/convenience/products` | experience.py:337 | 모바일 ConvenienceScreen.tsx:11 |
| POST | `/api/convenience/search` | experience.py:345 | 웹 StoreComboPage.jsx:548, 모바일 ConvenienceScreen.tsx:13 |
| GET | `/api/foods` | main.py:100 | 웹 backendApi.js:240, 웹 backendApi.js:243, 웹 backendApi.js:350, 웹 backendApi.js:371, 웹 foodRecords.js:92, 웹 FoodReviews.jsx:77, 웹 FoodReviews.jsx:78, 웹 ReviewsPage.jsx:226, 웹 ReviewsPage.jsx:227, 모바일 App.tsx:66 |
| GET | `/api/foods/{food_id}` | main.py:121 | 웹 backendApi.js:371, 웹 foodRecords.js:92, 웹 FoodReviews.jsx:77, 웹 FoodReviews.jsx:78, 웹 ReviewsPage.jsx:226, 웹 ReviewsPage.jsx:227, 모바일 App.tsx:83 |
| GET | `/api/foods/{food_id}/comments` | community.py:135 | 웹 backendApi.js:371, 웹 foodRecords.js:92, 웹 FoodReviews.jsx:77, 웹 FoodReviews.jsx:78, 웹 ReviewsPage.jsx:226, 웹 ReviewsPage.jsx:227 |
| POST | `/api/foods/{food_id}/comments` | community.py:141 | 웹 backendApi.js:371, 웹 foodRecords.js:92, 웹 FoodReviews.jsx:77, 웹 FoodReviews.jsx:78, 웹 ReviewsPage.jsx:226, 웹 ReviewsPage.jsx:227 |
| GET | `/api/foods/{food_id}/review` | experience.py:184 | 웹 backendApi.js:371, 웹 foodRecords.js:92, 웹 FoodReviews.jsx:77, 웹 FoodReviews.jsx:78, 웹 ReviewsPage.jsx:226, 웹 ReviewsPage.jsx:227, 모바일 FoodActions.tsx:17 |
| PUT | `/api/foods/{food_id}/review` | experience.py:122 | 웹 backendApi.js:371, 웹 foodRecords.js:92, 웹 FoodReviews.jsx:77, 웹 FoodReviews.jsx:78, 웹 ReviewsPage.jsx:226, 웹 ReviewsPage.jsx:227, 모바일 FoodActions.tsx:17 |
| GET | `/api/foods/{food_id}/reviews` | experience.py:82 | 웹 backendApi.js:371, 웹 foodRecords.js:92, 웹 FoodReviews.jsx:77, 웹 FoodReviews.jsx:78, 웹 ReviewsPage.jsx:226, 웹 ReviewsPage.jsx:227, 모바일 FoodActions.tsx:11 |
| POST | `/api/localization` | localization.py:247 | 웹 content.js:92, 웹 language.js:132, 모바일 api.ts:12, 모바일 i18n.tsx:54 |
| POST | `/api/menu/scan` | menu.py:534 | 웹 backendApi.js:421, 모바일 MenuScreen.tsx:50 |
| POST | `/api/menu/translate` | menu.py:528 | 웹 backendApi.js:425 |
| GET | `/api/moderation/report-photos/{report_id}` | review_moderation.py:115 | — |
| GET | `/api/moderation/review-accounts` | review_moderation.py:53 | — |
| PUT | `/api/moderation/review-accounts/{user_id}/publication` | review_moderation.py:154 | — |
| GET | `/api/moderation/review-accounts/{user_id}/reviews` | review_moderation.py:85 | — |
| POST | `/api/moderation/reviews/{review_id}/decision` | review_moderation.py:129 | — |
| GET | `/api/rankings` | experience.py:455 | 웹 ChallengePage.jsx:272, 웹 ChallengePage.jsx:350, 모바일 ChallengeScreen.tsx:17 |
| GET | `/api/regions` | experience.py:230 | 웹 backendApi.js:207, 모바일 TravelScreen.tsx:14 |
| DELETE | `/api/reviews/{review_id}` | experience.py:190 | 웹 FoodReviews.jsx:129, 웹 FoodReviews.jsx:158, 웹 ReviewsPage.jsx:370, 웹 ReviewsPage.jsx:436, 모바일 AccountScreen.tsx:122 |
| DELETE | `/api/reviews/{review_id}/photo` | experience.py:226 | 웹 FoodReviews.jsx:129, 웹 FoodReviews.jsx:158, 웹 ReviewsPage.jsx:370, 웹 ReviewsPage.jsx:436, 모바일 FoodActions.tsx:17 |
| GET | `/api/reviews/{review_id}/photo` | experience.py:215 | 웹 FoodReviews.jsx:129, 웹 FoodReviews.jsx:158, 웹 ReviewsPage.jsx:370, 웹 ReviewsPage.jsx:436, 모바일 FoodActions.tsx:17 |
| POST | `/api/reviews/{review_id}/photo` | experience.py:204 | 웹 FoodReviews.jsx:129, 웹 FoodReviews.jsx:158, 웹 ReviewsPage.jsx:370, 웹 ReviewsPage.jsx:436, 모바일 FoodActions.tsx:17 |
| POST | `/api/reviews/{review_id}/reports` | experience.py:151 | 웹 FoodReviews.jsx:129, 웹 FoodReviews.jsx:158, 웹 ReviewsPage.jsx:370, 웹 ReviewsPage.jsx:436 |
| POST | `/api/searches` | search.py:141 | 웹 backendApi.js:407, 웹 backendApi.js:413, 모바일 App.tsx:116 |
| POST | `/api/searches/suggest-crop` | search.py:231 | 웹 backendApi.js:379 |
| GET | `/api/searches/{search_id}` | search.py:251 | 웹 backendApi.js:379, 웹 backendApi.js:413, 모바일 SearchResults.tsx:9 |
| POST | `/api/searches/{search_id}/answers` | search.py:254 | 웹 backendApi.js:413 |
| DELETE | `/api/searches/{search_id}/answers/latest` | search.py:262 | 웹 backendApi.js:413 |
| POST | `/api/searches/{search_id}/confirm` | search.py:274 | 웹 backendApi.js:413, 모바일 SearchResults.tsx:10 |
| GET | `/api/travel-checks` | experience.py:251 | 모바일 TravelScreen.tsx:28 |
| POST | `/api/travel-checks/{check_id}/photos` | experience.py:286 | 모바일 TravelScreen.tsx:36 |
| DELETE | `/api/travel-checks/{region_food_id}` | experience.py:276 | 모바일 TravelScreen.tsx:35, 모바일 TravelScreen.tsx:36 |
| PUT | `/api/travel-checks/{region_food_id}` | experience.py:260 | 모바일 TravelScreen.tsx:35, 모바일 TravelScreen.tsx:36 |
| GET | `/api/travel-journal` | travel_journal.py:56 | — |
| GET | `/api/travel-journal/photos/{photo_id}` | travel_journal.py:130 | — |
| POST | `/api/travel-journal/remove` | travel_journal.py:141 | — |
| PUT | `/api/travel-journal/{entry_id}` | travel_journal.py:70 | — |
| GET | `/api/travel-map` | experience.py:319 | 모바일 TravelScreen.tsx:14 |
| DELETE | `/api/travel-photos/{photo_id}` | experience.py:313 | 모바일 TravelScreen.tsx:36 |
| GET | `/api/travel-photos/{photo_id}` | experience.py:304 | 모바일 TravelScreen.tsx:36 |
| PUT | `/api/travel-photos/{photo_id}/cover` | experience.py:309 | 모바일 TravelScreen.tsx:36 |
| GET | `/api/users/me/challenges` | experience.py:549 | 웹 ChallengePage.jsx:290, 모바일 AccountScreen.tsx:117 |
| GET | `/api/users/me/combinations` | experience.py:374 | 웹 StoreComboPage.jsx:524, 웹 StoreComboPage.jsx:594, 웹 ProfilePage.jsx:147, 모바일 AccountScreen.tsx:117 |
| DELETE | `/api/users/me/combinations/{combination_id}` | experience.py:390 | 웹 StoreComboPage.jsx:589, 웹 StoreComboPage.jsx:593, 웹 ProfilePage.jsx:209, 모바일 AccountScreen.tsx:123, 모바일 ConvenienceScreen.tsx:16 |
| PUT | `/api/users/me/combinations/{combination_id}` | experience.py:383 | 웹 StoreComboPage.jsx:589, 웹 StoreComboPage.jsx:593, 웹 ProfilePage.jsx:209, 모바일 AccountScreen.tsx:123, 모바일 ConvenienceScreen.tsx:16 |
| GET | `/api/users/me/foods` | experience.py:50 | 웹 foodRecords.js:27, 웹 foodRecords.js:37, 웹 foodRecords.js:43, 웹 foodRecords.js:68, 웹 foodRecords.js:75, 모바일 AccountScreen.tsx:117, 모바일 FoodActions.tsx:12 |
| DELETE | `/api/users/me/foods/{food_id}` | experience.py:63 | 웹 foodRecords.js:37, 웹 foodRecords.js:75, 모바일 AccountScreen.tsx:121, 모바일 FoodActions.tsx:16 |
| PUT | `/api/users/me/foods/{food_id}` | experience.py:54 | 웹 foodRecords.js:37, 웹 foodRecords.js:75, 모바일 AccountScreen.tsx:121, 모바일 FoodActions.tsx:16 |
| GET | `/api/users/me/reviews` | experience.py:116 | 웹 foodRecords.js:81, 웹 ReviewsPage.jsx:87, 웹 ReviewsPage.jsx:422, 모바일 AccountScreen.tsx:117, 모바일 FoodActions.tsx:12 |
| GET | `/api/users/me/stats` | experience.py:448 | 웹 ChallengePage.jsx:289, 웹 ChallengePage.jsx:349, 모바일 AccountScreen.tsx:117 |
| GET | `/auth/google/callback` | google_login.py:141 | — |
| GET | `/health/live` | main.py:80 | — |
| GET | `/health/ready` | main.py:85 | — |
| GET | `/media/convenience/combinations/{source_id}/{filename}` | main.py:165 | — |
| GET | `/media/convenience/recipe-products/{source_id}/{filename}` | main.py:175 | — |
| GET | `/media/convenience/{filename}` | main.py:185 | — |
| GET | `/media/food/{storage_key}` | main.py:139 | — |

## ORM 테이블

PK·컬럼의 타입 및 필수 여부·외래 키는 로컬 선언 기준입니다. 느낌표는 NOT NULL입니다. PostgreSQL 실측 차이는 본 보고서에 기록했습니다.

| 테이블 | PK | 컬럼 | 외래 키 |
|---|---|---|---|
| account_tokens | token_hash | token_hash VARCHAR(64) !, user_id INTEGER !, purpose VARCHAR(10) !, expires_at INTEGER !, used BOOLEAN ! | user_id → users.user_id |
| challenge_missions | mission_id | mission_id INTEGER !, mission_date VARCHAR(10) !, difficulty VARCHAR(16) !, food_id INTEGER !, image_id INTEGER ! | food_id → foods.food_id, image_id → food_images.image_id |
| challenge_records | record_id | record_id INTEGER !, user_id INTEGER !, mission_id INTEGER !, photo_key VARCHAR(80) !, subscores JSON !, total_score FLOAT !, exp INTEGER !, season VARCHAR(10) !, created_at INTEGER !, deleted BOOLEAN ! | mission_id → challenge_missions.mission_id, user_id → users.user_id |
| combination_items | combination_id, product_id | catalog_data JSON, combination_id INTEGER !, product_id INTEGER !, quantity INTEGER ! | combination_id → combinations.combination_id, product_id → convenience_products.product_id |
| combination_photo_cutouts | combination_id, filename | combination_id INTEGER !, filename VARCHAR(255) !, source_url TEXT !, source_sha256 VARCHAR(64) !, sha256 VARCHAR(64) !, width INTEGER !, height INTEGER !, png BLOB ! | combination_id → combinations.combination_id |
| combination_reviews | review_id | review_id INTEGER !, user_id INTEGER !, combination_id INTEGER !, rating INTEGER !, memo TEXT !, public BOOLEAN !, created_at INTEGER !, updated_at INTEGER ! | combination_id → combinations.combination_id, user_id → users.user_id |
| combinations | combination_id | catalog_data JSON, source_combination_id INTEGER, steps_en JSON !, name_en VARCHAR(150) !, description_en TEXT !, caution_en TEXT !, combination_id INTEGER !, name VARCHAR(100) !, description TEXT !, steps JSON !, caution TEXT ! | — |
| community_comments | comment_id | comment_id INTEGER !, user_id INTEGER !, post_id INTEGER, food_id INTEGER, body TEXT !, created_at BIGINT !, updated_at BIGINT ! | food_id → foods.food_id, post_id → community_posts.post_id, user_id → users.user_id |
| community_posts | post_id | post_id INTEGER !, user_id INTEGER !, title VARCHAR(120) !, body TEXT !, created_at BIGINT !, updated_at BIGINT ! | user_id → users.user_id |
| content_translations | source_hash, language | source_hash VARCHAR(64) !, language VARCHAR(10) !, source_text TEXT !, translated_text TEXT !, model VARCHAR(100) !, created_at BIGINT ! | — |
| convenience_products | product_id | catalog_key VARCHAR(150), catalog_data JSON, volume_en VARCHAR(40) !, ingredients_en TEXT !, product_id INTEGER !, brand VARCHAR(30) !, name VARCHAR(100) !, name_en VARCHAR(100) !, volume VARCHAR(40) !, ingredients TEXT !, image_key VARCHAR(80), is_demo BOOLEAN ! | — |
| food_images | image_id | image_id INTEGER !, source_image_id INTEGER, source_review JSON, food_id INTEGER !, storage_key VARCHAR(80) !, source_url TEXT !, author TEXT !, license VARCHAR(80) !, license_url TEXT !, split_type VARCHAR(15) !, display_approved BOOLEAN !, challenge_level VARCHAR(16) !, sha256 VARCHAR(64) ! | food_id → foods.food_id |
| food_ingredients | food_id, ingredient_id | food_id INTEGER !, ingredient_id INTEGER ! | food_id → foods.food_id, ingredient_id → ingredients.ingredient_id |
| food_photo_cutouts | image_id | image_id INTEGER !, source_sha256 VARCHAR(64) !, sha256 VARCHAR(64) !, width INTEGER !, height INTEGER !, png BLOB ! | image_id → food_images.image_id |
| food_recipes | food_id | name_notes_en TEXT !, food_id INTEGER !, steps_ko JSON !, steps_en JSON !, name_notes TEXT !, verified BOOLEAN ! | food_id → foods.food_id |
| foods | food_id | food_id INTEGER !, name_ko VARCHAR(100) !, name_en VARCHAR(150) !, description_ko TEXT !, description_en TEXT !, category VARCHAR(30) !, spice_level INTEGER, source_food_id INTEGER, eating_guide_ko TEXT !, eating_guide_en TEXT !, ingredient_summary_ko JSON !, ingredient_summary_en JSON !, catalog_status VARCHAR(16) !, verified BOOLEAN !, is_demo BOOLEAN !, created_at DATETIME ! | — |
| google_identities | subject | subject VARCHAR(255) !, user_id INTEGER ! | user_id → users.user_id |
| google_login_flows | state_hash | state_hash VARCHAR(64) !, proof_hash VARCHAR(64) !, browser_hash VARCHAR(64), verifier VARCHAR(100) !, nonce VARCHAR(100) !, status VARCHAR(16) !, expires_at INTEGER !, user_id INTEGER | user_id → users.user_id |
| ingredient_substitutions | ingredient_id, substitute_id | note_en TEXT !, ingredient_id INTEGER !, substitute_id INTEGER !, note TEXT ! | ingredient_id → ingredients.ingredient_id, substitute_id → ingredients.ingredient_id |
| ingredients | ingredient_id | ingredient_id INTEGER !, name_ko VARCHAR(100) !, name_en VARCHAR(100) ! | — |
| recipe_ingredient_photo_cutouts | ingredient_id | ingredient_id INTEGER !, source_sha256 VARCHAR(64) !, sha256 VARCHAR(64) !, width INTEGER !, height INTEGER !, png BLOB ! | — |
| recipe_product_photo_cutouts | product_id, filename | product_id INTEGER !, filename VARCHAR(255) !, source_sha256 VARCHAR(64) !, sha256 VARCHAR(64) !, width INTEGER !, height INTEGER !, png BLOB ! | product_id → convenience_products.product_id |
| region_foods | region_food_id | name_en VARCHAR(100) !, region_food_id INTEGER !, region_id INTEGER !, food_id INTEGER, name_ko VARCHAR(100) ! | food_id → foods.food_id, region_id → regions.region_id |
| regions | region_id | region_id INTEGER !, name_ko VARCHAR(40) !, name_en VARCHAR(50) !, map_x INTEGER !, map_y INTEGER ! | — |
| review_reports | report_id | report_id INTEGER !, user_id INTEGER, review_id INTEGER !, reason VARCHAR(24) !, details TEXT !, status VARCHAR(16) !, created_at INTEGER ! | review_id → reviews.review_id, user_id → users.user_id |
| reviews | review_id | review_id INTEGER !, user_id INTEGER !, food_id INTEGER !, rating INTEGER, memo TEXT !, public BOOLEAN !, photo_key VARCHAR(80), created_at INTEGER ! | food_id → foods.food_id, user_id → users.user_id |
| saved_combinations | user_id, combination_id | user_id INTEGER !, combination_id INTEGER ! | combination_id → combinations.combination_id, user_id → users.user_id |
| search_sessions | search_id | search_id VARCHAR(36) !, secret_hash VARCHAR(64) !, candidates JSON !, answers JSON !, final_food_id INTEGER, expires_at INTEGER ! | final_food_id → foods.food_id |
| security_audit_logs | audit_id | audit_id INTEGER !, user_id INTEGER, event VARCHAR(40) !, created_at INTEGER ! | user_id → users.user_id |
| travel_checks | check_id | check_id INTEGER !, user_id INTEGER !, region_food_id INTEGER !, visited_on VARCHAR(10) !, place VARCHAR(200) !, memo TEXT !, cover_photo_id VARCHAR(36) | region_food_id → region_foods.region_food_id, user_id → users.user_id |
| travel_journal_entries | entry_id | entry_id VARCHAR(36) !, user_id INTEGER !, province_name VARCHAR(30) !, region_id VARCHAR(80) !, visited_on VARCHAR(10) !, title VARCHAR(60) !, memo TEXT !, ate_signature VARCHAR(3) !, marker_photo_id VARCHAR(36), updated_at BIGINT ! | user_id → users.user_id |
| travel_journal_photos | photo_id | photo_id VARCHAR(36) !, entry_id VARCHAR(36) !, position INTEGER !, jpeg BLOB ! | entry_id → travel_journal_entries.entry_id |
| travel_photos | photo_id | photo_id VARCHAR(36) !, check_id INTEGER !, storage_key VARCHAR(80) !, created_at BIGINT ! | check_id → travel_checks.check_id |
| user_credentials | user_id | user_id INTEGER !, password_hash TEXT !, failed_count INTEGER !, locked_until INTEGER ! | user_id → users.user_id |
| user_foods | user_id, food_id | user_id INTEGER !, food_id INTEGER !, favorite BOOLEAN !, eaten BOOLEAN !, wanted BOOLEAN !, collected BOOLEAN ! | food_id → foods.food_id, user_id → users.user_id |
| user_grade_history | history_id | history_id INTEGER !, user_id INTEGER !, grade VARCHAR(20) !, created_at INTEGER ! | user_id → users.user_id |
| user_sessions | session_id | session_id VARCHAR(36) !, user_id INTEGER !, access_hash VARCHAR(64) !, refresh_hash VARCHAR(64) !, access_expires INTEGER !, refresh_expires INTEGER !, revoked BOOLEAN ! | user_id → users.user_id |
| user_stats | user_id | user_id INTEGER !, total_exp INTEGER !, streak INTEGER !, last_date VARCHAR(10) | user_id → users.user_id |
| users | user_id | user_id INTEGER !, email VARCHAR(254) !, nickname VARCHAR(40) !, nickname_key VARCHAR(64), nickname_configured BOOLEAN !, verified BOOLEAN !, created_at INTEGER ! | — |
