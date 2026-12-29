import {createHandoffHandler,type AllowHandoff} from './HandoffAdapter';
import {createSignatureAdapter,type SignatureOperator} from './SignatureAdapter';
import {createDocumentAdapter} from './DocumentAdapter';
import {createMediaAdapter} from './MediaAdapter';
import {useOfflineSignal} from './useOfflineSignal';
import React, {useState, useEffect, useCallback, useRef} from 'react';
import {Platform, StatusBar, View, Text, ActivityIndicator, Button, Alert} from 'react-native';
import {NavigationContainer, useNavigation} from '@react-navigation/native';
import {
  createNativeStackNavigator,
  type NativeStackNavigationProp,
} from '@react-navigation/native-stack';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {type DocumentResolver, type AttachmentHandler, type MapProvider, type ForegroundLocation, SDKProvider, iconRegistry, SVGIconProvider, setLocale} from '@attar/enterprise-module-sdk';

// Register Material Design SVG icons (requires react-native-svg)
iconRegistry.registerProvider(new SVGIconProvider());

import {weConnectTokens, brand} from './theme';
import {openSession, operatorOrigin, type Session} from './helpers/session';


import {LoginScreen} from './screens/LoginScreen';
import {InboxScreen} from './screens/InboxScreen';
import {HomeScreen} from './screens/HomeScreen';
import {ModuleScreen} from './screens/ModuleScreen';
import {AccountScreen} from './screens/AccountScreen';
import {SettingsScreen} from './screens/SettingsScreen';

// Development defaults to the isolated API on the simulator's host.
const localHost = Platform.OS === 'android' ? '10.0.2.2' : '127.0.0.1';
const debugOrigin = 'http://' + localHost + ':3001';

type RootStackParamList = {
  Tabs: undefined;
  Module: {moduleId: string};
};

const Stack = createNativeStackNavigator<RootStackParamList>();
const Tab = createBottomTabNavigator();

function TabNavigator({
  baseUrl,
  jwt,
  msisdn,
  tier,
  locale,
  onTierChange,
  onLocaleChange,
  onLogout,
}: {
  baseUrl: string;
  jwt: string;
  msisdn: string;
  tier: string;
  locale: string;
  onTierChange: (tier: string) => void;
  onLocaleChange: (locale: string) => void;
  onLogout: () => void;
}): React.JSX.Element {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: brand.purple,
        tabBarInactiveTintColor: brand.textSecondary,
        tabBarStyle: {
          backgroundColor: brand.white,
          borderTopColor: brand.border,
        },
        headerStyle: {backgroundColor: brand.purple},
        headerTintColor: brand.white,
        headerTitleStyle: {fontWeight: '700'},
      }}>
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'WeConnect',
          tabBarLabel: 'Home',
        }}
      />
      <Tab.Screen name="Inbox">
        {() => <InboxScreen baseUrl={baseUrl} token={jwt} />}
      </Tab.Screen>
      <Tab.Screen
        name="Account"
        options={{
          title: 'My Account',
          tabBarLabel: 'Account',
        }}>
        {() => <AccountScreen msisdn={msisdn} tier={tier} />}
      </Tab.Screen>
      <Tab.Screen
        name="Settings"
        options={{
          title: 'Settings',
          tabBarLabel: 'Settings',
        }}>
        {() => (
          <SettingsScreen
            currentTier={tier}
            currentLocale={locale}
            onTierChange={onTierChange}
            onLocaleChange={onLocaleChange}
            onLogout={onLogout}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

function AppNavigator({
  allowHandoff, messaging, checkout, verifyIdentity, signatureOperator, resolveDocument, mapProvider, requestForegroundLocation, attachmentHandler,
  diagnosticsEnabled,
  baseUrl,
  userId,
  tenantId,
  storageKey,
  tokenFactoryEncryptionKey,
  msisdn,
  tier,
  locale,
  jwt,
  onTierChange,
  onLocaleChange,
  onLogout,
}: {
  allowHandoff?: AllowHandoff;
  messaging?: import('@attar/enterprise-module-sdk').MessagingService;
  checkout?: import('@attar/enterprise-module-sdk').CheckoutProvider;
  verifyIdentity?: import('@attar/enterprise-module-sdk').VerificationHandler;
  signatureOperator?: SignatureOperator;
  resolveDocument?: DocumentResolver;
  mapProvider?: MapProvider;
  requestForegroundLocation?: ForegroundLocation;
  attachmentHandler?: AttachmentHandler;
  diagnosticsEnabled?: boolean;
  baseUrl: string;
  userId: string;
  tenantId: string;
  storageKey?: string;
  tokenFactoryEncryptionKey?: string;
  msisdn: string;
  tier: string;
  locale: string;
  jwt: string;
  onTierChange: (tier: string) => void;
  onLocaleChange: (locale: string) => void;
  onLogout: () => void;
}): React.JSX.Element {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const isOffline = useOfflineSignal();
  const handoff=React.useMemo(()=>allowHandoff?createHandoffHandler(allowHandoff):undefined,[allowHandoff]);
  const signatureCapture=React.useMemo(()=>signatureOperator?createSignatureAdapter(signatureOperator):undefined,[signatureOperator]);
  const documentViewer=React.useMemo(()=>resolveDocument?createDocumentAdapter(resolveDocument):undefined,[resolveDocument]);
  const mediaPlayer=React.useMemo(()=>createMediaAdapter(baseUrl),[baseUrl]);
  const navigationRef = useRef(navigation);
  navigationRef.current = navigation;

  const handleModuleOpen = useCallback((moduleId: string) => {
    navigationRef.current.navigate('Module', {moduleId});
  }, []);

  const handleModuleClose = useCallback(() => {
    if (navigationRef.current.canGoBack()) {
      navigationRef.current.goBack();
    }
  }, []);

  return (
    <SDKProvider
      handoff={handoff} messaging={messaging} checkout={checkout} verifyIdentity={verifyIdentity}
      signatureCapture={signatureCapture}
      documentViewer={documentViewer}
      mediaPlayer={mediaPlayer}
      mapProvider={mapProvider} requestForegroundLocation={requestForegroundLocation} attachmentHandler={attachmentHandler}
      isOffline={isOffline}
      authToken={jwt}
      tenantId={tenantId}
      userId={userId}
      apiBaseUrl={baseUrl}
      moduleRegistryUrl={baseUrl}
      storageNamespace={!__DEV__ && baseUrl !== operatorOrigin() ? baseUrl : undefined}
      subscriberCatalog
      diagnosticsEnabled={!__DEV__ && diagnosticsEnabled === true}
      requireVerifiedModules={!__DEV__}
      trustedTokenFactoryUrls={[baseUrl + '/token-factory/api/token/exchange']}
      lazyModules
      locale={locale}
      encryptionKey={storageKey}
      tokenFactoryEncryptionKey={tokenFactoryEncryptionKey}
      zones={{
        actions: {
          type: 'actions',
          position: 'top',
          height: 280,
          layout: 'grid',
          columns: 3,
        },
        content: {
          type: 'fill',
          position: 'fill',
          emptyMessage: 'Select a module to get started',
        },
      }}
      designTokens={weConnectTokens}
      subscription={{tier}}
      accountIdentifier={{identifier: msisdn}}
      onModuleOpen={handleModuleOpen}
      onModuleClose={handleModuleClose}>
      <Stack.Navigator>
        <Stack.Screen name="Tabs" options={{headerShown: false}}>
          {() => (
            <TabNavigator
              baseUrl={baseUrl}
              jwt={jwt}
              msisdn={msisdn}
              tier={tier}
              locale={locale}
              onTierChange={onTierChange}
              onLocaleChange={onLocaleChange}
              onLogout={onLogout}
            />
          )}
        </Stack.Screen>
        <Stack.Screen
          name="Module"
          component={ModuleScreen}
          options={{
            headerShown: false,
          }}
        />
      </Stack.Navigator>
    </SDKProvider>
  );
}

interface HostProps {
  allowHandoff?: AllowHandoff;
  messaging?: import('@attar/enterprise-module-sdk').MessagingService;
  checkout?: import('@attar/enterprise-module-sdk').CheckoutProvider;
  verifyIdentity?: import('@attar/enterprise-module-sdk').VerificationHandler;
  signatureOperator?: SignatureOperator;
  resolveDocument?: DocumentResolver;
  mapProvider?: MapProvider;
  requestForegroundLocation?: ForegroundLocation;
  attachmentHandler?: AttachmentHandler;
  diagnosticsEnabled?: boolean;
  operatorApiOrigin?: string;
  subscriberToken?: string;
  storageKey?: string;
  tokenFactoryEncryptionKey?: string;
  onSignOut?: () => void;
}

export default function App(props: HostProps) {
  const baseUrl = __DEV__ ? debugOrigin : operatorOrigin(props.operatorApiOrigin);
  if (!baseUrl) return <Text>Invalid operator API configuration.</Text>;
  return <OperatorSession key={baseUrl} {...props} baseUrl={baseUrl} />;
}

function OperatorSession({
  baseUrl, subscriberToken, storageKey, tokenFactoryEncryptionKey, allowHandoff, messaging, checkout, verifyIdentity, signatureOperator, resolveDocument, mapProvider, requestForegroundLocation, attachmentHandler, diagnosticsEnabled, onSignOut,
}: HostProps & {baseUrl: string}) {
  const [auth, setAuth] = useState<Session | null>(null);
  const [locale, setAppLocale] = useState('en');
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const [signedOut, setSignedOut] = useState(false);
  const request = useRef<AbortController | null>(null);

  const connect = useCallback(async (credentials: string | {serviceNumber: string; planId: string}) => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError('');
    try {
      const session = await openSession(baseUrl, credentials, controller.signal);
      if (!controller.signal.aborted) setAuth(session);
    } catch {
      if (controller.signal.aborted) return;
      const message = 'Could not verify your session. Check your connection and try again.';
      setError(message);
      if (__DEV__) Alert.alert('Sign-in failed', message);
    } finally {
      if (!controller.signal.aborted) setPending(false);
    }
  }, [baseUrl]);

  useEffect(() => {
    setAuth(null);
    setSignedOut(false);
    setPending(false);
    setError('');
    if (!__DEV__ && subscriberToken && storageKey) connect(subscriberToken);
    return () => request.current?.abort();
  }, [subscriberToken, storageKey, connect, retry]);

  const handleLogout = useCallback(() => {
    request.current?.abort();
    setAuth(null);
    setPending(false);
    setSignedOut(true);
    onSignOut?.();
  }, [onSignOut]);

  useEffect(() => {
    if (!auth) return;
    let timer: ReturnType<typeof setTimeout>;
    const checkExpiry = () => {
      const remaining = auth.exp * 1000 - Date.now();
      if (remaining <= 0) handleLogout();
      else timer = setTimeout(checkExpiry, Math.min(remaining, 60_000));
    };
    checkExpiry();
    return () => clearTimeout(timer);
  }, [auth, handleLogout]);

  const handleLocaleChange = useCallback((newLocale: string) => {
    setAppLocale(newLocale);
    setLocale(newLocale);
  }, []);

  const active = auth && (__DEV__ || (auth.jwt === subscriberToken && storageKey));
  return (
    <NavigationContainer>
      <StatusBar barStyle="light-content" backgroundColor={brand.purple} />
      {auth && active ? (
        <AppNavigator
          allowHandoff={allowHandoff} messaging={messaging} checkout={checkout} verifyIdentity={verifyIdentity}
          signatureOperator={signatureOperator}
          resolveDocument={resolveDocument}
          mapProvider={mapProvider} requestForegroundLocation={requestForegroundLocation} attachmentHandler={attachmentHandler}
          diagnosticsEnabled={diagnosticsEnabled}
          baseUrl={baseUrl}
          userId={auth.sub}
          tenantId={auth.tenantId}
          storageKey={storageKey}
          tokenFactoryEncryptionKey={tokenFactoryEncryptionKey}
          msisdn={auth.serviceNumber}
          tier={auth.planId}
          locale={locale}
          jwt={auth.jwt}
          onTierChange={planId => {
            if (__DEV__) connect({serviceNumber: auth.serviceNumber, planId});
          }}
          onLocaleChange={handleLocaleChange}
          onLogout={handleLogout}
        />
      ) : __DEV__ ? (
        <LoginScreen onLogin={serviceNumber => connect({serviceNumber, planId: 'WeGold1000'})} pending={pending} />
      ) : (
        <View style={{flex: 1, padding: 24, justifyContent: 'center', alignItems: 'center'}}>
          {pending ? <ActivityIndicator /> : (
            <Text>{signedOut ? 'Signed out' : error || 'Sign in through your operator to continue.'}</Text>
          )}
          {error && !pending && !signedOut && <Button title="Try again" onPress={() => setRetry(n => n+1)} />}
        </View>
      )}
    </NavigationContainer>
  );
}
