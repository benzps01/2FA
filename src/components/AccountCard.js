import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';

const AccountCard = ({ item, onLongPress }) => {
  const { issuer, accountName, token } = item;

  // Formatting: "123456" -> "123 456"
  const formattedToken = token ? `${token.slice(0, 3)} ${token.slice(3)}` : '--- ---';

  const handleCopy = async () => {
    await Clipboard.setStringAsync(token);
    await Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
  };

  // Simple Icon Mapping Logic
  const getIconConfig = (name) => {
    const lowerName = name ? name.toLowerCase() : '';
    
    if (lowerName.includes('google')) return { name: 'logo-google', color: '#DB4437' };
    if (lowerName.includes('github')) return { name: 'logo-github', color: '#FFF' };
    if (lowerName.includes('facebook')) return { name: 'logo-facebook', color: '#4267B2' };
    if (lowerName.includes('twitter') || lowerName.includes('x')) return { name: 'logo-twitter', color: '#1DA1F2' };
    if (lowerName.includes('amazon') || lowerName.includes('aws')) return { name: 'logo-amazon', color: '#FF9900' };
    if (lowerName.includes('microsoft')) return { name: 'logo-microsoft', color: '#00A4EF' };
    if (lowerName.includes('discord')) return { name: 'logo-discord', color: '#5865F2' };
    
    // Default generic icon
    return { name: 'key-outline', color: '#888' };
  };

  const iconData = getIconConfig(issuer);

  return (
    <TouchableOpacity 
      style={styles.card} 
      onPress={handleCopy} 
      onLongPress={() => onLongPress(item.id)} // Trigger delete on long press
      delayLongPress={500}
      activeOpacity={0.7}
    >
      {/* Dynamic Icon */}
      <View style={[styles.iconContainer, { borderColor: iconData.color }]}>
        <Ionicons name={iconData.name} size={24} color={iconData.color} />
      </View>

      {/* Info */}
      <View style={styles.infoContainer}>
        <Text style={styles.issuer}>{issuer || 'Unknown Service'}</Text>
        <Text style={styles.account} numberOfLines={1}>{accountName || 'user'}</Text>
      </View>

      {/* Code */}
      <View style={styles.codeContainer}>
        <Text style={styles.code}>{formattedToken}</Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#333',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#121212',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
    borderWidth: 1, // Colored border matches brand
  },
  infoContainer: {
    flex: 1,
    marginRight: 10,
  },
  issuer: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 2,
  },
  account: {
    color: '#888',
    fontSize: 12,
  },
  codeContainer: {
    justifyContent: 'center',
    alignItems: 'flex-end',
  },
  code: {
    color: '#4ade80',
    fontSize: 24,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    fontWeight: 'bold',
    letterSpacing: 2,
  },
});

export default AccountCard;