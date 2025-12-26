import HmacSHA1 from 'crypto-js/hmac-sha1';
import { Buffer } from 'buffer';

/**
 * THE 2FA ENGINE
 * This file handles the mathematical generation of the code.
 */

// 1. Base32 Decoder
// Google/Microsoft secrets are Base32 encoded (A-Z, 2-7).
// We need to convert this to a format our crypto lib understands.
const base32ToHex = (base32) => {
  const base32chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  let bits = '';
  let hex = '';

  // Clean the string (remove spaces/dashes)
  const cleanSecret = base32.replace(/[^A-Z2-7]/gi, '').toUpperCase();

  for (let i = 0; i < cleanSecret.length; i++) {
    const val = base32chars.indexOf(cleanSecret.charAt(i));
    // Convert to 5-bit binary string
    bits += val.toString(2).padStart(5, '0');
  }

  // Convert binary chunks to hex
  for (let i = 0; i + 4 <= bits.length; i += 4) {
    const chunk = bits.substr(i, 4);
    hex += parseInt(chunk, 2).toString(16);
  }

  return hex;
};

/**
 * Generates the 6-digit TOTP token
 * @param {string} secret - The Base32 secret key (e.g., "JBSWY3DPEHPK3PXP")
 * @returns {string} - The 6-digit code (e.g., "123456")
 */
export const generateToken = (secret) => {
  try {
    if (!secret) return '000000';

    // 1. Get current time in 30-second intervals (The Counter)
    const epoch = Math.floor(Date.now() / 1000.0);
    const timeStep = 30;
    const counter = Math.floor(epoch / timeStep);

    // 2. Convert counter to Hex (padded to 16 chars/8 bytes for HMAC)
    const counterHex = counter.toString(16).padStart(16, '0');

    // 3. Convert Secret to Hex
    const keyHex = base32ToHex(secret);

    // 4. Create WordArrays for CryptoJS
    const keyWords = CryptoJS.enc.Hex.parse(keyHex);
    const counterWords = CryptoJS.enc.Hex.parse(counterHex);

    // 5. HMAC-SHA1 Hashing
    // Note: We use the global CryptoJS if imported via script, 
    // but here we use the direct import.
    const hash = HmacSHA1(counterWords, keyWords).toString();

    // 6. Dynamic Truncation (RFC 4226)
    // Take the last byte (2 hex chars) to get the offset
    const offset = parseInt(hash.slice(-2), 16) & 0xf;

    // Get 4 bytes starting at the offset
    const binary = parseInt(hash.slice(offset * 2, offset * 2 + 8), 16);

    // 7. Mask the most significant bit to avoid signed/unsigned issues
    const tokenParams = binary & 0x7fffffff;

    // 8. Modulo 10^6 to get 6 digits
    const token = (tokenParams % 1000000).toString().padStart(6, '0');

    return token;
  } catch (error) {
    console.error('TOTP Gen Error:', error);
    return 'ERROR';
  }
};

/**
 * Helper: Calculates remaining seconds in the current 30s window.
 * Useful for the UI timer/progress bar.
 */
export const getRemainingSeconds = () => {
  const epoch = Math.floor(Date.now() / 1000.0);
  return 30 - (epoch % 30);
};

// Need to import Core to parse Hex manually if using modular imports
import CryptoJS from 'crypto-js';