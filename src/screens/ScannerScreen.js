import React, { useState } from 'react';
import { 
  Text, 
  View, 
  StyleSheet, 
  Button, 
  Alert, 
  TouchableOpacity, 
  Dimensions,
  TextInput,
  KeyboardAvoidingView,
  Platform,
  ScrollView
} from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import { loadAccounts, saveAccounts } from '../utils/storage';

const { width } = Dimensions.get('window');
const SCANNER_SIZE = width * 0.7;

// Simple ID Generator (Replacement for uuid)
const generateId = () => Date.now().toString(36) + Math.random().toString(36).substr(2);

export default function ScannerScreen({ navigation }) {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [manualMode, setManualMode] = useState(false);

  // Manual Entry States
  const [manualIssuer, setManualIssuer] = useState('');
  const [manualAccount, setManualAccount] = useState('');
  const [manualSecret, setManualSecret] = useState('');

  // ---------------------------------------------------------
  // 1. LOGIC: PARSING & SAVING
  // ---------------------------------------------------------

  const saveToVault = async (newAccount) => {
    try {
      const currentAccounts = await loadAccounts();
      
      // Duplicate Check
      const exists = currentAccounts.some(acc => acc.secret === newAccount.secret);
      if (exists) {
        Alert.alert("Duplicate", "This account already exists.", [
          { text: "OK", onPress: () => navigation.goBack() }
        ]);
        return;
      }

      const updatedAccounts = [...currentAccounts, newAccount];
      await saveAccounts(updatedAccounts);
      navigation.goBack();
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Could not save account.");
      setScanned(false);
    }
  };

  const parseOTPAuth = (url) => {
    if (!url || !url.toLowerCase().startsWith('otpauth://')) return null;

    try {
      const [protocolPart, queryPart] = url.split('?');
      const pathMatch = protocolPart.match(/otpauth:\/\/(totp|hotp)\/(.+)/i);
      if (!pathMatch) return null;

      const type = pathMatch[1].toLowerCase(); 
      const rawLabel = decodeURIComponent(pathMatch[2]);
      
      const params = {};
      if (queryPart) {
        queryPart.split('&').forEach(pair => {
          const [key, val] = pair.split('=');
          if (key && val) params[key.toLowerCase()] = decodeURIComponent(val);
        });
      }

      if (!params.secret) return null;

      let issuer = params.issuer || '';
      let accountName = rawLabel;

      if (rawLabel.includes(':')) {
        const parts = rawLabel.split(':');
        if (!issuer) issuer = parts[0].trim();
        accountName = parts.slice(1).join(':').trim(); 
      }

      return {
        id: generateId(),
        secret: params.secret.replace(/\s/g, '').toUpperCase(),
        issuer: issuer || 'Unknown Service',
        accountName: accountName || 'No Name',
        type: type,
        algorithm: params.algorithm || 'SHA1',
        digits: parseInt(params.digits) || 6,
        period: parseInt(params.period) || 30,
      };
    } catch (e) {
      return null;
    }
  };

  const handleBarCodeScanned = async ({ data }) => {
    if (scanned) return;
    setScanned(true);

    const account = parseOTPAuth(data);
    if (account) {
      await saveToVault(account);
    } else {
      Alert.alert("Invalid Code", "Not a valid 2FA QR code.", [
        { text: "Try Again", onPress: () => setScanned(false) }
      ]);
    }
  };

  const handleManualSubmit = () => {
    if (!manualSecret || manualSecret.length < 8) {
      Alert.alert("Invalid Key", "Please enter a valid secret key.");
      return;
    }

    const account = {
      id: generateId(),
      secret: manualSecret.replace(/\s/g, '').toUpperCase(),
      issuer: manualIssuer || 'Manual Account',
      accountName: manualAccount || 'user',
      type: 'totp',
      period: 30
    };
    saveToVault(account);
  };

  // ---------------------------------------------------------
  // 2. RENDERING
  // ---------------------------------------------------------

  if (!permission) return <View style={styles.container} />;
  
  if (!permission.granted) {
    return (
      <View style={styles.container}>
        <Text style={styles.permissionText}>Camera access needed for scanning.</Text>
        <Button onPress={requestPermission} title="Grant Permission" color="#4ade80" />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView 
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={styles.container}
    >
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Ionicons name="close" size={28} color="#FFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {manualMode ? "Enter Details" : "Scan QR Code"}
        </Text>
        <View style={{ width: 28 }} />
      </View>

      {manualMode ? (
        // MANUAL ENTRY FORM
        <ScrollView contentContainerStyle={styles.formContainer}>
          <Text style={styles.label}>Service Name (Issuer)</Text>
          <TextInput 
            style={styles.input} 
            placeholder="e.g. Google, Binance" 
            placeholderTextColor="#666"
            value={manualIssuer}
            onChangeText={setManualIssuer}
          />

          <Text style={styles.label}>Account Name</Text>
          <TextInput 
            style={styles.input} 
            placeholder="e.g. alice@gmail.com" 
            placeholderTextColor="#666"
            value={manualAccount}
            onChangeText={setManualAccount}
          />

          <Text style={styles.label}>Secret Key</Text>
          <TextInput 
            style={styles.input} 
            placeholder="e.g. JBSWY3DPEHPK3PXP" 
            placeholderTextColor="#666"
            value={manualSecret}
            onChangeText={setManualSecret}
            autoCapitalize="characters"
          />

          <TouchableOpacity style={styles.saveButton} onPress={handleManualSubmit}>
            <Text style={styles.saveButtonText}>Add Account</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => setManualMode(false)} style={styles.switchButton}>
            <Text style={styles.switchText}>Switch to Camera Scan</Text>
          </TouchableOpacity>
        </ScrollView>
      ) : (
        // CAMERA VIEW
        <View style={styles.cameraContainer}>
          <CameraView
            style={StyleSheet.absoluteFillObject}
            facing="back"
            onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
            barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
          />
          <View style={styles.overlay}>
            <View style={styles.topMask} />
            <View style={styles.centerRow}>
              <View style={styles.sideMask} />
              <View style={styles.scannerFrame}>
                <View style={[styles.corner, styles.topLeft]} />
                <View style={[styles.corner, styles.topRight]} />
                <View style={[styles.corner, styles.bottomLeft]} />
                <View style={[styles.corner, styles.bottomRight]} />
              </View>
              <View style={styles.sideMask} />
            </View>
            <View style={styles.bottomMask}>
              <Text style={styles.instructionText}>Align QR code within the frame</Text>
              <TouchableOpacity onPress={() => setManualMode(true)} style={styles.manualButton}>
                <Ionicons name="key-outline" size={20} color="#000" style={{ marginRight: 8 }} />
                <Text style={styles.manualButtonText}>Enter Key Manually</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, paddingTop: 50, backgroundColor: '#121212' },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: 'bold' },
  permissionText: { color: '#fff', marginBottom: 20, textAlign: 'center' },
  
  // Camera Styles
  cameraContainer: { flex: 1 },
  overlay: { ...StyleSheet.absoluteFillObject, zIndex: 1 },
  topMask: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  centerRow: { flexDirection: 'row', height: SCANNER_SIZE },
  sideMask: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
  scannerFrame: { width: SCANNER_SIZE, height: SCANNER_SIZE, backgroundColor: 'transparent' },
  bottomMask: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', paddingTop: 40 },
  instructionText: { color: '#ccc', fontSize: 14, marginBottom: 20 },
  corner: { position: 'absolute', width: 20, height: 20, borderColor: '#4ade80', borderWidth: 4 },
  topLeft: { top: 0, left: 0, borderBottomWidth: 0, borderRightWidth: 0 },
  topRight: { top: 0, right: 0, borderBottomWidth: 0, borderLeftWidth: 0 },
  bottomLeft: { bottom: 0, left: 0, borderTopWidth: 0, borderRightWidth: 0 },
  bottomRight: { bottom: 0, right: 0, borderTopWidth: 0, borderLeftWidth: 0 },
  
  // Manual Entry Styles
  formContainer: { padding: 20 },
  label: { color: '#888', marginBottom: 8, fontSize: 14, marginLeft: 4 },
  input: { backgroundColor: '#1E1E1E', color: '#FFF', borderRadius: 12, padding: 16, marginBottom: 20, fontSize: 16, borderWidth: 1, borderColor: '#333' },
  saveButton: { backgroundColor: '#4ade80', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 10 },
  saveButtonText: { color: '#000', fontWeight: 'bold', fontSize: 16 },
  manualButton: { flexDirection: 'row', backgroundColor: '#FFF', paddingVertical: 12, paddingHorizontal: 24, borderRadius: 30, alignItems: 'center' },
  manualButtonText: { color: '#000', fontWeight: 'bold' },
  switchButton: { marginTop: 20, alignItems: 'center', padding: 10 },
  switchText: { color: '#4ade80', fontSize: 14 },
});