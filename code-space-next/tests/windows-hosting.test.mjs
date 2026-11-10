import test from 'node:test';
import assert from 'node:assert/strict';
import { isPublicIPv4, signRpc, updateCodeSpaceRecord } from '../server/dns.mjs';
import { matchesBasicAuth } from '../server/authorization.mjs';

test('IP 检测拒绝局域网和运营商共享地址', () => {
  for (const ip of ['127.0.0.1', '192.168.1.2', '10.1.2.3', '100.64.0.1', '172.20.1.1', '0.0.0.0', '::1']) {
    assert.equal(isPublicIPv4(ip), false, ip);
  }
  assert.equal(isPublicIPv4('8.8.8.8'), true);
});

test('阿里云 RPC 签名符合官方固定示例', () => {
  // https://www.alibabacloud.com/help/en/sdk/product-overview/rpc-mechanism
  const values = { AccessKeyId: 'testid', Action: 'DescribeDedicatedHosts', Format: 'JSON',
    RegionId: 'cn-beijing', SignatureMethod: 'HMAC-SHA1',
    SignatureNonce: 'edb2b34af0af9a6d14deaf7c1a5315eb', SignatureVersion: '1.0',
    Timestamp: '2023-03-13T08:34:30Z', Version: '2014-05-26' };
  assert.equal(signRpc(values, 'testsecret').signature, '9NaGiOspFP5UPcwX8Iwt2YJXXuk=');
});

test('只为 codespace 子域名新增或更新一条 A 记录', async () => {
  const actions = [];
  const fetcher = async (input) => {
    const query = new URL(input).searchParams;
    actions.push(Object.fromEntries(query));
    if (query.get('Action') === 'DescribeDomainRecords') {
      return Response.json({ TotalCount: 2, DomainRecords: { Record: [
        { RR: 'www', Type: 'A', Value: '9.9.9.9', RecordId: 'other' },
        { RR: 'codespace', Type: 'A', Value: '1.1.1.1', RecordId: 'target' },
      ] } });
    }
    return Response.json({ RecordId: 'target' });
  };
  const result = await updateCodeSpaceRecord({ id: 'id', secret: 'secret' }, '8.8.8.8', fetcher);
  assert.equal(result, 'updated');
  assert.deepEqual(actions.map(a => a.Action), ['DescribeDomainRecords', 'UpdateDomainRecord']);
  assert.equal(actions[1].RecordId, 'target');
  assert.equal(actions[1].RR, 'codespace');
  assert.equal(actions[1].Value, '8.8.8.8');
  assert.ok(actions[1].Signature);
});

test('冲突记录或内网地址不会触发域名修改', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    return Response.json({ TotalCount: 1, DomainRecords: { Record: [
      { RR: 'codespace', Type: 'CNAME', Value: 'elsewhere.example', RecordId: 'cname' },
    ] } });
  };
  await assert.rejects(updateCodeSpaceRecord({ id: 'a', secret: 'b' }, '192.168.0.1', fetcher), /公网/);
  assert.equal(calls, 0);
  await assert.rejects(updateCodeSpaceRecord({ id: 'a', secret: 'b' }, '8.8.8.8', fetcher), /CNAME/);
  assert.equal(calls, 1);
});

test('已有 IPv6 地址时不自动修改，避免部分客户端访问其他服务器', async () => {
  let calls = 0;
  const fetcher = async () => {
    calls++;
    return Response.json({ TotalCount: 1, DomainRecords: { Record: [
      { RR: 'codespace', Type: 'AAAA', Value: '2001:db8::1', RecordId: 'v6' },
    ] } });
  };
  await assert.rejects(updateCodeSpaceRecord({ id: 'a', secret: 'b' }, '8.8.8.8', fetcher), /IPv6/);
  assert.equal(calls, 1);
});

test('公网访问只接受正确的固定用户名和口令', () => {
  const auth = (value) => 'Basic ' + Buffer.from(value).toString('base64');
  assert.equal(matchesBasicAuth(auth('astra:correct horse'), 'correct horse'), true);
  assert.equal(matchesBasicAuth(auth('other:correct horse'), 'correct horse'), false);
  assert.equal(matchesBasicAuth(auth('astra:wrong'), 'correct horse'), false);
  assert.equal(matchesBasicAuth(undefined, 'correct horse'), false);
});
