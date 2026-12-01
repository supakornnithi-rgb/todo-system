// L2P4: เอา API_URL (Apps Script) ออก — ใช้ SUPABASE_URL/SUPABASE_PUBLISHABLE_KEY จาก config.js แทน
// (ตั้งค่าอยู่ใน docs/next/config.js ที่โหลดก่อนไฟล์นี้)

// UX1: ชื่อวัน/เดือนแบบไทยย่อ — ใช้ทั่วทั้งแอป (หัวข้อวัน, ตัวเลือกวันในฟอร์ม capture ฯลฯ)
const DAY_NAMES = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
const MONTH_NAMES = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

// ST1: ไอคอนของ Stash ใช้จากตัวแปรเดียวนี้ทุกที่ (เจ้าของอาจเปลี่ยนไอคอนทีหลัง)
var STASH_ICON = '📥';

// โทนสีสุภาพชุดเดียวกับธีมหลัก — แต่ละชื่อ project ได้สีคงที่ของตัวเองจากการ hash ชื่อ ไม่ต้องตั้งเอง
// และไม่ต้องเก็บสีไว้ที่ backend (ชื่อเดิม = สีเดิมเสมอ ไม่ว่าจะเปิดจากเครื่องไหน)
const PROJECT_COLORS = [
  { bg: '#e8eef4', fg: '#4d6d8f' }, // น้ำเงิน
  { bg: '#e7f0ea', fg: '#4a7a5f' }, // เขียว
  { bg: '#f4e8ee', fg: '#8f4d6d' }, // ชมพูหม่น
  { bg: '#f4eee2', fg: '#8f6d3f' }, // น้ำตาลทอง
  { bg: '#ece5f4', fg: '#6d4d8f' }, // ม่วง
  { bg: '#f4e2e2', fg: '#8f4040' }, // แดงอิฐ
  { bg: '#e2f0ef', fg: '#3f8f85' }, // ฟ้าอมเขียว (teal)
  { bg: '#e6e5f4', fg: '#4f4d8f' }  // น้ำเงินอมม่วง (indigo)
];

function hashString(s) {
  var h = 0;
  for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  // ผสมบิตให้กระจายดีขึ้น (MurmurHash3 finalizer) — hash แบบ polynomial เฉยๆ มีจุดอ่อนตรงที่
  // ผลลัพธ์ mod เลขยกกำลัง 2 (ที่นี่คือ mod 8 จำนวนสีในชุด) ขึ้นกับบิตต่ำๆ เท่านั้น ทำให้บางชื่อ
  // (เช่น "CRAFTFITI", "PERSONAL") ดันตกกลุ่มสีเดียวกันหมดโดยบังเอิญ ถ้าไม่ผสมบิตก่อน
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return Math.abs(h);
}

function colorForProject(name) {
  return PROJECT_COLORS[hashString(name) % PROJECT_COLORS.length];
}

// ค่าคงที่ "ไม่มี project" ใช้ร่วมกันทั้งสถิติงานค้าง/ประวัติ/กราฟ (ย้ายขึ้นมาไว้บนสุดตั้งแต่ UX3 เพราะ
// projectChartColor ในชุดเครื่องมือกราฟด้านล่างต้องใช้ค่านี้ตั้งแต่ต้นไฟล์)
var NO_PROJECT_LABEL = '(ไม่มี project)';
var NO_PROJECT_COLOR = '#a8a196';

// UX3: โทนสีชุดใหม่สำหรับกราฟ+จุดสี project — ผ่านการเช็ค colorblind-safety (ΔE ระหว่างสีติดกันไม่ต่ำ
// เกินไปทั้งแบบ deutan และสายตาปกติ) ต่างจาก PROJECT_COLORS เดิม (hash ชื่อ -> พาสเทล ยังใช้กับ filter
// chip เหมือนเดิม แยกจากชุดนี้โดยสิ้นเชิง) ตำแหน่งสีมาจาก "index ของชื่อใน master list" ไม่ใช่อันดับ
// (rank) ในกราฟ ให้จุดสีบนการ์ดงานกับ segment ในกราฟตรงกันเสมอไม่ว่าจะเรียงลำดับยังไงในแต่ละที่ที่ใช้
// 8 สีแรกผ่านการตรวจแยกสีสำหรับกราฟ (ตาบอดสี/ตาปกติ) — project ลำดับที่ 9-16 ใช้ 8 สีเสริมต่อท้าย ให้แต่ละ
// project ใน workspace เดียวกันได้สีไม่ซ้ำกันเลยสูงสุด 16 project (กราฟโดนัทยังพับเกิน 8 ชิ้นเป็น 'อื่นๆ')
var CHART_PALETTE = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4', '#008300', '#4a3aa7', '#e34948',
  '#00838f', '#9c6b30', '#ad1457', '#5c6bc0', '#827717', '#6d4c41', '#00695c', '#546e7a'];

// projectChartColor: ไม่มี project หรือชื่อที่หาไม่เจอใน master list เลย (projectList) ได้สีเทากลางเสมอ
// รายชื่อ project ที่ใช้กำหนดสี = master list ของ workspace (ลำดับตามเวลาสร้าง ไม่เปลี่ยน) + ชื่อ project ที่มีอยู่
// ในงาน/สถิติแต่ไม่อยู่ใน master list (ข้อมูลเก่า) เรียงตามตัวอักษรต่อท้าย — เดิมชื่อพวกนี้เป็นสีเทาหมดจนดูซ้ำกัน
function projectColorList(extraNames) {
  var board = state.board;
  var list = ((board && board.projects) || []).slice();
  var extras = {};
  function consider(name) {
    if (name && name !== NO_PROJECT_LABEL && list.indexOf(name) === -1) extras[name] = true;
  }
  if (board) {
    (board.days || []).forEach(function (d) { d.tasks.forEach(function (t) { consider(t.project); }); });
    (board.someday || []).forEach(function (t) { consider(t.project); });
  }
  (extraNames || []).forEach(consider);
  return list.concat(Object.keys(extras).sort());
}

function projectChartColor(name, projectList) {
  if (!name || name === NO_PROJECT_LABEL) return NO_PROJECT_COLOR;
  var idx = (projectList || []).indexOf(name);
  if (idx === -1) return NO_PROJECT_COLOR;
  return CHART_PALETTE[idx % CHART_PALETTE.length];
}

// foldOthers: segments เกิน max ตัว -> เก็บ (max-1) ตัวที่ value เยอะสุด ที่เหลือรวมเป็น "อื่นๆ" สีเทา
// ไม่เกิน max เลย คืนของเดิมตรงๆ ไม่ยุ่ง (ไม่ sort ด้วย เผื่อผู้เรียกจงใจเรียงมาแบบอื่นแล้ว)
function foldOthers(segments, max) {
  if (!segments || segments.length <= max) return segments;
  var sorted = segments.slice().sort(function (a, b) { return b.value - a.value; });
  var kept = sorted.slice(0, max - 1);
  var rest = sorted.slice(max - 1);
  var restSum = rest.reduce(function (sum, s) { return sum + s.value; }, 0);
  kept.push({ label: 'อื่นๆ', value: restSum, color: NO_PROJECT_COLOR });
  return kept;
}

// workspace ที่ทำงานแค่ จันทร์-ศุกร์ (ไม่มีวันเสาร์-อาทิตย์ในระบบเลย) — งานที่เลยวันศุกร์ยังไม่เสร็จ
// จะถูก carry-over ไปวันจันทร์ถัดไปเองอยู่แล้วโดย trigger รายสัปดาห์ที่มีอยู่เดิม (เช็คแค่ weekStart
// เก่ากว่าสัปดาห์นี้ ไม่สนว่าอยู่วันไหนในสัปดาห์นั้น) เลยไม่ต้องแก้ backend เพิ่ม แค่ฝั่งแสดงผล/นำทาง
var WEEKDAYS_ONLY_WORKSPACES = ['Office'];

function isWeekdaysOnly(workspace) {
  return WEEKDAYS_ONLY_WORKSPACES.indexOf(workspace) !== -1;
}

function isWeekend(dateIso) {
  var day = parseIso(dateIso).getDay();
  return day === 0 || day === 6;
}

// ---------- date utils (ทำงานบนวันที่ปฏิทินล้วนๆ ไม่ยุ่งกับ timezone ของ string parsing) ----------
function pad2(n) { return n < 10 ? '0' + n : '' + n; }

function toIso(date) {
  return date.getFullYear() + '-' + pad2(date.getMonth() + 1) + '-' + pad2(date.getDate());
}

function parseIso(iso) {
  var p = iso.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

function todayIso() {
  return toIso(new Date());
}

function addDaysIso(iso, n) {
  var d = parseIso(iso);
  d.setDate(d.getDate() + n);
  return toIso(d);
}

// เลื่อนวัน ±1 ปกติ แต่ถ้า workspace ทำงานแค่ จ-ศ ให้ข้ามเสาร์-อาทิตย์ไปเลย (ศุกร์ -> จันทร์ถัดไป,
// จันทร์ -> ศุกร์ก่อนหน้า)
function addBusinessDaysIso(workspace, iso, direction) {
  var date = addDaysIso(iso, direction);
  if (isWeekdaysOnly(workspace)) {
    while (isWeekend(date)) date = addDaysIso(date, direction);
  }
  return date;
}

function mondayOf(iso) {
  var d = parseIso(iso);
  var day = d.getDay();
  var diff = (day === 0) ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return toIso(d);
}

function formatDayHeading(iso) {
  var d = parseIso(iso);
  return DAY_NAMES[d.getDay()] + ' ' + d.getDate() + ' ' + MONTH_NAMES[d.getMonth()];
}

function formatWeekRange(weekStartIso) {
  var start = parseIso(weekStartIso);
  var end = parseIso(addDaysIso(weekStartIso, 6));
  // UX1: สัปดาห์เดียวกัน (เดือนเดียวกัน) โชว์เดือนครั้งเดียวท้ายช่วง เช่น '21–27 ก.ย.'
  // ข้ามเดือน โชว์เดือนของทั้งสองฝั่ง เช่น '29 ก.ย. – 5 ต.ค.'
  if (start.getMonth() === end.getMonth()) {
    return start.getDate() + '–' + end.getDate() + ' ' + MONTH_NAMES[end.getMonth()];
  }
  var startStr = start.getDate() + ' ' + MONTH_NAMES[start.getMonth()];
  var endStr = end.getDate() + ' ' + MONTH_NAMES[end.getMonth()];
  return startStr + ' – ' + endStr;
}

// UX1 (pure, testable): แยก #project shortcut ออกจากชื่องาน — เจอ #token แรกที่แมตช์ชื่อ project ที่มีอยู่
// จริง (เทียบแบบตัดช่องว่าง+ตัวพิมพ์เล็ก) เอาออกจากชื่อ ที่เหลือไม่แตะ (แม้จะมี # อื่นที่ไม่แมตช์ก็ตาม)
function parseProjectHashtag(title, projectNames) {
  var normMap = {};
  (projectNames || []).forEach(function (name) {
    normMap[name.toLowerCase().replace(/\s+/g, '')] = name;
  });
  var re = /#(\S+)/g;
  var match;
  while ((match = re.exec(title)) !== null) {
    var norm = match[1].toLowerCase().replace(/\s+/g, '');
    if (normMap.hasOwnProperty(norm)) {
      var newTitle = (title.slice(0, match.index) + title.slice(match.index + match[0].length))
        .replace(/\s+/g, ' ').trim();
      return { title: newTitle, project: normMap[norm] };
    }
  }
  return { title: title, project: null };
}

// UX1 (pure, testable): ตำแหน่ง reorder จากลิสต์เต็มของวันนั้น (รวม done ที่พับซ่อนอยู่) แทนลำดับการ์ด
// ที่เห็นใน DOM จริงๆ — ต้องตรงกับวิธีที่ backend คำนวณ (setTaskOrder_ ใน Tasks.gs) เป๊ะ
function computeReorderPosition(fullSortedTaskIds, draggedId, targetId, insertAfter) {
  var ids = fullSortedTaskIds.filter(function (id) { return id !== draggedId; });
  var idx = ids.indexOf(targetId);
  if (idx === -1) return null;
  return idx + 1 + (insertAfter ? 1 : 0);
}

// ---------- UX2 (pure, testable): วันแบบ "หมุนไปเรื่อยๆ" (rolling) แทนสัปดาห์ปฏิทินตายตัว ----------
// rollingDays: คืน ISO date เริ่มจาก "พรุ่งนี้" (ไม่รวมวันนี้) จำนวน count วัน ข้ามเสาร์-อาทิตย์ถ้า
// weekdaysOnly — ใช้กับ planner pane (พรุ่งนี้..+6 ของวันทำการ)
function rollingDays(todayIsoStr, count, weekdaysOnly) {
  var days = [];
  var cursor = todayIsoStr;
  while (days.length < count) {
    cursor = addDaysIso(cursor, 1);
    if (weekdaysOnly && isWeekend(cursor)) continue;
    days.push(cursor);
  }
  return days;
}

// captureDayOptions: ตัวเลือกวันของฟอร์ม capture — วันนี้..+6 (Office ข้ามเสาร์-อาทิตย์ ตัวเลือกเลย
// น้อยกว่า) บวก 'someday' ปิดท้ายเสมอ label: 'วันนี้'/'พรุ่งนี้' สองอันแรกที่ตรง ที่เหลือ formatDayHeading
function captureDayOptions(todayIsoStr, weekdaysOnly) {
  var raw = [];
  for (var i = 0; i < 7; i++) raw.push(addDaysIso(todayIsoStr, i));
  var tomorrow = addDaysIso(todayIsoStr, 1);
  var options = raw
    .filter(function (d) { return !(weekdaysOnly && isWeekend(d)); })
    .map(function (d) {
      var label = (d === todayIsoStr) ? 'วันนี้' : ((d === tomorrow) ? 'พรุ่งนี้' : formatDayHeading(d));
      return { value: d, label: label };
    });
  options.push({ value: 'someday', label: 'Someday' });
  return options;
}

// UX4 (pure, testable): ตัวเลือกวันของตัวเลือกวัน 📅 (day picker) — วันนี้ + อีก 13 วันถัดไป (หน้าต่างปฏิทิน
// 14 วัน Office ข้ามเสาร์-อาทิตย์เหมือน captureDayOptions) บวก 'someday' ปิดท้ายเสมอ
// current = true ตรงตัวเลือกที่ value === currentDay (งานอยู่วันนั้นอยู่แล้ว ปุ่มจะกดไม่ได้) — ส่ง null ได้
// (โหมดเลือกหลายงาน ไม่มีวันปัจจุบันร่วมกัน)
function dayPickerOptions(todayIsoStr, weekdaysOnly, currentDay) {
  var tomorrow = addDaysIso(todayIsoStr, 1);
  var options = [];
  for (var i = 0; i < 14; i++) {
    var d = addDaysIso(todayIsoStr, i);
    if (weekdaysOnly && isWeekend(d)) continue;
    var label = (d === todayIsoStr) ? 'วันนี้' : ((d === tomorrow) ? 'พรุ่งนี้' : formatDayHeading(d));
    options.push({ value: d, label: label, current: d === currentDay });
  }
  options.push({ value: 'someday', label: 'Someday', current: currentDay === 'someday' });
  return options;
}

// overdueTasks: งานที่ยังไม่เสร็จของวันที่ผ่านมาแล้ว (day < board.today) ภายในหน้าต่างบอร์ดที่โหลดมา
function overdueTasks(board) {
  var out = [];
  (board.days || []).forEach(function (d) {
    if (d.date < board.today) {
      d.tasks.forEach(function (t) { if (!t.done) out.push(t); });
    }
  });
  return out;
}

// ---------- UX3: ชุดเครื่องมือกราฟ (pure เท่าที่ทำได้) — วาด SVG มือเปล่า ไม่พึ่ง library ใดๆ ----------
function escapeHtml(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

function polarToCartesian(cx, cy, r, angleDeg) {
  var rad = (angleDeg - 90) * Math.PI / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

// donutSegmentPath: path รูป "โดนัท" (washer) ระหว่างมุม startAngle..endAngle (องศา ตามเข็มนาฬิกาจาก
// 12 นาฬิกา) — ใช้ arc ใหญ่ (large-arc-flag) เมื่อช่วงมุมเกิน 180°
function donutSegmentPath(cx, cy, rOuter, rInner, startAngle, endAngle) {
  var largeArc = (endAngle - startAngle) > 180 ? 1 : 0;
  var startOuter = polarToCartesian(cx, cy, rOuter, endAngle);
  var endOuter = polarToCartesian(cx, cy, rOuter, startAngle);
  var startInner = polarToCartesian(cx, cy, rInner, startAngle);
  var endInner = polarToCartesian(cx, cy, rInner, endAngle);
  return [
    'M', startOuter.x, startOuter.y,
    'A', rOuter, rOuter, 0, largeArc, 0, endOuter.x, endOuter.y,
    'L', startInner.x, startInner.y,
    'A', rInner, rInner, 0, largeArc, 1, endInner.x, endInner.y,
    'Z'
  ].join(' ');
}

// donutChartSvg: segments [{label,value,color}] (value > 0) — 180x180, รัศมีนอก 80/ใน 52, เส้นคั่น 2px
// สี surface ระหว่างชิ้น กลางวงแสดงยอดรวม (22px/600) + caption (12px จาง) ชิ้นเดียวสัดส่วน 100% ยังต้อง
// วาดเป็นวงเต็ม (หัก epsilon กันจุดเริ่ม-จบชนกันพอดีจน arc ยุบหาย)
function donutChartSvg(segments, opts) {
  opts = opts || {};
  var size = 180, cx = 90, cy = 90, rOuter = 80, rInner = 52;
  var gapColor = opts.gapColor || 'var(--surface)';
  var caption = opts.caption || '';
  var total = (segments || []).reduce(function (s, x) { return s + x.value; }, 0);

  var paths = '';
  var angle = 0;
  (segments || []).forEach(function (seg) {
    var span = total > 0 ? (seg.value / total) * 360 : 0;
    var startAngle = angle;
    var endAngle = startAngle + span;
    var drawEnd = span >= 359.99 ? startAngle + 359.99 : endAngle;
    if (span > 0) {
      var d = donutSegmentPath(cx, cy, rOuter, rInner, startAngle, drawEnd);
      paths += '<path d="' + d + '" fill="' + seg.color + '" stroke="' + gapColor + '" stroke-width="2" ' +
        'stroke-linejoin="round" data-label="' + escapeHtml(seg.label) + '" data-value="' + seg.value + '"></path>';
    }
    angle = endAngle;
  });

  var centerText =
    '<text x="' + cx + '" y="' + (cy - 2) + '" text-anchor="middle" font-size="22" font-weight="600" fill="var(--text)">' + total + '</text>' +
    '<text x="' + cx + '" y="' + (cy + 16) + '" text-anchor="middle" font-size="12" fill="var(--text-soft)">' + escapeHtml(caption) + '</text>';

  return '<svg viewBox="0 0 ' + size + ' ' + size + '" width="100%" height="' + size + '" role="img">' + paths + centerText + '</svg>';
}

// roundedTopBarPath: แท่งขอบมนแค่บนสุด 4px ยึด baseline ไว้เสมอ (path เอง ไม่ใช้ rx ของ rect ทั้งใบ ซึ่ง
// จะมนทั้ง 4 มุม) สูง 0 (value=0) คืนสตริงว่าง ไม่วาดอะไร กัน path เพี้ยน
function roundedTopBarPath(x, yTop, width, baseline, radius) {
  var h = baseline - yTop;
  if (h <= 0 || width <= 0) return '';
  var r = Math.min(radius, width / 2, h);
  return [
    'M', x, baseline,
    'L', x, yTop + r,
    'Q', x, yTop, x + r, yTop,
    'L', x + width - r, yTop,
    'Q', x + width, yTop, x + width, yTop + r,
    'L', x + width, baseline,
    'Z'
  ].join(' ');
}

// truncateBarLabel: กันป้ายแกน X ทับกัน — ตัดความยาวคร่าวๆ ตามความกว้างแท่งที่คำนวณได้จริง (~7px/ตัวอักษร
// ที่ font-size 11px)
function truncateBarLabel(label, barWidth) {
  var maxChars = Math.max(1, Math.floor(barWidth / 7));
  var s = String(label == null ? '' : label);
  if (s.length <= maxChars) return s;
  return maxChars <= 1 ? s.slice(0, 1) : s.slice(0, maxChars - 1) + '…';
}

// barChartSvg: bars [{label,value,highlight}] ซีรีส์เดียว ไม่มี legend — viewBox กว้าง opts.width
// (default 320) สูงคงที่ 160 เสมอ เส้น grid แนวนอนจาง 3 เส้น+ป้ายตัวเลขซ้าย ค่า 0 ทุกแท่งต้องไม่มี NaN
// โผล่ในผลลัพธ์เลย (การ์ดสูง 0 ไม่วาด path แต่ยังมี hit-rect ให้ tooltip ปกติ)
function barChartSvg(bars, opts) {
  opts = opts || {};
  bars = bars || [];
  var width = opts.width || 320, height = 160;
  var padLeft = 30, padRight = 8, padTop = 20, padBottom = 22;
  var plotW = Math.max(0, width - padLeft - padRight);
  var plotH = Math.max(0, height - padTop - padBottom);
  var baseline = padTop + plotH;
  var n = bars.length;
  var rawMax = 0;
  bars.forEach(function (b) { if (b.value > rawMax) rawMax = b.value; });
  // ปัดค่าสูงสุดของแกนขึ้นเป็นเลขคู่ เส้นกลางจะได้เป็นจำนวนเต็มตรงตำแหน่งจริง (เดิมปัดเฉพาะป้าย
  // ทำให้เส้นที่เขียนว่า "2" จริงๆ อยู่ที่ 1.5 — แท่งค่า 2 เลยสูงเกินเส้น 2)
  var maxVal = rawMax > 0 ? Math.ceil(rawMax / 2) * 2 : 0;

  var gap = 4;
  var barW = n > 0 ? Math.max(2, (plotW - gap * (n - 1)) / n) : 0;

  var grid = '';
  var gridCount = 3;
  for (var i = 0; i < gridCount; i++) {
    var frac = gridCount > 1 ? i / (gridCount - 1) : 0;
    var y = padTop + plotH * frac;
    var val = maxVal > 0 ? maxVal * (1 - frac) : 0;
    grid += '<line x1="' + padLeft + '" y1="' + y + '" x2="' + (padLeft + plotW) + '" y2="' + y + '" stroke="var(--border)" stroke-width="1"></line>';
    grid += '<text x="' + (padLeft - 6) + '" y="' + (y + 3) + '" font-size="11" fill="var(--text-soft)" text-anchor="end">' + val + '</text>';
  }

  var barsSvg = '', valueLabels = '', xLabels = '', hitRects = '';
  bars.forEach(function (b, i) {
    var x = padLeft + i * (barW + gap);
    var h = maxVal > 0 ? (b.value / maxVal) * plotH : 0;
    var yTop = baseline - h;
    var opacity = b.highlight ? 1 : 0.55;
    var d = roundedTopBarPath(x, yTop, barW, baseline, 4);
    if (d) {
      barsSvg += '<path d="' + d + '" fill="var(--accent)" fill-opacity="' + opacity + '"></path>';
    }
    if (b.value > 0 && n <= 8) {
      valueLabels += '<text x="' + (x + barW / 2) + '" y="' + (yTop - 4) + '" font-size="11" fill="var(--text-soft)" text-anchor="middle">' + b.value + '</text>';
    }
    xLabels += '<text x="' + (x + barW / 2) + '" y="' + (height - 6) + '" font-size="11" fill="var(--text-soft)" text-anchor="middle">' +
      escapeHtml(truncateBarLabel(b.label, barW)) + '</text>';
    hitRects += '<rect x="' + x + '" y="' + padTop + '" width="' + barW + '" height="' + plotH + '" fill="transparent" ' +
      'data-label="' + escapeHtml(b.label) + '" data-value="' + b.value + '"></rect>';
  });

  return '<svg viewBox="0 0 ' + width + ' ' + height + '" width="100%" height="' + height + '" role="img">' +
    grid + barsSvg + valueLabels + xLabels + hitRects + '</svg>';
}

// legendHtml: จุดสี · label · จำนวน · % — เป็น "ตาราง" สำรองสำหรับ accessibility ด้วย ตัวหนังสือใช้สี
// ข้อความปกติเสมอ ไม่เอาสีของ series เองมาแต่งตัวหนังสือ
function legendHtml(segments, total) {
  return (segments || []).map(function (s) {
    var pct = total > 0 ? Math.round(s.value / total * 100) : 0;
    return '<div class="chart-legend-row">' +
      '<span class="chart-legend-dot" style="background:' + s.color + '"></span>' +
      '<span class="chart-legend-label">' + escapeHtml(s.label) + '</span>' +
      '<span class="chart-legend-value">' + s.value + ' · ' + pct + '%</span>' +
      '</div>';
  }).join('');
}

// attachChartTooltip: tooltip เดียวใช้ร่วมกันทั้ง modal ต่อ [data-label] mark ที่เจอ (path โดนัท / hit-rect
// ของแท่ง) hover จริงบนเมาส์ (pointermove) และแตะบนจอสัมผัส (click ครอบคลุมทั้ง touch/mouse อยู่แล้ว) —
// total ของ % เอาจาก data-total ของ .chart-block ที่ครอบ mark นั้นอยู่ (ผลรวมทั้งกราฟนั้นๆ) tooltip อยู่
// ใน panel เอง (position:absolute) ไม่ใช้ position:fixed นอก modal ตามข้อกำหนด
function ensureChartTooltip(panel) {
  var tip = panel.querySelector('.chart-tooltip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'chart-tooltip';
    tip.hidden = true;
    panel.appendChild(tip);
  }
  return tip;
}

function attachChartTooltip(panel) {
  var tip = ensureChartTooltip(panel);

  function findMark(target) {
    return target && target.closest ? target.closest('[data-label]') : null;
  }
  function showTip(mark, clientX, clientY) {
    var label = mark.getAttribute('data-label');
    var value = Number(mark.getAttribute('data-value')) || 0;
    var block = mark.closest('.chart-block');
    var total = block ? Number(block.getAttribute('data-total')) || 0 : 0;
    var pct = total > 0 ? Math.round(value / total * 100) : 0;
    tip.textContent = label + ': ' + value + ' (' + pct + '%)';
    tip.hidden = false;
    var rect = panel.getBoundingClientRect();
    tip.style.left = Math.max(4, clientX - rect.left + 12) + 'px';
    tip.style.top = Math.max(4, clientY - rect.top - 12) + 'px';
  }
  function hideTip() { tip.hidden = true; }

  panel.addEventListener('pointermove', function (e) {
    var mark = findMark(e.target);
    if (mark) showTip(mark, e.clientX, e.clientY); else hideTip();
  });
  panel.addEventListener('pointerleave', function () { hideTip(); });
  // จอสัมผัส: แตะบน mark โชว์ (pointerdown บนมือถือมักไม่ตามด้วย pointermove จริงจนกว่าจะขยับนิ้ว) แตะที่
  // อื่นในกราฟซ่อน — click ครอบคลุมทั้งคลิกเมาส์และแตะจริงบนจอสัมผัสอยู่แล้ว
  panel.addEventListener('click', function (e) {
    var mark = findMark(e.target);
    if (mark) showTip(mark, e.clientX, e.clientY); else hideTip();
  });
}

// ---------- API ----------
// L2P4: apiGet/apiPost ไม่ยิง fetch เองตรงๆ อีกต่อไป — ห่อ sbApiGet/sbApiPost (docs/next/supabase-api.js)
// แทน คงชื่อฟังก์ชันเดิมไว้ตรงๆ เพื่อไม่ต้องแก้จุดเรียกใช้ที่เหลือทั้งไฟล์เลย ตัด HTML-interstitial retry
// (safeParseJson) ออกเพราะเป็นพฤติกรรมเฉพาะของ Apps Script Web App เท่านั้น ไม่เกี่ยวกับ Supabase
// แต่ยังคง "retry รอบเดียวตอนเน็ตหลุดสำหรับ read" ไว้เหมือนเดิม (adapter throw เมื่อเจอ network error จริง)
function apiGet(params, retriesLeft) {
  if (retriesLeft === undefined) retriesLeft = 2;
  return sbApiGet(params).catch(function (err) {
    if (retriesLeft > 0) {
      return new Promise(function (resolve) { setTimeout(resolve, 500); })
        .then(function () { return apiGet(params, retriesLeft - 1); });
    }
    throw err;
  });
}

// L2P4: apiPost ไม่ retry เอง (กันเขียนซ้ำซ้อน) เหมือนพฤติกรรมเดิม — ห่อ sbApiPost ตรงๆ
function apiPost(action, payload) {
  return sbApiPost(action, payload);
}
// ---------- write queue: optimistic + debounce + merge + retry with backoff + persistence ----------
// หลักการ: UI อัปเดตทันทีเสมอ (optimistic) โดยไม่รอ network เลย ส่วนการยิงจริงไป Apps Script จะถูก
// "รวบ" ต่อ key (เช่น task:<id>) รอเงียบ 600ms ก่อนค่อยส่ง ถ้ามีการแก้ field เดิมซ้ำในช่วงรอ จะ merge
// เป็น POST เดียว ไม่ยิงซ้ำทุกครั้งที่กด — ลด request จริงลงเยอะโดยผู้ใช้ไม่รู้สึกหน่วงเลยเพราะจอ
// เปลี่ยนทันทีอยู่แล้ว ณ ตอนกด
var QUEUE_STORAGE_KEY = STORAGE_PREFIX + 'write_queue'; // L2P4: prefix ts2_ กันชนกับ ts_ ของแอปเดิมที่ origin เดียวกัน
var QUEUE_DEBOUNCE_MS = 600;
var QUEUE_RETRY_BASE_MS = 2000;
var QUEUE_RETRY_MAX_MS = 15000;
var QUEUE_ERROR_RETRY_LIMIT = 3; // backend ตอบ {ok:false} (เช่น LockService timeout) retry ได้กี่ครั้งก่อนยอมแพ้

var queueStore = {};  // key -> { opId, data } ที่ยังไม่ได้ส่ง (คงอยู่ข้าม reload ผ่าน localStorage)
var queueMeta = {};   // key -> { timer, busy, attempts } — สถานะรันไทม์ล้วนๆ ไม่ persist
var inFlightData = {}; // key -> data ที่กำลังส่งอยู่ตอนนี้ (ใช้ตรวจตอน poll ว่าอย่าทับด้วยของ server เก่า)

function generateOpId(key) {
  return key + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

function loadQueueFromStorage() {
  try {
    var raw = localStorage.getItem(QUEUE_STORAGE_KEY);
    queueStore = raw ? (JSON.parse(raw) || {}) : {};
  } catch (e) { queueStore = {}; }
}

function persistQueueToStorage() {
  try { localStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queueStore)); } catch (e) {}
}

function queueMetaFor(key) {
  return queueMeta[key] || (queueMeta[key] = { timer: null, busy: false, attempts: 0 });
}

// key: 'task:<id>' สำหรับแก้ field ของ task เดิม (merge กันได้), 'reorder:<id>' สำหรับจัดลำดับ,
// 'op:<unique>' สำหรับ action แบบครั้งเดียวไม่ merge (addTask/deleteTask/addSubtask/...)
//
// entry ที่ค้างอยู่ (ยังไม่ได้ "confirm" ว่า backend ทำสำเร็จ) จะอยู่ใน queueStore ต่อไปตลอด — ไม่ใช่
// แค่ตอนรอ debounce แต่รวมถึงตอนกำลังส่ง (in-flight) ด้วย เพื่อให้ persist ลง localStorage ครบ ถ้าปิด
// หน้าไปพอดีตอนกำลังส่งอยู่ เปิดใหม่แล้ว flushAll() จะ resume ส่งต่อได้ (ใช้ opId เดิมเป๊ะถ้าไม่มีอะไร
// เปลี่ยนระหว่างนั้น เลยชนกับ idempotency cache ฝั่ง backend ได้ถูกต้องถ้ารอบก่อนจริงๆ สำเร็จไปแล้ว
// แค่ response หลุดหาย) ตัวที่บอกว่า "กำลังส่งอยู่ตอนนี้ในแท็บนี้" คือ queueMeta[key].busy ซึ่งเป็น
// runtime-only ไม่ persist — พอ reload บอกว่า busy=false เสมอ ทำให้ resume ส่งใหม่ได้จริง
function queue(key, fields) {
  var entry = queueStore[key];
  if (!entry) {
    entry = { opId: generateOpId(key), data: {} };
    queueStore[key] = entry;
  } else {
    entry.opId = generateOpId(key); // เนื้อหาเปลี่ยนจากที่เคยส่ง (ถ้าเคยส่ง) แล้ว ใช้ opId ใหม่เสมอ
  }
  Object.assign(entry.data, fields);
  persistQueueToStorage();
  updateQueueStatus();
  scheduleFlush(key);
}

function scheduleFlush(key) {
  var meta = queueMetaFor(key);
  if (meta.busy) return; // มีคำขอค้างอยู่แล้ว จะ flush ต่อเองตอนมันจบถ้ายังมี pending (ดูใน flush())
  clearTimeout(meta.timer);
  meta.timer = setTimeout(function () { flush(key); }, QUEUE_DEBOUNCE_MS);
}

// ตั้ง retry แบบถอยหลังเอ็กซ์โพเนนเชียล 2s,4s,8s,... สูงสุด 15s — ใช้ร่วมกันทั้งตอนเน็ตหลุด
// และตอน backend ตอบ {ok:false} ชั่วคราว (ดู flush()) ถ้ามี queue() ใหม่เข้ามาระหว่างนี้ ก็ merge
// เข้า entry เดิมไปแล้วโดยอัตโนมัติ
function scheduleRetry(key, meta) {
  meta.attempts++;
  var delay = Math.min(QUEUE_RETRY_BASE_MS * Math.pow(2, meta.attempts - 1), QUEUE_RETRY_MAX_MS);
  meta.timer = setTimeout(function () { flush(key); }, delay);
  updateQueueStatus();
}

function flush(key) {
  var meta = queueMetaFor(key);
  clearTimeout(meta.timer);
  meta.timer = null;
  if (meta.busy) return;
  var entry = queueStore[key];
  if (!entry) return;

  meta.busy = true;
  var dispatchedOpId = entry.opId; // ไว้เช็คตอนจบว่ามี intent ใหม่มาทับระหว่างที่ส่งอยู่หรือเปล่า
  inFlightData[key] = entry.data;
  updateQueueStatus();

  sendQueuedEntry(key, entry)
    .then(function (res) {
      delete inFlightData[key];
      meta.busy = false;

      // backend ตอบกลับมาจริง (เชื่อมต่อไม่ได้พัง) แต่ทำไม่สำเร็จ — ส่วนใหญ่เป็น LockService รอเกิน
      // 10 วิแล้ว throw ชั่วคราว ไม่ใช่ข้อผิดพลาดถาวร ให้โอกาส retry แบบเดียวกับเน็ตหลุดก่อนจำนวนหนึ่ง
      // กัน "กดแล้วเฟล ต้องกดเอง" ที่เจอ — เกินจำนวนนี้ค่อยยอมแพ้จริงๆ ผ่าน applyQueueResult ด้านล่าง
      if (!res.ok && meta.attempts < QUEUE_ERROR_RETRY_LIMIT) {
        scheduleRetry(key, meta);
        return;
      }

      meta.attempts = 0;
      // ลบออกจากคิว persisted เฉพาะตอนไม่มีใครมาแก้ทับระหว่างที่ส่งอยู่ (opId ยังตรงกับตอนเริ่มส่ง)
      // ถ้ามี intent ใหม่เข้ามาระหว่างนั้น entry ปัจจุบันจะมี opId ใหม่แล้ว ต้องเก็บไว้ส่งต่อ ไม่ลบทิ้ง
      if (queueStore[key] && queueStore[key].opId === dispatchedOpId) {
        delete queueStore[key];
      }
      persistQueueToStorage();
      applyQueueResult(key, entry, res);
      if (queueStore[key]) flush(key); // มี intent ใหม่ค้างอยู่ ส่งต่อทันที ไม่ต้องรอ debounce ใหม่
      else updateQueueStatus();
    })
    .catch(function () {
      // ส่งไม่สำเร็จ (เชื่อมต่อพังจริง) — entry ยังอยู่ใน queueStore เหมือนเดิม (ไม่เคยลบออกตั้งแต่แรก)
      // retry ไม่จำกัดจำนวนครั้ง (ต่างจากกรณี backend ตอบ {ok:false} ด้านบน) เพราะเน็ตกลับมาเมื่อไหร่ก็ได้
      delete inFlightData[key];
      meta.busy = false;
      scheduleRetry(key, meta);
    });
}

function flushAll() {
  Object.keys(queueStore).forEach(function (key) { flush(key); });
}

function sendQueuedEntry(key, entry) {
  if (key.indexOf('task:') === 0) {
    return apiPost('updateTask', { id: key.slice(5), fields: entry.data, opId: entry.opId });
  }
  if (key.indexOf('reorder:') === 0) {
    return apiPost('setTaskOrder', { id: key.slice(8), position: entry.data.position, opId: entry.opId });
  }
  // op:<unique> — entry.data = { action, params }
  return apiPost(entry.data.action, Object.assign({ opId: entry.opId }, entry.data.params));
}

// UX4 (pure, testable): ควรเอาผลลัพธ์จาก server มาทับ state.board หรือไม่
// task:/reorder: ที่ยังมี entry ค้างอยู่ใน queueStore หลังส่งสำเร็จ = มี intent ใหม่กว่าของ key เดียวกัน
// รออยู่ (เช่น กด → รัวๆ) ผลที่ server เพิ่งตอบเป็นของ "intent เก่า" ถ้าเอามาทับ จอจะเด้งถอยกลับวันเก่า
// แล้วค่อยเด้งไปข้างหน้าอีกทีตอน intent ใหม่ส่งเสร็จ (อาการ bounce) — ข้ามไปเลย รอผลของ intent ล่าสุดแทน
// (flush() จะเรียก flush(key) ต่อทันทีเมื่อ queueStore[key] ยังอยู่ และผลสุดท้ายจะถูก apply ตอนนั้น)
// op: คือ action ครั้งเดียวไม่ merge (addTask ฯลฯ) ต้อง apply เสมอ (เช่นสลับ temp id เป็นของจริง)
function shouldApplyQueueResult(key, store) {
  if (key.indexOf('task:') === 0 || key.indexOf('reorder:') === 0) return !(store && store[key]);
  return true;
}

// เอาผลลัพธ์ที่ backend ยืนยันมาสะท้อนกลับ state.board ให้ตรงของจริง (แทนที่ค่า optimistic ชั่วคราว
// เช่น temp id ของงานที่เพิ่งเพิ่ม ด้วยของจริงจาก server)
function applyQueueResult(key, entry, res) {
  if (!res.ok) {
    showToast('ผิดพลาด: ' + (res.error || 'ไม่ทราบสาเหตุ'));
    // backend ปฏิเสธจริง (ไม่ใช่แค่เน็ตพัง) โหลดใหม่ให้เห็นสถานะจริงเสมอ — ST1: action ของ Stash โหลด Stash ใหม่แทนบอร์ด
    if (stashIsActionEntry(entry)) loadStash(); else loadBoard();
    return;
  }
  if (!shouldApplyQueueResult(key, queueStore)) return; // UX4: ผลเก่า มี intent ใหม่กว่ารออยู่ ไม่ทับจอ
  if (key.indexOf('task:') === 0) {
    applyTask(res.result);
  } else if (key.indexOf('reorder:') === 0) {
    applyReorder(res.result);
  } else {
    var action = entry.data.action, params = entry.data.params;
    if (action === 'addTask') {
      removeTaskLocal(params.tempId);
      insertTaskLocal(res.result);
    } else if (action === 'addSubtask' || action === 'toggleSubtaskDone') {
      applyTask(res.result.task);
    } else if (action === 'addProject') {
      if (state.board) state.board.projects = res.result;
    } else if (action === 'addDream') {
      if (state.dreamsData) {
        var di = state.dreamsData.findIndex(function (d) { return d.id === params.tempId; });
        if (di !== -1) state.dreamsData[di] = res.result;
      }
      if (document.getElementById('dreams-panel')) renderDreamsPanel();
    } else if (action === 'toggleDreamDone') {
      if (state.dreamsData) {
        var dj = state.dreamsData.findIndex(function (d) { return d.id === res.result.id; });
        if (dj !== -1) state.dreamsData[dj] = res.result;
      }
      if (document.getElementById('dreams-panel')) renderDreamsPanel();
    } else if (stashIsActionEntry(entry)) {
      applyStashQueueResult(action, params, res.result); // ST1
    }
    // deleteTask: ลบออกจากจอไปแล้วตอน optimistic ไม่ต้องทำอะไรเพิ่ม
  }
  refreshUI();
}

// แก้ field ของ task เดียว — อัปเดตจอทันที (optimistic) แล้วค่อยเข้าคิวส่งจริงแบบ debounce+merge
function updateTaskField(task, fields) {
  var localPatch = fields;
  // ย้ายวัน (day เปลี่ยน) ฝั่ง backend ต่อท้ายลำดับของวันใหม่เสมอ (setDay_/updateTask_ ใน Tasks.gs)
  // ตั้ง order ชั่วคราวให้ไปท้ายสุดตอน optimistic ด้วย กัน insertTaskLocal เอา order เดิมจากวันก่อน
  // (ซึ่งอาจตรงกับตำแหน่งกลางๆ ของวันใหม่) มาจัดตำแหน่งผิดจนกว่า server จะยืนยันค่าจริงกลับมา
  if (fields.day && fields.day !== task.day) localPatch = Object.assign({ order: 999999 }, fields);
  upsertTaskLocal(Object.assign({}, task, localPatch));
  refreshUI();
  queue('task:' + task.id, fields); // ส่ง fields เดิมไป backend เท่านั้น ไม่ส่ง order ปลอมที่เติมไว้แค่ฝั่งจอ
}

// จัดลำดับใน state.board ทันที (optimistic) ก่อนเข้าคิวส่งจริง — ลอกวิธีคำนวณตำแหน่งแบบเดียวกับ backend
function reorderTaskLocal(taskId, day, position) {
  if (!state.board) return;
  var dayObj = state.board.days.find(function (d) { return d.date === day; });
  if (!dayObj) return;
  var idx = dayObj.tasks.findIndex(function (t) { return t.id === taskId; });
  if (idx === -1) return;
  var moved = dayObj.tasks.splice(idx, 1)[0];
  var insertAt = Math.max(0, Math.min(Math.round(position) - 1, dayObj.tasks.length));
  dayObj.tasks.splice(insertAt, 0, moved);
}

function queueOp(key, action, params) {
  queue(key, { action: action, params: params });
}

function newOpKey(prefix) {
  return 'op:' + prefix + '_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8);
}

// ---------- แถบสถานะคิว "saving n…" / "all saved ✓" ----------
var queueStatusHideTimer = null;
function pendingQueueCount() {
  // entry ที่ยังอยู่ใน queueStore นับรวมทั้งที่รอ debounce และที่กำลังส่งอยู่ (busy) แล้วอยู่แล้ว
  // เพราะตอนนี้ flush() ไม่ลบ entry ออกจนกว่าจะ confirm สำเร็จจริง
  return Object.keys(queueStore).length;
}

function updateQueueStatus() {
  var el = document.getElementById('queue-status');
  var n = pendingQueueCount();
  clearTimeout(queueStatusHideTimer);
  if (n > 0) {
    el.textContent = 'saving ' + n + '…';
    el.hidden = false;
    el.classList.remove('saved');
  } else {
    el.textContent = 'all saved ✓';
    el.classList.add('saved');
    el.hidden = false;
    queueStatusHideTimer = setTimeout(function () { el.hidden = true; }, 1500);
  }
}

window.addEventListener('online', flushAll);

// ---------- UX2: state ของแผงวางแผน (expandedPlannerDays) — persist ผ่าน localStorage ----------
// ครั้งแรกที่ไม่เคยมีค่าเก็บไว้เลย (ผู้ใช้ใหม่/localStorage ว่าง) ให้ "พรุ่งนี้" กางไว้ก่อนตามที่แผนระบุ
// ("default only tomorrow is expanded") ผูกกับ workspace ปัจจุบันตอนบูตครั้งนั้น — ครั้งถัดๆ ไปใช้ค่า
// ที่ผู้ใช้กด toggle ค้างไว้เป๊ะ ไม่ auto-reset อีก
var PLANNER_OPEN_KEY = STORAGE_PREFIX + 'planner_open';
function loadPlannerOpenSet(initialWorkspace) {
  var raw = null;
  try { raw = localStorage.getItem(PLANNER_OPEN_KEY); } catch (e) {}
  if (raw === null) {
    var tomorrow = addDaysIso(todayIso(), 1);
    return new Set([initialWorkspace + '|' + tomorrow]);
  }
  try {
    return new Set(JSON.parse(raw) || []);
  } catch (e) {
    return new Set();
  }
}
function persistPlannerOpenSet(set) {
  try { localStorage.setItem(PLANNER_OPEN_KEY, JSON.stringify(Array.from(set))); } catch (e) {}
}

// ---------- state ----------
var state = {
  workspace: localStorage.getItem(STORAGE_PREFIX + 'workspace') || 'Personal', // L2P4: ts2_ prefix
  weekStart: mondayOf(todayIso()), // UX2: เสมอเป็นจันทร์ของสัปดาห์นี้ — ไม่มีการเลื่อนสัปดาห์อีกแล้ว
  board: null,
  projectFilter: null,
  expandedTasks: new Set(), // เก็บ id ของ task ที่กางดู subtask อยู่ (UI state ล้วนๆ ไม่ผูกกับ network)
  // UX1: เก็บว่า "workspace|date" ไหนกางดู done tasks อยู่ — ไม่ persist, default พับเก็บเสมอตอนโหลดใหม่
  expandedDoneDays: new Set(),
  // UX2: เก็บว่า "workspace|date" ไหนกางแผง planner อยู่ — persist ข้าม reload (ดู loadPlannerOpenSet ด้านบน)
  expandedPlannerDays: loadPlannerOpenSet(localStorage.getItem(STORAGE_PREFIX + 'workspace') || 'Personal'),
  somedayOpen: false, // UX2: เปิด/ปิดคอลัมน์ (desktop) หรือ bottom sheet (mobile) ของ Someday
  overdueExpanded: false, // UX2: กาง/พับส่วน "ค้างจากวันก่อน" ใน Today pane — ไม่ persist, พับไว้ก่อนเสมอ
  historyLoading: false,
  historyData: null, // {total, stats:[{name,count,pct}], weekly:[{weekStart,count}]} — โหลดตอนกดเปิด modal ประวัติครั้งแรกของแต่ละ workspace
  historyLoadedAt: null, // UX3: timestamp (ms) ของครั้งล่าสุดที่โหลดสำเร็จ — เปิด modal ซ้ำเกิน 5 นาทีให้โหลดใหม่ กันเลขรายสัปดาห์ค้าง
  selectMode: false, // UX4: โหมดเลือกหลายงาน (ติ๊กการ์ดแล้วย้ายวัน/ทำเสร็จพร้อมกัน)
  selectedIds: new Set(), // UX4: id ของงานที่ติ๊กเลือกไว้ในโหมดเลือกหลายงาน
  dreamsData: null, // ลิสต์ TRUE DREAM — แยกอิสระจาก workspace/task ทั้งหมด โหลดครั้งแรกตอนกดเปิดปุ่ม
  dreamsLoading: false,
  // ST1: Stash (โหลดตอนเปิดแผง) — state.stash = แถวดิบจาก getStash (snake_case) ทั้งที่ใช้งานอยู่และในถังขยะ
  stash: [],
  stashLoaded: false,
  stashLoading: false,
  stashFilter: 'all', // 'all' | 'pinned' | 'link' | 'tag:<ชื่อ>' | 'trash'
  stashSearch: '',
  stashExpanded: new Set(), // id ของการ์ดที่กด "ดูเพิ่ม" ไว้
  // ST2: โหมดเลือกหลายรายการของ Stash (แยกจาก state.selectMode ของงาน)
  stashSelectMode: false,
  stashSelectedIds: new Set()
};

// คืนเฉพาะงานที่ตรงกับ project filter ที่เลือกอยู่ (คืนทั้งหมดถ้าไม่ได้เลือก filter)
function filterTasks(tasks) {
  if (!state.projectFilter) return tasks;
  return tasks.filter(function (t) { return t.project === state.projectFilter; });
}

// ---------- แก้ state.board ในเครื่องโดยตรงจากผลลัพธ์ POST เพื่อไม่ต้อง loadBoard() ซ้ำ (เร็วขึ้นเท่าตัว) ----------
function byCreatedAt(a, b) { return a.createdAt < b.createdAt ? -1 : (a.createdAt > b.createdAt ? 1 : 0); }
// ต้องตรงกับ byOrder ฝั่ง backend (Tasks.gs) เป๊ะ — งานในแต่ละวันเรียงตาม order (ตำแหน่งลากจัด) ไม่ใช่เวลาสร้าง
// ใช้ createdAt เป็น tie-breaker เฉยๆ ตอน order เท่ากัน (เผื่องานใหม่ที่ยังไม่ได้ order จริงจาก server)
function byOrder(a, b) { return (a.order || 0) - (b.order || 0) || byCreatedAt(a, b); }

function removeTaskLocal(id) {
  if (!state.board) return;
  state.board.days.forEach(function (d) {
    var idx = d.tasks.findIndex(function (t) { return t.id === id; });
    if (idx !== -1) d.tasks.splice(idx, 1);
  });
  var idx2 = state.board.someday.findIndex(function (t) { return t.id === id; });
  if (idx2 !== -1) state.board.someday.splice(idx2, 1);
}

function insertTaskLocal(task) {
  // เช็ค workspace ด้วยเสมอ — คิวเขียนทำงานเบื้องหลังต่อได้แม้ผู้ใช้จะสลับ workspace ไปแล้วก่อน
  // ที่ addTask/setDay ค้างอยู่จะยืนยันกลับมา ถ้าไม่เช็คจะเผลอแทรก task ผิด workspace เข้าบอร์ดที่
  // กำลังเปิดดูอยู่ได้ (บอร์ดจะดึงกลับมาถูกต้องเองตอน poll/loadBoard ของ workspace นั้นครั้งถัดไป)
  if (!state.board || task.workspace !== state.board.workspace) return;
  if (task.day === 'someday') {
    state.board.someday.push(task);
    state.board.someday.sort(byCreatedAt);
  } else {
    var day = state.board.days.find(function (d) { return d.date === task.day; });
    if (day) {
      day.tasks.push(task);
      day.tasks.sort(byOrder);
    }
    // ถ้า task.day ไม่ได้อยู่ในหน้าต่างบอร์ดที่กำลังโหลดอยู่ตอนนี้ ก็แค่ไม่โผล่ในมุมมองปัจจุบัน ถูกต้องแล้ว
  }
}

// ลบตำแหน่งเดิมแล้วแทรกใหม่ตาม day ล่าสุดของ task — ใช้ได้ทั้งกรณีแก้ field เฉยๆ (day เดิม) และย้ายวัน (day เปลี่ยน)
function upsertTaskLocal(task) {
  removeTaskLocal(task.id);
  insertTaskLocal(task);
}

// ---------- theme ----------
function applyMonthTheme() {
  var humanMonth = new Date().getMonth() + 1;
  document.documentElement.dataset.monthParity = (humanMonth % 2 === 0) ? 'even' : 'odd';
}

// ---------- แถบสถานะ/loading (นับซ้อนกันได้ด้วยตัวนับ กันกรณี action ซ้อน action) ----------
var loadingCount = 0;
function setLoading(active, label) {
  var bar = document.getElementById('loading-bar');
  var status = document.getElementById('status-line');
  if (active) {
    loadingCount++;
    bar.classList.add('active');
    status.textContent = label || 'กำลังโหลด...';
    status.hidden = false;
  } else {
    loadingCount = Math.max(0, loadingCount - 1);
    if (loadingCount === 0) {
      bar.classList.remove('active');
      status.hidden = true;
    }
  }
}

// วาดหน้าจอใหม่ทั้งหมดจาก state.board ปัจจุบัน — เรียกได้ทั้งหลัง loadBoard() ยิง network จริง
// และหลังแก้ state.board ในเครื่องตรงๆ แบบ optimistic (ก่อนคิวจะยิงจริงไป backend ด้วยซ้ำ)
function refreshUI() {
  renderTabs();
  renderProjectFilter();
  renderCaptureProjectOptions();
  updateSomedayBtn();
  updateStatsButtons();
  renderLayout();
  updateSelectBar(); // UX4: แถบ action ด้านล่างของโหมดเลือกหลายงาน (ไม่มีอะไรทำถ้าไม่ได้อยู่ในโหมดนั้น)
  // ถ้า modal งานค้าง/งานเสร็จเปิดค้างอยู่ ให้วาดเนื้อหาใหม่ตามข้อมูลล่าสุดด้วย
  if (document.getElementById('workload-modal')) openWorkloadModal();
  if (document.getElementById('history-modal')) openHistoryModal();
}

// UX3: อัปเดตตัวเลขบนปุ่ม "📊 งานค้าง N" ทุกครั้งที่ render — N ต้องตรงกับยอดรวมที่ใน popup งานค้างเป๊ะ
// (ผลรวมของ computeWorkloadStats ทั้งก้อน ไม่ใช่แค่ 4 stat tile ที่เห็น เพราะ tile คุมแค่บางช่วงวัน)
function totalOpenTaskCount() {
  if (!state.board) return 0;
  return computeWorkloadStats().reduce(function (sum, s) { return sum + s.count; }, 0);
}

function updateStatsButtons() {
  var btn = document.getElementById('stats-open-btn');
  if (btn) btn.textContent = '📊 งานค้าง ' + totalOpenTaskCount();
}

// ---------- toast ----------
var toastTimer = null;
function showToast(msg) {
  var el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
}

// ---------- rendering ----------
function renderTabs() {
  document.querySelectorAll('#workspace-tabs .tab-btn').forEach(function (btn) {
    // ST1: ขณะเปิดแผง Stash แท็บ Personal/Office เป็น inactive หมด (แท็บ Stash เป็นตัว active แทน)
    btn.classList.toggle('active', !stashPanelOpen() && btn.dataset.workspace === state.workspace);
  });
  var st = document.getElementById('stash-btn');
  if (st) st.classList.toggle('active', stashPanelOpen());
}

function updateSomedayBtn() {
  var countEl = document.getElementById('someday-count');
  if (countEl) countEl.textContent = state.board ? state.board.someday.length : 0;
  var btn = document.getElementById('someday-btn');
  if (btn) btn.classList.toggle('active', state.somedayOpen);
}

function applyTask(task) { upsertTaskLocal(task); }

// แตะชื่องานเพื่อแก้ไขแบบ inline — Enter บันทึก, Escape ยกเลิก, คลิกที่อื่น (blur) ถือว่าบันทึกเหมือน Enter
function startTitleEdit(titleEl, task) {
  var input = document.createElement('input');
  input.className = 'task-title-input';
  input.value = task.title;
  titleEl.replaceWith(input);
  input.focus();
  input.select();

  var cancelled = false;
  function commit() {
    if (cancelled) return;
    var newTitle = input.value.trim();
    if (!newTitle || newTitle === task.title) {
      refreshUI(); // ไม่มีอะไรเปลี่ยนหรือลบจนว่าง กลับไป render ปกติเฉยๆ
      return;
    }
    updateTaskField(task, { title: newTitle });
  }

  input.addEventListener('blur', commit);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') { e.preventDefault(); input.blur(); }
    if (e.key === 'Escape') { cancelled = true; refreshUI(); }
  });
}

function subtaskProgressLabel(subtasks) {
  var total = subtasks.length;
  if (total === 0) return 'งานย่อย';
  var done = subtasks.filter(function (s) { return s.done; }).length;
  return done + '/' + total + ' งานย่อย';
}

function subtaskBoxEl(task) {
  var box = document.createElement('div');
  box.className = 'subtask-box';

  (task.subtasks || []).forEach(function (s) {
    var row = document.createElement('div');
    row.className = 'subtask-row' + (s.done ? ' done' : '');

    var sCheck = document.createElement('button');
    sCheck.className = 'subtask-check';
    sCheck.textContent = s.done ? '✓' : '';
    sCheck.addEventListener('click', function () {
      var updatedSubtasks = (task.subtasks || []).map(function (x) {
        return x.id === s.id ? Object.assign({}, x, { done: !x.done }) : x;
      });
      upsertTaskLocal(Object.assign({}, task, { subtasks: updatedSubtasks }));
      refreshUI();
      // L2P4: ส่ง done ที่คำนวณแล้วตรงๆ (set ไม่ใช่ toggle) กันทำสองครั้งพลาดกลับค่าเดิม
      queueOp(newOpKey('togglesub'), 'toggleSubtaskDone', { id: s.id, done: !s.done });
    });

    var sTitle = document.createElement('span');
    sTitle.className = 'subtask-title';
    sTitle.textContent = s.title;

    row.appendChild(sCheck);
    row.appendChild(sTitle);
    box.appendChild(row);
  });

  var form = document.createElement('form');
  form.className = 'subtask-form';
  var input = document.createElement('input');
  input.placeholder = 'เพิ่มงานย่อย…';
  form.appendChild(input);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var subTitle = input.value.trim();
    if (!subTitle) return;
    input.value = '';
    var tempSubId = crypto.randomUUID(); // L2P4: UUID จริงแทน tmp_st_ — ใช้เป็น id จริงได้เลย ไม่ต้องสลับทีหลัง
    var updatedTask = Object.assign({}, task, {
      subtasks: (task.subtasks || []).concat([{
        id: tempSubId, taskId: task.id, title: subTitle, done: false, createdAt: new Date().toISOString()
      }])
    });
    upsertTaskLocal(updatedTask);
    refreshUI();
    // L2P4: ส่ง id (=tempSubId) ไปด้วย ให้ adapter upsert แบบ idempotent ได้ (เดิมไม่เคยส่ง id ของ subtask)
    queueOp(newOpKey('addsub'), 'addSubtask', { taskId: task.id, title: subTitle, id: tempSubId });
  });
  box.appendChild(form);

  return box;
}

// ---------- ลากการ์ดงานย้ายวัน (ทุก pane / ทุกขนาดจอ ตั้งแต่ UX2) ----------
// ใช้ Pointer Events (ตัวเดียวรองรับทั้งเมาส์/นิ้ว) แทน HTML5 drag-and-drop เพราะ drag-and-drop
// มาตรฐานใช้บนมือถือไม่ได้จริง — ต้อง "กดค้าง" ก่อนสักครู่ถึงเริ่มลาก กันการแตะ/เลื่อนหน้าจอปกติ
// กลายเป็นลากโดยไม่ตั้งใจ ปุ่มต่างๆ ในการ์ด (เช็ค, ลูกศร, ลบ ฯลฯ) ยังกดได้ปกติเพราะเช็ค e.target ก่อนเริ่มจับเวลา
var drag = null; // มีการลากได้ทีละ 1 การ์ดเท่านั้นทั้งแอป
var DRAG_HOLD_MS = 350;
// นิ้วคนสั่นตามธรรมชาติเกิน 8px อยู่แล้วตอนกดค้างนิ่งๆ บนจอสัมผัส — ตั้งหลวมพอไม่ให้ยกเลิกการลากไปเอง
// ก่อนจะเริ่ม (ตั้งไว้แน่นแบบเมาส์ไม่ได้ เพราะ touch-action:none บนการ์ดกันการเลื่อนหน้าจอแทนอยู่แล้ว
// จึงไม่มีอะไรต้องป้องกันจากการขยับเล็กน้อยตรงนี้)
var DRAG_MOVE_CANCEL_PX = 24;

function attachDragHandlers(card, task) {
  // ไม่ตั้ง touch-action:none ที่การ์ดทั้งใบ (ต่างจาก handle ⠿ ที่เป็นจุดเล็กๆ) เพราะการ์ดในลิสต์
  // กินพื้นที่เกือบเต็มจอ ถ้ากันการเลื่อนหน้าจอตรงนี้ด้วยจะเลื่อน list ขึ้นลงไม่ได้เลยถ้านิ้วเริ่ม
  // แตะบนการ์ด (นี่คือสาเหตุที่เลื่อนจอค้างบ่อยบนมือถือ) ปล่อยให้เบราว์เซอร์ scroll ได้ตามปกติ แล้วใช้
  // ตัวจับเวลา+ระยะขยับ (เหมือน handle) แยกแยะเอาว่าจะลากหรือแค่เลื่อนจอ
  card.addEventListener('pointerdown', function (e) {
    if (e.target.closest('button, input, form')) return; // ปล่อยให้ปุ่ม/ช่องกรอกทำงานปกติ
    if (e.button !== undefined && e.button !== 0) return; // เมาส์ใช้ได้แค่คลิกซ้าย

    var startX = e.clientX, startY = e.clientY;
    var timer = setTimeout(function () {
      cleanup();
      startDrag(card, task, startX, startY);
    }, DRAG_HOLD_MS);

    function cancelIfMoved(ev) {
      if (Math.abs(ev.clientX - startX) > DRAG_MOVE_CANCEL_PX || Math.abs(ev.clientY - startY) > DRAG_MOVE_CANCEL_PX) {
        clearTimeout(timer);
        cleanup();
      }
    }
    function cleanup() {
      card.removeEventListener('pointermove', cancelIfMoved);
      card.removeEventListener('pointerup', cleanup);
      card.removeEventListener('pointercancel', cleanup);
    }
    function onEnd() {
      clearTimeout(timer);
      cleanup();
    }
    card.addEventListener('pointermove', cancelIfMoved);
    card.addEventListener('pointerup', onEnd, { once: true });
    // เบราว์เซอร์แย่งท่าทางนี้ไปทำ scroll เอง (พบบ่อยบนมือถือเพราะไม่ได้ตั้ง touch-action:none) จะได้
    // pointercancel แทน pointerup/pointermove ต่อเนื่อง — ต้องยกเลิกตัวจับเวลาด้วย ไม่งั้นจะหลุดมาเริ่ม
    // ลากเองตอนที่ผู้ใช้แค่กำลังเลื่อนจอปกติอยู่ (คือสาเหตุที่เลื่อนจอ "ค้าง" ที่เจอ)
    card.addEventListener('pointercancel', onEnd, { once: true });
  });
}

function positionGhost(ghost, x, y) {
  ghost.style.left = (x - ghost.offsetWidth / 2) + 'px';
  ghost.style.top = (y - 24) + 'px';
}

function startDrag(card, task, x, y) {
  if (drag) return;
  card.classList.add('dragging-source');

  var ghost = card.cloneNode(true);
  ghost.className = 'task-card drag-ghost';
  ghost.style.width = card.offsetWidth + 'px';
  document.body.appendChild(ghost);
  positionGhost(ghost, x, y);

  drag = { task: task, ghost: ghost, sourceCard: card, lastTarget: null };
  document.addEventListener('pointermove', onDragMove);
  document.addEventListener('pointerup', onDragEnd);
  document.addEventListener('pointercancel', onDragEnd);
}

function onDragMove(e) {
  if (!drag) return;
  positionGhost(drag.ghost, e.clientX, e.clientY);
  drag.ghost.style.display = 'none';
  var el = document.elementFromPoint(e.clientX, e.clientY);
  drag.ghost.style.display = '';
  var section = el && el.closest('.day-section');
  if (drag.lastTarget && drag.lastTarget !== section) {
    drag.lastTarget.classList.remove('drop-target');
  }
  if (section) section.classList.add('drop-target');
  drag.lastTarget = section;
}

function onDragEnd() {
  if (!drag) return;
  document.removeEventListener('pointermove', onDragMove);
  document.removeEventListener('pointerup', onDragEnd);
  document.removeEventListener('pointercancel', onDragEnd);

  drag.sourceCard.classList.remove('dragging-source');
  drag.ghost.remove();
  if (drag.lastTarget) drag.lastTarget.classList.remove('drop-target');

  var targetDate = drag.lastTarget && drag.lastTarget.dataset.date;
  var task = drag.task;
  drag = null;

  if (targetDate && targetDate !== task.day) {
    updateTaskField(task, { day: targetDate });
  }
}

// ---------- ลากจัดลำดับภายในวันเดียวกัน (handle เฉพาะ ⠿ — แยกจากลากทั้งการ์ดเพื่อย้ายวันด้านบน) ----------
// ใช้ได้ในทุก pane ที่มีงานผูกกับวันจริง (ไม่ใช่ Someday ซึ่งเรียงตาม createdAt ไม่มี handle)
var reorderDrag = null;

function attachReorderHandle(handle, card, task) {
  handle.style.touchAction = 'none';

  handle.addEventListener('pointerdown', function (e) {
    if (e.button !== undefined && e.button !== 0) return;
    var startX = e.clientX, startY = e.clientY;
    var timer = setTimeout(function () {
      cleanup();
      startReorderDrag(card, task, startX, startY);
    }, DRAG_HOLD_MS);

    function cancelIfMoved(ev) {
      if (Math.abs(ev.clientX - startX) > DRAG_MOVE_CANCEL_PX || Math.abs(ev.clientY - startY) > DRAG_MOVE_CANCEL_PX) {
        clearTimeout(timer);
        cleanup();
      }
    }
    function cleanup() {
      handle.removeEventListener('pointermove', cancelIfMoved);
      handle.removeEventListener('pointerup', onEnd);
      handle.removeEventListener('pointercancel', onEnd);
    }
    function onEnd() {
      clearTimeout(timer);
      cleanup();
    }
    handle.addEventListener('pointermove', cancelIfMoved);
    handle.addEventListener('pointerup', onEnd, { once: true });
    handle.addEventListener('pointercancel', onEnd, { once: true }); // เผื่อระบบแย่งท่าทางไปกลางคัน
  });
}

function startReorderDrag(card, task, x, y) {
  if (reorderDrag || drag) return;
  card.classList.add('dragging-source');

  var ghost = card.cloneNode(true);
  ghost.className = 'task-card drag-ghost';
  ghost.style.width = card.offsetWidth + 'px';
  document.body.appendChild(ghost);
  positionGhost(ghost, x, y);

  reorderDrag = {
    task: task,
    ghost: ghost,
    sourceCard: card,
    sourceSection: card.closest('.day-section'),
    lastTarget: null,
    insertAfter: false
  };
  document.addEventListener('pointermove', onReorderMove);
  document.addEventListener('pointerup', onReorderEnd);
  document.addEventListener('pointercancel', onReorderEnd);
}

function onReorderMove(e) {
  if (!reorderDrag) return;
  positionGhost(reorderDrag.ghost, e.clientX, e.clientY);
  reorderDrag.ghost.style.display = 'none';
  var el = document.elementFromPoint(e.clientX, e.clientY);
  reorderDrag.ghost.style.display = '';

  if (reorderDrag.lastTarget) reorderDrag.lastTarget.classList.remove('reorder-before', 'reorder-after');

  var overCard = el && el.closest('.task-card');
  if (overCard && overCard !== reorderDrag.sourceCard && overCard.closest('.day-section') === reorderDrag.sourceSection) {
    var rect = overCard.getBoundingClientRect();
    var after = e.clientY > rect.top + rect.height / 2;
    overCard.classList.add(after ? 'reorder-after' : 'reorder-before');
    reorderDrag.lastTarget = overCard;
    reorderDrag.insertAfter = after;
  } else {
    reorderDrag.lastTarget = null;
  }
}

function applyReorder(result) {
  // เช็ค workspace ด้วยเสมอ เผื่อผู้ใช้สลับ workspace ไปแล้วก่อนที่ setTaskOrder ค้างอยู่จะยืนยันกลับมา
  // (เหตุผลเดียวกับ guard ใน insertTaskLocal — กันทับวันของ workspace ที่กำลังเปิดดูอยู่ผิดๆ)
  if (!state.board || result.workspace !== state.board.workspace) return;
  var day = state.board.days.find(function (d) { return d.date === result.day; });
  if (day) day.tasks = result.tasks;
}

function onReorderEnd() {
  if (!reorderDrag) return;
  document.removeEventListener('pointermove', onReorderMove);
  document.removeEventListener('pointerup', onReorderEnd);
  document.removeEventListener('pointercancel', onReorderEnd);

  var sourceCard = reorderDrag.sourceCard;
  var targetCard = reorderDrag.lastTarget;
  var insertAfter = reorderDrag.insertAfter;
  var task = reorderDrag.task;
  var ghost = reorderDrag.ghost;
  reorderDrag = null;

  sourceCard.classList.remove('dragging-source');
  ghost.remove();
  if (targetCard) targetCard.classList.remove('reorder-before', 'reorder-after');
  if (!targetCard) return; // ปล่อยนอกการ์ด/นอกวันเดิม ถือว่ายกเลิก ไม่มีอะไรเปลี่ยน

  // UX1: หาตำแหน่งจากลิสต์เต็มของวันนั้นใน state.board (ไม่ใช่ลำดับการ์ดใน DOM) — done tasks ที่พับซ่อน
  // อยู่ไม่มีการ์ดใน DOM เลย นับ index จาก DOM แบบเดิมจะเพี้ยนทันทีที่มี done ซ่อนอยู่ในวันนั้น
  var targetTaskId = targetCard.dataset.id;
  if (!targetTaskId) return;
  var dayObj = state.board && state.board.days.find(function (d) { return d.date === task.day; });
  if (!dayObj) return;
  var fullIds = dayObj.tasks.map(function (t) { return t.id; }); // เรียงตาม order อยู่แล้ว (ตรงกับที่ UI ใช้)
  var position = computeReorderPosition(fullIds, task.id, targetTaskId, insertAfter);
  if (position === null) return;

  reorderTaskLocal(task.id, task.day, position);
  refreshUI();
  queue('reorder:' + task.id, { position: position });
}

function taskCardEl(task, opts) {
  var card = document.createElement('div');
  card.className = 'task-card' + (task.done ? ' done' : '') +
    (state.selectMode ? ' selectable' + (state.selectedIds.has(task.id) ? ' selected' : '') : '');
  card.dataset.id = task.id; // UX1: ให้ onReorderEnd หาตำแหน่งจาก id แทน DOM index (ใช้ได้แม้ done ถูกซ่อนอยู่)

  var selecting = state.selectMode; // UX4: ในโหมดเลือกหลายงาน การ์ดแตะ=ติ๊กเลือก ปิดแก้ชื่อ/ลาก/จัดลำดับ
  var check = document.createElement('button');
  check.className = 'task-check';
  check.textContent = task.done ? '✓' : '';
  check.setAttribute('aria-label', 'เสร็จ/ยังไม่เสร็จ');
  check.addEventListener('click', function () {
    updateTaskField(task, { done: !task.done });
  });

  var body = document.createElement('div');
  body.className = 'task-body';

  var title = document.createElement('div');
  title.className = 'task-title';
  title.textContent = task.title;
  title.title = 'แตะเพื่อแก้ชื่องาน';
  title.addEventListener('click', function () { startTitleEdit(title, task); });
  body.appendChild(title);

  // UX2: chip project เดิม (พื้นสี + ตัวหนังสือ) เปลี่ยนเป็นจุดสี ● + ตัวหนังสือเล็กจางแทน (Task 4)
  var chip = document.createElement('button');
  chip.type = 'button';
  chip.className = 'project-chip' + (task.project ? '' : ' empty');
  if (task.project) {
    // UX3 Task 6: จุดสีใช้ projectChartColor (ตำแหน่งจาก master list, ตรงกับกราฟ) แทน colorForProject
    // (hash พาสเทล) เดิม — colorForProject ยังใช้กับ filter chip/project picker เหมือนเดิม แยกจากกัน
    var dot = document.createElement('span');
    dot.className = 'project-dot';
    dot.style.background = projectChartColor(task.project, projectColorList());
    chip.appendChild(dot);
    chip.appendChild(document.createTextNode(task.project));
  } else {
    chip.textContent = '+ project';
  }
  chip.addEventListener('click', function () { openProjectPicker(task); });
  body.appendChild(chip);

  var isExpanded = state.expandedTasks.has(task.id);
  var subtaskToggle = document.createElement('button');
  subtaskToggle.className = 'subtask-toggle';
  subtaskToggle.textContent = (isExpanded ? '▾ ' : '▸ ') + subtaskProgressLabel(task.subtasks || []);
  subtaskToggle.addEventListener('click', function () {
    if (state.expandedTasks.has(task.id)) state.expandedTasks.delete(task.id);
    else state.expandedTasks.add(task.id);
    refreshUI();
  });
  body.appendChild(subtaskToggle);

  if (isExpanded && !selecting) {
    body.appendChild(subtaskBoxEl(task));
  }

  var actions = document.createElement('div');
  actions.className = 'task-actions';

  if (opts && opts.somedayItem) {
    var toToday = document.createElement('button');
    toToday.textContent = '↥';
    toToday.title = 'ย้ายขึ้นวันนี้';
    toToday.addEventListener('click', function () {
      var targetDay = todayIso();
      // Office ไม่มีวันเสาร์-อาทิตย์ ถ้าตรงกับวันหยุดพอดี ให้ย้ายไปจันทร์ถัดไปแทน
      if (isWeekdaysOnly(task.workspace) && isWeekend(targetDay)) {
        targetDay = addDaysIso(mondayOf(targetDay), 7);
      }
      updateTaskField(task, { day: targetDay });
      showToast('ย้ายขึ้นวันนี้แล้ว');
    });
    actions.appendChild(toToday);
    actions.appendChild(dayPickerBtnEl(task)); // UX4: 📅 หลัง ↥
  } else {
    var prev = document.createElement('button');
    prev.textContent = '←';
    prev.title = 'เลื่อนไปวันก่อนหน้า';
    prev.addEventListener('click', function () {
      updateTaskField(task, { day: addBusinessDaysIso(task.workspace, task.day, -1) });
    });
    var next = document.createElement('button');
    next.textContent = '→';
    next.title = 'เลื่อนไปวันถัดไป';
    next.addEventListener('click', function () {
      updateTaskField(task, { day: addBusinessDaysIso(task.workspace, task.day, 1) });
    });
    var toSomeday = document.createElement('button');
    toSomeday.textContent = '↧';
    toSomeday.title = 'ย้ายไป Someday';
    toSomeday.addEventListener('click', function () {
      updateTaskField(task, { day: 'someday' });
      showToast('ย้ายไป Someday แล้ว');
    });
    actions.appendChild(prev);
    actions.appendChild(next);
    actions.appendChild(dayPickerBtnEl(task)); // UX4: 📅 หลัง →
    actions.appendChild(toSomeday);
  }

  var del = document.createElement('button');
  del.className = 'delete-btn';
  del.textContent = '🗑';
  del.title = 'ลบงานนี้';
  del.addEventListener('click', function () {
    if (!confirm('ลบงาน "' + task.title + '" เลยไหม? กู้คืนไม่ได้')) return;
    removeTaskLocal(task.id);
    refreshUI();
    queueOp(newOpKey('del'), 'deleteTask', { id: task.id });
  });
  actions.appendChild(del);

  if (selecting) {
    // UX4: checkbox กลมแทนที่ handle ⠿ (ไม่ render handle เลยในโหมดนี้) — แตะที่ไหนในการ์ดก็ติ๊กได้
    var selBox = document.createElement('span');
    selBox.className = 'select-box';
    selBox.setAttribute('aria-hidden', 'true');
    selBox.textContent = state.selectedIds.has(task.id) ? '✓' : '';
    card.appendChild(selBox);
    // capture phase + stopPropagation: กลบ handler ของลูกทุกตัว (แก้ชื่อ, project, ปุ่มต่างๆ) ให้เหลือแค่ติ๊กเลือก
    card.addEventListener('click', function (e) {
      e.preventDefault();
      e.stopPropagation();
      toggleSelected(task.id, card);
    }, true);
  } else if (!(opts && opts.somedayItem)) {
    var handle = document.createElement('button');
    handle.className = 'drag-handle';
    handle.textContent = '⠿';
    handle.setAttribute('aria-label', 'กดค้างเพื่อจัดลำดับในวันนี้');
    handle.title = 'กดค้างแล้วลากเพื่อจัดลำดับ';
    card.appendChild(handle);
    attachReorderHandle(handle, card, task);
  }
  card.appendChild(check);
  card.appendChild(body);
  card.appendChild(actions);

  // UX2: ลากทั้งการ์ดย้ายวันได้ในทุก pane/ทุกขนาดจอเสมอ (Today, Planner, Someday) — เดิม (UX1) จำกัดไว้
  // แค่มุมมอง Week เท่านั้น ตอนนี้ไม่มี view แยกแล้วเลยเปิดให้ทุกที่ รวมถึงการ์ดใน Someday ด้วย (ต้องลาก
  // ไปวางบนวันได้ ดู .pane-someday ที่ห่อด้วย .day-section data-date="someday")
  if (!selecting) attachDragHandlers(card, task); // UX4: โหมดเลือกหลายงานปิดการลาก

  return card;
}

// ---------- UX2: ตัวช่วยสร้างลิสต์งาน (ใช้ร่วมกันทุก pane: Today, Planner, Someday) ----------
// แยกงานที่เสร็จแล้วออกไปพับเก็บต่างหาก (ลิสต์ tasks ที่รับมาเรียงตาม order/createdAt อยู่แล้ว รักษา
// ลำดับเดิมไว้ในแต่ละกลุ่ม) — key ของ expandedDoneDays คือ workspace + '|' + date (date อาจเป็น 'someday')
function buildTaskListBody(tasks, date, opts) {
  var somedayItem = !!(opts && opts.somedayItem);
  var list = document.createElement('div');
  list.className = 'task-list';

  var openTasks = tasks.filter(function (t) { return !t.done; });
  var doneTasks = tasks.filter(function (t) { return t.done; });

  if (tasks.length === 0) {
    var hint = document.createElement('p');
    hint.className = 'empty-hint';
    hint.textContent = 'ยังไม่มีงาน';
    list.appendChild(hint);
  } else {
    openTasks.forEach(function (t) { list.appendChild(taskCardEl(t, { somedayItem: somedayItem })); });
  }

  if (doneTasks.length > 0) {
    var expandKey = state.workspace + '|' + date;
    var expanded = state.expandedDoneDays.has(expandKey);
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'done-toggle';
    toggle.textContent = '✓ เสร็จแล้ว ' + doneTasks.length + ' งาน ' + (expanded ? '▾' : '▸');
    toggle.addEventListener('click', function (e) {
      e.stopPropagation(); // กันชนกับคลิก heading ของ day-section แบบ collapsible ที่ห่ออยู่ (planner)
      if (expanded) state.expandedDoneDays.delete(expandKey);
      else state.expandedDoneDays.add(expandKey);
      refreshUI();
    });
    list.appendChild(toggle);
    if (expanded) {
      doneTasks.forEach(function (t) { list.appendChild(taskCardEl(t, { somedayItem: somedayItem })); });
    }
  }

  return list;
}

// daySectionEl: การ์ดของ "หนึ่งวัน" — ใช้ทั้งใน Today pane (hideHeading:true, ไม่ collapsible) และ
// Planner pane (collapsible:true, มี label/onToggle ของตัวเอง) เสมอเป็น .day-section ที่มี data-date
// ให้โค้ดลาก (onDragMove -> closest('.day-section')) หาเจอได้แม้ตอนพับอยู่ก็ตาม (ยังเป็น drop target)
function daySectionEl(date, tasks, opts) {
  opts = opts || {};
  var isToday = !!opts.isToday;
  var isPast = !!(state.board && date < state.board.today);

  var section = document.createElement('div');
  section.className = 'day-section' + (isToday ? ' is-today' : '');
  section.dataset.date = date;

  if (!opts.hideHeading) {
    var heading = document.createElement('div');
    heading.className = 'day-heading' + (isToday ? ' is-today' : '') + (isPast ? ' is-past' : '') +
      (opts.collapsible ? ' collapsible' : '');

    var labelSpan = document.createElement('span');
    labelSpan.className = 'day-heading-label';
    labelSpan.textContent = opts.label || formatDayHeading(date);
    heading.appendChild(labelSpan);

    if (isToday && !opts.label) {
      var pill = document.createElement('span');
      pill.className = 'today-pill';
      pill.textContent = 'วันนี้';
      heading.appendChild(pill);
    }

    var openCount = tasks.filter(function (t) { return !t.done; }).length;
    var countBadge = document.createElement('span');
    countBadge.className = 'day-count';
    countBadge.textContent = openCount + ' งาน';
    heading.appendChild(countBadge);

    if (opts.collapsible) {
      var arrow = document.createElement('span');
      arrow.className = 'day-arrow';
      arrow.textContent = opts.expanded ? '▾' : '▸';
      heading.appendChild(arrow);
      heading.addEventListener('click', function () { if (opts.onToggle) opts.onToggle(); });
    }

    section.appendChild(heading);
  }

  if (!opts.collapsible || opts.expanded) {
    section.appendChild(buildTaskListBody(tasks, date));
  }

  return section;
}

// ---------- UX2: Today pane ----------
function overdueSectionEl() {
  var tasks = filterTasks(overdueTasks(state.board));
  if (tasks.length === 0) return null;

  var wrap = document.createElement('div');
  wrap.className = 'overdue-section';

  var expanded = state.overdueExpanded;
  var toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'done-toggle overdue-toggle';
  toggle.textContent = 'ค้างจากวันก่อน ' + tasks.length + ' งาน ' + (expanded ? '▾' : '▸');
  toggle.addEventListener('click', function () {
    state.overdueExpanded = !state.overdueExpanded;
    renderLayout();
  });
  wrap.appendChild(toggle);

  if (expanded) {
    var list = document.createElement('div');
    list.className = 'task-list overdue-task-list';
    tasks.forEach(function (t) {
      var label = document.createElement('div');
      label.className = 'overdue-day-label';
      label.textContent = formatDayHeading(t.day);
      list.appendChild(label);
      list.appendChild(taskCardEl(t));
    });
    wrap.appendChild(list);
  }

  return wrap;
}

function todayPaneEl() {
  var pane = document.createElement('div');
  pane.className = 'pane pane-today';

  var weekdaysOnly = isWeekdaysOnly(state.board.workspace);
  var todayDate = state.board.today;

  if (weekdaysOnly && isWeekend(todayDate)) {
    var hint = document.createElement('p');
    hint.className = 'empty-hint';
    hint.textContent = 'วันหยุดสุดสัปดาห์ ไม่มีงาน Office วันนี้';
    pane.appendChild(hint);
    var overdueElA = overdueSectionEl();
    if (overdueElA) pane.appendChild(overdueElA);
    return pane;
  }

  var todayDay = state.board.days.find(function (d) { return d.date === todayDate; });
  var tasks = todayDay ? filterTasks(todayDay.tasks) : [];
  var openCount = tasks.filter(function (t) { return !t.done; }).length;

  var title = document.createElement('p');
  title.className = 'pane-title';
  title.textContent = 'วันนี้ · ' + formatDayHeading(todayDate) + ' ';
  var countPill = document.createElement('span');
  countPill.className = 'pane-count-pill';
  countPill.textContent = openCount;
  title.appendChild(countPill);
  pane.appendChild(title);

  // UX2: pane-title ด้านบนโชว์วันที่/จำนวนไปแล้ว — day-section ของวันนี้เองซ่อน heading ซ้ำ
  // (hideHeading) เหลือแค่ลิสต์งาน + UX1 done-toggle ลดความรก ("less chrome at the top")
  pane.appendChild(daySectionEl(todayDate, tasks, { isToday: true, hideHeading: true }));

  var overdueElB = overdueSectionEl();
  if (overdueElB) pane.appendChild(overdueElB);

  return pane;
}

// ---------- UX2: Planner pane ----------
function plannerPaneEl() {
  var pane = document.createElement('div');
  pane.className = 'pane pane-planner';

  var title = document.createElement('p');
  title.className = 'pane-title';
  title.textContent = 'วางแผน';
  pane.appendChild(title);

  var weekdaysOnly = isWeekdaysOnly(state.board.workspace);
  var tomorrow = addDaysIso(state.board.today, 1);
  var days = rollingDays(state.board.today, 6, weekdaysOnly);

  days.forEach(function (date) {
    var dayObj = state.board.days.find(function (d) { return d.date === date; });
    var tasks = dayObj ? filterTasks(dayObj.tasks) : [];
    var key = state.workspace + '|' + date;
    var expanded = state.expandedPlannerDays.has(key);
    var label = (date === tomorrow) ? 'พรุ่งนี้' : formatDayHeading(date);

    var section = daySectionEl(date, tasks, {
      collapsible: true,
      expanded: expanded,
      label: label,
      onToggle: function () {
        if (state.expandedPlannerDays.has(key)) state.expandedPlannerDays.delete(key);
        else state.expandedPlannerDays.add(key);
        persistPlannerOpenSet(state.expandedPlannerDays);
        renderLayout();
      }
    });
    pane.appendChild(section);
  });

  return pane;
}

// ---------- UX2: Someday pane/sheet (คอลัมน์ที่ 3 บน desktop, bottom sheet บนมือถือ — CSS media query
// ตัดสินหน้าตา ใช้ markup เดียวกันทั้งสองกรณี) ----------
function onSomedaySubmit(e) {
  e.preventDefault();
  var input = document.getElementById('someday-input');
  var title = input.value.trim();
  if (!title) return;
  input.value = '';

  var tempId = crypto.randomUUID(); // L2P4: UUID จริงแทน tmp_<ts>_<rand>
  insertTaskLocal({
    id: tempId, workspace: state.workspace, title: title, project: '', day: 'someday',
    weekStart: '', done: false, createdAt: new Date().toISOString(), completedAt: '', order: 0, subtasks: []
  });
  refreshUI();
  queueOp(newOpKey('add'), 'addTask', { workspace: state.workspace, title: title, day: 'someday', tempId: tempId });
}

function somedayBackdropEl() {
  var b = document.createElement('div');
  b.className = 'someday-backdrop';
  b.addEventListener('click', function () { state.somedayOpen = false; refreshUI(); });
  return b;
}

function somedayPaneEl() {
  var pane = document.createElement('div');
  pane.className = 'pane pane-someday';

  var header = document.createElement('div');
  header.className = 'someday-header';
  var title = document.createElement('p');
  title.className = 'pane-title';
  title.textContent = 'Someday';
  header.appendChild(title);
  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'someday-close';
  closeBtn.setAttribute('aria-label', 'ปิด Someday');
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', function () { state.somedayOpen = false; refreshUI(); });
  header.appendChild(closeBtn);
  pane.appendChild(header);

  var form = document.createElement('form');
  form.className = 'someday-form';
  form.id = 'someday-form';
  var input = document.createElement('input');
  input.type = 'text';
  input.id = 'someday-input';
  input.placeholder = 'งานไม่รีบ ไม่ผูกวัน…';
  input.autocomplete = 'off';
  var submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'capture-submit-btn';
  submitBtn.setAttribute('aria-label', 'เพิ่มงาน');
  submitBtn.textContent = '+';
  form.appendChild(input);
  form.appendChild(submitBtn);
  form.addEventListener('submit', onSomedaySubmit);
  pane.appendChild(form);

  // UX2 Task 3 item 3: ทำให้คอลัมน์ Someday เป็น .day-section data-date="someday" ด้วย — วางการ์ดจาก
  // วันอื่นมาที่นี่ได้เหมือนวันปกติ (onDragMove หา .day-section ผ่าน elementFromPoint().closest() เจอ
  // section นี้พอดี แล้ว onDragEnd อ่าน dataset.date='someday' ไปเรียก updateTaskField({day:'someday'}))
  var listSection = document.createElement('div');
  listSection.className = 'day-section someday-list-section';
  listSection.dataset.date = 'someday';
  var tasks = filterTasks(state.board.someday);
  listSection.appendChild(buildTaskListBody(tasks, 'someday', { somedayItem: true }));
  pane.appendChild(listSection);

  return pane;
}

// ---------- UX2: renderLayout (เดิมชื่อ renderBoard) — ประกอบ .layout ที่มี .pane-today/.pane-planner
// และ .pane-someday (เฉพาะตอนเปิด) เข้า #board ----------
function renderLayout() {
  var boardEl = document.getElementById('board');
  boardEl.innerHTML = '';
  if (!state.board) return;

  var layout = document.createElement('div');
  layout.className = 'layout' + (state.somedayOpen ? ' someday-open' : '');

  layout.appendChild(todayPaneEl());
  layout.appendChild(plannerPaneEl());
  if (state.somedayOpen) {
    layout.appendChild(somedayBackdropEl());
    layout.appendChild(somedayPaneEl());
  }

  boardEl.appendChild(layout);
}

// ---------- project filter chips ----------
function renderProjectFilter() {
  var el = document.getElementById('project-filter');
  el.innerHTML = '';
  var projects = (state.board && state.board.projects) || [];
  if (projects.length === 0) {
    el.hidden = true;
    return;
  }
  el.hidden = false;

  var allBtn = document.createElement('button');
  allBtn.className = 'filter-chip' + (state.projectFilter ? '' : ' active');
  allBtn.textContent = 'ทั้งหมด';
  allBtn.addEventListener('click', function () {
    state.projectFilter = null;
    renderProjectFilter();
    renderCaptureProjectOptions();
    renderLayout();
  });
  el.appendChild(allBtn);

  projects.forEach(function (name) {
    var btn = document.createElement('button');
    var isActive = state.projectFilter === name;
    btn.className = 'filter-chip' + (isActive ? ' active' : '');
    // สีเดียวกับจุดหน้างานและกราฟ (projectChartColor) — ปุ่มพื้นเรียบ + จุดสีนำหน้า, ตัวที่เลือกอยู่มีกรอบสีนั้น
    var chipColor = projectChartColor(name, projectColorList());
    var chipDot = document.createElement('span');
    chipDot.className = 'chip-dot';
    chipDot.style.background = chipColor;
    btn.appendChild(chipDot);
    btn.appendChild(document.createTextNode(name));
    if (isActive) btn.style.boxShadow = 'inset 0 0 0 2px ' + chipColor;
    btn.addEventListener('click', function () {
      state.projectFilter = name;
      renderProjectFilter();
      renderCaptureProjectOptions();
      renderLayout();
    });
    el.appendChild(btn);
  });
}

// ---------- UX1: project picker ตอนเพิ่มงานใหม่ (capture form) ----------
// ตัวเลือก = 'ไม่มี project' + state.board.projects ตามลำดับ พรีเซตค่า project ล่าสุดที่ใช้ต่อ workspace
// (เก็บใน localStorage) แต่ถ้าผู้ใช้เลือกค่าอื่นค้างอยู่แล้วจากการ render ครั้งก่อน (ยังอยู่ในลิสต์จริง)
// ให้คงค่านั้นไว้ ไม่ดึงกลับไปเป็นค่า default ทุกครั้งที่ re-render
function renderCaptureProjectOptions() {
  var select = document.getElementById('capture-project');
  if (!select) return;
  var projects = (state.board && state.board.projects) || [];
  var prevValue = select.value;
  var keepPrev = prevValue !== '' && projects.indexOf(prevValue) !== -1;

  select.innerHTML = '';
  var noneOpt = document.createElement('option');
  noneOpt.value = '';
  noneOpt.textContent = 'ไม่มี project';
  select.appendChild(noneOpt);
  projects.forEach(function (name) {
    var opt = document.createElement('option');
    opt.value = name;
    opt.textContent = name;
    select.appendChild(opt);
  });

  if (keepPrev) {
    select.value = prevValue;
    return;
  }
  var stored = localStorage.getItem(STORAGE_PREFIX + 'last_project_' + state.workspace);
  select.value = (stored && projects.indexOf(stored) !== -1) ? stored : '';
}

// ---------- UX2/UX3: ภาพรวมงานค้าง/ประวัติงานเสร็จ ย้ายเข้า modal ที่เปิดจากปุ่มสถิติ (เดิม UX1/L2P4
// เป็นแถบพับ/กางอยู่หน้าเพจตรงๆ, UX2 ย้ายเข้าเมนู ≡, UX3 ย้ายมาเป็นปุ่มลอยเห็นตลอด) —
// computeWorkloadStats ยังคำนวณจาก state.board ทั้งก้อนเหมือนเดิม (รวม 14 วันในหน้าต่างบอร์ดตอนนี้ +
// someday) ไม่ได้ผูกกับ "สัปดาห์ที่กำลังดู" อีกต่อไปเพราะไม่มีมุมมองสัปดาห์แล้ว ----------
function computeWorkloadStats() {
  var pending = [];
  state.board.days.forEach(function (d) { d.tasks.forEach(function (t) { if (!t.done) pending.push(t); }); });
  state.board.someday.forEach(function (t) { if (!t.done) pending.push(t); });

  var counts = {};
  pending.forEach(function (t) {
    var key = t.project || NO_PROJECT_LABEL;
    counts[key] = (counts[key] || 0) + 1;
  });

  var total = pending.length;
  return Object.keys(counts)
    .map(function (name) { return { name: name, count: counts[name], pct: total ? Math.round(counts[name] / total * 100) : 0 }; })
    .sort(function (a, b) { return b.count - a.count; });
}

// segmentsFromStats: [{name,count,pct}] (จาก computeWorkloadStats/historyData.stats) -> segments กราฟ
// [{label,value,color}] ใช้ projectChartColor เสมอ (ไม่ใช่ colorForProject พาสเทลเดิม) ให้สีตรงกับจุด
// บนการ์ดงาน
function segmentsFromStats(stats, projectList) {
  return (stats || []).map(function (s) {
    return { label: s.name, value: s.count, color: projectChartColor(s.name === NO_PROJECT_LABEL ? '' : s.name, projectList) };
  });
}

// donutWithLegendEl: บล็อกกราฟโดนัท+legend มาตรฐาน ใช้ร่วมกันทั้ง popup งานค้าง/งานเสร็จ — data-total บน
// .chart-block ให้ attachChartTooltip คำนวณ % ได้ (ดู attachChartTooltip ด้านบน)
function donutWithLegendEl(titleText, segments, total, caption) {
  var block = document.createElement('div');
  block.className = 'chart-block';
  block.setAttribute('data-total', String(total));

  var title = document.createElement('p');
  title.className = 'chart-title';
  title.textContent = titleText;
  block.appendChild(title);

  var row = document.createElement('div');
  row.className = 'chart-donut-row';

  var svgWrap = document.createElement('div');
  svgWrap.className = 'chart-donut-svg-wrap';
  svgWrap.innerHTML = donutChartSvg(segments, { caption: caption });
  row.appendChild(svgWrap);

  var legend = document.createElement('div');
  legend.className = 'chart-legend';
  legend.innerHTML = legendHtml(segments, total);
  row.appendChild(legend);

  block.appendChild(row);
  return block;
}

// barBlockEl: บล็อกกราฟแท่งมาตรฐาน (หัวข้อ + SVG) ใช้ร่วมกันทั้ง 2 popup
function barBlockEl(titleText, bars) {
  var block = document.createElement('div');
  block.className = 'chart-block';
  var total = bars.reduce(function (s, b) { return s + b.value; }, 0);
  block.setAttribute('data-total', String(total));

  var title = document.createElement('p');
  title.className = 'chart-title';
  title.textContent = titleText;
  block.appendChild(title);

  var svgWrap = document.createElement('div');
  svgWrap.className = 'chart-bar-svg-wrap';
  // viewBox กว้างเท่าพื้นที่จริงใน popup (ประมาณ) — ถ้าใช้ 320 ตายตัวแล้วยืดเต็ม popup ตัวหนังสือจะขยาย
  // ตามและป้ายวันถูกตัด ("วันน…") บนจอกว้าง
  var chartW = window.innerWidth >= 640 ? 520 : Math.max(260, window.innerWidth - 70);
  svgWrap.innerHTML = barChartSvg(bars, { width: chartW });
  block.appendChild(svgWrap);

  return block;
}

function statTileEl(label, value) {
  var tile = document.createElement('div');
  tile.className = 'stat-tile';
  var lab = document.createElement('div');
  lab.className = 'stat-tile-label';
  lab.textContent = label;
  var val = document.createElement('div');
  val.className = 'stat-tile-value';
  val.textContent = value;
  tile.appendChild(lab);
  tile.appendChild(val);
  return tile;
}

// ---------- UX3 Task 4: popup "งานค้าง" (แทนที่เนื้อหาเดิมของ openWorkloadModal ทั้งหมด) ----------
function openWorkloadModal() {
  closeWorkloadModal();
  if (!state.board) return;

  var backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.id = 'workload-modal-backdrop';
  backdrop.addEventListener('click', closeWorkloadModal);

  var panel = document.createElement('div');
  panel.className = 'modal-panel chart-modal';
  panel.id = 'workload-modal';
  var h3 = document.createElement('h3');
  h3.textContent = 'งานค้าง · ' + state.workspace;
  panel.appendChild(h3);

  var board = state.board;
  var weekdaysOnly = isWeekdaysOnly(board.workspace);
  var overdueCount = overdueTasks(board).length;
  var todayDay = board.days.find(function (d) { return d.date === board.today; });
  var todayOpen = todayDay ? todayDay.tasks.filter(function (t) { return !t.done; }).length : 0;
  var next7 = rollingDays(board.today, 6, weekdaysOnly);
  var next7Open = next7.reduce(function (sum, date) {
    var d = board.days.find(function (x) { return x.date === date; });
    return sum + (d ? d.tasks.filter(function (t) { return !t.done; }).length : 0);
  }, 0);
  var somedayOpen = board.someday.filter(function (t) { return !t.done; }).length;
  var stats = computeWorkloadStats();
  var totalOpen = stats.reduce(function (s, x) { return s + x.count; }, 0);

  if (totalOpen === 0) {
    var hint = document.createElement('p');
    hint.className = 'empty-hint';
    hint.textContent = 'ไม่มีงานค้าง 🎉';
    panel.appendChild(hint);
  } else {
    var tiles = document.createElement('div');
    tiles.className = 'stat-tiles';
    tiles.appendChild(statTileEl('ค้างจากวันก่อน', overdueCount));
    tiles.appendChild(statTileEl('วันนี้', todayOpen));
    tiles.appendChild(statTileEl('7 วันข้างหน้า', next7Open));
    tiles.appendChild(statTileEl('Someday', somedayOpen));
    panel.appendChild(tiles);

    var segments = foldOthers(segmentsFromStats(stats, projectColorList()), 8);
    panel.appendChild(donutWithLegendEl('แยกตาม project', segments, totalOpen, 'งานค้าง'));

    var tomorrow = addDaysIso(board.today, 1);
    var barDays = [board.today].concat(next7);
    var bars = barDays.map(function (date, i) {
      var d = board.days.find(function (x) { return x.date === date; });
      var openCount = d ? d.tasks.filter(function (t) { return !t.done; }).length : 0;
      var label = (i === 0) ? 'วันนี้' : ((date === tomorrow) ? 'พรุ่งนี้' : DAY_NAMES[parseIso(date).getDay()]);
      return { label: label, value: openCount, highlight: i === 0 };
    });
    panel.appendChild(barBlockEl('ภาระงานรายวัน', bars));
  }

  var closeBtn = document.createElement('button');
  closeBtn.className = 'close-btn';
  closeBtn.textContent = 'ปิด';
  closeBtn.addEventListener('click', closeWorkloadModal);
  panel.appendChild(closeBtn);

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);
  attachChartTooltip(panel);
}

function closeWorkloadModal() {
  var b = document.getElementById('workload-modal-backdrop');
  var p = document.getElementById('workload-modal');
  if (b) b.remove();
  if (p) p.remove();
}

// ---------- UX3 Task 5: popup "งานเสร็จ" (แทนที่เนื้อหาเดิมของ openHistoryModal ทั้งหมด) ----------
// โหลดแบบ lazy ตอนกดเปิด modal ครั้งแรกของแต่ละ workspace (คนละ endpoint จาก getBoard เพราะต้องอ่านทั้ง
// ตาราง ไม่ใช่แค่หน้าต่างบอร์ดเดียว) แล้ว cache ไว้ใน state.historyData — เปิด modal ซ้ำหลังผ่านไปเกิน
// 5 นาที (state.historyLoadedAt) ให้โหลดใหม่อีกรอบ กันเลขรายสัปดาห์ค้างเก่าทั้ง session ยาวๆ
var HISTORY_STALE_MS = 5 * 60 * 1000;
function openHistoryModal() {
  closeHistoryModal();

  var backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.id = 'history-modal-backdrop';
  backdrop.addEventListener('click', closeHistoryModal);

  var panel = document.createElement('div');
  panel.className = 'modal-panel chart-modal';
  panel.id = 'history-modal';
  var h3 = document.createElement('h3');
  h3.textContent = 'งานเสร็จ · ' + state.workspace;
  panel.appendChild(h3);

  if (state.historyLoading || !state.historyData) {
    var loadingHint = document.createElement('p');
    loadingHint.className = 'empty-hint';
    loadingHint.textContent = 'กำลังโหลด…';
    panel.appendChild(loadingHint);
  } else if (state.historyData.total === 0) {
    var emptyHint = document.createElement('p');
    emptyHint.className = 'empty-hint';
    emptyHint.textContent = 'ยังไม่มีงานที่เสร็จเลย';
    panel.appendChild(emptyHint);
  } else {
    var data = state.historyData;

    var hero = document.createElement('p');
    hero.className = 'stats-hero';
    hero.textContent = 'ทำเสร็จทั้งหมด ' + data.total + ' งาน';
    panel.appendChild(hero);

    var currentWeekStart = mondayOf(todayIso());
    var bars = (data.weekly || []).map(function (w) {
      var d = parseIso(w.weekStart);
      return { label: d.getDate() + '/' + (d.getMonth() + 1), value: w.count, highlight: w.weekStart === currentWeekStart };
    });
    panel.appendChild(barBlockEl('เสร็จต่อสัปดาห์ (8 สัปดาห์)', bars));

    var segments = foldOthers(segmentsFromStats(data.stats, projectColorList((data.stats || []).map(function (x) { return x.name; }))), 8);
    panel.appendChild(donutWithLegendEl('แยกตาม project (ทั้งหมด)', segments, data.total, 'งานเสร็จ'));
  }

  var closeBtn = document.createElement('button');
  closeBtn.className = 'close-btn';
  closeBtn.textContent = 'ปิด';
  closeBtn.addEventListener('click', closeHistoryModal);
  panel.appendChild(closeBtn);

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);
  attachChartTooltip(panel);

  var stale = !state.historyData || !state.historyLoadedAt || (Date.now() - state.historyLoadedAt > HISTORY_STALE_MS);
  if (!state.historyLoading && stale) loadHistory();
}

function closeHistoryModal() {
  var b = document.getElementById('history-modal-backdrop');
  var p = document.getElementById('history-modal');
  if (b) b.remove();
  if (p) p.remove();
}

function loadHistory() {
  state.historyLoading = true;
  if (document.getElementById('history-modal')) openHistoryModal();
  setLoading(true, 'กำลังโหลดประวัติ...');
  apiGet({ action: 'getProjectHistory', workspace: state.workspace })
    .then(function (res) {
      if (!res.ok) throw new Error(res.error || 'โหลดประวัติไม่สำเร็จ');
      state.historyData = res.data;
      state.historyLoadedAt = Date.now();
    })
    .catch(function (err) {
      showToast('ผิดพลาด: ' + err.message);
    })
    .then(function () {
      state.historyLoading = false;
      setLoading(false);
      if (document.getElementById('history-modal')) openHistoryModal();
    });
}

// ---------- capture day picker ----------
// UX2: ตัวเลือกวันของฟอร์ม quick capture เปลี่ยนจาก "วันในสัปดาห์ปฏิทินนี้" เป็น "วันนี้..+6 แบบหมุนไป
// เรื่อยๆ" (captureDayOptions) บวก Someday ปิดท้ายเสมอ — ค่า default คือวันแรกในลิสต์ (วันนี้ ยกเว้น
// Office ตรงวันหยุดสุดสัปดาห์ซึ่งวันนี้ไม่อยู่ในลิสต์ ตัวแรกจะกลายเป็นจันทร์ถัดไปโดยอัตโนมัติ)
function renderCaptureDayOptions() {
  var select = document.getElementById('capture-day');
  select.innerHTML = '';
  var weekdaysOnly = isWeekdaysOnly(state.workspace);
  var options = captureDayOptions(todayIso(), weekdaysOnly);
  options.forEach(function (opt) {
    var o = document.createElement('option');
    o.value = opt.value;
    o.textContent = opt.label;
    select.appendChild(o);
  });
  var firstReal = options.find(function (o) { return o.value !== 'someday'; });
  select.value = firstReal ? firstReal.value : 'someday';
}

// ---------- project picker ----------
function openProjectPicker(task) {
  closeProjectPicker();

  var backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.id = 'picker-backdrop';
  backdrop.addEventListener('click', closeProjectPicker);

  var picker = document.createElement('div');
  picker.className = 'project-picker';
  picker.id = 'picker-panel';

  var h3 = document.createElement('h3');
  h3.textContent = 'เลือก project สำหรับ "' + task.title + '"';
  picker.appendChild(h3);

  var optionList = document.createElement('div');
  optionList.className = 'option-list';

  if (task.project) {
    var clearBtn = document.createElement('button');
    clearBtn.textContent = '✕ เอาออก';
    clearBtn.addEventListener('click', function () {
      closeProjectPicker();
      updateTaskField(task, { project: '' });
    });
    optionList.appendChild(clearBtn);
  }

  (state.board.projects || []).forEach(function (name) {
    var btn = document.createElement('button');
    var pickDot = document.createElement('span');
    pickDot.className = 'chip-dot';
    pickDot.style.background = projectChartColor(name, projectColorList());
    btn.appendChild(pickDot);
    btn.appendChild(document.createTextNode(name));
    btn.addEventListener('click', function () {
      closeProjectPicker();
      updateTaskField(task, { project: name });
    });
    optionList.appendChild(btn);
  });
  picker.appendChild(optionList);

  var form = document.createElement('form');
  var input = document.createElement('input');
  input.placeholder = '+ เพิ่ม project ใหม่';
  var submit = document.createElement('button');
  submit.type = 'submit';
  submit.textContent = 'เพิ่ม';
  form.appendChild(input);
  form.appendChild(submit);
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = input.value.trim();
    if (!name) return;
    closeProjectPicker();
    // เพิ่มชื่อ project ใหม่เข้า master list ในเครื่องทันที + ตั้งให้ task นี้เลย (สอง action นี้เป็น
    // อิสระจากกันฝั่ง backend อยู่แล้ว ไม่ต้องรอ addProject สำเร็จก่อนค่อยตั้ง project ให้ task)
    if (state.board && state.board.projects.indexOf(name) === -1) {
      state.board.projects.push(name);
    }
    updateTaskField(task, { project: name });
    queueOp(newOpKey('addproj'), 'addProject', { workspace: state.workspace, projectName: name });
  });
  picker.appendChild(form);

  var actions = document.createElement('div');
  actions.className = 'picker-actions';
  var closeBtn = document.createElement('button');
  closeBtn.className = 'close-btn';
  closeBtn.textContent = 'ปิด';
  closeBtn.addEventListener('click', closeProjectPicker);
  actions.appendChild(closeBtn);
  picker.appendChild(actions);

  document.body.appendChild(backdrop);
  document.body.appendChild(picker);
}

function closeProjectPicker() {
  var b = document.getElementById('picker-backdrop');
  var p = document.getElementById('picker-panel');
  if (b) b.remove();
  if (p) p.remove();
}

// ---------- UX4: ตัวเลือกวัน 📅 (day picker) ----------
// desktop (>=1024px): popover เล็กใต้ปุ่ม (ถ้าที่ไม่พอเปิดขึ้นด้านบน) มี pill 3 คอลัมน์ ปิดเมื่อคลิกนอก/Escape
// มือถือ: bottom sheet เหมือน Someday (backdrop, สูงไม่เกิน 70vh, ปุ่มปิด) — markup เดียวกัน CSS คุมหน้าตา
function dayPickerBtnEl(task) {
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'daypick-btn';
  btn.textContent = '📅';
  btn.title = 'เลือกวัน';
  btn.setAttribute('aria-label', 'เลือกวัน');
  btn.addEventListener('click', function (e) {
    e.stopPropagation();
    openDayPicker({
      anchor: btn,
      title: 'ย้าย "' + task.title + '" ไปวัน…',
      weekdaysOnly: isWeekdaysOnly(task.workspace),
      currentDay: task.day,
      onPick: function (value) { updateTaskField(task, { day: value }); }
    });
  });
  return btn;
}

function isDesktopLayout() {
  return !!(window.matchMedia && window.matchMedia('(min-width: 1024px)').matches);
}

// opts: { anchor, title, weekdaysOnly, currentDay (หรือ null), onPick(value) }
function openDayPicker(opts) {
  closeDayPicker();
  var options = dayPickerOptions(todayIso(), !!opts.weekdaysOnly, opts.currentDay);

  var backdrop = document.createElement('div');
  backdrop.className = 'daypicker-backdrop';
  backdrop.id = 'daypicker-backdrop';
  backdrop.addEventListener('click', closeDayPicker); // คลิกนอก popover (desktop) / แตะฉากหลัง (มือถือ)

  var panel = document.createElement('div');
  panel.className = 'daypicker';
  panel.id = 'daypicker';
  panel.setAttribute('role', 'dialog');

  var header = document.createElement('div');
  header.className = 'daypicker-header';
  var h = document.createElement('p');
  h.className = 'daypicker-title';
  h.textContent = opts.title || 'เลือกวัน';
  header.appendChild(h);
  var closeBtn = document.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'daypicker-close';
  closeBtn.setAttribute('aria-label', 'ปิด');
  closeBtn.textContent = '✕';
  closeBtn.addEventListener('click', closeDayPicker);
  header.appendChild(closeBtn);
  panel.appendChild(header);

  var grid = document.createElement('div');
  grid.className = 'daypicker-grid';
  options.forEach(function (o) {
    var pill = document.createElement('button');
    pill.type = 'button';
    pill.className = 'daypicker-pill' + (o.current ? ' current' : '') + (o.value === 'someday' ? ' someday' : '');
    pill.textContent = o.label;
    pill.dataset.value = o.value;
    if (o.current) {
      pill.disabled = true;
      pill.setAttribute('aria-current', 'true');
    } else {
      pill.addEventListener('click', function () {
        closeDayPicker();
        opts.onPick(o.value);
      });
    }
    grid.appendChild(pill);
  });
  panel.appendChild(grid);

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);

  if (isDesktopLayout() && opts.anchor && opts.anchor.getBoundingClientRect) {
    panel.classList.add('popover');
    var r = opts.anchor.getBoundingClientRect();
    var w = panel.offsetWidth, ph = panel.offsetHeight;
    var left = Math.max(8, Math.min(r.right - w, window.innerWidth - w - 8));
    var top = r.bottom + 6;
    if (top + ph > window.innerHeight - 8) top = Math.max(8, r.top - ph - 6); // ที่ด้านล่างไม่พอ เปิดขึ้นด้านบน
    panel.style.left = left + 'px';
    panel.style.top = top + 'px';
  }
}

function closeDayPicker() {
  var b = document.getElementById('daypicker-backdrop');
  var p = document.getElementById('daypicker');
  if (b) b.remove();
  if (p) p.remove();
}

// ---------- UX4: โหมดเลือกหลายงาน ----------
function selectedTasks() {
  var out = [];
  state.selectedIds.forEach(function (id) {
    var t = findTaskAnywhereLocal(id);
    if (t) out.push(t); // งานที่หายไปแล้ว (ลบ/ย้าย workspace ผ่าน Realtime) ข้ามเงียบๆ
  });
  return out;
}

function resetSelectState() {
  state.selectMode = false;
  state.selectedIds = new Set();
}

function enterSelectMode() {
  state.selectMode = true;
  state.selectedIds = new Set();
  refreshUI();
}

// exit: ออกจากโหมด + ล้างรายการที่เลือกเสมอ (ยกเลิก / Escape / กดปุ่มโหมดซ้ำ / สลับ workspace / ทำเสร็จแล้ว)
function exitSelectMode() {
  closeDayPicker();
  if (!state.selectMode) return;
  resetSelectState();
  refreshUI();
}

// ติ๊ก/เอาติ๊กออกในที่ (ไม่ render ใหม่ทั้งบอร์ด ลดอาการจอกระตุก/scroll เด้ง)
function toggleSelected(id, card) {
  var on = !state.selectedIds.has(id);
  if (on) state.selectedIds.add(id);
  else state.selectedIds.delete(id);
  if (card) {
    card.classList.toggle('selected', on);
    var box = card.querySelector('.select-box');
    if (box) box.textContent = on ? '✓' : '';
  }
  updateSelectBar();
}

function selectBarEl() {
  var bar = document.getElementById('select-bar');
  if (bar) return bar;
  bar = document.createElement('div');
  bar.className = 'select-bar';
  bar.id = 'select-bar';

  var count = document.createElement('span');
  count.className = 'select-count';
  count.id = 'select-count';
  bar.appendChild(count);

  var btns = document.createElement('div');
  btns.className = 'select-actions';

  var moveBtn = document.createElement('button');
  moveBtn.type = 'button';
  moveBtn.id = 'select-move-btn';
  moveBtn.textContent = '📅 ย้ายไปวัน…';
  moveBtn.addEventListener('click', function () {
    if (selectedTasks().length === 0) return;
    openDayPicker({
      anchor: moveBtn,
      title: 'ย้ายงานที่เลือกไปวัน…',
      weekdaysOnly: isWeekdaysOnly(state.workspace),
      currentDay: null, // หลายงานอยู่คนละวันกัน ไม่มี "วันปัจจุบัน" ร่วม
      onPick: function (value) { moveSelectedTo(value); }
    });
  });
  btns.appendChild(moveBtn);

  var doneBtn = document.createElement('button');
  doneBtn.type = 'button';
  doneBtn.id = 'select-done-btn';
  doneBtn.textContent = '✓ ทำเสร็จ';
  doneBtn.addEventListener('click', markSelectedDone);
  btns.appendChild(doneBtn);

  var cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.id = 'select-cancel-btn';
  cancelBtn.className = 'select-cancel';
  cancelBtn.textContent = 'ยกเลิก';
  cancelBtn.addEventListener('click', exitSelectMode);
  btns.appendChild(cancelBtn);

  bar.appendChild(btns);
  document.body.appendChild(bar);
  return bar;
}

// เรียกทุก refreshUI และทุกครั้งที่ติ๊ก — สร้างแถบตอนอยู่ในโหมด ลบแถบตอนออกจากโหมด
function updateSelectBar() {
  document.body.classList.toggle('select-mode', state.selectMode);
  var modeBtn = document.getElementById('select-mode-btn');
  if (modeBtn) modeBtn.classList.toggle('active', state.selectMode);
  if (!state.selectMode) {
    var old = document.getElementById('select-bar');
    if (old) old.remove();
    return;
  }
  selectBarEl();
  var n = selectedTasks().length;
  document.getElementById('select-count').textContent = 'เลือกแล้ว ' + n + ' งาน';
  ['select-move-btn', 'select-done-btn'].forEach(function (id) {
    document.getElementById(id).disabled = (n === 0);
  });
}

function moveSelectedTo(day) {
  var tasks = selectedTasks();
  if (tasks.length === 0) return;
  resetSelectState();
  tasks.forEach(function (t) {
    if (t.day !== day) updateTaskField(t, { day: day }); // อยู่วันนั้นอยู่แล้วไม่ต้องส่ง (กันไปต่อท้ายลำดับโดยไม่จำเป็น)
  });
  refreshUI();
  showToast('ย้าย ' + tasks.length + ' งานแล้ว');
}

function markSelectedDone() {
  var all = selectedTasks();
  if (all.length === 0) return;
  var tasks = all.filter(function (t) { return !t.done; });
  resetSelectState();
  tasks.forEach(function (t) { updateTaskField(t, { done: true }); });
  refreshUI();
  showToast('ทำเสร็จ ' + tasks.length + ' งาน');
}

// ---------- UX4: เปลี่ยนรหัสผ่าน (เมนู ≡) ----------
// validatePasswordChange (pure): คืนข้อความ error ภาษาไทย หรือ null ถ้าผ่าน — ตรวจก่อนเรียก API เสมอ
function validatePasswordChange(pw, confirmPw) {
  if (!pw) return 'กรอกรหัสผ่านใหม่';
  if (pw.length < 8) return 'รหัสผ่านต้องยาวอย่างน้อย 8 ตัว';
  if (pw !== confirmPw) return 'รหัสผ่านทั้งสองช่องไม่ตรงกัน';
  return null;
}

function openPasswordModal() {
  closePasswordModal();

  var backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.id = 'password-modal-backdrop';
  backdrop.addEventListener('click', closePasswordModal);

  var panel = document.createElement('form');
  panel.className = 'modal-panel password-modal';
  panel.id = 'password-modal';
  panel.noValidate = true;

  var h3 = document.createElement('h3');
  h3.textContent = 'เปลี่ยนรหัสผ่าน';
  panel.appendChild(h3);

  function fieldEl(id, labelText) {
    var wrap = document.createElement('label');
    wrap.className = 'form-field';
    wrap.setAttribute('for', id);
    var span = document.createElement('span');
    span.textContent = labelText;
    var input = document.createElement('input');
    input.type = 'password';
    input.id = id;
    input.autocomplete = 'new-password';
    wrap.appendChild(span);
    wrap.appendChild(input);
    panel.appendChild(wrap);
    return input;
  }
  var pwInput = fieldEl('new-password', 'รหัสผ่านใหม่');
  var confirmInput = fieldEl('confirm-password', 'ยืนยันรหัสผ่านใหม่');

  var errEl = document.createElement('p');
  errEl.className = 'form-error';
  errEl.id = 'password-error';
  errEl.setAttribute('role', 'alert');
  panel.appendChild(errEl);

  var actions = document.createElement('div');
  actions.className = 'form-actions';
  var cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'close-btn';
  cancelBtn.textContent = 'ยกเลิก';
  cancelBtn.addEventListener('click', closePasswordModal);
  var submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'primary-btn';
  submitBtn.textContent = 'บันทึก';
  actions.appendChild(cancelBtn);
  actions.appendChild(submitBtn);
  panel.appendChild(actions);

  panel.addEventListener('submit', function (e) {
    e.preventDefault();
    var problem = validatePasswordChange(pwInput.value, confirmInput.value);
    if (problem) { errEl.textContent = problem; return; }
    errEl.textContent = '';
    submitBtn.disabled = true;
    // ห้าม log/แสดงรหัสผ่านที่ไหนทั้งสิ้น — ส่งให้ Supabase ตรงๆ แล้วเคลียร์ช่องทันทีเมื่อสำเร็จ
    function fail(message) {
      submitBtn.disabled = false;
      errEl.textContent = 'เปลี่ยนรหัสผ่านไม่สำเร็จ: ' + (message || 'ไม่ทราบสาเหตุ');
    }
    sbUpdatePassword(pwInput.value)
      .then(function (res) {
        if (res && res.error) { fail(res.error.message); return; }
        pwInput.value = '';
        confirmInput.value = '';
        closePasswordModal();
        showToast('เปลี่ยนรหัสผ่านแล้ว');
      })
      .catch(function (err) { fail(err && err.message); });
  });

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);
  pwInput.focus();
}

function closePasswordModal() {
  var b = document.getElementById('password-modal-backdrop');
  var p = document.getElementById('password-modal');
  if (b) b.remove();
  if (p) p.remove();
}

// ---------- TRUE DREAM — ลิสต์ความฝันส่วนตัว แยกอิสระจาก workspace/task ทั้งหมด ----------
// ไม่ขีดฆ่าตอนติ๊กเสร็จเหมือน task (นี่คือความฝัน ไม่ใช่ภาระ) แต่โชว์วันที่ทำสำเร็จแทน พร้อม toast ฉลอง
var DREAM_MONTHS_TH = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];

function formatDreamDate(iso) {
  if (!iso) return '';
  var d = new Date(iso);
  return d.getDate() + ' ' + DREAM_MONTHS_TH[d.getMonth()] + ' ' + (d.getFullYear() + 543);
}

function openDreamsPanel() {
  if (!state.dreamsData) {
    loadDreams();
  } else {
    renderDreamsPanel();
  }
}

function loadDreams() {
  state.dreamsLoading = true;
  renderDreamsPanel();
  apiGet({ action: 'getDreams' })
    .then(function (res) {
      if (!res.ok) throw new Error(res.error || 'โหลด TRUE DREAM ไม่สำเร็จ');
      state.dreamsData = res.data;
    })
    .catch(function (err) { showToast('ผิดพลาด: ' + err.message); })
    .then(function () {
      state.dreamsLoading = false;
      renderDreamsPanel();
    });
}

function dreamRowEl(dream) {
  var row = document.createElement('div');
  row.className = 'dream-row' + (dream.done ? ' done' : '');

  var check = document.createElement('button');
  check.className = 'dream-check';
  check.textContent = dream.done ? '🎉' : '';
  check.setAttribute('aria-label', 'ทำสำเร็จแล้ว/ยังไม่สำเร็จ');
  check.addEventListener('click', function () {
    var nowDone = !dream.done;
    var idx = state.dreamsData.findIndex(function (d) { return d.id === dream.id; });
    if (idx !== -1) {
      state.dreamsData[idx] = Object.assign({}, dream, {
        done: nowDone,
        completedAt: nowDone ? new Date().toISOString() : ''
      });
    }
    renderDreamsPanel();
    if (nowDone) showToast('🎉 ยินดีด้วย! ความฝันข้อนี้เป็นจริงแล้ว');
    // L2P4: ส่ง done ที่คำนวณแล้วตรงๆ (set ไม่ใช่ toggle)
    queueOp(newOpKey('toggledream'), 'toggleDreamDone', { id: dream.id, done: nowDone });
  });
  row.appendChild(check);

  var body = document.createElement('div');
  body.className = 'dream-body';
  var title = document.createElement('div');
  title.className = 'dream-title';
  title.textContent = dream.title;
  body.appendChild(title);
  if (dream.done) {
    var dateEl = document.createElement('div');
    dateEl.className = 'dream-date';
    dateEl.textContent = '🎉 สำเร็จเมื่อ ' + formatDreamDate(dream.completedAt);
    body.appendChild(dateEl);
  }
  row.appendChild(body);

  return row;
}

function renderDreamsPanel() {
  closeDreamsPanel();

  var backdrop = document.createElement('div');
  backdrop.className = 'backdrop';
  backdrop.id = 'dreams-backdrop';
  backdrop.addEventListener('click', closeDreamsPanel);

  var panel = document.createElement('div');
  panel.className = 'dreams-panel';
  panel.id = 'dreams-panel';

  var h3 = document.createElement('h3');
  h3.textContent = '🌟 TRUE DREAM';
  panel.appendChild(h3);

  if (state.dreamsLoading) {
    var loadingHint = document.createElement('p');
    loadingHint.className = 'empty-hint';
    loadingHint.textContent = 'กำลังโหลด...';
    panel.appendChild(loadingHint);
  } else if (state.dreamsData) {
    var list = document.createElement('div');
    list.className = 'dreams-list';
    state.dreamsData.forEach(function (dream) { list.appendChild(dreamRowEl(dream)); });
    panel.appendChild(list);

    var form = document.createElement('form');
    form.className = 'dreams-add-form';
    var input = document.createElement('input');
    input.placeholder = '+ เพิ่มความฝันใหม่…';
    form.appendChild(input);
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var title = input.value.trim();
      if (!title) return;
      input.value = '';
      var tempId = crypto.randomUUID(); // L2P4: UUID จริงแทน tmp_dream_
      state.dreamsData.push({ id: tempId, title: title, done: false, completedAt: '', createdAt: new Date().toISOString() });
      renderDreamsPanel();
      queueOp(newOpKey('adddream'), 'addDream', { title: title, tempId: tempId });
    });
    panel.appendChild(form);
  }

  var closeBtn = document.createElement('button');
  closeBtn.className = 'close-btn';
  closeBtn.textContent = 'ปิด';
  closeBtn.addEventListener('click', closeDreamsPanel);
  panel.appendChild(closeBtn);

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);
}

function closeDreamsPanel() {
  var b = document.getElementById('dreams-backdrop');
  var p = document.getElementById('dreams-panel');
  if (b) b.remove();
  if (p) p.remove();
}

// ---------- ST1: Stash — กล่องจดข้อความ/ลิงก์ไว้ใช้ซ้ำ (เฉพาะผู้ใช้ที่ line_users.mode='stash') ----------
// ไม่ใช่ to-do list: เก็บได้เฉพาะข้อความกับลิงก์ ข้อความของผู้ใช้ทุกชิ้นใส่ผ่าน textContent/createTextNode เท่านั้น
// (ห้ามต่อสตริง HTML จาก body/tags) ทุกการเขียนเป็น optimistic แล้วส่งผ่านคิวเดิม (queueOp)

var STASH_MAX_LEN = 10000;
var STASH_TRASH_DAYS = 7;
var STASH_CLAMP_LINES = 6;

// แปลงข้อความดิบเป็น { ok, body, tags } — ต้องเหมือน parseStashText ใน supabase/functions/line-webhook/logic.js
// ทุกประการ (T2 ทดสอบ fixtures ชุดเดียวกัน): แฮชแท็กที่ต้นข้อความติดกัน = ป้าย (ตัวพิมพ์เล็ก ไม่ซ้ำ ตามลำดับ)
function parseStashText(text) {
  var rest = String(text == null ? '' : text).trim();
  var tags = [];
  var re = /^#([^\s#]{1,30})(?=\s|$)/;
  var m;
  while ((m = re.exec(rest)) !== null) {
    var tag = m[1].toLowerCase();
    if (tags.indexOf(tag) === -1) tags.push(tag);
    rest = rest.slice(m[0].length).replace(/^\s+/, '');
  }
  var body = rest.trim();
  if (!body) return { ok: false, error: 'ไม่มีข้อความให้เก็บ' };
  if (body.length > STASH_MAX_LEN) return { ok: false, error: 'ข้อความยาวเกิน 10000 ตัวอักษร' };
  return { ok: true, body: body, tags: tags };
}

// ป้ายจากช่องแก้ไข: คั่นด้วยเว้นวรรคหรือจุลภาค ตัด # นำหน้า ตัวพิมพ์เล็ก ไม่ซ้ำ ยาวสุด 30 ตัวอักษรต่อป้าย
function normalizeStashTags(str) {
  var out = [];
  String(str || '').split(/[\s,]+/).forEach(function (raw) {
    var t = raw.replace(/#/g, '').toLowerCase().slice(0, 30);
    if (t && out.indexOf(t) === -1) out.push(t);
  });
  return out;
}

function stashKindOf(body) { return /https?:\/\/[^\s]+/i.test(body) ? 'link' : 'text'; }

// เวลาแบบสัมพัทธ์ภาษาไทย
function stashRelTime(iso, nowMs) {
  var diff = Math.max(0, (nowMs == null ? Date.now() : nowMs) - new Date(iso).getTime());
  var min = Math.floor(diff / 60000);
  if (min < 1) return 'เมื่อสักครู่';
  if (min < 60) return min + ' นาทีที่แล้ว';
  var hr = Math.floor(min / 60);
  if (hr < 24) return hr + ' ชม.ที่แล้ว';
  return Math.floor(hr / 24) + ' วันที่แล้ว';
}

// ข้อความในถังขยะเหลืออีกกี่วันก่อนถูกลบถาวร
function stashTrashLabel(trashedAt, nowMs) {
  var days = Math.floor(((nowMs == null ? Date.now() : nowMs) - new Date(trashedAt).getTime()) / 86400000);
  var left = STASH_TRASH_DAYS - days;
  return left > 0 ? 'ลบถาวรใน ' + left + ' วัน' : 'ลบถาวรเร็วๆ นี้';
}

// แยก URL ออกจากข้อความเป็นส่วนๆ [{text, url?}] — ตัดเครื่องหมายท้ายประโยคออกจากลิงก์
function splitStashSegments(body) {
  var segs = [];
  var re = /https?:\/\/[^\s]+/gi;
  var last = 0;
  var m;
  while ((m = re.exec(body)) !== null) {
    var url = m[0];
    var trail = '';
    var tm = /[.,;:!?'"”’)\]}>]+$/.exec(url);
    if (tm) { trail = tm[0]; url = url.slice(0, url.length - trail.length); }
    if (m.index > last) segs.push({ text: body.slice(last, m.index) });
    if (url) segs.push({ text: url, url: url });
    if (trail) segs.push({ text: trail });
    last = m.index + m[0].length;
  }
  if (last < body.length) segs.push({ text: body.slice(last) });
  return segs;
}

function stashFirstUrl(body) {
  var segs = splitStashSegments(body);
  for (var i = 0; i < segs.length; i++) if (segs[i].url) return segs[i].url;
  return null;
}

// สร้าง node ของ body: ข้อความล้วนเป็น text node, URL เป็น <a> (สร้างทีละ element ไม่ต่อสตริง HTML)
function stashBodyNodes(body) {
  var frag = document.createDocumentFragment();
  splitStashSegments(body).forEach(function (seg) {
    if (seg.url) {
      var a = document.createElement('a');
      a.href = seg.url;
      a.target = '_blank';
      a.rel = 'noopener noreferrer';
      a.textContent = seg.text;
      frag.appendChild(a);
    } else {
      frag.appendChild(document.createTextNode(seg.text));
    }
  });
  return frag;
}

function copyTextToClipboard(text) {
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { ok = false; }
    ta.remove();
    return ok;
  }
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return fallback(); });
  }
  return Promise.resolve(fallback());
}

// ---- state helpers ----
function stashIsActionEntry(entry) {
  var a = entry && entry.data && entry.data.action;
  return a === 'addStash' || a === 'updateStash' || a === 'trashStash' || a === 'restoreStash' || a === 'deleteStash';
}

// id ของ stash ที่ยังมีคำสั่งค้างในคิว (รอส่ง/กำลังส่ง) — ใช้กันผลจาก server เก่าทับสิ่งที่เพิ่งแก้
function stashPendingOps() {
  var ops = { ids: new Set(), deletes: new Set() };
  scanOneOffOps(function (d) {
    return d.action === 'addStash' || d.action === 'updateStash' || d.action === 'trashStash' ||
      d.action === 'restoreStash' || d.action === 'deleteStash';
  }).forEach(function (d) {
    ops.ids.add(d.params.id);
    if (d.action === 'deleteStash') ops.deletes.add(d.params.id);
  });
  return ops;
}

function mergeServerStash(rows) {
  var ops = stashPendingOps();
  var local = {};
  state.stash.forEach(function (it) { local[it.id] = it; });
  var seen = {};
  var merged = rows.filter(function (r) { return !ops.deletes.has(r.id); }).map(function (r) {
    seen[r.id] = true;
    return (ops.ids.has(r.id) && local[r.id]) ? local[r.id] : r;
  });
  // รายการที่เพิ่งเพิ่ม (optimistic) แต่ server ยังไม่ยืนยัน ต้องไม่หายจากจอ
  state.stash.forEach(function (it) {
    if (!seen[it.id] && ops.ids.has(it.id) && !ops.deletes.has(it.id)) merged.push(it);
  });
  merged.sort(function (a, b) { return a.created_at < b.created_at ? 1 : (a.created_at > b.created_at ? -1 : 0); });
  return merged;
}

function loadStash() {
  state.stashLoading = true;
  renderStash();
  return apiGet({ action: 'getStash' })
    .then(function (res) {
      if (!res.ok) throw new Error(res.error || 'โหลด Stash ไม่สำเร็จ');
      state.stash = mergeServerStash(res.data);
      state.stashLoaded = true;
    })
    .catch(function (err) { showToast('ผิดพลาด: ' + err.message); })
    .then(function () {
      state.stashLoading = false;
      renderStash();
    });
}

var stashRealtimeTimer = null;
function debouncedLoadStash() {
  clearTimeout(stashRealtimeTimer);
  stashRealtimeTimer = setTimeout(function () {
    if (document.getElementById('stash-panel')) loadStash(); // โหลดเฉพาะตอนเปิดแผงอยู่
  }, 400);
}

// ผลจากคิวของ action stash (เรียกจาก applyQueueResult) — ใช้ผลจาก server แทนค่า optimistic เฉพาะเมื่อไม่มีคำสั่งอื่นค้างของ id เดียวกัน
function applyStashQueueResult(action, params, result) {
  if (action === 'deleteStash') return;
  var ops = stashPendingOps();
  if (!ops.ids.has(params.id)) {
    var i = state.stash.findIndex(function (it) { return it.id === params.id; });
    if (i !== -1) state.stash[i] = result;
  }
  renderStash();
}

function stashFind(id) {
  return state.stash.find(function (it) { return it.id === id; });
}

function stashPatchLocal(id, patch) {
  var i = state.stash.findIndex(function (it) { return it.id === id; });
  if (i === -1) return;
  state.stash[i] = Object.assign({}, state.stash[i], patch, { updated_at: new Date().toISOString() });
}

// ---- actions (optimistic + คิว) ----
function stashAdd(body, tags) {
  var id = crypto.randomUUID();
  var nowIso = new Date().toISOString();
  state.stash.unshift({
    id: id, body: body, kind: stashKindOf(body), tags: tags, pinned: false, source: 'app',
    trashed_at: null, created_at: nowIso, updated_at: nowIso
  });
  renderStash();
  queueOp(newOpKey('stash'), 'addStash', { id: id, body: body, tags: tags });
}

function stashUpdate(id, fields) {
  var patch = Object.assign({}, fields);
  if (fields.hasOwnProperty('body')) patch.kind = stashKindOf(fields.body);
  stashPatchLocal(id, patch);
  renderStash();
  queueOp(newOpKey('stash'), 'updateStash', { id: id, fields: fields });
}

function stashTrashItem(id, toastMsg) {
  stashPatchLocal(id, { trashed_at: new Date().toISOString() });
  renderStash();
  showToast(toastMsg || 'ย้ายไปถังขยะแล้ว');
  queueOp(newOpKey('stash'), 'trashStash', { id: id });
}

function stashRestoreItem(id) {
  stashPatchLocal(id, { trashed_at: null });
  renderStash();
  queueOp(newOpKey('stash'), 'restoreStash', { id: id });
}

function stashDeleteForever(id) {
  if (!confirm('ลบถาวร? กู้คืนไม่ได้')) return;
  state.stash = state.stash.filter(function (it) { return it.id !== id; });
  renderStash();
  queueOp(newOpKey('stash'), 'deleteStash', { id: id });
}

// ---- ST2: โหมดเลือกหลายรายการ + คำสั่งรวม (1 คำสั่ง = 1 คิวต่อรายการ, optimistic, 1 toast) ----
function stashToggleSelected(id) {
  if (state.stashSelectedIds.has(id)) state.stashSelectedIds.delete(id);
  else state.stashSelectedIds.add(id);
  renderStash();
}

function stashEnterSelectMode() {
  state.stashSelectMode = true;
  state.stashSelectedIds = new Set();
  renderStash();
}

// ออกจากโหมด + ล้างรายการที่เลือกเสมอ (ยกเลิก / Escape / ← กลับ / ปิดแผง / สลับแท็บ / ทำคำสั่งเสร็จ)
function stashExitSelectMode() {
  if (!state.stashSelectMode && state.stashSelectedIds.size === 0) return;
  state.stashSelectMode = false;
  state.stashSelectedIds = new Set();
  renderStash();
}

// รายการที่เลือกอยู่ เรียงตามลำดับบนหน้าจอ (เฉพาะที่ยังมองเห็นภายใต้ตัวกรอง/ค้นหาปัจจุบัน)
function stashSelectedItems() {
  return stashVisibleItems().filter(function (it) { return state.stashSelectedIds.has(it.id); });
}

function stashSelectAllVisible() {
  state.stashSelectedIds = new Set(stashVisibleItems().map(function (it) { return it.id; }));
  renderStash();
}

// คิวเขียนต่อรายการ (ไม่ render/ไม่ toast) — ใช้ซ้ำในคำสั่งรวม
function stashQueueTrash(id) {
  stashPatchLocal(id, { trashed_at: new Date().toISOString() });
  queueOp(newOpKey('stash'), 'trashStash', { id: id });
}
function stashQueueRestore(id) {
  stashPatchLocal(id, { trashed_at: null });
  queueOp(newOpKey('stash'), 'restoreStash', { id: id });
}
function stashQueueDelete(id) {
  state.stash = state.stash.filter(function (it) { return it.id !== id; });
  queueOp(newOpKey('stash'), 'deleteStash', { id: id });
}
function stashQueuePin(id, pinned) {
  stashPatchLocal(id, { pinned: pinned });
  queueOp(newOpKey('stash'), 'updateStash', { id: id, fields: { pinned: pinned } });
}

// ทำคำสั่งรวมกับรายการที่เลือก: N = 0 ไม่ทำอะไร (ไม่ส่งคำขอ ไม่ toast)
function stashBulk(kind) {
  var items = stashSelectedItems();
  var n = items.length;
  if (n === 0) return;
  var msg;
  if (kind === 'copy') {
    var text = items.map(function (it) { return it.body; }).join('\n\n');
    copyTextToClipboard(text).then(function (ok) {
      if (!ok) { showToast('คัดลอกไม่สำเร็จ'); return; }
      showToast('คัดลอก ' + n + ' รายการแล้ว');
      stashExitSelectMode();
    });
    return;
  }
  if (kind === 'permanent') {
    if (!confirm('ลบถาวร ' + n + ' รายการ? กู้คืนไม่ได้')) return;
    items.forEach(function (it) { stashQueueDelete(it.id); });
    msg = 'ลบถาวร ' + n + ' รายการ';
  } else if (kind === 'restore') {
    items.forEach(function (it) { stashQueueRestore(it.id); });
    msg = 'กู้คืน ' + n + ' รายการ';
  } else if (kind === 'done') {
    items.forEach(function (it) { stashQueueTrash(it.id); });
    msg = 'ย้ายไปถังขยะ ' + n + ' รายการ';
  } else if (kind === 'trash') {
    items.forEach(function (it) { stashQueueTrash(it.id); });
    msg = 'ลบแล้ว ' + n + ' รายการ · กู้คืนได้ในถังขยะ 7 วัน';
  } else if (kind === 'pin') {
    var allPinned = items.every(function (it) { return it.pinned; });
    items.forEach(function (it) { stashQueuePin(it.id, !allPinned); });
    msg = (allPinned ? 'เลิกปักหมุด ' : 'ปักหมุด ') + n + ' รายการ';
  } else {
    return;
  }
  showToast(msg);
  state.stashSelectMode = false;
  state.stashSelectedIds = new Set();
  renderStash();
}

// แถบล่างของโหมดเลือก (อยู่ในแผง Stash) — สร้างใหม่ทุกครั้งที่ renderStash
function stashSelectBarRender(panel) {
  var old = document.getElementById('stash-select-bar');
  if (old) old.remove();
  if (!state.stashSelectMode) return;
  var inTrash = state.stashFilter === 'trash';
  var sel = stashSelectedItems();
  var n = sel.length;

  var bar = document.createElement('div');
  bar.className = 'stash-select-bar';
  bar.id = 'stash-select-bar';

  var top = document.createElement('div');
  top.className = 'stash-select-top';
  var count = document.createElement('span');
  count.className = 'select-count';
  count.id = 'stash-select-count';
  count.textContent = 'เลือกแล้ว ' + n;
  top.appendChild(count);
  var allBtn = document.createElement('button');
  allBtn.type = 'button';
  allBtn.id = 'stash-select-all';
  allBtn.textContent = 'เลือกทั้งหมด';
  allBtn.addEventListener('click', stashSelectAllVisible);
  top.appendChild(allBtn);
  var cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.id = 'stash-select-cancel';
  cancelBtn.textContent = 'ยกเลิก';
  cancelBtn.addEventListener('click', stashExitSelectMode);
  top.appendChild(cancelBtn);
  bar.appendChild(top);

  var acts = document.createElement('div');
  acts.className = 'stash-select-actions';
  function addAct(id, label, kind) {
    var b = document.createElement('button');
    b.type = 'button';
    b.id = id;
    b.textContent = label;
    b.disabled = (n === 0);
    b.addEventListener('click', function () { stashBulk(kind); });
    acts.appendChild(b);
  }
  if (inTrash) {
    addAct('stash-bulk-restore', '↩ กู้คืน', 'restore');
    addAct('stash-bulk-permanent', 'ลบถาวร', 'permanent');
  } else {
    var allPinned = n > 0 && sel.every(function (it) { return it.pinned; });
    addAct('stash-bulk-done', '✓ เสร็จแล้ว', 'done');
    addAct('stash-bulk-trash', '🗑 ลบ', 'trash');
    addAct('stash-bulk-pin', allPinned ? 'เลิกปักหมุด' : '📌 ปักหมุด', 'pin');
    addAct('stash-bulk-copy', '📋 คัดลอก', 'copy');
  }
  bar.appendChild(acts);
  panel.appendChild(bar);
}

// ---- view ----
function stashMatchesSearch(item, q) {
  if (!q) return true;
  var needle = q.toLowerCase();
  if (item.body.toLowerCase().indexOf(needle) !== -1) return true;
  var tagNeedle = needle.replace(/^#/, '');
  return (item.tags || []).some(function (t) { return t.indexOf(tagNeedle) !== -1; });
}

function stashSortActive(a, b) {
  if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
  return a.created_at < b.created_at ? 1 : (a.created_at > b.created_at ? -1 : 0);
}

function stashVisibleItems() {
  var f = state.stashFilter;
  var q = (state.stashSearch || '').trim();
  if (f === 'trash') {
    return state.stash.filter(function (it) { return it.trashed_at && stashMatchesSearch(it, q); })
      .sort(function (a, b) { return a.trashed_at < b.trashed_at ? 1 : (a.trashed_at > b.trashed_at ? -1 : 0); });
  }
  return state.stash.filter(function (it) {
    if (it.trashed_at) return false;
    if (f === 'pinned' && !it.pinned) return false;
    if (f === 'link' && it.kind !== 'link') return false;
    if (f.indexOf('tag:') === 0 && (it.tags || []).indexOf(f.slice(4)) === -1) return false;
    return stashMatchesSearch(it, q);
  }).sort(stashSortActive);
}

function stashActionBtn(label, cls, onClick, aria) {
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'stash-act ' + cls;
  b.textContent = label;
  if (aria) b.setAttribute('aria-label', aria);
  b.addEventListener('click', onClick);
  return b;
}

function stashCardEl(item, inTrash) {
  var card = document.createElement('div');
  card.className = 'stash-card';
  card.setAttribute('data-id', item.id);

  var meta = document.createElement('div');
  meta.className = 'stash-meta';
  var parts = [];
  if (!inTrash && item.pinned) parts.push('📌');
  parts.push(inTrash ? stashTrashLabel(item.trashed_at) : stashRelTime(item.created_at));
  if (!inTrash && item.source === 'line') parts.push('LINE');
  meta.textContent = parts.join(' · ');
  card.appendChild(meta);

  var long = item.body.split('\n').length > STASH_CLAMP_LINES || item.body.length > 300;
  var expanded = state.stashExpanded.has(item.id);
  var body = document.createElement('div');
  body.className = 'stash-body' + (long && !expanded ? ' clamped' : '');
  body.appendChild(stashBodyNodes(item.body));
  card.appendChild(body);
  if (long) {
    var more = document.createElement('button');
    more.type = 'button';
    more.className = 'stash-more';
    more.textContent = expanded ? 'ย่อ' : 'ดูเพิ่ม';
    more.addEventListener('click', function () {
      if (expanded) state.stashExpanded.delete(item.id); else state.stashExpanded.add(item.id);
      renderStash();
    });
    card.appendChild(more);
  }

  if (item.tags && item.tags.length) {
    var tagsEl = document.createElement('div');
    tagsEl.className = 'stash-tags';
    item.tags.forEach(function (t) {
      var chip = document.createElement('span');
      chip.className = 'stash-tag';
      chip.textContent = '#' + t;
      tagsEl.appendChild(chip);
    });
    card.appendChild(tagsEl);
  }

  var acts = document.createElement('div');
  acts.className = 'stash-actions';
  if (inTrash) {
    acts.appendChild(stashActionBtn('↩ กู้คืน', 'restore', function () { stashRestoreItem(item.id); }));
    acts.appendChild(stashActionBtn('ลบถาวร', 'delete', function () { stashDeleteForever(item.id); }));
  } else {
    acts.appendChild(stashActionBtn('📋 คัดลอก', 'copy', function () {
      copyTextToClipboard(item.body).then(function (ok) { showToast(ok ? 'คัดลอกแล้ว' : 'คัดลอกไม่สำเร็จ'); });
    }));
    var url = item.kind === 'link' ? stashFirstUrl(item.body) : null;
    if (url) {
      acts.appendChild(stashActionBtn('🔗 เปิด', 'open', function () {
        window.open(url, '_blank', 'noopener,noreferrer');
      }));
    }
    acts.appendChild(stashActionBtn('📌', 'pin' + (item.pinned ? ' on' : ''), function () {
      stashUpdate(item.id, { pinned: !item.pinned });
    }, item.pinned ? 'เลิกปักหมุด' : 'ปักหมุด'));
    acts.appendChild(stashActionBtn('✏️', 'edit', function () { openStashEditModal(item.id); }, 'แก้ไข'));
    acts.appendChild(stashActionBtn('🗑', 'trash', function () {
      stashTrashItem(item.id, 'ลบแล้ว · กู้คืนได้ในถังขยะ 7 วัน');
    }, 'ลบ'));
    acts.appendChild(stashActionBtn('✓ เสร็จแล้ว', 'done', function () { stashTrashItem(item.id); }));
  }
  if (state.stashSelectMode) {
    // ST2: โหมดเลือก — ซ่อนปุ่มของการ์ด แตะที่ใดก็ได้บนการ์ดเพื่อติ๊ก/เอาออก
    var picked = state.stashSelectedIds.has(item.id);
    card.classList.add('selectable');
    if (picked) card.classList.add('selected');
    var check = document.createElement('span');
    check.className = 'stash-check';
    check.setAttribute('aria-hidden', 'true');
    check.textContent = picked ? '✓' : '';
    card.insertBefore(check, card.firstChild);
    card.addEventListener('click', function () { stashToggleSelected(item.id); });
    return card;
  }
  card.appendChild(acts);
  return card;
}

function stashChipsRender(container) {
  container.textContent = '';
  var active = state.stash.filter(function (it) { return !it.trashed_at; });
  var trashCount = state.stash.length - active.length;
  var tagSet = {};
  active.forEach(function (it) { (it.tags || []).forEach(function (t) { tagSet[t] = true; }); });
  var tags = Object.keys(tagSet).sort();
  if (state.stashFilter.indexOf('tag:') === 0 && !tagSet[state.stashFilter.slice(4)]) state.stashFilter = 'all';

  var defs = [
    { id: 'all', label: 'ทั้งหมด' },
    { id: 'pinned', label: '📌 ปักหมุด' },
    { id: 'link', label: '🔗 ลิงก์' }
  ];
  tags.forEach(function (t) { defs.push({ id: 'tag:' + t, label: '#' + t }); });
  defs.push({ id: 'trash', label: '🗑 ถังขยะ (' + trashCount + ')' });
  defs.forEach(function (d) {
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'stash-chip' + (state.stashFilter === d.id ? ' active' : '');
    b.setAttribute('data-filter', d.id);
    b.textContent = d.label;
    b.addEventListener('click', function () {
      if (state.stashFilter !== d.id) state.stashSelectedIds = new Set(); // ST2: เปลี่ยนตัวกรอง = ล้างที่เลือก
      state.stashFilter = d.id;
      renderStash();
    });
    container.appendChild(b);
  });
}

// วาดส่วนที่เปลี่ยนได้ (ชิป + รายการ) ใหม่ — ช่องพิมพ์/ค้นหาไม่ถูกสร้างใหม่ จึงไม่เสียโฟกัสหรือข้อความที่พิมพ์ค้าง
function renderStash() {
  var panel = document.getElementById('stash-panel');
  if (!panel) return;
  stashChipsRender(document.getElementById('stash-chips'));
  var selBtn = document.getElementById('stash-select-btn');
  if (selBtn) {
    selBtn.classList.toggle('active', state.stashSelectMode);
    selBtn.setAttribute('aria-pressed', state.stashSelectMode ? 'true' : 'false');
  }
  if (state.stashSelectedIds.size) {
    // ตัดรายการที่ไม่อยู่ในมุมมองปัจจุบัน (ค้นหา/ลบจากที่อื่น) ออกจากที่เลือก
    var visibleIds = {};
    stashVisibleItems().forEach(function (it) { visibleIds[it.id] = true; });
    state.stashSelectedIds.forEach(function (id) { if (!visibleIds[id]) state.stashSelectedIds.delete(id); });
  }
  stashSelectBarRender(panel);

  var list = document.getElementById('stash-list');
  list.textContent = '';
  var inTrash = state.stashFilter === 'trash';

  if (inTrash) {
    var note = document.createElement('p');
    note.className = 'stash-trash-note';
    note.textContent = 'ของในถังขยะจะถูกลบถาวรอัตโนมัติเมื่อครบ ' + STASH_TRASH_DAYS + ' วัน';
    list.appendChild(note);
  }
  if (state.stashLoading && !state.stashLoaded) {
    var loading = document.createElement('p');
    loading.className = 'empty-hint';
    loading.textContent = 'กำลังโหลด...';
    list.appendChild(loading);
    return;
  }
  var items = stashVisibleItems();
  if (!items.length) {
    var empty = document.createElement('p');
    empty.className = 'empty-hint stash-empty';
    if ((state.stashSearch || '').trim()) empty.textContent = 'ไม่พบรายการที่ตรงกับคำค้น';
    else if (inTrash) empty.textContent = 'ถังขยะว่าง';
    else empty.textContent = 'ยังไม่มีอะไรใน Stash — ส่งข้อความหา LINE bot หรือจดในช่องด้านบน';
    list.appendChild(empty);
    return;
  }
  items.forEach(function (it) { list.appendChild(stashCardEl(it, inTrash)); });
}

function stashSaveFromInput() {
  var input = document.getElementById('stash-input');
  var errEl = document.getElementById('stash-error');
  var parsed = parseStashText(input.value);
  if (!parsed.ok) { errEl.textContent = parsed.error; return; }
  errEl.textContent = '';
  input.value = '';
  if (state.stashFilter === 'trash') state.stashFilter = 'all';
  stashAdd(parsed.body, parsed.tags);
  input.focus();
}

function openStashPanel() {
  if (document.getElementById('stash-panel')) return;
  var panel = document.createElement('div');
  panel.className = 'stash-panel';
  panel.id = 'stash-panel';

  var header = document.createElement('div');
  header.className = 'stash-header';
  var h3 = document.createElement('h3');
  h3.textContent = STASH_ICON + ' Stash';
  var backBtn = document.createElement('button');
  backBtn.type = 'button';
  backBtn.className = 'stash-back';
  backBtn.id = 'stash-back';
  backBtn.textContent = '← กลับ';
  backBtn.setAttribute('aria-label', 'กลับ');
  backBtn.addEventListener('click', function () { requestCloseStash(); });
  var headerInner = document.createElement('div');
  headerInner.className = 'stash-header-inner';
  headerInner.appendChild(backBtn);
  headerInner.appendChild(h3);
  header.appendChild(headerInner);
  panel.appendChild(header);

  var inner = document.createElement('div');
  inner.className = 'stash-inner';

  var capture = document.createElement('div');
  capture.className = 'stash-capture';
  var input = document.createElement('textarea');
  input.id = 'stash-input';
  input.rows = 2;
  input.placeholder = 'จดลง Stash… (#ป้าย ไว้หน้าข้อความได้)';
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); stashSaveFromInput(); }
  });
  var saveBtn = document.createElement('button');
  saveBtn.type = 'button';
  saveBtn.id = 'stash-save-btn';
  saveBtn.className = 'stash-save';
  saveBtn.textContent = 'เก็บ';
  saveBtn.addEventListener('click', stashSaveFromInput);
  capture.appendChild(input);
  capture.appendChild(saveBtn);
  inner.appendChild(capture);

  var errEl = document.createElement('p');
  errEl.className = 'stash-error';
  errEl.id = 'stash-error';
  errEl.setAttribute('role', 'alert');
  inner.appendChild(errEl);

  var search = document.createElement('input');
  search.type = 'search';
  search.id = 'stash-search';
  search.className = 'stash-search';
  search.placeholder = 'ค้นหา';
  search.value = state.stashSearch || '';
  search.addEventListener('input', function () {
    state.stashSearch = search.value;
    renderStash();
  });
  inner.appendChild(search);

  var chips = document.createElement('div');
  chips.className = 'stash-chips';
  chips.id = 'stash-chips';
  var toolbar = document.createElement('div');
  toolbar.className = 'stash-toolbar';
  toolbar.appendChild(chips);
  var selectBtn = document.createElement('button');
  selectBtn.type = 'button';
  selectBtn.id = 'stash-select-btn';
  selectBtn.className = 'stash-select-btn';
  selectBtn.textContent = '☑ เลือก';
  selectBtn.addEventListener('click', function () {
    if (state.stashSelectMode) stashExitSelectMode(); else stashEnterSelectMode();
  });
  toolbar.appendChild(selectBtn);
  inner.appendChild(toolbar);

  var list = document.createElement('div');
  list.className = 'stash-list';
  list.id = 'stash-list';
  inner.appendChild(list);

  panel.appendChild(inner);
  document.body.appendChild(panel);
  document.body.classList.add('stash-open'); // ยก topbar ให้อยู่เหนือแผง (เมนู ≡ ใช้ได้) และซ่อนแถว 2 ที่แผงทับ
  positionStashPanel();
  // ปุ่ม back ของมือถือ/เบราว์เซอร์ปิดแผงแทนที่จะออกจากหน้า — push entry เดียวเท่านั้น (ไม่ซ้ำถ้ามีอยู่แล้ว)
  if (!(history.state && history.state.stashPanel)) history.pushState({ stashPanel: true }, '');
  renderTabs();
  renderStash();
  loadStash();
}

function stashPanelOpen() { return !!document.getElementById('stash-panel'); }

// แผงเริ่มใต้ .topbar-row1 (วัดตอนเปิด และวัดใหม่ตอน resize) เพื่อให้แท็บ/Someday/Dream/≡ ยังมองเห็นและกดได้
function positionStashPanel() {
  var p = document.getElementById('stash-panel');
  var row1 = document.querySelector('.topbar-row1');
  if (!p || !row1) return;
  p.style.top = Math.max(0, Math.round(row1.getBoundingClientRect().bottom)) + 'px';
}
window.addEventListener('resize', positionStashPanel);

// ปิดแผงตรงๆ (ไม่แตะ history) — ใช้โดย popstate และ sign-out
function closeStashPanel() {
  closeStashEditModal();
  state.stashSelectMode = false; // ST2: ปิดแผง/กลับ/สลับแท็บ = ออกจากโหมดเลือกและล้างที่เลือก
  state.stashSelectedIds = new Set();
  var p = document.getElementById('stash-panel');
  if (p) p.remove();
  document.body.classList.remove('stash-open');
  renderTabs();
}

// ทางปิดแผงทางเดียวของทุกปุ่ม (← กลับ, แท็บ Stash, Escape, แตะ Personal/Office/Someday/Dream):
// ถ้ามี entry ของแผงใน history ให้ history.back() แล้ว popstate เป็นตัวปิดจริง + เรียก after ต่อ (อะซิงโครนัส)
var stashAfterClose = null;
function requestCloseStash(after) {
  if (!stashPanelOpen()) { if (after) after(); return; }
  if (history.state && history.state.stashPanel) {
    stashAfterClose = after || null;
    history.back();
    return;
  }
  closeStashPanel();
  if (after) after();
}
window.addEventListener('popstate', function () {
  if (!stashPanelOpen()) return;
  closeStashPanel();
  var cb = stashAfterClose;
  stashAfterClose = null;
  if (cb) cb();
});

// ---- modal แก้ไข (ข้อความ + ป้าย) ----
function openStashEditModal(id) {
  var item = stashFind(id);
  if (!item) return;
  closeStashEditModal();

  var backdrop = document.createElement('div');
  backdrop.className = 'backdrop stash-edit-backdrop';
  backdrop.id = 'stash-edit-backdrop';
  backdrop.addEventListener('click', closeStashEditModal);

  var panel = document.createElement('form');
  panel.className = 'modal-panel password-modal stash-edit-modal';
  panel.id = 'stash-edit-modal';
  panel.noValidate = true;

  var h3 = document.createElement('h3');
  h3.textContent = '✏️ แก้ไข';
  panel.appendChild(h3);

  var bodyWrap = document.createElement('label');
  bodyWrap.className = 'form-field';
  var bodySpan = document.createElement('span');
  bodySpan.textContent = 'ข้อความ';
  var bodyInput = document.createElement('textarea');
  bodyInput.id = 'stash-edit-body';
  bodyInput.rows = 6;
  bodyInput.value = item.body;
  bodyWrap.appendChild(bodySpan);
  bodyWrap.appendChild(bodyInput);
  panel.appendChild(bodyWrap);

  var tagWrap = document.createElement('label');
  tagWrap.className = 'form-field';
  var tagSpan = document.createElement('span');
  tagSpan.textContent = 'ป้าย (คั่นด้วยเว้นวรรคหรือจุลภาค)';
  var tagInput = document.createElement('input');
  tagInput.type = 'text';
  tagInput.id = 'stash-edit-tags';
  tagInput.value = (item.tags || []).join(' ');
  tagWrap.appendChild(tagSpan);
  tagWrap.appendChild(tagInput);
  panel.appendChild(tagWrap);

  var errEl = document.createElement('p');
  errEl.className = 'form-error';
  errEl.id = 'stash-edit-error';
  errEl.setAttribute('role', 'alert');
  panel.appendChild(errEl);

  var actions = document.createElement('div');
  actions.className = 'form-actions';
  var cancelBtn = document.createElement('button');
  cancelBtn.type = 'button';
  cancelBtn.className = 'close-btn';
  cancelBtn.id = 'stash-edit-cancel';
  cancelBtn.textContent = 'ยกเลิก';
  cancelBtn.addEventListener('click', closeStashEditModal);
  var submitBtn = document.createElement('button');
  submitBtn.type = 'submit';
  submitBtn.className = 'primary-btn';
  submitBtn.id = 'stash-edit-save';
  submitBtn.textContent = 'บันทึก';
  actions.appendChild(cancelBtn);
  actions.appendChild(submitBtn);
  panel.appendChild(actions);

  panel.addEventListener('submit', function (e) {
    e.preventDefault();
    var body = bodyInput.value.trim();
    if (!body) { errEl.textContent = 'ไม่มีข้อความให้เก็บ'; return; }
    if (body.length > STASH_MAX_LEN) { errEl.textContent = 'ข้อความยาวเกิน 10000 ตัวอักษร'; return; }
    closeStashEditModal();
    stashUpdate(id, { body: body, tags: normalizeStashTags(tagInput.value) });
  });

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);
  bodyInput.focus();
}

function closeStashEditModal() {
  var b = document.getElementById('stash-edit-backdrop');
  var p = document.getElementById('stash-edit-modal');
  if (b) b.remove();
  if (p) p.remove();
}

// ปุ่ม Stash บน topbar: โชว์เฉพาะ mode='stash' (เรียกหลัง boot) และเปิดแผงอัตโนมัติถ้า URL มี ?view=stash
function setupStashButton() {
  if (typeof sbGetLineMode !== 'function') return;
  sbGetLineMode().then(function (mode) {
    var btn = document.getElementById('stash-btn');
    if (!btn) return;
    if (mode !== 'stash') { btn.hidden = true; return; }
    btn.hidden = false;
    var wantOpen = false;
    try { wantOpen = new URLSearchParams(window.location.search).get('view') === 'stash'; } catch (e) {}
    if (wantOpen) openStashPanel();
  }).catch(function () {});
}

// ---------- data loading ----------
// เก็บบอร์ดล่าสุดของแต่ละ workspace ไว้ใน localStorage — ใช้โชว์ทันทีตอนเปิดแอป/สลับ workspace
// ระหว่างรอข้อมูลสดจริงจาก network (รู้สึกเร็วขึ้นมาก แม้ network เองจะช้าเท่าเดิมก็ตาม)
function cacheBoard(board) {
  // L2P4: ts2_ prefix กันชนกับ ts_cache_<workspace> ของแอปเดิมที่ origin เดียวกัน
  try { localStorage.setItem(STORAGE_PREFIX + 'cache_' + board.workspace, JSON.stringify(board)); } catch (e) {}
}

function tryRenderFromCache(workspace) {
  try {
    var raw = localStorage.getItem(STORAGE_PREFIX + 'cache_' + workspace); // L2P4: ts2_ prefix
    if (!raw) return;
    state.board = JSON.parse(raw);
    refreshUI();
  } catch (e) {}
}

function loadBoard() {
  setLoading(true, 'กำลังโหลดข้อมูล...');
  return apiGet({ action: 'getBoard', workspace: state.workspace, weekStart: state.weekStart })
    .then(function (res) {
      if (!res.ok) throw new Error(res.error || 'โหลดข้อมูลไม่สำเร็จ');
      // ใช้ merge เดียวกับตอน poll เสมอ (ไม่ใช่แค่ทับ state.board ตรงๆ) กัน task ที่เพิ่ง optimistic
      // เพิ่ม/แก้/ลบไว้แล้วยังอยู่ในคิวไม่ทันส่งเสร็จ หายวับไปตอนโหลดบอร์ดรอบแรกหลังเปิดหน้าใหม่
      mergeServerBoard(res.data);
      lastBoardSignature = boardSignature(res.data); // sync baseline ให้ poll รอบถัดไปเทียบถูกจุด
      cacheBoard(state.board);
      refreshUI();
    })
    .catch(function (err) {
      showToast('ผิดพลาด: ' + err.message);
    })
    .then(function () {
      setLoading(false);
    });
}

// ---------- polling: เช็คข้อมูลใหม่จาก server เป็นระยะ ไม่ต้องรอผู้ใช้กดอะไรเอง ----------
// เทียบลายเซ็น JSON ก่อนเสมอ ไม่ re-render ถ้าไม่มีอะไรเปลี่ยนจริง (กันจอกระพริบ/เปลืองแรงเปล่าๆ)
// และตอน merge ต้อง "ป้องกัน" ไม่ให้ข้อมูลเก่าจาก server ทับสิ่งที่เรากำลังแก้/ลบ/เพิ่มค้างอยู่ในคิว
var POLL_INTERVAL_MS = 60000; // L2P4: เดิม 4500ms — ตอนนี้ Realtime เป็นตัวหลัก อันนี้เหลือไว้เป็น safety net เฉยๆ
var lastBoardSignature = null;

function boardSignature(board) {
  return JSON.stringify(board);
}

function findTaskAnywhereLocal(id) {
  if (!state.board) return null;
  for (var i = 0; i < state.board.days.length; i++) {
    var found = state.board.days[i].tasks.find(function (t) { return t.id === id; });
    if (found) return found;
  }
  return state.board.someday.find(function (t) { return t.id === id; }) || null;
}

function collectDirtyTaskIds() {
  var ids = new Set();
  Object.keys(queueStore).forEach(function (k) { if (k.indexOf('task:') === 0) ids.add(k.slice(5)); });
  Object.keys(inFlightData).forEach(function (k) { if (k.indexOf('task:') === 0) ids.add(k.slice(5)); });
  return ids;
}

function scanOneOffOps(predicate) {
  var out = [];
  function scan(dataObj) { if (dataObj && predicate(dataObj)) out.push(dataObj); }
  Object.keys(queueStore).forEach(function (k) { if (k.indexOf('op:') === 0) scan(queueStore[k].data); });
  Object.keys(inFlightData).forEach(function (k) { if (k.indexOf('op:') === 0) scan(inFlightData[k]); });
  return out;
}

function collectPendingDeleteIds() {
  var ids = new Set();
  scanOneOffOps(function (d) { return d.action === 'deleteTask'; })
    .forEach(function (d) { ids.add(d.params.id); });
  return ids;
}

// task ที่เพิ่งเพิ่มแบบ optimistic แต่ server ยังไม่ยืนยันกลับมา (ยังเป็น temp id อยู่) — ต้องเติมกลับ
// เข้าไปในบอร์ดที่ได้จาก server ทุกครั้งที่ poll ไม่งั้นจะหายวับไปจากจอจนกว่า addTask จะสำเร็จจริง
function collectPendingCreates() {
  var creates = [];
  scanOneOffOps(function (d) { return d.action === 'addTask'; })
    .forEach(function (d) {
      var t = findTaskAnywhereLocal(d.params.tempId);
      if (t) creates.push(t);
    });
  return creates;
}

function mergeServerBoard(serverBoard) {
  var dirtyIds = collectDirtyTaskIds();
  var deleteIds = collectPendingDeleteIds();
  var pendingCreates = collectPendingCreates();
  var prevBoard = state.board;

  function protect(tasks, findLocal) {
    return tasks
      .filter(function (t) { return !deleteIds.has(t.id); })
      .map(function (t) {
        if (!dirtyIds.has(t.id)) return t;
        var local = findLocal(t.id);
        return local || t; // ยังมีการแก้ไขค้างอยู่ในคิวสำหรับ task นี้ ใช้ของเครื่องไปก่อน ไม่ทับด้วยของ server
      });
  }

  serverBoard.days.forEach(function (d) {
    var localDay = prevBoard && prevBoard.days.find(function (ld) { return ld.date === d.date; });
    d.tasks = protect(d.tasks, function (id) {
      return localDay && localDay.tasks.find(function (t) { return t.id === id; });
    });
  });
  serverBoard.someday = protect(serverBoard.someday, function (id) {
    return prevBoard && prevBoard.someday.find(function (t) { return t.id === id; });
  });

  state.board = serverBoard;
  pendingCreates.forEach(function (t) { insertTaskLocal(t); });
}

function pollBoard() {
  if (document.hidden) return; // แท็บไม่ได้เปิดดูอยู่ ไม่ต้อง poll เปลืองเปล่าๆ
  apiGet({ action: 'getBoard', workspace: state.workspace, weekStart: state.weekStart })
    .then(function (res) {
      if (!res.ok) return;
      var sig = boardSignature(res.data);
      if (sig === lastBoardSignature) return; // ไม่มีอะไรเปลี่ยนจาก server เลย ไม่ต้อง re-render
      lastBoardSignature = sig;
      mergeServerBoard(res.data);
      cacheBoard(state.board);
      refreshUI();
    })
    .catch(function () { /* poll เงียบๆ พังไม่ต้องแจ้งเตือนรบกวน ลองใหม่รอบถัดไปเอง */ });
}

// L2P4: กันตั้ง interval ซ้อน — bootApp() อาจถูกเรียกอีกรอบหลังออกจากระบบแล้ว login ใหม่
var pollingTimer = null;
function startPolling() {
  if (pollingTimer) return;
  pollingTimer = setInterval(pollBoard, POLL_INTERVAL_MS);
}

// ---------- events ----------
// ST1: ขณะเปิด Stash การกด Dream/Someday ปิด Stash ก่อนแล้วค่อยทำงานปกติ
document.getElementById('dreams-btn').addEventListener('click', function () { requestCloseStash(openDreamsPanel); });

// ST1: ปุ่ม Stash (ซ่อนไว้จนกว่ารู้ว่า mode='stash' — ดู setupStashButton)
(function () {
  var stashBtn = document.getElementById('stash-btn');
  stashBtn.appendChild(document.createTextNode(STASH_ICON + ' '));
  var label = document.createElement('span');
  label.className = 'btn-label';
  label.textContent = 'Stash';
  stashBtn.appendChild(label);
  stashBtn.addEventListener('click', function () {
    if (stashPanelOpen()) requestCloseStash(); else openStashPanel(); // กดแท็บ Stash ซ้ำ = ปิด
  });
})();

document.getElementById('workspace-tabs').addEventListener('click', function (e) {
  var btn = e.target.closest('.tab-btn');
  if (!btn) return;
  if (stashPanelOpen()) {
    // ST1: แตะ Personal/Office ขณะเปิด Stash = ปิด Stash ก่อน แล้วสลับ workspace (ถ้าเป็นอันเดิมก็แค่ปิด)
    var targetWs = btn.dataset.workspace;
    requestCloseStash(function () { if (targetWs !== state.workspace) switchWorkspace(targetWs); });
    return;
  }
  switchWorkspace(btn.dataset.workspace);
});

function switchWorkspace(workspace) {
  resetSelectState(); // UX4: สลับ workspace ออกจากโหมดเลือกหลายงานเสมอ (refreshUI หลังโหลดบอร์ดจะลบแถบเอง)
  closeDayPicker();
  updateSelectBar(); // ลบแถบเลือกหลายงานทันที ไม่รอบอร์ดใหม่โหลดเสร็จ
  state.workspace = workspace;
  state.projectFilter = null; // project คนละชุดกันต่อ workspace เลยรีเซ็ต filter ทุกครั้งที่สลับ
  state.historyData = null; // ประวัติเป็นของแต่ละ workspace แยกกัน ต้องโหลดใหม่ตอนสลับ
  state.historyLoadedAt = null;
  state.somedayOpen = false; // ปิดแผง Someday ไว้ก่อนตอนสลับ workspace กันสับสนว่าเห็นของ workspace ไหน
  localStorage.setItem(STORAGE_PREFIX + 'workspace', state.workspace); // L2P4: ts2_ prefix
  renderCaptureDayOptions(); // Office เลือกได้แค่ จ-ศ ต้องคำนวณตัวเลือกใหม่ทุกครั้งที่สลับ workspace
  renderCaptureProjectOptions(); // UX1: project เป็นคนละชุดต่อ workspace ต้องรีเซ็ต/พรีเซตค่าล่าสุดใหม่ด้วย
  tryRenderFromCache(state.workspace); // โชว์ของล่าสุดที่เคยเห็นทันที ระหว่างรอข้อมูลสดจริง
  loadBoard();
  renderTabs();
}

document.getElementById('capture-form').addEventListener('submit', function (e) {
  e.preventDefault();
  var input = document.getElementById('capture-input');
  var daySelect = document.getElementById('capture-day');
  var projectSelect = document.getElementById('capture-project');
  var rawTitle = input.value.trim();
  if (!rawTitle) return;
  var day = daySelect.value || todayIso();

  // UX1: #token ที่แมตช์ชื่อ project ที่มีอยู่จริงชนะค่าที่เลือกจาก dropdown เสมอ — ถ้าไม่แมตช์อะไรเลย
  // ใช้ค่าจาก dropdown ตามปกติ
  var selectedProject = projectSelect ? projectSelect.value : '';
  var projectNames = (state.board && state.board.projects) || [];
  var parsed = parseProjectHashtag(rawTitle, projectNames);
  var title = parsed.title;
  var project = parsed.project !== null ? parsed.project : selectedProject;
  // พิมพ์แค่ "#kopor" อย่างเดียว ตัด tag ออกแล้วชื่อจะว่าง (DB ไม่รับ title ว่าง) — คงข้อความเดิมไว้แทน
  if (!title) title = rawTitle;

  input.value = '';
  renderCaptureDayOptions(); // รีเซ็ตกลับเป็นวันนี้ให้ครั้งถัดไป ไม่ค้างวันที่เพิ่งเลือก

  // UX1: เก็บค่าที่ "เลือกจาก dropdown" เป็นค่า default ครั้งถัดไปของ workspace นี้เสมอ — ไม่ใช่ค่าที่แมตช์
  // จาก hashtag (คนละความตั้งใจกัน hashtag คือทางลัดเฉพาะงานนี้ครั้งเดียว)
  try { localStorage.setItem(STORAGE_PREFIX + 'last_project_' + state.workspace, selectedProject); } catch (err) {}

  var tempId = crypto.randomUUID(); // L2P4: UUID จริงแทน tmp_<ts>_<rand> — เป็น id จริงถาวร ไม่ต้องสลับทีหลัง
  insertTaskLocal({
    id: tempId, workspace: state.workspace, title: title, project: project, day: day,
    weekStart: (day === 'someday') ? '' : mondayOf(day), done: false,
    createdAt: new Date().toISOString(), completedAt: '', order: 999999, subtasks: []
  });
  refreshUI();
  queueOp(newOpKey('add'), 'addTask', { workspace: state.workspace, title: title, day: day, tempId: tempId, project: project });
});

// UX3 Task 2: ปุ่มสถิติสองปุ่มใน .quick-row (แทน #menu-workload/#menu-history เดิมในเมนู ≡ ที่ถูกเอาออก
// แล้ว) เปิด popup กราฟตรงๆ ไม่ต้องผ่านเมนูอีกต่อไป
document.getElementById('stats-open-btn').addEventListener('click', function () {
  openWorkloadModal();
});
document.getElementById('stats-done-btn').addEventListener('click', function () {
  openHistoryModal();
});

// UX2: ปุ่ม Someday บน topbar — เปิด/ปิดคอลัมน์ที่ 3 (desktop) หรือ bottom sheet (มือถือ)
document.getElementById('someday-btn').addEventListener('click', function () {
  requestCloseStash(function () {
    state.somedayOpen = !state.somedayOpen;
    refreshUI();
  });
});

// UX2: ปิด Someday sheet/column ด้วย Escape (ตามที่แผนระบุสำหรับ bottom sheet บนมือถือ ใช้ได้ทั้ง desktop ด้วย)
// UX4: Escape ปิดทีละชั้น — ตัวเลือกวัน -> modal เปลี่ยนรหัสผ่าน -> โหมดเลือกหลายงาน -> Someday
document.addEventListener('keydown', function (e) {
  if (e.key !== 'Escape') return;
  if (document.getElementById('daypicker')) { closeDayPicker(); return; }
  if (document.getElementById('stash-edit-modal')) { closeStashEditModal(); return; } // ST1
  if (state.stashSelectMode && document.getElementById('stash-panel')) { stashExitSelectMode(); return; } // ST2
  if (document.getElementById('stash-panel')) { requestCloseStash(); return; } // ST1
  if (document.getElementById('password-modal')) { closePasswordModal(); return; }
  if (state.selectMode) { exitSelectMode(); return; }
  if (state.somedayOpen) {
    state.somedayOpen = false;
    refreshUI();
  }
});

// UX4: ปุ่ม ☑ เลือกหลายงาน ใน .quick-row — กดซ้ำเพื่อออกจากโหมด
document.getElementById('select-mode-btn').addEventListener('click', function () {
  if (state.selectMode) exitSelectMode();
  else enterSelectMode();
});

// UX2: เมนู ≡ — dropdown เล็กๆ ใต้ปุ่ม คลิกนอกดรอปดาวน์ปิดเอง
document.getElementById('menu-btn').addEventListener('click', function (e) {
  e.stopPropagation();
  var dd = document.getElementById('menu-dropdown');
  dd.hidden = !dd.hidden;
});
document.addEventListener('click', function (e) {
  var dd = document.getElementById('menu-dropdown');
  if (!dd || dd.hidden) return;
  if (!e.target.closest('#menu-dropdown') && !e.target.closest('#menu-btn')) dd.hidden = true;
});
document.getElementById('menu-password').addEventListener('click', function () {
  document.getElementById('menu-dropdown').hidden = true;
  openPasswordModal();
});
document.getElementById('menu-logout').addEventListener('click', function () {
  document.getElementById('menu-dropdown').hidden = true;
  if (!confirm('ออกจากระบบ?')) return;
  sbSignOut();
});

// ---------- L2P4: login gate + realtime ----------
// booted กันบูตซ้ำ (ข้อ 4c.6 ของแผน — "boots exactly once, guard against double boot") เผื่อ sbGetSession()
// กับ auth state change ยิงมาทับเวลากัน
var booted = false;
var realtimeUnsubscribe = null;
var realtimeDebounceTimer = null;

function showLoginOverlay() {
  var el = document.getElementById('login-overlay');
  if (el) el.hidden = false;
}
function hideLoginOverlay() {
  var el = document.getElementById('login-overlay');
  if (el) el.hidden = true;
}

// L2P4: debounce 400ms ก่อนสั่ง pollBoard() จริง กัน event ถี่ๆ จาก Realtime (เช่นลาก reorder หลายแถวรวด)
// ยิง pollBoard() รัวเกินจำเป็น — pollBoard เองก็เทียบ signature อีกชั้นก่อน re-render อยู่แล้ว
function debouncedPollBoard() {
  clearTimeout(realtimeDebounceTimer);
  realtimeDebounceTimer = setTimeout(pollBoard, 400);
}

// เตือนเมื่อฐานข้อมูลใช้พื้นที่เกิน 80% ของโควตาฟรี (เจ้าของขอให้เตือนในแอพเท่านั้น ไม่ส่งอีเมล/LINE)
// เช็คครั้งเดียวตอนเปิดแอพ — ไม่ถึงเกณฑ์หรือเช็คไม่ได้ ไม่แสดงอะไรเลย
var DB_USAGE_WARN_PCT = 80;
function checkDbUsage() {
  if (typeof sbDbUsagePct !== 'function') return;
  sbDbUsagePct().then(function (pct) {
    var el = document.getElementById('db-warning');
    if (!el) return;
    if (pct !== null && pct >= DB_USAGE_WARN_PCT) {
      el.textContent = '⚠️ พื้นที่ฐานข้อมูลใช้ไปแล้ว ' + pct + '% ของโควตาฟรี — ควรล้างงานเก่าออก (แจ้งผู้ดูแลระบบ)';
      el.hidden = false;
    } else {
      el.hidden = true;
    }
  });
}

function bootApp() {
  if (booted) return;
  booted = true;
  renderCaptureDayOptions();
  loadQueueFromStorage(); // งานที่ยังไม่ได้ส่งจากรอบก่อน (ปิดหน้าไปตอนกำลังส่งอยู่) ค้างไว้ใน localStorage
  tryRenderFromCache(state.workspace); // โชว์ของล่าสุดที่เคยเห็นทันที ระหว่างรอข้อมูลสดจริง
  loadBoard().then(function () {
    // L2P4: subscribe Realtime หลัง boot สำเร็จรอบแรก แทนที่การ poll ถี่ทุก 4.5 วิแบบเดิม
    if (!realtimeUnsubscribe) realtimeUnsubscribe = sbSubscribeChanges(debouncedPollBoard, debouncedLoadStash);
  });
  setupStashButton(); // ST1: โชว์ปุ่ม Stash เฉพาะ mode='stash'
  flushAll(); // ส่งของที่ค้างจากรอบก่อนต่อทันที
  checkDbUsage();
  startPolling(); // ยังคง poll ทุก 60 วิเป็น safety net เผื่อ Realtime หลุด/พลาด event
}

// L2P4: ฟอร์ม login — ต้องมีปุ่ม submit จริง (ไม่งั้น Enter/Go บนมือถือกดไม่ทำงานเมื่อฟอร์มมีมากกว่า 1 ช่อง)
var loginForm = document.getElementById('login-form');
if (loginForm) {
  loginForm.addEventListener('submit', function (e) {
    e.preventDefault();
    var email = document.getElementById('login-email').value.trim();
    var password = document.getElementById('login-password').value;
    var errEl = document.getElementById('login-error');
    var btn = document.getElementById('login-submit');
    errEl.textContent = '';
    btn.disabled = true;
    sbSignIn(email, password)
      .then(function (res) {
        btn.disabled = false;
        if (res.error) {
          // AuthRetryableFetchError (หรือไม่มี status เลย) = เน็ตหลุด/ต่อ Supabase ไม่ได้จริงๆ
          // ส่วน error อื่น (เช่น 400 invalid_credentials) = อีเมล/รหัสผ่านผิด
          if (res.error.name === 'AuthRetryableFetchError' || !res.error.status) {
            errEl.textContent = 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง';
          } else {
            errEl.textContent = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง';
          }
          return;
        }
        hideLoginOverlay();
        bootApp();
      })
      .catch(function () {
        btn.disabled = false;
        errEl.textContent = 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง';
      });
  });
}

// L2P4: SIGNED_OUT (ออกเองหรือ session หมดอายุ) -> โชว์ overlay ทับ (บอร์ดที่ cache ไว้จะยังเห็นลางๆ ข้างหลังได้)
sbOnAuthChange(function (event) {
  if (event === 'SIGNED_OUT') {
    booted = false;
    if (realtimeUnsubscribe) { realtimeUnsubscribe(); realtimeUnsubscribe = null; }
    // ST1: ออกจากระบบแล้วต้องไม่เหลือปุ่ม/แผง/ข้อมูล Stash ของคนก่อนหน้า
    closeStashPanel();
    var stashBtnOut = document.getElementById('stash-btn');
    if (stashBtnOut) stashBtnOut.hidden = true;
    state.stash = [];
    state.stashLoaded = false;
    showLoginOverlay();
  }
});

// ---------- init ----------
applyMonthTheme();
renderTabs();

// L2P4: badge บอกว่าเป็นเวอร์ชันทดสอบ (แสดงเฉพาะตอนรันใต้ /next/ — ดู config.js:IS_TEST_BUILD)
if (IS_TEST_BUILD) {
  var testBadge = document.getElementById('test-badge');
  if (testBadge) testBadge.hidden = false;
}

// L2P4: ต้อง login ก่อนเสมอถึงจะ boot บอร์ดได้ — เช็ค session ที่มีอยู่แล้ว (persistSession ใน supabase-api.js)
// ก่อน ถ้ามีอยู่แล้วบูตทันทีไม่ต้องให้ผู้ใช้ล็อกอินซ้ำทุกครั้งที่เปิดแอป
sbGetSession().then(function (session) {
  if (session) {
    hideLoginOverlay();
    bootApp();
  } else {
    showLoginOverlay();
  }
});

// L2P4: รีเฟรชบอร์ดตอนกลับมาเปิดแท็บ (visible) และตอนเน็ตกลับมา — เสริม Realtime/poll safety net
document.addEventListener('visibilitychange', function () {
  if (!document.hidden && booted) pollBoard();
});
window.addEventListener('online', function () { if (booted) pollBoard(); });

if ('serviceWorker' in navigator) {
  window.addEventListener('load', function () {
    navigator.serviceWorker.register('service-worker.js').catch(function () {});
  });
}
