import React, { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { EmailsScreen } from './src/screens/EmailsScreen';
import { ComposeScreen } from './src/screens/ComposeScreen';
import { HistoryScreen } from './src/screens/HistoryScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { registerBackgroundSend, runScheduledSend } from './src/lib/scheduler';
import { colors } from './src/theme';

const Tab = createBottomTabNavigator();

const navTheme = {
  ...DefaultTheme,
  colors: {
    ...DefaultTheme.colors,
    background: colors.bg,
    card: colors.card,
    border: colors.border,
    text: colors.text,
    primary: colors.primary,
  },
};

export default function App() {
  const appState = useRef(AppState.currentState);

  useEffect(() => {
    // Register the periodic OS background task (best-effort, OS decides cadence).
    registerBackgroundSend();
    // Foreground catch-up on launch — reliably sends today's queue if send_time passed.
    runScheduledSend();

    // ...and again whenever the app returns to the foreground.
    const sub = AppState.addEventListener('change', (next: AppStateStatus) => {
      if (appState.current.match(/inactive|background/) && next === 'active') {
        runScheduledSend();
      }
      appState.current = next;
    });
    return () => sub.remove();
  }, []);

  return (
    <SafeAreaProvider>
      <NavigationContainer theme={navTheme}>
        <Tab.Navigator
          screenOptions={({ route }) => ({
            headerShown: false,
            tabBarActiveTintColor: colors.primary,
            tabBarInactiveTintColor: colors.muted,
            tabBarStyle: {
              backgroundColor: colors.card,
              borderTopColor: colors.border,
              height: 64,
              paddingBottom: 8,
              paddingTop: 6,
            },
            tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
            tabBarIcon: ({ color, size }) => {
              const icon =
                route.name === 'Emails'
                  ? 'mail-outline'
                  : route.name === 'Compose'
                  ? 'create-outline'
                  : route.name === 'History'
                  ? 'time-outline'
                  : 'settings-outline';
              return <Ionicons name={icon as any} size={size} color={color} />;
            },
          })}
        >
          <Tab.Screen name="Emails" component={EmailsScreen} />
          <Tab.Screen name="Compose" component={ComposeScreen} />
          <Tab.Screen name="History" component={HistoryScreen} />
          <Tab.Screen name="Settings" component={SettingsScreen} />
        </Tab.Navigator>
        <StatusBar style="dark" />
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
