/**
 * Dorm Link backend — เก็บห้องคู่ลง Google Sheet
 * วิธีใช้: เปิด Google Sheet ใหม่ > Extensions > Apps Script > วางโค้ดนี้ทั้งหมด
 * แล้ว Deploy > New deployment > Web app (Execute as: Me, Who has access: Anyone) > คัดลอก URL
 * (ชีท "rooms" และ "imgs" จะถูกสร้างให้อัตโนมัติ ไม่ต้องสร้างเอง)
 * ถ้าแก้โค้ดภายหลัง ต้อง Deploy > Manage deployments > Edit > New version ทุกครั้ง
 */
const MAX_CELL = 49000; // เซลล์ชีทจุได้ ~50,000 ตัวอักษร

function sheet_(name, head) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let s = ss.getSheetByName(name);
  if (!s) { s = ss.insertSheet(name); s.appendRow(head); s.setFrozenRows(1); }
  return s;
}
const rooms_ = () => sheet_('rooms', ['code', 'slot', 'tok', 'name', 'layout', 'updated']);
const imgs_ = () => sheet_('imgs', ['code', 'id', 'data']);
const out_ = o => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
const validCode_ = c => /^[A-Z0-9]{4,8}$/.test(c || '');

/* อ่าน (GET) — get = ดึงห้องของทั้งสองคน, getimg = ดึงรูป */
function doGet(e) {
  try {
    const p = e.parameter || {};
    if (!validCode_(p.code)) return out_({ ok: false, err: 'badcode' });
    if (p.a === 'get') {
      const rows = rooms_().getDataRange().getValues().slice(1).filter(r => r[0] === p.code);
      if (!rows.length) return out_({ ok: false, err: 'nocode' });
      let since = {}; try { since = JSON.parse(p.since || '{}'); } catch (x) {}
      // ส่ง layout เฉพาะฝั่งที่อัปเดตใหม่กว่าที่ client เคยเห็น (ประหยัดข้อมูล)
      return out_({ ok: true, rooms: rows.map(r => ({
        slot: r[1], name: r[3], updated: r[5],
        layout: r[4] && r[5] > (since[r[1]] || 0) ? r[4] : ''
      })) });
    }
    if (p.a === 'getimg') {
      const r = imgs_().getDataRange().getValues().find((x, i) => i > 0 && x[0] === p.code && x[1] === p.id);
      return out_(r ? { ok: true, data: r[2] } : { ok: false, err: 'noimg' });
    }
    return out_({ ok: false, err: 'badaction' });
  } catch (err) { return out_({ ok: false, err: String(err) }); }
}

/* เขียน (POST) — new / join / save / putimg  (ล็อกกันเขียนชนกัน) */
function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
    const q = JSON.parse(e.postData.contents);
    if (!validCode_(q.code) || !q.tok) return out_({ ok: false, err: 'badreq' });
    const sh = rooms_(), vals = sh.getDataRange().getValues();
    const idx = [];                                   // แถวของห้องนี้ (เลขแถวในชีทเริ่มที่ 1)
    for (let i = 1; i < vals.length; i++) if (vals[i][0] === q.code) idx.push(i);
    const mine = idx.find(i => vals[i][2] === q.tok); // แถวที่ token ตรงกับเรา

    if (q.a === 'new') {
      if (idx.length) return out_({ ok: false, err: 'exists' });
      sh.appendRow([q.code, 'A', q.tok, String(q.name || '').slice(0, 24), '', 0]);
      return out_({ ok: true, slot: 'A' });
    }
    if (q.a === 'join') {
      if (!idx.length) return out_({ ok: false, err: 'nocode' });
      if (mine !== undefined) return out_({ ok: true, slot: vals[mine][1] }); // กลับเข้าห้องเดิม
      const taken = idx.map(i => vals[i][1]);
      const slot = !taken.includes('A') ? 'A' : !taken.includes('B') ? 'B' : null;
      if (!slot) return out_({ ok: false, err: 'full' });
      sh.appendRow([q.code, slot, q.tok, String(q.name || '').slice(0, 24), '', 0]);
      return out_({ ok: true, slot });
    }
    if (mine === undefined) return out_({ ok: false, err: 'auth' }); // ต่อจากนี้ต้องมี token ของห้องนี้

    if (q.a === 'save') {
      if (String(q.layout || '').length > MAX_CELL) return out_({ ok: false, err: 'toolarge' });
      sh.getRange(mine + 1, 4, 1, 3).setValues([[String(q.name || '').slice(0, 24), q.layout || '', Date.now()]]);
      return out_({ ok: true });
    }
    if (q.a === 'putimg') {
      if (!/^[a-z0-9]{4,16}$/.test(q.id || '') || String(q.data || '').length > MAX_CELL) return out_({ ok: false, err: 'badimg' });
      const im = imgs_(), iv = im.getDataRange().getValues();
      let row = -1;
      for (let i = 1; i < iv.length; i++) if (iv[i][0] === q.code && iv[i][1] === q.id) { row = i + 1; break; }
      if (row < 0) im.appendRow([q.code, q.id, q.data]);
      return out_({ ok: true });
    }
    return out_({ ok: false, err: 'badaction' });
  } catch (err) {
    return out_({ ok: false, err: String(err) });
  } finally {
    try { lock.releaseLock(); } catch (x) {}
  }
}
