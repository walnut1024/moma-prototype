import JSEncrypt from 'jsencrypt'
import CryptoJS from 'crypto-js'

import { parseBigInt } from 'jsencrypt/lib/lib/jsbn/jsbn'

const pkcs1unpad2 = (d, n) => {
  var b = d.toByteArray()
  var i = 0
  while (i < b.length && b[i] == 0) {
    ++i
  }
  /** 注释掉该判断即可
   if (b.length - i != n - 1 || b[i] != 2) {
   return null;
   }
   */
  ++i
  while (b[i] != 0) {
    if (++i >= b.length) {
      return null
    }
  }
  var ret = ''
  while (++i < b.length) {
    var c = b[i] & 255
    if (c < 128) {
      // utf-8 decode
      ret += String.fromCharCode(c)
    } else if (c > 191 && c < 224) {
      ret += String.fromCharCode(((c & 31) << 6) | (b[i + 1] & 63))
      ++i
    } else {
      ret += String.fromCharCode(((c & 15) << 12) | ((b[i + 1] & 63) << 6) | (b[i + 2] & 63))
      i += 2
    }
  }
  return ret
}

export const handleRsaDecrypt = (encryptStr, publicKey) => {
  const encrypt = new JSEncrypt()
  try {
    encrypt.setPublicKey(publicKey)
  } catch (error) {
    console.error('Invalid public key:', error)
    return null
  }

  const rsaKey = encrypt.getKey()
  rsaKey.decrypt = function (ctext) {
    try {
      var c = parseBigInt(ctext, 16)
      var m = this.doPublic(c)
      if (m == null) {
        console.error('Decryption failed: doPublic returned null')
        return null
      }
      return pkcs1unpad2(m, (this.n.bitLength() + 7) >> 3)
    } catch (error) {
      console.error('Decryption error:', error)
      return null
    }
  }

  try {
    return encrypt.decrypt(encryptStr)
  } catch (error) {
    console.error('Decrypt failed:', error)
    return null
  }
}

/**
 * AES 解密
 * @param decryptString 要解密的字符串
 * @returns {string} 解密后的字符串
 */
export function aesDecrypt(decryptString, aesPrivateKey) {
  if (decryptString) {
    let key = CryptoJS.enc.Utf8.parse(aesPrivateKey)
    let decrypt = CryptoJS.AES.decrypt(decryptString, key, {
      mode: CryptoJS.mode.ECB,
      padding: CryptoJS.pad.Pkcs7
    })
    return CryptoJS.enc.Utf8.stringify(decrypt).toString()
  } else {
    return decryptString
  }
}

/**
 * apikey 展示/复制取值（兼容两种后端契约，不抛错）：
 * estack 后端返回 AES 密文（需解密）；ECSC litellm 直通方案返回明文
 * （sk- 开头——AES 密文为标准 Base64 不含 '-'，故此前缀即可判定明文）。
 * 密文解密失败时回退原值，避免明文误入 CryptoJS 解出乱码抛
 * Malformed UTF-8 data 中断页面渲染。
 * @param {string} value 后端返回的 apikey 原值
 * @param {string} aesKey AES 密钥
 * @returns {string} 可展示的 apikey 值
 */
export function safeDecryptApiKey(value, aesKey) {
  if (!value || value.startsWith('sk-')) {
    return value
  }
  try {
    return aesDecrypt(value, aesKey) || value
  } catch (error) {
    console.warn('apikey AES 解密失败，回退原值:', error)
    return value
  }
}
