import React, {useEffect, useRef, useState} from 'react';
import {ActivityIndicator, BackHandler, Linking, Platform, Pressable, Text, View} from 'react-native';
import {SafeAreaProvider, SafeAreaView} from 'react-native-safe-area-context';
import {StatusBar} from 'expo-status-bar';
import {WebView, WebViewMessageEvent} from 'react-native-webview';
import {clearSession, defaultBaseUrl, restoreSession, sessionTokens, storeTokens} from './api';
import {nativeGoogleSession} from './googleNativeLogin';
import webviewConfig from './webviewConfig.json';

const frontend = process.env.EXPO_PUBLIC_FRONTEND_URL || (Platform.OS === 'android' ? 'http://10.0.2.2:5175' : 'http://localhost:5175');
const origin = new URL(frontend).origin;
const trusted = (url: string) => { try { return new URL(url).origin === origin; } catch { return false; } };
// ngrok의 무료 안내문이 JavaScript·CSS·사진 요청에 섞이지 않도록 모든 WebView 요청에 적용합니다.
const appUserAgent = webviewConfig.userAgent;
const readyScript = `(function(){
  var timer=setInterval(function(){
    var root=document.getElementById('root');
    if(root && root.childElementCount && window.ReactNativeWebView){
      clearInterval(timer);
      window.ReactNativeWebView.postMessage(JSON.stringify({type:'page-ready',id:'page-ready'}));
    }
  },100);
  setTimeout(function(){clearInterval(timer);},45000);
})();true;`;

export default function DishcoveryApp() {
  const web = useRef<WebView<{}>>(null);
  const attempts = useRef(new Map<string, AbortController>());
  const page = useRef(0);
  const bootTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!canGoBack) return false;
      web.current?.goBack();
      return true;
    });
    return () => back.remove();
  }, [canGoBack]);
  useEffect(() => () => {
    if (bootTimer.current) clearTimeout(bootTimer.current);
    attempts.current.forEach(controller => controller.abort());
  }, []);

  function failLoading(message: string) {
    if (bootTimer.current) clearTimeout(bootTimer.current);
    bootTimer.current = null;
    setError(message);
  }

  async function onMessage(event: WebViewMessageEvent) {
    // 네이티브 인증 정보는 지정된 서비스 화면에만 전달합니다.
    if (!trusted(event.nativeEvent.url) || event.nativeEvent.data.length > 32768) return;
    let message;
    try { message = JSON.parse(event.nativeEvent.data); } catch { return; }
    const {type, id, payload} = message;
    if (typeof id !== 'string' || id.length > 40) return;
    if (type === 'page-ready') {
      if (bootTimer.current) clearTimeout(bootTimer.current);
      bootTimer.current = null;
      setReady(true);
      return;
    }
    if (type === 'cancel') { attempts.current.get(id)?.abort(); return; }
    if (!['google-login', 'restore-session', 'save-session'].includes(type)) return;
    const generation = page.current;
    let result = null;
    let failure;
    try {
      if (type === 'google-login') {
        if (attempts.current.size) throw new Error('진행 중인 로그인을 먼저 완료해 주세요.');
        const controller = new AbortController();
        attempts.current.set(id, controller);
        try {
          result = await nativeGoogleSession(defaultBaseUrl, controller.signal);
          if (controller.signal.aborted || page.current !== generation) return;
          if (result) await storeTokens(defaultBaseUrl, result);
        } finally { attempts.current.delete(id); }
      } else if (type === 'restore-session') {
        const user = await restoreSession(defaultBaseUrl);
        if (user) result = {...sessionTokens(defaultBaseUrl), user};
      } else if (payload === null) {
        attempts.current.forEach(controller => controller.abort());
        await clearSession(defaultBaseUrl);
      } else {
        if (typeof payload?.access_token !== 'string' || typeof payload?.refresh_token !== 'string') throw new Error('로그인 정보 형식을 확인해 주세요.');
        await storeTokens(defaultBaseUrl, payload);
      }
    } catch (caught) { failure = (caught as Error).message; }
    if (page.current !== generation) return;
    const detail = JSON.stringify({id, result, error:failure}).replace(/</g, '\\u003c');
    web.current?.injectJavaScript(`window.dispatchEvent(new CustomEvent('dishcovery:native-result',{detail:${detail}}));true;`);
  }

  function openExternal(url: string) {
    if (/^https:\/\//i.test(url) && !/^https:\/\/(?:accounts\.google\.com|[^/]+\/api\/auth\/google)(?:\/|$)/i.test(url)) void Linking.openURL(url);
  }

  return <SafeAreaProvider><SafeAreaView style={{flex:1,backgroundColor:'#4b2414'}}>
    <StatusBar style="light"/>
    {error ? <View style={{flex:1,justifyContent:'center',padding:24,gap:20}}>
      <Text style={{color:'white'}}>{error}</Text>
      <Pressable onPress={() => {setError('');web.current?.reload();}}><Text style={{color:'white'}}>다시 연결</Text></Pressable>
    </View> : <WebView<{}> ref={web} source={{uri:frontend,headers:{'ngrok-skip-browser-warning':'1'}}}
      style={{flex:1,backgroundColor:'#4b2414'}} userAgent={appUserAgent}
      originWhitelist={['*']} onMessage={onMessage}
      injectedJavaScript={readyScript}
      onLoadStart={() => {
        page.current++; attempts.current.forEach(controller => controller.abort()); setReady(false);
        if (bootTimer.current) clearTimeout(bootTimer.current);
        bootTimer.current = setTimeout(() => failLoading('앱 화면을 불러오지 못했습니다. 연결을 확인한 뒤 다시 시도해 주세요.'),45000);
      }}
      onNavigationStateChange={state => setCanGoBack(state.canGoBack)}
      onShouldStartLoadWithRequest={request => {
        if (trusted(request.url)) return !new URL(request.url).pathname.startsWith('/api/auth/google');
        openExternal(request.url);
        return false;
      }}
      onOpenWindow={event => openExternal(event.nativeEvent.targetUrl)}
      onError={() => failLoading('현재 앱 화면에 연결하지 못했습니다. 인터넷과 서비스 서버를 확인해 주세요.')}
      onHttpError={event => {if(event.nativeEvent.statusCode >= 400 && event.nativeEvent.url.replace(/\/$/,'') === frontend.replace(/\/$/,''))failLoading('서비스 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.');}}
      javaScriptEnabled domStorageEnabled sharedCookiesEnabled
      allowFileAccess={false} allowFileAccessFromFileURLs={false} allowUniversalAccessFromFileURLs={false}
      mixedContentMode="never" mediaPlaybackRequiresUserAction
    />}
    {!error && !ready && <View pointerEvents="none" style={{position:'absolute',top:0,bottom:0,left:0,right:0,alignItems:'center',justifyContent:'center',backgroundColor:'#4b2414',gap:16}}>
      <ActivityIndicator color="#e8cf9c"/>
      <Text style={{color:'#e8cf9c'}}>Dishcovery 화면을 불러오는 중…</Text>
    </View>}
  </SafeAreaView></SafeAreaProvider>;
}
