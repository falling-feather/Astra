import { createHmac, randomUUID } from 'node:crypto';
import { isIPv4 } from 'node:net';

export const domainName = 'fallingfeather.cn';
export const recordName = 'codespace';
export const fullDomain = `${recordName}.${domainName}`;

export function isPublicIPv4(ip) {
  if (!isIPv4(ip)) return false;
  const [a, b, c] = ip.split('.').map(Number);
  return !(a === 0 || a === 10 || a === 127 || a >= 224 ||
    (a === 100 && b >= 64 && b <= 127) ||
    (a === 169 && b === 254) ||
    (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && (b === 168 || b === 0 || (b === 88 && c === 99))) ||
    (a === 198 && (b === 18 || b === 19 || (b === 51 && c === 100))) ||
    (a === 203 && b === 0 && c === 113));
}

const encode = (value) => encodeURIComponent(value).replace(/[!'()*]/g, c =>
  `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

export function signRpc(values, secret) {
  const canonical = Object.keys(values).sort().map(k => `${encode(k)}=${encode(String(values[k]))}`).join('&');
  const stringToSign = `GET&%2F&${encode(canonical)}`;
  const signature = createHmac('sha1', `${secret}&`).update(stringToSign).digest('base64');
  return { canonical, signature };
}

async function aliRequest(credentials, action, parameters, fetcher) {
  const values = {
    Format: 'JSON', Version: '2015-01-09', AccessKeyId: credentials.id,
    SignatureMethod: 'HMAC-SHA1', SignatureVersion: '1.0',
    SignatureNonce: randomUUID(), Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, 'Z'),
    Action: action, ...parameters,
  };
  const { canonical, signature } = signRpc(values, credentials.secret);
  const url = `https://alidns.aliyuncs.com/?${canonical}&Signature=${encode(signature)}`;
  const response = await fetcher(url, { signal: AbortSignal.timeout(15000) });
  const data = await response.json();
  if (!response.ok || data.Code) throw new Error(`阿里云 DNS 请求失败：${data.Code || response.status}`);
  return data;
}

export async function updateCodeSpaceRecord(credentials, ip, fetcher = fetch) {
  if (!isPublicIPv4(ip)) throw new Error('检测到的地址不是可用于解析的公网 IPv4。');
  if (!credentials?.id?.trim() || !credentials?.secret?.trim()) throw new Error('请填写阿里云 DNS 凭据。');
  const records = [];
  let page = 1;
  for (;;) {
    const data = await aliRequest(credentials, 'DescribeDomainRecords', {
      DomainName: domainName, RRKeyWord: recordName, SearchMode: 'COMBINATION',
      PageSize: 100, PageNumber: page,
    }, fetcher);
    const batch = data.DomainRecords?.Record || [];
    records.push(...batch.filter(record => record.RR?.toLowerCase() === recordName));
    if (page * 100 >= Number(data.TotalCount || 0)) break;
    page++;
    if (page > 100) throw new Error('DNS 记录过多，已停止自动修改。');
  }
  if (records.some(record => record.Type === 'CNAME')) throw new Error('codespace 已有 CNAME 记录，请先检查，不会自动覆盖。');
  if (records.some(record => record.Type === 'AAAA')) throw new Error('codespace 已有 IPv6 记录，请先检查，避免部分访问者被导向其他地址。');
  const addresses = records.filter(record => record.Type === 'A');
  if (addresses.length > 1) throw new Error('codespace 存在多条 A 记录，请先检查，不会自动覆盖。');
  if (addresses[0]?.Status?.toUpperCase() === 'DISABLE') throw new Error('codespace 的 A 记录已停用，请在阿里云控制台处理。');
  if (addresses[0]?.Line && addresses[0].Line !== 'default') throw new Error('codespace 的 A 记录使用了非默认线路，请在阿里云控制台处理。');
  if (addresses[0]?.Value === ip) return 'unchanged';
  if (addresses.length) {
    await aliRequest(credentials, 'UpdateDomainRecord', {
      RecordId: addresses[0].RecordId, RR: recordName, Type: 'A', Value: ip,
      ...(addresses[0].TTL ? { TTL: addresses[0].TTL } : {}),
    }, fetcher);
    return 'updated';
  }
  await aliRequest(credentials, 'AddDomainRecord', {
    DomainName: domainName, RR: recordName, Type: 'A', Value: ip,
  }, fetcher);
  return 'created';
}
