// parse.js가 로그를 제대로 읽는지 본다: node test.mjs
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
const parse = new Function(readFileSync(new URL('parse.js', import.meta.url), 'utf8') + ';return parseLog')();
const brief = (s, o) => parse(s, o).map(x => [x.who, x.time, x.text, x.cap && `(${x.cap})`].filter(Boolean).join(' '));

assert.deepEqual(brief('지문이다. 시계는 11시: 정각.\n\n**[A-1 | 23:24]**\n안녕\n\nA-1가 웃었다. 다시 지문.\nA-1 | "말로 한 대사"\n\n[B | 오후 11:30 | 읽음] 응\n[사진]\nA-1: 봐\n\n[B | 23:31 | 수정됨]\n둘'),
  ['A-1 23:24 안녕', 'B 23:30 응', 'B 23:30 [사진]', 'A-1 봐', 'B 23:31 둘 (수정됨)']);
// 통화 기록, 수신인, 설명은 버리고 시각이 붙은 줄만 말풍선으로
assert.deepEqual(brief('[통화 기록]\n- [05:10] **B (수신)** - 통화 시간: **12분**\n  └ 상세 내역: 설명\n\n[미전송 메시지]\n- 수신인: **B (단말기)**\n- [06:22 입력] 하나\n- [06:25 전체 삭제 후 재입력] 둘 (전송하지 않고 화면을 끔)\n\n지문'),
  ['이름 없음 06:22 하나 (입력)', '이름 없음 06:25 둘 (전체 삭제 후 재입력, 전송하지 않고 화면을 끔)']);
assert.deepEqual(brief('Mina 23:41: 안녕\n응\n\n그녀는 웃었다.\nKarl: 네'), ['Mina 23:41 안녕', 'Mina 23:41 응', 'Karl 네']);
assert.deepEqual(brief('노아 벨 뭐 해\n아이리스\n그냥 있어\n노아 벨은 웃었다.', { names: ['노아 벨', '아이리스'] }).slice(0, 2), ['노아 벨 뭐 해', '아이리스 그냥 있어']);
assert.deepEqual(brief('A: 하나\nB: 둘\nA: 셋', { skip: ['B'] }), ['A 하나', 'A B: 둘', 'A 셋']);
assert.deepEqual(brief('[노아] [오후 11:41] 아직: 안 자?\n둘째\n[B] [오전 12:03] 사진'), ['노아 23:41 아직: 안 자?\n둘째', 'B 00:03 사진']);
assert.deepEqual(brief('Noah — 오늘 오후 11:41\n안녕\n둘째'), ['Noah 23:41 안녕', 'Noah 23:41 둘째']);
assert.deepEqual(brief('[노아]\n안녕\n[B] 응\n노아: 해'), ['노아 안녕', 'B 응', '노아 해']);
// 구분선
assert.deepEqual(parse('---\nA: 하나\n\n---\n\nB: 둘\n--- 며칠 뒤 ---\nA: 셋\n***').map(x => [x.text, x.rule, x.ruleText]), [['하나', 'short', ''], ['둘', 'short', '며칠 뒤'], ['셋', undefined, '']]);
// 문자 내보내기: 시각이 말 아래에 있다
const sms = '2201년 04월 16일\nMINT-2: 18시 03분. 늦었네, 이안.\nMMS\n오후 06시 03분\n\nROOK-11: 지금 가고 있어요!!\n거의 다 왔어요\n\n참고: 계단이에요\nMMS\n오후 06시 04분\n\nMINT-2: [사진]\n이거 봐\nMMS\n오전 12시 5분\n\n그는 문을 열었다.\nROOK-11: 네\nMMS\n오전 12시 06분\n';
assert.deepEqual(brief(sms), ['2201년 04월 16일', 'MINT-2 18:03 18시 03분. 늦었네, 이안.', 'ROOK-11 18:04 지금 가고 있어요!!\n거의 다 왔어요\n\n참고: 계단이에요', 'MINT-2 00:05 [사진]', 'MINT-2 00:05 이거 봐', 'ROOK-11 00:06 네']);
assert.equal(parse(sms).dropped, 1);
assert.deepEqual(brief('A: 하나\n오후 6:03\nB: 둘\n오후 6:04'), ['A 18:03 하나', 'B 18:04 둘']);
assert.deepEqual(brief('A: 하나\nMMS\n\n오후 06시 03분\n\nB: 마지막은 시각이 없다'), ['A 18:03 하나', 'B 마지막은 시각이 없다']);
assert.deepEqual(brief('[노아 | 오후 6시 3분]\n안녕'), ['노아 18:03 안녕']);
assert.deepEqual(brief('노아: 안녕\n시계는 오후 6시 03분을 가리켰다.\n\n이안: 응'), ['노아 안녕', '노아 시계는 오후 6시 03분을 가리켰다.', '이안 응']);
console.log('ok');
