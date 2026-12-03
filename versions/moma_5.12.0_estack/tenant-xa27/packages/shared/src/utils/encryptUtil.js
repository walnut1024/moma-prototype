import CryptoJS from 'crypto-js'
import JSEncrypt from 'jsencrypt'

export default class EncryptUtil {
  // 兼容两包历史键名（admin: VITE_APP_CRYPT_KEY / tenant: VITE_AES_FRONTEND_KEY），键名统一随 env 拆分（Phase 1.5.3）处理
  static AES_FRONTEND_KEY = import.meta.env.VITE_APP_CRYPT_KEY || import.meta.env.VITE_AES_FRONTEND_KEY || ''

  static ESTACK_RSA_PUBLIC_KEY = `-----BEGIN PUBLIC KEY-----
MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQCJMuRFYWaVtYSS93nSnx+BOVeK
HRuERaotvmZRGFNfFWr6yj646kXZfFJgNXKM9lLsI/jgif1r4G305f5Sn5WA94YAY
Pa88e7wD7IZhhQgcWmkm092Be0HKrsqAef0KfRjIpFTXd1d1KAgnE7SToXR7+Jal
Sho3UC2WKQciVaYYQIDAQAB
-----END PUBLIC KEY-----`

  static sha256(plaintext) {
    return CryptoJS.SHA256(plaintext).toString()
  }

  static rsaEncrypt(plaintext, publicKey = this.ESTACK_RSA_PUBLIC_KEY) {
    const encryptor = new JSEncrypt()
    encryptor.setPublicKey(publicKey)
    const encrypted = encryptor.encrypt(String(plaintext))
    if (!encrypted) {
      throw new Error('RSA加密失败')
    }
    return encrypted
  }

  static aesEncrypt(plaintext) {
    return this.aesEncryptInternal(plaintext, this.AES_FRONTEND_KEY)
  }

  static aesDecrypt(ciphertext) {
    return this.aesDecryptInternal(ciphertext, this.AES_FRONTEND_KEY)
  }

  static aesEncryptInternal(plaintext, key) {
    try {
      const keyWordArray = CryptoJS.enc.Utf8.parse(key)
      const encrypted = CryptoJS.AES.encrypt(plaintext, keyWordArray, {
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7
      })
      return encrypted.toString()
    } catch (e) {
      throw new Error(`AES加密失败: ${e.message}`)
    }
  }

  static aesDecryptInternal(ciphertext, key) {
    try {
      const keyWordArray = CryptoJS.enc.Utf8.parse(key)
      const decrypted = CryptoJS.AES.decrypt(ciphertext, keyWordArray, {
        mode: CryptoJS.mode.ECB,
        padding: CryptoJS.pad.Pkcs7
      })
      const plaintext = decrypted.toString(CryptoJS.enc.Utf8)
      if (!plaintext) {
        throw new Error('解密结果为空，可能是密钥或密文错误')
      }
      return plaintext
    } catch (e) {
      throw new Error(`AES解密失败: ${e.message}`)
    }
  }
}
