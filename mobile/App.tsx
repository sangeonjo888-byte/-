import {Text,useLanguage,LanguageProvider} from './src/i18n';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, Image, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import * as ImagePicker from 'expo-image-picker';
import { ApiError, defaultBaseUrl, Food, FoodPage, request, restoreSession, onSessionCleared, User } from './src/api';
import FoodArt from './src/FoodArt';
import AccountScreen from './src/AccountScreen';
import TravelScreen from './src/TravelScreen';
import ChallengeScreen from './src/ChallengeScreen';
import MenuScreen from './src/MenuScreen';
import ConvenienceScreen from './src/ConvenienceScreen';
import FoodActions from './src/FoodActions';
import SearchResults, { SearchState } from './src/SearchResults';
import { PhotoCredit } from './src/ui';

type Tab = 'home' | 'search' | 'catalog' | 'settings' | 'account' | 'travel' | 'challenge' | 'convenience' | 'menu';
const categories = [{ key: '', label: '전체' }, { key: 'rice', label: '밥 한 그릇' }, { key: 'noodles', label: '면 요리' }, { key: 'street', label: '길거리 음식' }, { key: 'grill', label: '고기 요리' }, { key: 'stew', label: '국물 요리' }, { key: 'other', label: '기타 음식' }];
const colors = ['#F2E6CE', '#F6D9C9', '#DCE7D6', '#F2DDCE', '#ECE5D5', '#DEE7DE'];

function Button({ title, onPress, secondary = false, disabled = false }: { title: string; onPress: () => void; secondary?: boolean; disabled?: boolean }) {
  return <Pressable accessibilityRole="button" accessibilityState={{ disabled }} disabled={disabled} onPress={onPress} style={({ pressed }) => [s.button, secondary && s.secondaryButton, (disabled || pressed) && { opacity: .55 }]}><Text style={[s.buttonText, secondary && { color: '#244E3E' }]}>{title}</Text></Pressable>;
}

function AppContent() {
  const [user, setUser] = useState<User | null>(null);
  const [searchResult, setSearchResult] = useState<SearchState | null>(null);
  const [tab, setTab] = useState<Tab>('home');
  const [baseUrl, setBaseUrl] = useState(defaultBaseUrl);
  const [urlInput, setUrlInput] = useState(defaultBaseUrl);
  useEffect(() => onSessionCleared(base => { if (base === baseUrl) setUser(null); }), [baseUrl]);
  useEffect(() => { let active = true; setUser(null); setSearchResult(null); setSelected(null); setHistory([]); setPage(1); setQ(''); setCategory(''); restoreSession(baseUrl).then(value => { if (active) setUser(value); }).catch(()=>{if(active)setUser(null);}); return () => { active = false; }; }, [baseUrl]);
  const [foods, setFoods] = useState<Food[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState('');
  const [category, setCategory] = useState('');
  const [selected, setSelected] = useState<Food | null>(null);
  const [history, setHistory] = useState<{tab:Tab;food:Food|null}[]>([]);
  const [busy, setBusy] = useState(false);
  const [listBusy, setListBusy] = useState(false);
  const [listError, setListError] = useState('');
  const [message, setMessage] = useState('');
  const [searchErrorCode, setSearchErrorCode] = useState('');
  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<ImagePicker.ImagePickerAsset | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [connection, setConnection] = useState('연결 확인 중');
  const {language,setLanguage,t,setTranslationBase}=useLanguage();
  useEffect(()=>setTranslationBase(baseUrl),[baseUrl]);

  useEffect(() => {
    let active = true;
    setConnection('연결 확인 중');
    request<{ demo_data: boolean }>(baseUrl, '/health/ready').then(result => { if (active) setConnection(result.demo_data ? '연결됨 · 개발용 데이터' : '서버 연결됨'); }).catch(() => { if (active) setConnection('서버 연결 필요'); });
    return () => { active = false; };
  }, [baseUrl, refresh]);

  useEffect(() => {
    let active = true;
    setListBusy(true); setListError('');
    const timeout = setTimeout(() => {
      const params = new URLSearchParams({ q: tab === 'catalog' ? q : '', page: String(tab === 'catalog' ? page : 1), size: '6' });
      if (tab === 'catalog' && category) params.set('category', category);
      request<FoodPage>(baseUrl, `/api/foods?${params}`).then(result => { if (active) { setFoods(result.items); setTotal(result.total); } }).catch(error => { if (active) { setFoods([]); setListError(error.message); } }).finally(() => { if (active) setListBusy(false); });
    }, 200);
    return () => { active = false; clearTimeout(timeout); };
  }, [baseUrl, q, category, tab, page, refresh]);

  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (selected || tab !== 'home' || history.length) { goBack(); return true; }
      return false;
    });
    return () => subscription.remove();
  }, [selected, tab, history]);

  function goBack() { const previous=history.at(-1);setHistory(h=>h.slice(0,-1));setTab(previous?.tab||'home');setSelected(previous?.food||null);setMessage('');setSearchErrorCode(''); }
  function navigate(next: Tab) { if(next===tab&&!selected)return;setHistory(h=>next==='home'?[]:[...h,{tab,food:selected}]);setTab(next); setSelected(null); setMessage('');setSearchErrorCode(''); }
  async function openFood(food: Food) {
    setMessage('');
    try { const detail=await request<Food>(baseUrl, `/api/foods/${food.food_id}`);setHistory(h=>[...h,{tab,food:selected}]);setSelected(detail); }
    catch (error) { setMessage((error as Error).message); }
  }
  async function pickPhoto(camera: boolean) {
    setMessage('');
    setSearchErrorCode('');
    try {
      if (camera && !(await ImagePicker.requestCameraPermissionsAsync()).granted) { setMessage('카메라 권한이 필요해요. 사진 선택으로도 이용할 수 있어요.'); return; }
      // 서버가 포장과 빈 식기를 판정할 수 있도록 촬영 화면의 전체 구도를 보냅니다.
      const options: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: .8, allowsEditing: false, exif: false };
      const result = camera ? await ImagePicker.launchCameraAsync(options) : await ImagePicker.launchImageLibraryAsync(options);
      if (!result.canceled) {
        const asset = result.assets[0];
        if (asset.fileSize && asset.fileSize > 10 * 1024 * 1024) { setMessage('10MB 이하의 사진을 골라 주세요.'); return; }
        setPhoto(asset);
      }
    } catch { setMessage('사진을 열지 못했어요. 권한을 확인하고 다시 시도해 주세요.'); }
  }
  async function search() {
    setBusy(true); setMessage('');
    setSearchErrorCode('');
    try {
      const body = new FormData();
      body.append('description', description.trim()); body.append('language', language);
      if (photo) {
        body.append('crop_mode', 'auto');
        if (Platform.OS === 'web') {
          const blob = await (await fetch(photo.uri)).blob();
          body.append('image_file', blob, photo.fileName || 'photo.jpg');
        } else {
          body.append('image_file', { uri: photo.uri, name: photo.fileName || 'photo.jpg', type: photo.mimeType || 'image/jpeg' } as unknown as Blob);
        }
      }
      setSearchResult(await request<SearchState>(baseUrl, '/api/searches', { method: 'POST', body }));
    } catch (error) {
      setMessage((error as Error).message);
      if (error instanceof ApiError) setSearchErrorCode(error.code);
    }
    finally { setBusy(false); }
  }

  const foodCards = <>{listBusy ? <ActivityIndicator color="#2A5946" style={{ margin: 28 }} /> : listError ? <View style={s.notice}><Text style={s.body}>{listError}</Text><Button title="다시 연결" secondary onPress={() => setRefresh(v => v + 1)} /></View> : foods.length === 0 ? <View style={s.notice}><Text style={s.body}>찾는 음식이 아직 없어요. 다른 이름이나 분류로 찾아보세요.</Text></View> : <View style={s.grid}>{foods.map((food, i) => <Pressable key={food.food_id} accessibilityRole="button" accessibilityLabel={`${food.name_ko} 상세 보기`} style={s.card} onPress={() => openFood(food)}>
    <View style={[s.cardArt, { backgroundColor: colors[i % colors.length] }]}><>{food.photos?.[0] ? <Image source={{ uri: baseUrl + food.photos[0].url }} style={{width:"100%",height:"100%"}} /> : <Text style={s.small}>{language==='en'?'Photo not available':'대표 사진 준비 중'}</Text>}</></View>
    <View style={s.cardBody}><Text style={s.cardTitle}>{food.name_ko}</Text><Text style={s.cardEnglish}>{food.name_en}</Text><View style={s.cardMeta}><Text style={s.small}>{food.spice_level === null ? (language==='en'?'Spice level not checked':'매운맛 미확인') : food.spice_level === 0 ? '맵지 않아요' : `매운맛 ${food.spice_level}/5`}</Text><Text style={s.arrow}>↗</Text></View></View>
  </Pressable>)}</View>}</>;

  return <SafeAreaView style={s.safe} edges={['top', 'bottom']}><StatusBar style="dark" /><View style={s.shell}>
    <View style={s.header}><Pressable accessibilityRole="button" onPress={() => navigate('home')} style={s.logoRow}><View style={s.logoMark}><Text style={s.logoSymbol}>K</Text></View><Text style={s.logo}>K-Food<Text style={{ color: '#C5633F' }}> Lens</Text></Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={language==='en'?'Menu translation':'메뉴판 번역'} onPress={()=>navigate('menu')} style={[s.language,{backgroundColor:'#DFE7D6'}]}><Text style={{color:'#244E3E',fontWeight:'700',fontSize:12}}>{language==='en'?'Menu translate':'메뉴판 번역'}</Text></Pressable><Pressable accessibilityRole="button" accessibilityLabel={t("앱 언어 변경")} onPress={() => setLanguage(language === 'ko' ? 'en' : 'ko')} style={s.language}><Text style={s.small}>{language === 'ko' ? 'EN' : '한국어'}</Text></Pressable></View>
    {(selected||tab!=='home')&&<Pressable accessibilityRole="button" accessibilityLabel="이전 화면으로 돌아가기" onPress={goBack} style={{paddingHorizontal:24,paddingVertical:12,minHeight:48}}><Text style={{color:'#244E3E',fontSize:18,fontWeight:'700'}}>← <Text style={{fontSize:14}}>뒤로가기</Text></Text></Pressable>}
    <ScrollView key={selected ? `food-${selected.food_id}` : tab} contentContainerStyle={s.content} keyboardShouldPersistTaps="handled">
      {selected ? <>
        <View style={[s.detailArt, { backgroundColor: '#E8EDDE' }]}>{selected.photos?.[0] ? <Image source={{uri:baseUrl+selected.photos[0].url}} style={{width:"100%",height:240,borderRadius:18}} /> : <Text style={s.body}>{language==='en'?'Photo not available for this dish':'이 음식의 대표 사진을 준비 중입니다'}</Text>}</View>
        {selected.photos?.[0] && <PhotoCredit photo={selected.photos[0]} />}<Text style={s.eyebrow}>THE KOREAN TABLE</Text><Text style={s.title}>{selected.name_ko}</Text><Text style={s.subtitle}>{selected.name_en}</Text>
        <Text style={s.detailText}>{language === 'ko' ? selected.description_ko : selected.description_en}</Text>
        <Text style={s.sectionTitle}>대표 재료</Text><View style={s.chips}>{(language === 'ko' ? selected.ingredient_summary_ko : selected.ingredient_summary_en).map(item => <View key={item} style={s.chip}><Text style={s.body}>{item}</Text></View>)}</View>
        <Text style={s.sectionTitle}>이렇게 즐겨보세요</Text><Text style={s.detailText}>{language === 'ko' ? selected.eating_guide_ko : selected.eating_guide_en}</Text>
        <View style={s.notice}><Text style={s.noticeTitle}>먹기 전에 확인해 주세요</Text><Text style={s.body}>일반적인 조리법의 예시예요. 실제 재료와 알레르기 유발 성분은 매장이나 제품 표시에서 확인해 주세요.</Text></View>
        {selected.is_demo && <Text style={s.footnote}>개발 콘텐츠 · 사진 라벨·한영 정보 검수 전</Text>}
        {selected.recipe && <View style={s.nextCard}><Text style={s.sectionTitle}>이름 속 이야기</Text><Text style={s.body}>{language==='en'?(selected.recipe.name_notes_en||'Translation coming soon.'):selected.recipe.name_notes}</Text><Text style={s.sectionTitle}>간단한 조리 흐름</Text>{(language==='ko'?selected.recipe.steps_ko:selected.recipe.steps_en).map((step,i)=><Text key={i} style={s.body}>{i+1}. {step}</Text>)}<Text style={s.footnote}>개발용 조리 예시 · 정량 레시피 및 콘텐츠 검수 전</Text></View>}
        {!!selected.substitutions?.length && <View style={s.nextCard}><Text style={s.sectionTitle}>대체 재료 아이디어</Text>{selected.substitutions.map((item,i)=><Text key={i} style={s.body}>{language==='en'?(item.ingredient_en||'Ingredient'):item.ingredient} → {language==='en'?(item.substitute_en||'Alternative'):item.substitute}{'\n'}{language==='en'?(item.note_en||'Translation coming soon.'):item.note}</Text>)}</View>}
        <FoodActions key={selected.food_id} food={selected} base={baseUrl} user={user} onLogin={()=>navigate("account")} onRelated={id=>openFood({food_id:id} as Food)}/>
      </> : tab === 'home' ? <>
        <View style={s.statusRow}><View style={s.dot} /><Text style={s.small}>한국의 맛을 발견하는 작은 여행</Text></View>
        <Button title={language==='en'?'Translate a menu · See dish photos →':'메뉴판 번역 · 음식 사진 보기 →'} onPress={()=>navigate('menu')}/>
        <View style={s.hero}><Text style={s.heroTag}>A LITTLE CURIOSITY. A NEW FLAVOR.</Text><Text style={s.heroTitle}>이 음식, 뭘까?{'\n'}한 입의 발견.</Text><Text style={s.heroCopy}>처음 만난 한국 음식,{'\n'}이름부터 먹는 방법까지 알아보세요.</Text><View style={s.heroArt}><FoodArt size={240} /></View><Pressable accessibilityRole="button" onPress={() => navigate('search')} style={s.heroButton}><Text style={s.heroButtonText}>사진으로 알아보기  ↗</Text></Pressable></View>
        <View style={s.quickRow}><Pressable accessibilityRole="button" onPress={() => navigate('catalog')} style={s.quickCard}><Text style={s.quickIcon}>▤</Text><Text style={s.quickTitle}>음식 도감</Text><Text style={s.small}>알고 먹으면 더 맛있게  →</Text></Pressable><Pressable accessibilityRole="button" onPress={() => navigate('search')} style={[s.quickCard, { backgroundColor: '#F3E9DE' }]}><Text style={s.quickIcon}>⌕</Text><Text style={s.quickTitle}>기억으로 찾기</Text><Text style={s.small}>이름 몰라도 괜찮아요  →</Text></Pressable></View>
        <View style={s.nextCard}><Text style={s.eyebrow}>EXPLORE MORE</Text><Text style={s.sectionTitle}>먹고, 찍고, 기록하는 여행</Text><Button title="편의점 꿀조합 →" secondary onPress={()=>navigate("convenience")}/><Button title="오늘의 촬영 챌린지 →" secondary onPress={()=>navigate("challenge")}/><Button title="지역별 음식 지도 →" secondary onPress={()=>navigate("travel")}/></View>
        <View style={s.sectionRow}><View><Text style={s.eyebrow}>START WITH A CLASSIC</Text><Text style={s.sectionTitle}>오늘 만나는 한국 음식</Text></View><Pressable accessibilityRole="button" onPress={() => navigate('catalog')}><Text style={s.link}>모두 보기 →</Text></Pressable></View>
        {foodCards}

        <Text style={s.footnote}>개발 버전 · DB 음식 도감 · 메뉴판 번역 · 콘텐츠 검수 중</Text>
      </> : tab === 'catalog' ? <>
        <Text style={s.eyebrow}>YOUR KOREAN FOOD GUIDE</Text><Text style={s.title}>음식 도감</Text><Text style={s.subtitle}>이름을 알고, 새로운 맛을 만나세요.</Text>
        <TextInput accessibilityLabel="음식 이름 검색" placeholder={t("한국어 또는 영어 이름으로 검색")} value={q} onChangeText={v => { setQ(v); setPage(1); }} style={s.input} placeholderTextColor="#8A9189" />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.categoryRow}>{categories.map(c => <Pressable accessibilityRole="button" accessibilityState={{ selected: category === c.key }} key={c.key} onPress={() => { setCategory(c.key); setPage(1); }} style={[s.filter, category === c.key && s.filterActive]}><Text style={[s.small, category === c.key && { color: '#FFF' }]}>{c.label}</Text></Pressable>)}</ScrollView>
        <Text style={s.resultCount}>{total}개의 음식 · 이름 검색</Text>{foodCards}
        {total > 6 && <View style={s.quickRow}><Button title="이전" disabled={page === 1 || listBusy} secondary onPress={() => setPage(v => v - 1)} /><Text style={s.body}>{page} / {Math.ceil(total / 6)}</Text><Button title="다음" disabled={page * 6 >= total || listBusy} secondary onPress={() => setPage(v => v + 1)} /></View>}
      </> : tab === 'search' ? <>
        <Text style={s.eyebrow}>FIND YOUR NEXT BITE</Text><Text style={s.title}>궁금한 음식을 찾아요</Text><Text style={s.subtitle}>사진 한 장, 또는 기억나는 특징으로.</Text>
        <Button title={language==='en'?'Translate a menu · See dish photos →':'메뉴판 번역 · 음식 사진 보기 →'} onPress={()=>navigate('menu')}/>
        {searchResult && <SearchResults key={searchResult.search_id} base={baseUrl} initial={searchResult} onNew={()=>setSearchResult(null)} onFood={id=>openFood({food_id:id} as Food)}/>}
        {!searchResult && <><View style={s.upload}>{photo ? <Image source={{ uri: photo.uri }} style={s.photo} resizeMode="cover" /> : <><View style={s.cameraFrame}><Text style={s.camera}>◎</Text></View><Text style={s.quickTitle}>음식이 잘 보이는 사진 한 장</Text><Text style={s.small}>JPG · PNG · WebP / 최대 10MB</Text></>}</View>
        <View style={s.quickRow}><View style={s.flex}><Button title="카메라 촬영" onPress={() => pickPhoto(true)} secondary disabled={busy} /></View><View style={s.flex}><Button title="사진 선택" onPress={() => pickPhoto(false)} secondary disabled={busy} /></View></View>
        {photo && <Pressable accessibilityRole="button" onPress={() => { setPhoto(null); setMessage(''); setSearchErrorCode(''); }} disabled={busy}><Text style={s.link}>선택한 사진 지우기</Text></Pressable>}
        <Text style={s.sectionTitle}>기억나는 특징이 있나요?</Text><Text style={s.body}>색, 모양, 재료를 영어로 적어주세요.</Text><TextInput accessibilityLabel="음식 특징 영어 설명" value={description} onChangeText={setDescription} multiline maxLength={500} placeholder="Chewy rice cakes in a red spicy sauce..." placeholderTextColor="#91968E" style={[s.input, s.textArea]} /><Text style={s.counter}>{description.length} / 500</Text>
        <Button title={busy ? '확인하고 있어요…' : '음식 후보 찾기  →'} onPress={search} disabled={busy || (!photo && !description.trim())} />
        {searchErrorCode === 'PACKAGED_FOOD' && <Button title="편의점 상품 검색" onPress={() => navigate('convenience')} secondary />}
        <View style={s.notice}><Text style={s.noticeTitle}>후보를 보고 직접 확인하세요</Text><Text style={s.body}>유사도는 정답 확률이 아니에요. 사진과 영어 설명으로 최대 3개 후보를 찾고, 질문을 통해 비교해 보세요.</Text><Pressable accessibilityRole="button" onPress={() => navigate('catalog')}><Text style={s.link}>도감 열기 →</Text></Pressable></View>
        <Text style={s.footnote}>검색 사진은 별도로 보관하지 않아요.</Text></>}
      </> : tab === 'menu' ? <MenuScreen base={baseUrl}/> : tab === 'account' ? <AccountScreen base={baseUrl} user={user} onUser={setUser} onFood={openFood} onSettings={()=>navigate('settings')}/> : tab === 'travel' ? <TravelScreen base={baseUrl} onFood={id=>openFood({food_id:id} as Food)} user={user} onLogin={()=>navigate('account')}/> : tab === 'challenge' ? <ChallengeScreen base={baseUrl} user={user} onLogin={()=>navigate('account')}/> : tab === 'convenience' ? <ConvenienceScreen base={baseUrl} user={user} onLogin={()=>navigate('account')}/> : <>
        <Text style={s.eyebrow}>DEVELOPMENT PREVIEW</Text><Text style={s.title}>연결 설정</Text><Text style={s.subtitle}>Android 앱과 백엔드를 연결하세요.</Text>
        <View style={s.notice}><Text style={s.noticeTitle}>{connection}</Text><Text style={s.body}>실제 휴대폰에서는 PC와 같은 Wi-Fi에 연결한 뒤 PC의 로컬 IP 주소를 입력하세요.</Text></View>
        <Text style={s.sectionTitle}>API 서버 주소</Text><TextInput accessibilityLabel="API 서버 주소" autoCapitalize="none" autoCorrect={false} value={urlInput} onChangeText={setUrlInput} style={s.input} placeholder="http://192.168.0.10:8000" />
        <Button title="연결 확인 및 적용" onPress={() => { try { const url = new URL(urlInput.trim()); if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error(); setBaseUrl(url.origin); setRefresh(v => v + 1); setMessage('서버 주소를 적용했어요.'); } catch { setMessage('http:// 또는 https://로 시작하는 서버 주소만 입력해 주세요.'); } }} />
        <Text style={s.footnote}>설정은 이번 실행 동안 유지돼요. 고정 주소는 mobile/.env의 EXPO_PUBLIC_API_URL에 설정할 수 있어요.</Text>
        <View style={s.nextCard}><Text style={s.sectionTitle}>이번 버전에서 할 수 있어요</Text><Text style={s.detailText}>음식 도감 · CLIP 후보 검색 · 확인 질문{'\n'}회원 · 개인 기록 · 꿀조합 · 챌린지 · 여행 기록</Text><Text style={s.sectionTitle}>검증 및 데이터 준비</Text><Text style={s.body}>독립 시험 사진의 정확도 평가, 실제 편의점 포장 데이터, 한영 콘텐츠 검수, Google 로그인 연동, Android 실기기 검사</Text></View>
      </>}
      {!!message && <View accessibilityRole="alert" style={s.message}><Text style={s.body}>{message}</Text></View>}
      <View style={{ height: 16 }} />
    </ScrollView>
    <View style={s.nav}>{([{ key: 'home', label: '홈', icon: '⌂' }, { key: 'search', label: '음식 찾기', icon: '⌕' }, { key: 'catalog', label: '도감', icon: '▤' }, { key: 'travel', label: '음식 지도', icon: '◇' }, { key: 'account', label: '내 기록', icon: '○' }] as const).map(item => <Pressable accessibilityRole="tab" accessibilityState={{ selected: tab === item.key }} key={item.key} onPress={() => navigate(item.key)} style={s.navItem}><View style={[s.navIconWrap, tab === item.key && s.navIconActive]}><Text style={[s.navIcon, tab === item.key && { color: '#254D3C' }]}>{item.icon}</Text></View><Text style={[s.navLabel, tab === item.key && { color: '#244E3E', fontWeight: '700' }]}>{item.label}</Text></Pressable>)}</View>
  </View></SafeAreaView>;
}

export default function App() { return <SafeAreaProvider><LanguageProvider><AppContent /></LanguageProvider></SafeAreaProvider>; }

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#E9EBE4' }, shell: { flex: 1, width: '100%', maxWidth: 500, alignSelf: 'center', backgroundColor: '#FAF9F4' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 17, borderBottomWidth: 1, borderBottomColor: '#ECEDE5' }, logoRow: { flexDirection: 'row', gap: 9, alignItems: 'center' }, logoMark: { width: 31, height: 31, borderRadius: 10, backgroundColor: '#244E3E', alignItems: 'center', justifyContent: 'center' }, logoSymbol: { color: '#FFF', fontSize: 21, fontWeight: '800' }, logo: { fontSize: 19, fontWeight: '800', letterSpacing: -.5, color: '#203D30' }, language: { padding: 9, borderWidth: 1, borderColor: '#E1E4D9', borderRadius: 20 },
  content: { padding: 24, gap: 16 }, statusRow: { flexDirection: 'row', alignItems: 'center', gap: 7 }, dot: { width: 6, height: 6, borderRadius: 4, backgroundColor: '#C76A46' }, small: { fontSize: 12, color: '#6B766B', lineHeight: 19 },
  hero: { backgroundColor: '#244E3E', borderRadius: 24, padding: 25, minHeight: 390, overflow: 'hidden' }, heroTag: { fontSize: 9, letterSpacing: 1.7, color: '#D0DCC5', fontWeight: '600' }, heroTitle: { color: '#FFFBEF', fontWeight: '800', fontSize: 32, lineHeight: 42, marginTop: 14, letterSpacing: -1.6 }, heroCopy: { color: '#D5E0D3', fontSize: 13, lineHeight: 22, marginTop: 12 }, heroArt: { position: 'absolute', right: -34, bottom: 30, transform: [{ rotate: '-8deg' }] }, heroButton: { position: 'absolute', left: 25, bottom: 25, backgroundColor: '#E5B879', paddingHorizontal: 17, paddingVertical: 14, borderRadius: 12, zIndex: 2 }, heroButtonText: { color: '#253F31', fontSize: 13, fontWeight: '800' },
  quickRow: { flexDirection: 'row', alignItems: 'center', gap: 12 }, quickCard: { flex: 1, padding: 17, backgroundColor: '#E8EDDF', borderRadius: 18, gap: 5 }, quickIcon: { color: '#315543', fontSize: 26 }, quickTitle: { color: '#253F31', fontSize: 15, fontWeight: '700', lineHeight: 23 },
  sectionRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }, eyebrow: { color: '#A06547', fontSize: 9, letterSpacing: 1.8, fontWeight: '700', marginBottom: 7 }, sectionTitle: { color: '#263D30', fontSize: 18, fontWeight: '700', lineHeight: 26 }, link: { color: '#426653', fontSize: 12, fontWeight: '700', paddingVertical: 8 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, card: { width: '48%', flexGrow: 1, borderRadius: 17, overflow: 'hidden', backgroundColor: '#FFF', borderWidth: 1, borderColor: '#E8E9E0' }, cardArt: { height: 120, alignItems: 'center', justifyContent: 'center' }, cardBody: { padding: 13, gap: 3 }, cardTitle: { fontSize: 16, fontWeight: '700', color: '#2B4032' }, cardEnglish: { fontSize: 11, color: '#869080' }, cardMeta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 7 }, arrow: { color: '#587353', fontSize: 19 },
  nextCard: { borderRadius: 18, backgroundColor: '#EEEFE6', padding: 21, gap: 10, marginTop: 6 }, coming: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, backgroundColor: '#E1E5D8' }, footnote: { fontSize: 11, color: '#88907F', lineHeight: 19 },
  title: { fontSize: 29, fontWeight: '800', letterSpacing: -1, color: '#263F30' }, subtitle: { color: '#7B8477', fontSize: 14, lineHeight: 22, marginTop: -7 }, body: { color: '#64705F', fontSize: 13, lineHeight: 22 }, detailText: { color: '#5A6958', fontSize: 15, lineHeight: 26 },
  input: { borderWidth: 1, borderColor: '#DDE2D5', backgroundColor: '#FFF', borderRadius: 13, padding: 16, fontSize: 14, color: '#253D2F' }, textArea: { minHeight: 110, textAlignVertical: 'top' }, categoryRow: { gap: 8 }, filter: { borderRadius: 22, borderWidth: 1, borderColor: '#E0E3D8', paddingHorizontal: 15, paddingVertical: 8 }, filterActive: { backgroundColor: '#2C5340', borderColor: '#2C5340' }, resultCount: { color: '#7D8776', fontSize: 12 },
  button: { backgroundColor: '#2A5340', borderRadius: 12, paddingVertical: 16, paddingHorizontal: 20, alignItems: 'center' }, secondaryButton: { backgroundColor: '#E6ECDF' }, buttonText: { color: '#FFF', fontWeight: '700', fontSize: 14 }, flex: { flex: 1 },
  upload: { borderWidth: 1.5, borderColor: '#CAD5C0', borderStyle: 'dashed', borderRadius: 20, minHeight: 210, backgroundColor: '#F0F2E9', alignItems: 'center', justifyContent: 'center', gap: 10, overflow: 'hidden' }, cameraFrame: { width: 54, height: 49, borderWidth: 2, borderColor: '#769171', borderRadius: 14, alignItems: 'center', justifyContent: 'center' }, camera: { fontSize: 35, color: '#62805D' }, photo: { width: '100%', height: 235 }, counter: { textAlign: 'right', color: '#8A9384', fontSize: 11, marginTop: -8 }, notice: { backgroundColor: '#EEF0E6', borderRadius: 14, padding: 18, gap: 9 }, noticeTitle: { color: '#496144', fontWeight: '700', fontSize: 13 }, message: { backgroundColor: '#F6E6D7', borderRadius: 14, padding: 18 },
  detailArt: { borderRadius: 22, alignItems: 'center', paddingVertical: 20 }, artCaption: { fontSize: 9, letterSpacing: 2, color: '#8D9984' }, back: { color: '#5F7657', fontSize: 13, paddingVertical: 4 }, chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, chip: { backgroundColor: '#EAEDE2', borderRadius: 9, paddingHorizontal: 12, paddingVertical: 5 },
  nav: { flexDirection: 'row', borderTopWidth: 1, borderColor: '#E5E8DE', backgroundColor: '#FDFCF7', paddingTop: 8, paddingBottom: 9 }, navItem: { flex: 1, alignItems: 'center', gap: 2 }, navIconWrap: { width: 49, height: 31, alignItems: 'center', justifyContent: 'center', borderRadius: 12 }, navIconActive: { backgroundColor: '#E7EDDE' }, navIcon: { color: '#A0A798', fontSize: 25 }, navLabel: { fontSize: 10, color: '#939D89' },
});
