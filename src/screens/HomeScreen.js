import React, { useState, useEffect, useCallback, useRef } from 'react';
import { 
  View, 
  Text, 
  StyleSheet, 
  FlatList, 
  TouchableOpacity, 
  StatusBar,
  Alert,
  AppState,
  Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as LocalAuthentication from 'expo-local-authentication';
import * as ScreenCapture from 'expo-screen-capture';

// Utilities
import { generateToken, getRemainingSeconds } from '../utils/totp';
import { loadAccounts, removeAccount } from '../utils/storage';
import AccountCard from '../components/AccountCard';

const HomeScreen = ({ navigation }) => {
  const [accounts, setAccounts] = useState([]);
  const [timer, setTimer] = useState(30);
  const [loading, setLoading] = useState(true);
  
  // Security State
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  // NEW: Track AppState for immediate privacy masking
  const [isPrivacyActive, setIsPrivacyActive] = useState(false);
  const appState = useRef(AppState.currentState);

  // ---------------------------------------------------------
  // 1. PRIVACY & SECURITY LOGIC
  // ---------------------------------------------------------
  
  const authenticateUser = async () => {
    try {
      const hasHardware = await LocalAuthentication.hasHardwareAsync();
      const isEnrolled = await LocalAuthentication.isEnrolledAsync();

      if (!hasHardware || !isEnrolled) {
        setIsAuthenticated(true);
        return;
      }

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: 'Unlock AuthVault',
        fallbackLabel: 'Use Passcode',
        disableDeviceFallback: false,
        cancelLabel: 'Cancel'
      });

      if (result.success) {
        setIsAuthenticated(true);
        // Turn off privacy curtain only after successful auth
        setIsPrivacyActive(false); 
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        setIsAuthenticated(false);
      }
    } catch (e) {
      console.error("Auth Error", e);
    }
  };

  useEffect(() => {
    const setupSecurity = async () => {
      // 1. Prevent Screenshots (Android Only mostly)
      await ScreenCapture.preventScreenCaptureAsync();
      
      // 2. Initial Auth
      authenticateUser();
    };
    setupSecurity();
  }, []);

  // UPDATED: AppState Listener for "Privacy Curtain"
  useEffect(() => {
    const subscription = AppState.addEventListener('change', nextAppState => {
      // Logic: If moving to background or inactive (multitasking view), HIDE EVERYTHING
      if (nextAppState.match(/inactive|background/)) {
        setIsPrivacyActive(true); // <--- Trigger Privacy Curtain Immediately
        setIsAuthenticated(false); // Lock the logic
      } else if (appState.current.match(/inactive|background/) && nextAppState === 'active') {
        // Came back to foreground
        // Keep privacy active until Biometrics pass in authenticateUser()
        authenticateUser();
      }
      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, []);

  // ---------------------------------------------------------
  // 2. DATA & TIMER LOGIC
  // ---------------------------------------------------------
  
  const fetchAccounts = async () => {
    const data = await loadAccounts();
    const initializedData = data.map(acc => ({
      ...acc,
      token: generateToken(acc.secret)
    }));
    setAccounts(initializedData);
    setLoading(false);
  };

  useFocusEffect(
    useCallback(() => {
      if (isAuthenticated) {
        fetchAccounts();
      }
    }, [isAuthenticated])
  );

  useEffect(() => {
    if (!isAuthenticated) return;

    const interval = setInterval(() => {
      setTimer(getRemainingSeconds());
      setAccounts(currentAccounts => 
        currentAccounts.map(acc => ({
          ...acc,
          token: generateToken(acc.secret)
        }))
      );
    }, 1000);

    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // ---------------------------------------------------------
  // 3. ACTIONS
  // ---------------------------------------------------------

  const handleAddPress = () => {
    Haptics.selectionAsync();
    navigation.navigate('Scanner');
  };

  const handleDelete = (id) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    Alert.alert(
      "Remove Account",
      "Are you sure? Ensure you have disabled 2FA on the service first.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Remove", 
          style: "destructive", 
          onPress: async () => {
            const updated = await removeAccount(id);
            if (updated) {
              setAccounts(updated);
              Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            }
          }
        }
      ]
    );
  };

  // ---------------------------------------------------------
  // 4. RENDERING
  // ---------------------------------------------------------

  const renderHeader = () => (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>AuthVault</Text>
      <View style={styles.timerContainer}>
        <View style={[styles.timerCircle, { 
            borderColor: timer < 6 ? '#ef4444' : '#4ade80' 
        }]}>
           <Text style={styles.timerText}>{timer}</Text>
        </View>
      </View>
    </View>
  );

  const renderEmpty = () => (
    <View style={styles.emptyContainer}>
      <Ionicons name="shield-checkmark-outline" size={80} color="#333" />
      <Text style={styles.emptyText}>No Accounts Yet</Text>
      <Text style={styles.emptySubText}>Tap + to add your first account.</Text>
    </View>
  );

  // MAIN RENDER
  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#121212" />
      
      {/* PRIVACY OVERLAY - Renders on top of everything if inactive */}
      {(isPrivacyActive || !isAuthenticated) && (
        <View style={styles.privacyOverlay}>
          <Ionicons name="lock-closed" size={64} color="#4ade80" />
          <Text style={styles.lockedText}>AuthVault Secured</Text>
          {!isAuthenticated && !isPrivacyActive && (
             <TouchableOpacity style={styles.unlockButton} onPress={authenticateUser}>
               <Text style={styles.unlockButtonText}>Tap to Unlock</Text>
             </TouchableOpacity>
          )}
        </View>
      )}

      {/* Main Content (Hidden behind overlay if locked) */}
      <View style={{ flex: 1, opacity: (isPrivacyActive || !isAuthenticated) ? 0 : 1 }}>
        {renderHeader()}
        <FlatList
          data={accounts}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <AccountCard item={item} onLongPress={handleDelete} />
          )}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={!loading && renderEmpty}
        />
        <TouchableOpacity style={styles.fab} onPress={handleAddPress}>
          <Ionicons name="add" size={32} color="#000" />
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#121212' },
  // Privacy Overlay: Absolute positioning to cover everything
  privacyOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
    zIndex: 9999, // Super high z-index
    justifyContent: 'center',
    alignItems: 'center',
  },
  lockedText: { color: '#FFF', fontSize: 24, fontWeight: 'bold', marginTop: 20, marginBottom: 40 },
  unlockButton: { paddingVertical: 12, paddingHorizontal: 32, backgroundColor: '#1E1E1E', borderRadius: 30, borderWidth: 1, borderColor: '#333' },
  unlockButtonText: { color: '#4ade80', fontSize: 16, fontWeight: '600' },
  
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 10, paddingBottom: 20 },
  headerTitle: { fontSize: 28, fontWeight: '800', color: '#FFF', letterSpacing: 0.5 },
  timerCircle: { width: 36, height: 36, borderRadius: 18, borderWidth: 3, justifyContent: 'center', alignItems: 'center' },
  timerText: { color: '#FFF', fontSize: 12, fontWeight: 'bold' },
  listContent: { paddingHorizontal: 16, paddingBottom: 100 },
  fab: { position: 'absolute', bottom: 30, right: 30, width: 64, height: 64, borderRadius: 32, backgroundColor: '#4ade80', justifyContent: 'center', alignItems: 'center', elevation: 5, shadowColor: '#4ade80', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 4 },
  emptyContainer: { alignItems: 'center', marginTop: 100 },
  emptyText: { color: '#FFF', fontSize: 20, fontWeight: 'bold', marginTop: 16 },
  emptySubText: { color: '#666', fontSize: 14, marginTop: 8, textAlign: 'center' },
});

export default HomeScreen;