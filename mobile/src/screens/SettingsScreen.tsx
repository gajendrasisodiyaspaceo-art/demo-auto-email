import React, { useCallback, useEffect, useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as WebBrowser from 'expo-web-browser';
import { useAuthRequest, ResponseType } from 'expo-auth-session';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { TextField } from '../components/TextField';
import { getSettings, putSettings, getAuthTokens, saveAuthTokens, clearAuthTokens } from '../lib/storage';
import { fetchUserInfo } from '../lib/gmail';
import { GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET } from '../lib/config';
import { colors, radius, spacing, typography } from '../theme';

WebBrowser.maybeCompleteAuthSession();

const isNative = Platform.OS !== 'web';
const GMAIL_SCOPES = ['https://www.googleapis.com/auth/gmail.send'];

// Native Google Sign-In SDK — lazy import so web bundling doesn't break
let GoogleSignin: any = null;
if (isNative) {
  GoogleSignin = require('@react-native-google-signin/google-signin').GoogleSignin;
  GoogleSignin.configure({
    webClientId: GOOGLE_CLIENT_ID,
    offlineAccess: true,
    scopes: GMAIL_SCOPES,
  });
}

export function SettingsScreen() {
  const [senderName, setSenderName] = useState('');
  const [sendTime, setSendTime] = useState('09:00');
  const [timezone, setTimezone] = useState('Asia/Kolkata');
  const [lastRun, setLastRun] = useState('');
  const [showPicker, setShowPicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);

  // Auth state
  const [signedIn, setSignedIn] = useState(false);
  const [userEmail, setUserEmail] = useState('');
  const [signingIn, setSigningIn] = useState(false);

  // Web OAuth flow (browser-based). On native we use GoogleSignin instead.
  const redirectUri = 'http://localhost:8082';
  const discovery = {
    authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenEndpoint: 'https://oauth2.googleapis.com/token',
  };

  const [request, response, promptAsync] = useAuthRequest(
    {
      clientId: GOOGLE_CLIENT_ID,
      scopes: ['https://www.googleapis.com/auth/gmail.send', 'email', 'profile'],
      responseType: ResponseType.Code,
      usePKCE: false,
      redirectUri,
      extraParams: { access_type: 'offline', prompt: 'consent' },
    },
    discovery,
  );

  const load = useCallback(async () => {
    const [s, tokens] = await Promise.all([getSettings(), getAuthTokens()]);
    setSenderName(s.sender_name);
    setSendTime(s.send_time);
    setTimezone(s.timezone);
    setLastRun(s.last_run_date);
    if (tokens) {
      setSignedIn(true);
      setUserEmail(tokens.email);
    }
    setLoading(false);
  }, []);

  useEffect(() => { load(); }, [load]);

  // Handle OAuth response
  useEffect(() => {
    if (response?.type === 'success' && response.params.code) {
      handleCodeExchange(response.params.code);
    } else if (response?.type === 'error') {
      setSigningIn(false);
      Alert.alert('Sign in failed', response.error?.message || 'Unknown error');
    } else if (response?.type === 'cancel' || response?.type === 'dismiss') {
      setSigningIn(false);
    }
  }, [response]);

  // Web only — exchange authorization code for tokens using client_secret
  const handleCodeExchange = async (code: string) => {
    try {
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: GOOGLE_CLIENT_ID,
          client_secret: GOOGLE_CLIENT_SECRET,
          redirect_uri: redirectUri,
          grant_type: 'authorization_code',
        }).toString(),
      });
      const data = await tokenRes.json();
      if (data.error) throw new Error(data.error_description || data.error);

      const userInfo = await fetchUserInfo(data.access_token);
      await saveAuthTokens({
        accessToken: data.access_token,
        refreshToken: data.refresh_token ?? null,
        expiresAt: Date.now() + (data.expires_in ?? 3600) * 1000,
        email: userInfo.email,
        name: userInfo.name,
      });
      await onSignInSuccess(userInfo.email, userInfo.name);
    } catch (e: any) {
      Alert.alert('Sign in failed', e?.message || 'Could not exchange code');
    } finally {
      setSigningIn(false);
    }
  };

  const onSignInSuccess = async (email: string, name: string) => {
    setSignedIn(true);
    setUserEmail(email);
    if (!senderName && name) {
      setSenderName(name);
      await putSettings({ sender_name: name });
    }
  };

  // Native (Android/iOS) — native Google account picker, policy-compliant
  const signInNative = async () => {
    try {
      await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
      const result = await GoogleSignin.signIn();
      // v13+ returns { type, data }; older returns the user directly
      let info = result?.data || result || {};
      let user = info.user || {};
      let scopes: string[] = info.scopes || [];

      // Ensure the Gmail send scope was granted — request it explicitly if missing
      const hasGmail = scopes.includes(GMAIL_SCOPES[0]);
      if (!hasGmail) {
        const added = await GoogleSignin.addScopes({ scopes: GMAIL_SCOPES });
        const addedInfo = added?.data || added;
        if (addedInfo) {
          user = addedInfo.user || user;
          scopes = addedInfo.scopes || scopes;
        }
      }

      const { accessToken } = await GoogleSignin.getTokens();

      await saveAuthTokens({
        accessToken,
        refreshToken: null,   // native SDK manages refresh internally
        expiresAt: Date.now() + 3600 * 1000,
        email: user.email || '',
        name: user.name || '',
      });
      await onSignInSuccess(user.email || '', user.name || '');
    } catch (e: any) {
      const code = e?.code ? ` (${e.code})` : '';
      if (e?.code !== 'SIGN_IN_CANCELLED' && e?.code !== '-5') {
        Alert.alert('Sign in failed', (e?.message || 'Unknown error') + code);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const onSignIn = async () => {
    setSigningIn(true);
    if (isNative) {
      await signInNative();
    } else {
      await promptAsync();
    }
  };

  const onSignOut = () => {
    Alert.alert('Sign out?', 'You will need to sign in again to send emails.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out', style: 'destructive',
        onPress: async () => {
          if (isNative) {
            try { await GoogleSignin.signOut(); } catch {}
          }
          await clearAuthTokens();
          setSignedIn(false);
          setUserEmail('');
        },
      },
    ]);
  };

  const onSave = async () => {
    setSaving(true);
    await putSettings({ sender_name: senderName, send_time: sendTime, timezone });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2000);
    setSaving(false);
  };

  const onTimeChange = (_event: any, selected?: Date) => {
    if (Platform.OS !== 'ios') setShowPicker(false);
    if (!selected) return;
    const hh = String(selected.getHours()).padStart(2, '0');
    const mm = String(selected.getMinutes()).padStart(2, '0');
    setSendTime(`${hh}:${mm}`);
  };

  const timeAsDate = (() => {
    const [h, m] = sendTime.split(':').map(Number);
    const d = new Date();
    d.setHours(h || 9, m || 0, 0, 0);
    return d;
  })();

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View>
          <Text style={typography.title}>Settings</Text>
          <Text style={typography.muted}>Connect Gmail, set sender name and daily send time.</Text>
        </View>

        {/* Gmail Account */}
        <Card>
          <Text style={typography.heading}>Gmail Account</Text>
          {signedIn ? (
            <>
              <Text style={[typography.muted, { color: colors.success }]}>
                ✓ Connected: {userEmail}
              </Text>
              <Text style={typography.muted}>
                Emails will be sent from this account.
              </Text>
              <Button title="Sign out" variant="secondary" onPress={onSignOut} />
            </>
          ) : (
            <>
              <Text style={typography.muted}>
                Sign in with your Google account to send emails directly from your Gmail.
                {'\n'}No setup, no domain, completely free.
              </Text>
              <Button
                title={signingIn ? 'Opening Google...' : '🔐  Sign in with Google'}
                onPress={onSignIn}
                loading={signingIn}
                disabled={(!isNative && !request) || signingIn}
              />
            </>
          )}
        </Card>

        {/* Sender name */}
        <Card>
          <Text style={typography.heading}>Sender Name</Text>
          <TextField
            label="Display name (optional)"
            placeholder="Your Full Name"
            value={senderName}
            onChangeText={setSenderName}
            editable={!loading}
          />
          <Text style={typography.muted}>
            Shown as the sender name in received emails.
          </Text>
        </Card>

        {/* Schedule */}
        <Card>
          <Text style={typography.heading}>Schedule</Text>
          <Text style={typography.label}>Daily send time</Text>
          <Pressable onPress={() => setShowPicker(true)} style={styles.timeBox}>
            <Text style={styles.timeText}>{sendTime}</Text>
            <Text style={typography.muted}>Tap to change</Text>
          </Pressable>
          {showPicker ? (
            <DateTimePicker
              value={timeAsDate}
              mode="time"
              is24Hour
              display={Platform.OS === 'ios' ? 'spinner' : 'default'}
              onChange={onTimeChange}
            />
          ) : null}
          {Platform.OS === 'ios' && showPicker ? (
            <Button title="Done" variant="secondary" onPress={() => setShowPicker(false)} />
          ) : null}
          <TextField
            label="Timezone"
            placeholder="Asia/Kolkata"
            value={timezone}
            onChangeText={setTimezone}
            autoCapitalize="none"
            hint="e.g. Asia/Kolkata, America/New_York"
            editable={!loading}
          />
          <Text style={typography.muted}>
            Pending emails auto-send around this time each day while the app is installed.
            Opening the app after the set time also sends that day's queue.
            {'\n'}Last auto-send: {lastRun || 'never yet'}
          </Text>
        </Card>

        <Button
          title={savedFlag ? 'Saved ✓' : 'Save settings'}
          onPress={onSave}
          loading={saving}
          disabled={loading}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: colors.bg },
  content: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xxl * 2 },
  timeBox: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  timeText: { fontSize: 22, fontWeight: '700', color: colors.text },
});
