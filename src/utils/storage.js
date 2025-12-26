import * as Keychain from 'react-native-keychain';

const SERVICE_NAME = 'com.authvault.accounts';

/**
 * Saves the list of accounts securely.
 * Since Keychain stores username/password strings, we will stringify 
 * our entire array of accounts and store it as the "password".
 * * Data Structure for Account:
 * {
 * id: string (uuid),
 * issuer: string (e.g., "Google"),
 * accountName: string (e.g., "alice@gmail.com"),
 * secret: string (Base32),
 * color: string (optional)
 * }
 */
export const saveAccounts = async (accounts) => {
  try {
    const jsonString = JSON.stringify(accounts);
    // We use a generic username 'auth_user' because we store everything in the password field
    await Keychain.setGenericPassword('auth_user', jsonString, {
      service: SERVICE_NAME,
      // Biometric options can be enabled here later
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return true;
  } catch (error) {
    console.error('Secure Storage Save Error:', error);
    return false;
  }
};

/**
 * Loads accounts from secure storage.
 */
export const loadAccounts = async () => {
  try {
    const credentials = await Keychain.getGenericPassword({ service: SERVICE_NAME });
    if (credentials && credentials.password) {
      return JSON.parse(credentials.password);
    }
    return []; // Return empty array if no data found
  } catch (error) {
    console.error('Secure Storage Load Error:', error);
    return [];
  }
};

/**
 * Clears all data (Use carefully)
 */
export const clearAccounts = async () => {
  return await Keychain.resetGenericPassword({ service: SERVICE_NAME });
};

export const removeAccount = async (idToRemove) => {
  try {
    const currentAccounts = await loadAccounts();
    const updatedAccounts = currentAccounts.filter(acc => acc.id !== idToRemove);
    await saveAccounts(updatedAccounts); // Re-save the filtered list
    return updatedAccounts; // Return new list to update State
  } catch (error) {
    console.error('Delete Error:', error);
    return null;
  }
};