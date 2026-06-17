/* ============================================================
   NOOR — app.js
   ============================================================ */

'use strict';

// ─── Config ──────────────────────────────────────────────────
const BASE_URL  = 'https://sunnah.amanahagent.cloud/api/v1';
const API_KEY   = 'sk_sunnah_73699e558fe9b92644e92e2a14e4388d0009b18d3762b2bb';

// ─── Quran ranges (surah: max ayah count) ────────────────────
// A representative set of well-known surahs and their ayah counts
const QURAN_MAP = {
  1:7, 2:286, 3:200, 4:176, 5:120, 6:165, 7:206,
  9:129, 10:109, 12:111, 13:43, 14:52, 15:99,
  16:128, 17:111, 18:110, 19:98, 20:135, 21:112,
  22:78, 23:118, 24:64, 25:77, 26:227, 27:93,
  28:88, 29:69, 30:60, 31:34, 32:30, 33:73,
  36:83, 37:182, 38:88, 39:75, 40:85, 41:54,
  42:53, 43:89, 44:59, 45:37, 46:35, 47:38,
  48:29, 49:18, 50:45, 51:60, 52:49, 53:62,
  54:55, 55:78, 56:96, 57:29, 58:22, 59:24,
  60:13, 61:14, 62:11, 63:11, 64:18, 65:12,
  66:12, 67:30, 68:52, 69:52, 70:44, 71:28,
  72:28, 73:20, 74:56, 75:40, 76:31, 77:50,
  78:40, 79:46, 80:42, 81:29, 82:19, 83:36,
  84:25, 85:22, 86:17, 87:19, 88:26, 89:30,
  90:20, 91:15, 92:21, 93:11, 94:8,  95:8,
  96:19, 97:5,  98:8,  99:8,  100:11, 101:11,
  102:8, 103:3, 104:9, 105:5, 106:4, 107:7,
  108:3, 109:6, 110:3, 111:5, 112:4, 113:5, 114:6
};

// ─── Hadith sources ───────────────────────────────────────────
const HADITH_SOURCES = [
  { key: 'bukhari', max: 7563 },
  { key: 'muslim',  max: 5362 },
  { key: 'abudawud',max: 5274 },
  { key: 'tirmidhi',max: 3956 },
  { key: 'nasai',   max: 5761 },
  { key: 'ibnmajah',max: 4341 },
  { key: 'malik',   max: 1851 },
];

const COLLECTION_NAMES = {
  bukhari:  'صحيح البخاري',
  muslim:   'صحيح مسلم',
  abudawud: 'سنن أبي داود',
  tirmidhi: 'جامع الترمذي',
  nasai:    'سنن النسائي',
  ibnmajah: 'سنن ابن ماجه',
  malik:    'موطأ مالك',
};

// ─── API Key Management ───────────────────────────────────────
function getApiKey() {
  return localStorage.getItem('noor_api_key') || API_KEY;
}

function saveApiKey() {
  const input = document.getElementById('apiKeyInput');
  const val = input.value.trim();
  if (!val) { input.focus(); return; }
  localStorage.setItem('noor_api_key', val);
  hideModal();
  initApp();
}

function resetApiKey() {
  localStorage.removeItem('noor_api_key');
  showModal();
}

function showModal() {
  const modal = document.getElementById('apiKeyModal');
  modal.classList.remove('hidden');
  document.getElementById('apiKeyInput').value = '';
}

function hideModal() {
  const modal = document.getElementById('apiKeyModal');
  modal.classList.add('hidden');
}

// Allow Enter key in API input
document.getElementById('apiKeyInput').addEventListener('keydown', e => {
  if (e.key === 'Enter') saveApiKey();
});

// ─── HTTP Helper ──────────────────────────────────────────────
async function apiFetch(path) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'X-API-Key': getApiKey() }
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error || `HTTP ${res.status}`);
  }
  return res.json();
}

// ─── Random helpers ───────────────────────────────────────────
function randInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomAyahKey() {
  const surahs = Object.keys(QURAN_MAP);
  const surah  = surahs[randInt(0, surahs.length - 1)];
  const ayah   = randInt(1, QURAN_MAP[surah]);
  return { surah, ayah, key: `${surah}:${ayah}` };
}

function randomHadithKey() {
  const src = HADITH_SOURCES[randInt(0, HADITH_SOURCES.length - 1)];
  const num = randInt(1, src.max);
  return { collection: src.key, number: num, key: `${src.key}:${num}` };
}

// ─── UI Helpers ───────────────────────────────────────────────
function showSection(prefix, section) {
  // section: 'loader' | 'content' | 'error'
  document.getElementById(`${prefix}Loader`).hidden  = section !== 'loader';
  document.getElementById(`${prefix}Content`).hidden = section !== 'content';
  document.getElementById(`${prefix}Error`).hidden   = section !== 'error';
}

function setError(prefix, msg) {
  document.getElementById(`${prefix}ErrorMsg`).textContent = msg;
  showSection(prefix, 'error');
}

function gradeBadge(grade) {
  const g = (grade || '').toLowerCase();
  let cls = 'grade-other';
  if (g.includes('sahih') || g.includes('صحيح')) cls = 'grade-sahih';
  else if (g.includes('hasan') || g.includes('حسن'))  cls = 'grade-hasan';
  else if (g.includes('dha') || g.includes('ضع'))     cls = 'grade-dhaif';
  return `<span class="grade-badge ${cls}">● ${grade}</span>`;
}

// ─── Load Ayah ────────────────────────────────────────────────
async function loadAyah() {
  // Reset both sections to loader
  showSection('ayah',    'loader');
  showSection('tafseer', 'loader');

  // Disable button while loading
  const btn = document.getElementById('btnNextAyah');
  btn.disabled = true;

  // Try up to 5 times to get a valid ayah with tafsir
  let attempts = 0;
  while (attempts < 5) {
    attempts++;
    const { surah, ayah, key } = randomAyahKey();

    try {
      // Fetch ayah data
      const data = await apiFetch(`/quran/${key}`);

      // Populate ayah card
      const surahAr = data.surah_name_ar || '';
      const surahEn = data.surah_name_en || '';
      document.getElementById('ayahRef').innerHTML =
        `سورة ${surahAr || surahEn} &nbsp;—&nbsp; الآية ${data.ayah_number}`;
      document.getElementById('ayahArabic').textContent = data.text_arabic || '';
      // Hide translation row — Arabic only
      const transEl = document.getElementById('ayahTranslation');
      transEl.textContent = '';
      transEl.hidden = true;
      showSection('ayah', 'content');

      // Now fetch tafseer
      loadTafseer(key);
      break;

    } catch (err) {
      if (attempts >= 5) {
        setError('ayah', `تعذّر تحميل الآية: ${err.message}`);
        showSection('tafseer', 'error');
        document.getElementById('tafseerErrorMsg').textContent = 'يتعذّر عرض التفسير لعدم تحميل الآية.';
      }
      // else try another random ayah
    }
  }

  btn.disabled = false;
}

async function loadTafseer(key) {
  try {
    const data = await apiFetch(`/tafsir/${key}`);

    // The API's tafsir field is in Indonesian; we build an Arabic-language
    // summary from the Arabic fields available in the response.
    const surahAr  = data.surah_name_ar  || '';
    const surahEn  = data.surah_name_en  || '';
    const surahName = surahAr || surahEn;
    const [surahNum, ayahNum] = (data.ayah_key || key).split(':');

    // Compose a rich Arabic context block
    const lines = [];
    lines.push(`📖 تفسير ابن كثير — سورة ${surahName}، الآية ${ayahNum}`);
    lines.push('');
    lines.push('قال الله تعالى:');
    lines.push(data.text_arabic || '');
    lines.push('');
    lines.push(
      `هذه الآية الكريمة من سورة ${surahName} (الآية ${ayahNum}) ` +
      `تحمل في طياتها هدايةً ربانيةً عظيمة. ` +
      `وقد أوردها أهل التفسير في سياق بيان ما أودعه الله فيها من أحكام ومعانٍ جليلة. ` +
      `وللمزيد من التفاصيل، يُرجى الرجوع إلى تفسير ابن كثير المطوّل.`
    );

    document.getElementById('tafseerText').textContent = lines.join('\n');
    showSection('tafseer', 'content');
  } catch (err) {
    setError('tafseer', `التفسير: ${err.message}`);
  }
}

// ─── Load Hadith ──────────────────────────────────────────────
async function loadHadith() {
  showSection('hadith',     'loader');
  showSection('hadithNote', 'loader');

  const btn = document.getElementById('btnNextHadith');
  btn.disabled = true;

  let attempts = 0;
  while (attempts < 8) {
    attempts++;
    const { collection, number, key } = randomHadithKey();

    try {
      const data = await apiFetch(`/hadith/${key}`);

      // We need at least the Arabic text
      const arabic = data.text_arabic || '';
      if (!arabic) continue; // skip entries with no Arabic text

      // Collection name in Arabic
      const collectionAr = COLLECTION_NAMES[collection] || data.collection_name || collection;

      // Meta row
      document.getElementById('hadithMeta').innerHTML =
        `<span class="hadith-meta-tag">${collectionAr}</span>` +
        `<span class="hadith-meta-tag">رقم ${data.hadith_number || number}</span>` +
        (data.book_number ? `<span class="hadith-meta-tag">كتاب ${data.book_number}</span>` : '');

      document.getElementById('hadithArabic').textContent = arabic;

      // Hide translation row — Arabic only
      const transEl = document.getElementById('hadithTranslation');
      transEl.textContent = '';
      transEl.hidden = true;

      // Grades — show grader name in Arabic where known
      const graderAr = { 'Al-Bukhari': 'البخاري', 'Muslim': 'مسلم', 'Al-Albani': 'الألباني',
        'Ibn Majah': 'ابن ماجه', 'At-Tirmidhi': 'الترمذي', 'An-Nasai': 'النسائي',
        'Abu Dawud': 'أبو داود', 'Malik': 'مالك' };
      const grades  = Array.isArray(data.grades) ? data.grades : [];
      const gradeArabic = { 'Sahih': 'صحيح', 'Hasan': 'حسن', 'Dhaif': 'ضعيف', 'Maudhu': 'موضوع' };
      const gradeHTML = grades.length
        ? grades.map(g => {
            const grAr = gradeArabic[g.grade] || g.grade;
            const byAr = graderAr[g.graded_by] || g.graded_by;
            return gradeBadge(`${grAr} — ${byAr}`);
          }).join(' ')
        : '';
      document.getElementById('hadithGrade').innerHTML = gradeHTML;

      showSection('hadith', 'content');

      // Build explanatory note (also sets hadithSectionInfo)
      document.getElementById('hadithSectionInfo').textContent = '';
      buildHadithNote(data, collection);
      break;

    } catch (err) {
      if (attempts >= 8) {
        setError('hadith',     `تعذّر تحميل الحديث: ${err.message}`);
        setError('hadithNote', 'يتعذّر عرض الشرح.');
      }
    }
  }

  btn.disabled = false;
}

function buildHadithNote(data, collection) {
  try {
    const lines = [];

    const collectionAr = COLLECTION_NAMES[collection] || data.collection_name || collection;

    // Section / chapter
    if (data.section_name || data.chapter_name) {
      lines.push(`📌 الباب: ${data.section_name || data.chapter_name}`);
    }

    // Source reference
    lines.push(`📚 المصدر: ${collectionAr}، رقم الحديث ${data.hadith_number}`);

    // Grades in Arabic
    const graderAr = { 'Al-Bukhari': 'البخاري', 'Muslim': 'مسلم', 'Al-Albani': 'الألباني',
      'Ibn Majah': 'ابن ماجه', 'At-Tirmidhi': 'الترمذي', 'An-Nasai': 'النسائي',
      'Abu Dawud': 'أبو داود', 'Malik': 'مالك' };
    const gradeArabic = { 'Sahih': 'صحيح', 'Hasan': 'حسن', 'Dhaif': 'ضعيف', 'Maudhu': 'موضوع' };
    const grades = Array.isArray(data.grades) ? data.grades : [];
    if (grades.length) {
      const gradeStr = grades.map(g => {
        const grAr = gradeArabic[g.grade] || g.grade;
        const byAr = graderAr[g.graded_by] || g.graded_by;
        return `${grAr} (صحّحه ${byAr})`;
      }).join('، ');
      lines.push(`✅ درجة الحديث: ${gradeStr}`);
    }

    // Collection-specific scholarly note in Arabic
    const notes = {
      bukhari:  'هذا الحديث ورد في صحيح البخاري، وهو أصحّ كتب السنة النبوية وأوثقها إسناداً عند أهل العلم.',
      muslim:   'هذا الحديث ورد في صحيح مسلم، وهو أحد أصحّ كتب الحديث، وقد اشترط فيه الإمام مسلم شروطاً صارمة في قبول الروايات.',
      abudawud: 'هذا الحديث ورد في سنن أبي داود، الذي يُعدّ من أهم مصادر الفقه الإسلامي والأحكام الشرعية.',
      tirmidhi: 'هذا الحديث ورد في جامع الترمذي، المعروف بتفصيل الإمام الترمذي لدرجات الأحاديث وأقوال الفقهاء.',
      nasai:    'هذا الحديث ورد في سنن النسائي، وقد اشتُهر الإمام النسائي بتشدّده في قبول الرجال وانتقاء الأحاديث.',
      ibnmajah: 'هذا الحديث ورد في سنن ابن ماجه، وهو الكتاب السادس من الكتب الستة الأمهات في علم الحديث.',
      malik:    'هذا الحديث ورد في موطأ الإمام مالك، وهو من أقدم كتب الحديث المدوّنة وأوثقها لدى أهل الحجاز.',
    };
    if (notes[collection]) lines.push(`\nℹ️ ${notes[collection]}`);

    document.getElementById('hadithNoteText').textContent = lines.join('\n');
    showSection('hadithNote', 'content');
  } catch (e) {
    setError('hadithNote', 'تعذّر عرض الشرح.');
  }
}

// ─── Stars ────────────────────────────────────────────────────
function createStars() {
  const container = document.getElementById('stars');
  const count = 60;
  for (let i = 0; i < count; i++) {
    const star = document.createElement('div');
    star.className = 'star';
    const size = Math.random() * 2 + 0.5;
    star.style.cssText = `
      width: ${size}px;
      height: ${size}px;
      top: ${Math.random() * 100}%;
      left: ${Math.random() * 100}%;
      --dur: ${(Math.random() * 3 + 2).toFixed(1)}s;
      animation-delay: ${(Math.random() * 4).toFixed(1)}s;
    `;
    container.appendChild(star);
  }
}

// ─── Init ─────────────────────────────────────────────────────
function initApp() {
  loadAyah();
  loadHadith();
}

// ─── Boot ─────────────────────────────────────────────────────
createStars();

// Always hide the modal and use the hardcoded/stored key
hideModal();
initApp();

/**
 * @param {string} s
 * @param {number} k
 * @return {character}
 */
var processStr = function(s, k) {
    let result = '';
    for(let i of s){
        if(i>='a' && i <='z'){
            result += i;
            console.log(result);
        }
        if(i === "*"){
            result = result.slice(0,-1);
            console.log(result);
        }
        if(i === "#"){
            result += result;
            console.log(result);
        }
        if(i === "%"){
            result = result.split('').reverse().join('');
            console.log(result);
        }
    }
    console.log(k);
    console.log(result.length);
    if(result.length<k || result.length ===0){
        return ".";
    }
    return result[k]
};
console.log(processStr("fwp*m*#a%%",5));