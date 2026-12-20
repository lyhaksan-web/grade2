/* =====================================================================
   Grade 2 Attendance Dashboard — Application Logic (Vanilla JS)
   Works 100% client-side on GitHub Pages, localStorage persistence,
   Khmer / English toggle, pure-JS SHA-256 lock, PDF/PNG/Word/CSV Export
   ===================================================================== */

(() => {
  "use strict";

  const STORAGE_KEY = "grade2_attendance_v1";
  const SESSION_UNLOCK_KEY = "grade2_unlocked_session_v1";
  // SHA-256 hash of default password "092274955"
  const DEFAULT_PASSWORD_HASH = "e072a822aad72813a84ccf52fad9be29bf6abc3b3831b9c2e43cf03d4685f9c5";
  const PAGE_SIZE = 10;

  /* ---------- Pure-JS SHA-256 (works on file://, HTTP & HTTPS) ---------- */
  function sha256Hex(str) {
    const K = [
      0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
      0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
      0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
      0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
      0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
      0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
      0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
      0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
    ];
    const H = [
      0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,
      0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19
    ];

    const rotr = (n, x) => (x >>> n) | (x << (32 - n));

    // UTF-8 encode
    const bytes = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) bytes.push(c);
      else if (c < 0x800) bytes.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else if (c >= 0xd800 && c <= 0xdbff && i + 1 < str.length) {
        const c2 = str.charCodeAt(++i);
        const cp = 0x10000 + (((c & 0x3ff) << 10) | (c2 & 0x3ff));
        bytes.push(
          0xf0 | (cp >> 18),
          0x80 | ((cp >> 12) & 0x3f),
          0x80 | ((cp >> 6) & 0x3f),
          0x80 | (cp & 0x3f)
        );
      } else {
        bytes.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
      }
    }

    const bitLen = bytes.length * 8;
    bytes.push(0x80);
    while ((bytes.length % 64) !== 56) bytes.push(0);

    const hi = Math.floor(bitLen / 0x100000000);
    const lo = bitLen >>> 0;
    for (let i = 3; i >= 0; i--) bytes.push((hi >>> (i * 8)) & 0xff);
    for (let i = 3; i >= 0; i--) bytes.push((lo >>> (i * 8)) & 0xff);

    const W = new Uint32Array(64);
    for (let off = 0; off < bytes.length; off += 64) {
      for (let i = 0; i < 16; i++) {
        const j = off + i * 4;
        W[i] = ((bytes[j] << 24) | (bytes[j + 1] << 16) | (bytes[j + 2] << 8) | bytes[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(7, W[i - 15]) ^ rotr(18, W[i - 15]) ^ (W[i - 15] >>> 3);
        const s1 = rotr(17, W[i - 2]) ^ rotr(19, W[i - 2]) ^ (W[i - 2] >>> 10);
        W[i] = (W[i - 16] + s0 + W[i - 7] + s1) >>> 0;
      }

      let a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (let i = 0; i < 64; i++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + K[i] + W[i]) >>> 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }

      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }

    return H.map(x => x.toString(16).padStart(8, "0")).join("");
  }

  /* ---------- Translations (Khmer / English) ---------- */
  const I18N = {
    km: {
      docTitle: "វត្តមានថ្នាក់ទី២ | Grade 2 Attendance Dashboard",
      lockTitle: "ប្រព័ន្ធស្រង់អវត្តមានថ្នាក់ទី២",
      lockSubtitle: "សូមបញ្ចូលលេខកូដសម្ងាត់ដើម្បីចូលប្រើប្រាស់",
      lockPlaceholder: "បញ្ចូលលេខកូដសម្ងាត់...",
      unlockBtn: "ដោះសោចូលប្រើ",
      lockWrongPw: "លេខកូដសម្ងាត់មិនត្រឹមត្រូវទេ! សូមព្យាយាមម្ដងទៀត។",
      lockFootnote: "ទិន្នន័យរក្សាទុកដោយផ្ទាល់លើឧបករណ៍របស់អ្នក",
      brandTitle: "វត្តមានថ្នាក់ទី២",
      editProfile: "កែប្រវត្តិរូប",
      navDashboard: "ផ្ទាំងគ្រប់គ្រង",
      navAttendance: "ស្រង់អវត្តមាន",
      navStudents: "បញ្ជីសិស្ស",
      navExport: "ទាញយកឯកសារ",
      navSettings: "ការកំណត់",
      navLock: "ចាក់សោអេក្រង់",
      mnavDash: "ទំព័រដើម",
      mnavAtt: "អវត្តមាន",
      mnavStu: "សិស្ស",
      mnavExp: "Export",
      mnavSet: "កំណត់",
      pageTitleDashboard: "ផ្ទាំងគ្រប់គ្រងវត្តមានថ្នាក់ទី២",
      pageTitleAttendance: "ស្រង់អវត្តមានប្រចាំថ្ងៃ",
      pageTitleStudents: "គ្រប់គ្រងបញ្ជីឈ្មោះសិស្ស",
      pageTitleExport: "នាំចេញរបាយការណ៍វត្តមាន",
      pageTitleSettings: "ការកំណត់ប្រព័ន្ធ",
      searchPlaceholder: "ស្វែងរកឈ្មោះ លេខរៀង ឬលេខទូរស័ព្ទ...",
      addStudent: "បន្ថែមសិស្ស",
      addShort: "បន្ថែម",
      kpiTotal: "សរុបសិស្ស",
      kpiTotalSub: "សិស្សបានចុះឈ្មោះសរុប",
      kpiPresent: "វត្តមាន",
      kpiPresentSub: "សិស្សបានមករៀន (រួមទាំងមកយឺត)",
      kpiAbsent: "អវត្តមាន",
      kpiAbsentSub: "សិស្សមិនបានមក (រួមមានច្បាប់)",
      kpiRate: "អត្រាវត្តមាន",
      kpiRateSub: "ភាគរយសិស្សមករៀន",
      todayListTitle: "បញ្ជីវត្តមានប្រចាំថ្ងៃ",
      filterAll: "ស្ថានភាពទាំងអស់",
      genderAll: "ភេទទាំងអស់",
      genderMale: "ប្រុស",
      genderFemale: "ស្រី",
      statusPresent: "វត្តមាន",
      statusAbsent: "អវត្តមាន",
      statusPermission: "មានច្បាប់",
      statusLate: "មកយឺត",
      markAllShort: "មកទាំងអស់",
      markAllPresent: "វត្តមានទាំងអស់",
      clearDayBtn: "សម្អាតថ្ងៃនេះ",
      todayBtn: "ថ្ងៃនេះ",
      exportFileBtn: "ទាញយកឯកសារ",
      exportMenuTitle: "ទាញយករបាយការណ៍វត្តមាន",
      exportPdf: "ឯកសារ PDF (.pdf)",
      exportPng: "រូបភាព PNG (.png)",
      exportDoc: "ឯកសារ Word (.doc)",
      exportCsv: "តារាង Excel (.csv)",
      exportPrint: "បោះពុម្ព / Print PDF",
      printShort: "បោះពុម្ព",
      colRoll: "លេខរៀង",
      colStudent: "ឈ្មោះសិស្ស",
      colGender: "ភេទ",
      colCheckin: "ម៉ោងចូល",
      colStatus: "ស្ថានភាព",
      colStatusSelect: "ជ្រើសស្ថានភាព",
      colPhone: "ទូរស័ព្ទអាណាព្យាបាល",
      colNote: "កំណត់ចំណាំ",
      colActions: "សកម្មភាព",
      colMonthSummary: "សង្ខេបប្រចាំខែ",
      colStars: "ផ្កាយលើកទឹកចិត្ត",
      weeklyTrendTitle: "ទិដ្ឋភាពវត្តមាន ៧ ថ្ងៃចុងក្រោយ",
      shiftMorning: "វេនព្រឹក",
      shiftAfternoon: "វេនរសៀល",
      studentsTitle: "បញ្ជីឈ្មោះសិស្សទាំងអស់",
      sortRoll: "តម្រៀបតាមលេខរៀង",
      sortName: "តម្រៀបតាមឈ្មោះ",
      sortAbsent: "អវត្តមានច្រើនជាងគេ",
      sortStars: "ផ្កាយច្រើនជាងគេ",
      exportTypeLabel: "ប្រភេទរបាយការណ៍",
      reportDaily: "ប្រចាំថ្ងៃ",
      reportMonthly: "សរុបប្រចាំខែ",
      exportSelectDate: "ជ្រើសថ្ងៃ-ខែ-ឆ្នាំ",
      exportSelectMonth: "ជ្រើសខែ-ឆ្នាំ",
      exportShiftLabel: "វេនសិក្សា",
      previewLabel: "ទម្រង់មើលជាមុន (Live Preview)",
      exportPreparing: "កំពុងរៀបចំឯកសារ...",
      settingsProfileTitle: "ព័ត៌មានគ្រូ និងថ្នាក់រៀន",
      settingsProfileDesc: "ព័ត៌មានទាំងនេះនឹងបង្ហាញលើផ្ទាំងគ្រប់គ្រង និងឯកសារ Export ទាំងអស់។",
      uploadPhoto: "ជ្រើសរូបភាព",
      removePhoto: "លុបរូបភាព",
      labelTeacherName: "ឈ្មោះគ្រូបន្ទុកថ្នាក់",
      labelTeacherRole: "តួនាទី",
      labelSchoolName: "ឈ្មោះសាលារៀន",
      labelClassRoom: "ថ្នាក់ និងបន្ទប់",
      labelTerm: "ឆ្នាំសិក្សា / ឆមាស",
      labelMorningTime: "ម៉ោងវេនព្រឹក / រសៀល",
      saveProfile: "រក្សាទុកព័ត៌មាន",
      settingsSecurityTitle: "សុវត្ថិភាព និងលេខកូដសម្ងាត់",
      settingsSecurityDesc: "អ្នកអាចប្ដូរលេខកូដសម្ងាត់ចូលប្រើប្រាស់បានគ្រប់ពេល។",
      pwCurrentLabel: "លេខកូដបច្ចុប្បន្ន",
      pwNewLabel: "លេខកូដថ្មី (យ៉ាងតិច 4 តួ)",
      pwConfirmLabel: "បញ្ជាក់លេខកូដថ្មី",
      updatePasswordBtn: "ប្ដូរលេខកូដសម្ងាត់",
      lockNowBtn: "ចាក់សោឥឡូវ",
      securityNote: "ចំណាំសុវត្ថិភាព៖ ដោយសារគេហទំព័រនេះដំណើរការលើ GitHub Pages (Frontend សុទ្ធ) លេខកូដសម្ងាត់ជួយការពារអ្នកចូលមើលធម្មតា តែមិនអាចការពារអ្នកដែលចេះមើល Source Code/DevTools បាន ១០០% ឡើយ។ កុំបញ្ចូលព័ត៌មានសម្ងាត់ខ្លាំងលើ Repository សាធារណៈ។",
      settingsDataTitle: "ការរក្សាទុកទិន្នន័យ (Backup & Restore)",
      settingsDataDesc: "ទិន្នន័យរក្សាទុកលើឧបករណ៍នេះ។ សូមទាញយក Backup (.json) ទុកជាប្រចាំដើម្បីការពារការបាត់បង់ពេលលុប Cache ឬប្ដូរទូរស័ព្ទ។",
      backupBtn: "ទាញយក Backup (.json)",
      restoreBtn: "បញ្ចូល Backup វិញ (.json)",
      loadDemoBtn: "ដាក់ទិន្នន័យគំរូ",
      clearAllDataBtn: "លុបបញ្ជីសិស្សទាំងអស់",
      editProfileTitle: "កែប្រែប្រវត្តិរូបគ្រូបង្រៀន",
      labelRoll: "លេខរៀង (#)",
      labelFullName: "ឈ្មោះពេញរបស់សិស្ស",
      studentNamePlaceholder: "ឧ. សុខ ដារ៉ា",
      notePlaceholder: "ឧ. ឈឺ, រវល់កម្មវិធីគ្រួសារ...",
      cancelBtn: "បោះបង់",
      saveBtn: "រក្សាទុក",
      confirmBtn: "យល់ព្រម",
      addStudentModalTitle: "បន្ថែមសិស្សថ្មី",
      editStudentModalTitle: "កែប្រែព័ត៌មានសិស្ស",
      noteModalTitle: "កំណត់ចំណាំវត្តមាន",
      noStudentsFound: "មិនមានទិន្នន័យសិស្សត្រូវនឹងការស្វែងរកទេ",
      boysShort: "ប្រុស",
      girlsShort: "ស្រី",
      lateShort: "មកយឺត",
      permShort: "មានច្បាប់",
      totalWord: "សរុប",
      showingLabel: "បង្ហាញ",
      ofLabel: "នៃ",
      studentsUnit: "នាក់",
      prevPage: "មុន",
      nextPage: "បន្ទាប់",
      showAll: "មើលទាំងអស់",
      showPaged: "បែងទំព័រ",
      warnAbsent: "អវត្តមានច្រើន",
      confirmDeleteTitle: "លុបឈ្មោះសិស្ស",
      confirmDeleteMsg: "តើអ្នកប្រាកដជាចង់លុបឈ្មោះសិស្សនេះមែនទេ? ទិន្នន័យអវត្តមានរបស់សិស្សនេះនឹងត្រូវលុបផងដែរ។",
      confirmClearDayTitle: "សម្អាតអវត្តមានថ្ងៃនេះ",
      confirmClearDayMsg: "តើអ្នកចង់លុបទិន្នន័យវត្តមានសម្រាប់ថ្ងៃ និងវេនដែលបានជ្រើសមែនទេ?",
      confirmLoadDemoTitle: "ដាក់ទិន្នន័យគំរូ",
      confirmLoadDemoMsg: "សកម្មភាពនេះនឹងជំនួសបញ្ជីសិស្សបច្ចុប្បន្នដោយទិន្នន័យគំរូថ្នាក់ទី២។ បន្តដែរឬទេ?",
      confirmClearAllTitle: "លុបបញ្ជីសិស្សទាំងអស់",
      confirmClearAllMsg: "តើអ្នកប្រាកដជាចង់លុបសិស្សទាំងអស់ និងប្រវត្តិអវត្តមានទាំងអស់មែនទេ? សូមទាញ Backup មុនលុប!",
      toastSaved: "បានរក្សាទុកដោយជោគជ័យ!",
      toastAdded: "បានបន្ថែមសិស្សថ្មី!",
      toastUpdated: "បានកែប្រែព័ត៌មានសិស្ស!",
      toastDeleted: "បានលុបឈ្មោះសិស្ស!",
      toastProfileSaved: "បានរក្សាទុកប្រវត្តិរូបគ្រូ!",
      toastAllPresent: "បានកំណត់វត្តមានទាំងអស់!",
      toastDayCleared: "បានសម្អាតទិន្នន័យថ្ងៃនេះ!",
      toastPwUpdated: "បានប្ដូរលេខកូដសម្ងាត់ជោគជ័យ!",
      toastPwWrong: "លេខកូដបច្ចុប្បន្នមិនត្រឹមត្រូវទេ!",
      toastPwMismatch: "លេខកូដថ្មីទាំងពីរមិនដូចគ្នាទេ!",
      toastBackupDone: "បានទាញយកឯកសារ Backup!",
      toastRestoreDone: "បានបញ្ចូលទិន្នន័យ Backup វិញជោគជ័យ!",
      toastRestoreFail: "ឯកសារ Backup មិនត្រឹមត្រូវទេ!",
      toastDemoLoaded: "បានដាក់ទិន្នន័យគំរូរួចរាល់!",
      toastClearedAll: "បានលុបទិន្នន័យទាំងអស់!",
      toastExportSuccess: "បាននាំចេញឯកសារដោយជោគជ័យ!",
      toastLibMissing: "ត្រូវការអ៊ីនធឺណិតម្ដងដើម្បីទាញ Library PDF/PNG។ អ្នកអាចប្រើ Print / Word / CSV បានធម្មតា!",
      toastImgError: "សូមជ្រើសឯកសាររូបភាពប៉ុណ្ណោះ (JPG/PNG)!",
      toastAvatarRemoved: "បានលុបរូបភាពប្រវត្តិរូប!",
      toastRollExists: "លេខរៀងនេះមានសិស្សរួចហើយ!",
      reportDailyHeading: "របាយការណ៍វត្តមានសិស្សប្រចាំថ្ងៃ",
      reportMonthlyHeading: "របាយការណ៍សរុបវត្តមានសិស្សប្រចាំខែ",
      reportDateLabel: "កាលបរិច្ឆេទរបាយការណ៍",
      reportMonthLabel: "ខែ-ឆ្នាំរបាយការណ៍",
      exportedOnLabel: "ថ្ងៃនាំចេញឯកសារ",
      sigTeacher: "គ្រូបន្ទុកថ្នាក់",
      sigPrincipal: "នាយកសាលា",
      unexcusedCol: "ឥតច្បាប់",
      rateCol: "អត្រា",
      daysP: "វត្តមាន",
      daysA: "ឥតច្បាប់",
      daysPm: "មានច្បាប់",
      daysL: "មកយឺត",
      exportDatePrefix: "ថ្ងៃនាំចេញ"
    },
    en: {
      docTitle: "Grade 2 Attendance Dashboard",
      lockTitle: "Grade 2 Attendance System",
      lockSubtitle: "Enter password to unlock the classroom dashboard",
      lockPlaceholder: "Enter password...",
      unlockBtn: "Unlock Dashboard",
      lockWrongPw: "Incorrect password. Please try again.",
      lockFootnote: "All records are stored locally on this device",
      brandTitle: "GRADE 2 ATTENDANCE",
      editProfile: "Edit Profile",
      navDashboard: "Dashboard",
      navAttendance: "Attendance",
      navStudents: "Student List",
      navExport: "Export",
      navSettings: "Settings",
      navLock: "Lock Screen",
      mnavDash: "Home",
      mnavAtt: "Roll Call",
      mnavStu: "Students",
      mnavExp: "Export",
      mnavSet: "Settings",
      pageTitleDashboard: "Grade 2 Attendance Dashboard",
      pageTitleAttendance: "Daily Roll Call",
      pageTitleStudents: "Student Roster Management",
      pageTitleExport: "Export Attendance Reports",
      pageTitleSettings: "System Settings",
      searchPlaceholder: "Search name, roll no., or phone...",
      addStudent: "Add Student",
      addShort: "Add",
      kpiTotal: "Total",
      kpiTotalSub: "Registered Students",
      kpiPresent: "Present",
      kpiPresentSub: "Present Today (incl. Late)",
      kpiAbsent: "Absent",
      kpiAbsentSub: "Absent Today (incl. Permission)",
      kpiRate: "Attendance Rate",
      kpiRateSub: "Students Present",
      todayListTitle: "Today's Attendance List",
      filterAll: "All Status",
      genderAll: "All Genders",
      genderMale: "Male",
      genderFemale: "Female",
      statusPresent: "Present",
      statusAbsent: "Absent",
      statusPermission: "Permission",
      statusLate: "Late",
      markAllShort: "All Present",
      markAllPresent: "Mark All Present",
      clearDayBtn: "Clear Day",
      todayBtn: "Today",
      exportFileBtn: "Export File",
      exportMenuTitle: "EXPORT ATTENDANCE REPORT",
      exportPdf: "PDF Document (.pdf)",
      exportPng: "PNG Image (.png)",
      exportDoc: "Word Document (.doc)",
      exportCsv: "Excel Spreadsheet (.csv)",
      exportPrint: "Print / Save Vector PDF",
      printShort: "Print",
      colRoll: "Roll No.",
      colStudent: "Student",
      colGender: "Gender",
      colCheckin: "Check-in",
      colStatus: "Status",
      colStatusSelect: "Mark Status",
      colPhone: "Parent Phone",
      colNote: "Notes",
      colActions: "Actions",
      colMonthSummary: "Monthly Summary",
      colStars: "Stars",
      weeklyTrendTitle: "Last 7 Days Attendance Trend",
      shiftMorning: "Morning",
      shiftAfternoon: "Afternoon",
      studentsTitle: "All Registered Students",
      sortRoll: "Sort by Roll No.",
      sortName: "Sort by Name",
      sortAbsent: "Most Absences",
      sortStars: "Most Stars",
      exportTypeLabel: "Report Type",
      reportDaily: "Daily Report",
      reportMonthly: "Monthly Summary",
      exportSelectDate: "Select Date",
      exportSelectMonth: "Select Month",
      exportShiftLabel: "Shift",
      previewLabel: "Live Report Preview",
      exportPreparing: "Preparing export file...",
      settingsProfileTitle: "Teacher & Class Profile",
      settingsProfileDesc: "These details appear on the dashboard and inside every exported report.",
      uploadPhoto: "Upload Photo",
      removePhoto: "Remove Photo",
      labelTeacherName: "Teacher Name",
      labelTeacherRole: "Role / Title",
      labelSchoolName: "School Name",
      labelClassRoom: "Class & Room",
      labelTerm: "Academic Year / Term",
      labelMorningTime: "Morning / Afternoon Time",
      saveProfile: "Save Profile",
      settingsSecurityTitle: "Security & Password",
      settingsSecurityDesc: "Change the unlock password anytime.",
      pwCurrentLabel: "Current Password",
      pwNewLabel: "New Password (min 4 chars)",
      pwConfirmLabel: "Confirm New Password",
      updatePasswordBtn: "Update Password",
      lockNowBtn: "Lock Now",
      securityNote: "Security note: Because GitHub Pages hosts static frontend files, a client-side password blocks casual visitors but cannot stop someone inspecting source code or DevTools. Avoid storing sensitive private records in a public repository.",
      settingsDataTitle: "Data Backup & Restore",
      settingsDataDesc: "Data is stored in this browser's localStorage. Download a JSON backup regularly to avoid losing records when clearing cache or changing devices.",
      backupBtn: "Download Backup (.json)",
      restoreBtn: "Restore Backup (.json)",
      loadDemoBtn: "Load Sample Data",
      clearAllDataBtn: "Clear All Students",
      editProfileTitle: "Edit Teacher Profile",
      labelRoll: "Roll No. (#)",
      labelFullName: "Student Full Name",
      studentNamePlaceholder: "e.g. Sok Dara",
      notePlaceholder: "e.g. Sick, family event...",
      cancelBtn: "Cancel",
      saveBtn: "Save",
      confirmBtn: "Confirm",
      addStudentModalTitle: "Add New Student",
      editStudentModalTitle: "Edit Student Info",
      noteModalTitle: "Attendance Note",
      noStudentsFound: "No students match your search or filters.",
      boysShort: "M",
      girlsShort: "F",
      lateShort: "Late",
      permShort: "Perm",
      totalWord: "Total",
      showingLabel: "Showing",
      ofLabel: "of",
      studentsUnit: "students",
      prevPage: "Prev",
      nextPage: "Next",
      showAll: "Show All",
      showPaged: "Paginate",
      warnAbsent: "Frequent",
      confirmDeleteTitle: "Remove Student",
      confirmDeleteMsg: "Are you sure you want to remove this student? Their attendance history will also be removed.",
      confirmClearDayTitle: "Clear Day's Attendance",
      confirmClearDayMsg: "Remove all attendance marks for the selected date and shift?",
      confirmLoadDemoTitle: "Load Sample Data",
      confirmLoadDemoMsg: "This will replace the current student list with sample Grade 2 students. Continue?",
      confirmClearAllTitle: "Clear All Students",
      confirmClearAllMsg: "Are you sure you want to delete ALL students and attendance records? Download a backup first!",
      toastSaved: "Saved successfully!",
      toastAdded: "Student added!",
      toastUpdated: "Student updated!",
      toastDeleted: "Student removed!",
      toastProfileSaved: "Teacher profile saved!",
      toastAllPresent: "All students marked Present!",
      toastDayCleared: "Cleared selected day's attendance!",
      toastPwUpdated: "Password updated successfully!",
      toastPwWrong: "Current password is incorrect!",
      toastPwMismatch: "New passwords do not match!",
      toastBackupDone: "Backup downloaded!",
      toastRestoreDone: "Backup restored successfully!",
      toastRestoreFail: "Invalid backup file!",
      toastDemoLoaded: "Sample data loaded!",
      toastClearedAll: "All data cleared!",
      toastExportSuccess: "File exported successfully!",
      toastLibMissing: "Internet is needed once to load PDF/PNG libraries. Print / Word / CSV still work offline!",
      toastImgError: "Please choose an image file (JPG/PNG)!",
      toastAvatarRemoved: "Profile photo removed!",
      toastRollExists: "That Roll No. already exists!",
      reportDailyHeading: "Daily Student Attendance Report",
      reportMonthlyHeading: "Monthly Attendance Summary Report",
      reportDateLabel: "Report Date",
      reportMonthLabel: "Report Month",
      exportedOnLabel: "Exported On",
      sigTeacher: "Class Teacher",
      sigPrincipal: "School Principal",
      unexcusedCol: "Absent",
      rateCol: "Rate",
      daysP: "Present",
      daysA: "Absent",
      daysPm: "Perm",
      daysL: "Late",
      exportDatePrefix: "Export Date"
    }
  };

  const KM_DAYS = ["ថ្ងៃអាទិត្យ", "ថ្ងៃចន្ទ", "ថ្ងៃអង្គារ", "ថ្ងៃពុធ", "ថ្ងៃព្រហស្បតិ៍", "ថ្ងៃសុក្រ", "ថ្ងៃសៅរ៍"];
  const KM_DAYS_SHORT = ["អា", "ច", "អ", "ព", "ព្រ", "សុ", "ស"];
  const KM_MONTHS = ["មករា", "កុម្ភៈ", "មីនា", "មេសា", "ឧសភា", "មិថុនា", "កក្កដា", "សីហា", "កញ្ញា", "តុលា", "វិច្ឆិកា", "ធ្នូ"];
  const EN_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
  const EN_DAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const EN_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

  /* ---------- Date Helpers ---------- */
  function toIsoDate(d) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  function todayIso() { return toIsoDate(new Date()); }
  function currentMonthIso() { return todayIso().slice(0, 7); }

  function parseIsoDate(iso) {
    const [y, m, d] = (iso || todayIso()).split("-").map(Number);
    return new Date(y, (m || 1) - 1, d || 1);
  }
  function shiftIsoDate(iso, deltaDays) {
    const dt = parseIsoDate(iso);
    dt.setDate(dt.getDate() + deltaDays);
    return toIsoDate(dt);
  }
  function formatDMY(iso) {
    const [y, m, d] = (iso || todayIso()).split("-");
    return `${d}/${m}/${y}`;
  }
  function formatDMYDash(iso) {
    const [y, m, d] = (iso || todayIso()).split("-");
    return `${d}-${m}-${y}`;
  }
  function formatReadableDate(iso, lang) {
    const d = parseIsoDate(iso);
    if (lang === "km") {
      return `${KM_DAYS[d.getDay()]} ទី ${d.getDate()} ខែ${KM_MONTHS[d.getMonth()]} ឆ្នាំ ${d.getFullYear()}`;
    }
    return `${EN_DAYS[d.getDay()]}, ${EN_MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }
  function formatMonthLabel(ym, lang) {
    const [y, m] = (ym || currentMonthIso()).split("-").map(Number);
    if (lang === "km") return `ខែ${KM_MONTHS[m - 1]} ឆ្នាំ ${y}`;
    return `${EN_MONTHS[m - 1]} ${y}`;
  }
  function formatNowTimestamp(lang) {
    const now = new Date();
    const dd = String(now.getDate()).padStart(2, "0");
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const yyyy = now.getFullYear();
    const hh = now.getHours();
    const min = String(now.getMinutes()).padStart(2, "0");
    const ampm = hh >= 12 ? "PM" : "AM";
    const h12 = String(hh % 12 || 12).padStart(2, "0");
    if (lang === "km") return `${dd}/${mm}/${yyyy} • ម៉ោង ${h12}:${min} ${ampm}`;
    return `${dd}/${mm}/${yyyy} • ${h12}:${min} ${ampm}`;
  }
  function currentTimeFormatted() {
    const now = new Date();
    const hh = now.getHours();
    const min = String(now.getMinutes()).padStart(2, "0");
    const ampm = hh >= 12 ? "PM" : "AM";
    const h12 = String(hh % 12 || 12).padStart(2, "0");
    return `${h12}:${min} ${ampm}`;
  }

  /* ---------- Utilities ---------- */
  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }
  function sanitizePhoneHref(p) {
    return String(p || "").replace(/[^0-9+]/g, "");
  }
  function csvSafeCell(val) {
    let s = String(val ?? "");
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  }
  function getInitials(name) {
    const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return "?";
    if (parts.length === 1) return parts[0].slice(0, 1).toUpperCase();
    // For Khmer names, taking the first grapheme of last word or first char looks clean
    const last = parts[parts.length - 1];
    return Array.from(last)[0] || Array.from(parts[0])[0];
  }
  function genId() {
    return "s_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 7);
  }

  /* ---------- Sample Data ---------- */
  function createDemoStudents() {
    const list = [
      { roll: 1, name: "សុខ ដារ៉ា", gender: "male", phone: "012 000 101", stars: 5 },
      { roll: 2, name: "ចាន់ សុភា", gender: "female", phone: "098 000 102", stars: 7 },
      { roll: 3, name: "លី វិសាល", gender: "male", phone: "010 000 103", stars: 3 },
      { roll: 4, name: "គឹម ស្រីនាង", gender: "female", phone: "077 000 104", stars: 6 },
      { roll: 5, name: "ហេង បញ្ញា", gender: "male", phone: "081 000 105", stars: 4 },
      { roll: 6, name: "ម៉ៅ ច័ន្ទថា", gender: "female", phone: "011 000 106", stars: 8 },
      { roll: 7, name: "វ៉ាន់ រដ្ឋា", gender: "male", phone: "015 000 107", stars: 5 },
      { roll: 8, name: "សែម កញ្ញា", gender: "female", phone: "093 000 108", stars: 2 },
      { roll: 9, name: "រស់ សុវណ្ណ", gender: "male", phone: "088 000 109", stars: 6 },
      { roll: 10, name: "ណុប ស្រីពេជ្រ", gender: "female", phone: "012 000 110", stars: 9 },
      { roll: 11, name: "ផាន វុទ្ធី", gender: "male", phone: "097 000 111", stars: 4 },
      { roll: 12, name: "អ៊ុក ម៉ាលី", gender: "female", phone: "016 000 112", stars: 5 }
    ];
    return list.map(s => ({ id: genId(), ...s }));
  }

  function createDemoAttendance(students) {
    const records = {};
    const t = todayIso();
    for (let offset = 6; offset >= 0; offset--) {
      const iso = shiftIsoDate(t, -offset);
      const dayKey = `${iso}_morning`;
      records[dayKey] = {};
      students.forEach((stu, idx) => {
        let status = "present";
        let checkin = `07:${String(12 + (idx * 2) % 18).padStart(2, "0")} AM`;
        let note = "";
        if (offset === 0) {
          if (idx === 2) { status = "absent"; checkin = "--:--"; note = ""; }
          else if (idx === 7) { status = "permission"; checkin = "--:--"; note = "ឈឺ (Sick)"; }
          else if (idx === 4) { status = "late"; checkin = "07:42 AM"; note = "មកយឺត"; }
        } else if ((idx + offset) % 11 === 0) {
          status = "absent"; checkin = "--:--";
        } else if ((idx + offset) % 9 === 0) {
          status = "permission"; checkin = "--:--"; note = "មានធុរៈគ្រួសារ";
        }
        records[dayKey][stu.id] = { status, checkin, note };
      });
    }
    return records;
  }

  function createDefaultState() {
    const students = createDemoStudents();
    return {
      lang: "km",
      passwordHash: DEFAULT_PASSWORD_HASH,
      profile: {
        teacherName: "លោកគ្រូ ថ្នាក់ទី២",
        teacherRole: "គ្រូបន្ទុកថ្នាក់ទី២",
        schoolName: "សាលាបឋមសិក្សា",
        classRoom: "ថ្នាក់ទី២ «ក» • បន្ទប់ ១០២",
        term: "២០២៦-២០២៧ • ឆមាសទី១",
        morningTime: "07:30 AM",
        afternoonTime: "01:00 PM",
        avatar: ""
      },
      students,
      attendance: createDemoAttendance(students)
    };
  }

  /* ---------- Load / Save ---------- */
  let state = loadState();
  const ui = {
    view: "dashboard",
    selectedDate: todayIso(),
    selectedShift: "morning",
    selectedMonth: currentMonthIso(),
    search: "",
    dashStatusFilter: "all",
    dashGenderFilter: "all",
    stuGenderFilter: "all",
    stuSort: "roll",
    page: 1,
    showAll: false,
    exportType: "daily",
    exportDate: todayIso(),
    exportMonth: currentMonthIso(),
    exportShift: "morning"
  };
  let confirmCallback = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return createDefaultState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.students)) return createDefaultState();
      if (!parsed.passwordHash) parsed.passwordHash = DEFAULT_PASSWORD_HASH;
      if (!parsed.attendance) parsed.attendance = {};
      if (!parsed.profile) parsed.profile = createDefaultState().profile;
      if (!parsed.lang) parsed.lang = "km";
      return parsed;
    } catch {
      return createDefaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      toast(state.lang === "km" ? "អង្គចងចាំ Browser ពេញ! សូមលុបរូបភាពធំ ឬ Export Backup។" : "Browser storage is full! Try removing a large photo or backing up.", true);
    }
  }

  const t = (key) => (I18N[state.lang] && I18N[state.lang][key]) || I18N.en[key] || key;
  const $ = (id) => document.getElementById(id);

  /* ---------- Attendance Data Access ---------- */
  function shiftKey(dateIso, shift) {
    return `${dateIso}_${shift}`;
  }
  function getRecord(dateIso, shift, studentId) {
    const day = state.attendance[shiftKey(dateIso, shift)];
    if (!day || !day[studentId]) return { status: "present", checkin: "--:--", note: "" };
    return day[studentId];
  }
  function hasExplicitDay(dateIso, shift) {
    const day = state.attendance[shiftKey(dateIso, shift)];
    return !!(day && Object.keys(day).length > 0);
  }
  function setRecord(dateIso, shift, studentId, partial) {
    const key = shiftKey(dateIso, shift);
    if (!state.attendance[key]) state.attendance[key] = {};
    const prev = state.attendance[key][studentId] || { status: "present", checkin: "--:--", note: "" };
    state.attendance[key][studentId] = { ...prev, ...partial };
    saveState();
  }
  function computeDailyStats(dateIso, shift) {
    const total = state.students.length;
    const boys = state.students.filter(s => s.gender === "male").length;
    const girls = total - boys;
    let present = 0, absent = 0, permission = 0, late = 0;
    state.students.forEach(s => {
      const rec = getRecord(dateIso, shift, s.id);
      if (rec.status === "present") present++;
      else if (rec.status === "late") late++;
      else if (rec.status === "permission") permission++;
      else if (rec.status === "absent") absent++;
    });
    const attended = present + late;
    const notCame = absent + permission;
    const rate = total > 0 ? Math.round((attended / total) * 1000) / 10 : 0;
    return { total, boys, girls, present, late, attended, absent, permission, notCame, rate };
  }
  function computeMonthlyStudentStats(studentId, ym, shift) {
    let p = 0, a = 0, pm = 0, l = 0;
    const prefix = `${ym}-`;
    const suffix = `_${shift}`;
    Object.keys(state.attendance).forEach(k => {
      if (k.startsWith(prefix) && k.endsWith(suffix)) {
        const rec = state.attendance[k][studentId];
        if (!rec) return;
        if (rec.status === "present") p++;
        else if (rec.status === "absent") a++;
        else if (rec.status === "permission") pm++;
        else if (rec.status === "late") l++;
      }
    });
    return { p, a, pm, l };
  }

  /* ---------- Toast ---------- */
  function toast(msg, isError = false) {
    const box = $("toastContainer");
    const el = document.createElement("div");
    el.className = "toast" + (isError ? " error" : "");
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transition = "opacity 0.25s ease";
      setTimeout(() => el.remove(), 260);
    }, 2800);
  }

  /* ---------- Modals & Drawer ---------- */
  function openModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove("hidden");
    document.body.classList.add("modal-open");
  }
  function closeModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.add("hidden");
    if (!document.querySelector(".modal-overlay:not(.hidden)") && !$("sidebar").classList.contains("open")) {
      document.body.classList.remove("modal-open");
    }
  }
  function openDrawer() {
    $("sidebar").classList.add("open");
    $("sidebarBackdrop").classList.add("show");
    document.body.classList.add("modal-open");
  }
  function closeDrawer() {
    $("sidebar").classList.remove("open");
    $("sidebarBackdrop").classList.remove("show");
    if (!document.querySelector(".modal-overlay:not(.hidden)")) {
      document.body.classList.remove("modal-open");
    }
  }
  function showConfirm(title, message, onYes) {
    $("confirmTitle").textContent = title;
    $("confirmMessage").textContent = message;
    confirmCallback = onYes;
    openModal("confirmModal");
  }

  /* ---------- Language Application ---------- */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.title = t("docTitle");
    document.querySelectorAll(".lang-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.lang === state.lang);
    });
    document.querySelectorAll("[data-i18n]").forEach(el => {
      const k = el.getAttribute("data-i18n");
      el.textContent = t(k);
    });
    document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
      const k = el.getAttribute("data-i18n-placeholder");
      el.setAttribute("placeholder", t(k));
    });
    updatePageHeading();
    updateProfileUI();
    updateShiftButtons();
    updateExportMetaBar();
  }

  function setLanguage(lang) {
    if (lang !== "km" && lang !== "en") return;
    state.lang = lang;
    saveState();
    applyI18n();
    if (isUnlocked()) renderAll();
  }

  /* ---------- Lock / Unlock ---------- */
  function isUnlocked() {
    return sessionStorage.getItem(SESSION_UNLOCK_KEY) === "1";
  }
  function unlockApp() {
    sessionStorage.setItem(SESSION_UNLOCK_KEY, "1");
    $("lockScreen").classList.add("hidden");
    $("appShell").classList.remove("hidden");
    $("lockPasswordInput").value = "";
    $("lockError").classList.add("hidden");
    syncDateInputs();
    renderAll();
  }
  function lockApp() {
    sessionStorage.removeItem(SESSION_UNLOCK_KEY);
    // Clear rendered student data from DOM for privacy
    $("dashTableBody").innerHTML = "";
    $("attTableBody").innerHTML = "";
    $("stuTableBody").innerHTML = "";
    $("exportPreviewContainer").innerHTML = "";
    $("reportRenderArea").innerHTML = "";
    closeDrawer();
    $("appShell").classList.add("hidden");
    $("lockScreen").classList.remove("hidden");
    setTimeout(() => $("lockPasswordInput").focus(), 100);
  }

  /* ---------- Profile UI & Image Resize ---------- */
  function applyAvatarToPair(imgEl, fallbackEl, src) {
    if (src) {
      imgEl.src = src;
      imgEl.classList.remove("hidden");
      fallbackEl.classList.add("hidden");
    } else {
      imgEl.removeAttribute("src");
      imgEl.classList.add("hidden");
      fallbackEl.classList.remove("hidden");
    }
  }
  function updateProfileUI() {
    const p = state.profile;
    $("sideTeacherName").textContent = p.teacherName || "-";
    $("sideTeacherRole").textContent = p.teacherRole || "";
    $("sideClassSubtitle").textContent = p.classRoom || "";
    applyAvatarToPair($("sideTeacherAvatar"), $("sideTeacherAvatarFallback"), p.avatar);
    applyAvatarToPair($("setTeacherAvatar"), $("setTeacherAvatarFallback"), p.avatar);
    applyAvatarToPair($("modTeacherAvatar"), $("modTeacherAvatarFallback"), p.avatar);

    $("setTeacherName").value = p.teacherName || "";
    $("setTeacherRole").value = p.teacherRole || "";
    $("setSchoolName").value = p.schoolName || "";
    $("setClassRoom").value = p.classRoom || "";
    $("setTerm").value = p.term || "";
    $("setMorningLabel").value = p.morningTime || "07:30 AM";
    $("setAfternoonLabel").value = p.afternoonTime || "01:00 PM";
  }

  function openProfileModal() {
    const p = state.profile;
    $("modTeacherName").value = p.teacherName || "";
    $("modTeacherRole").value = p.teacherRole || "";
    $("modSchoolName").value = p.schoolName || "";
    $("modClassRoom").value = p.classRoom || "";
    $("modTerm").value = p.term || "";
    applyAvatarToPair($("modTeacherAvatar"), $("modTeacherAvatarFallback"), p.avatar);
    openModal("profileModal");
  }

  function handleAvatarUpload(file) {
    if (!file || !file.type.startsWith("image/")) {
      toast(t("toastImgError"), true);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 260;
        let w = img.width, h = img.height;
        if (w > h && w > maxSide) { h = Math.round(h * maxSide / w); w = maxSide; }
        else if (h >= w && h > maxSide) { w = Math.round(w * maxSide / h); h = maxSide; }
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, w, h);
        state.profile.avatar = canvas.toDataURL("image/jpeg", 0.82);
        saveState();
        updateProfileUI();
        if (ui.view === "export") renderExportPreview();
        toast(t("toastProfileSaved"));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  }

  /* ---------- Navigation & Heading ---------- */
  function updatePageHeading() {
    const titles = {
      dashboard: t("pageTitleDashboard"),
      attendance: t("pageTitleAttendance"),
      students: t("pageTitleStudents"),
      export: t("pageTitleExport"),
      settings: t("pageTitleSettings")
    };
    $("pageTitle").textContent = titles[ui.view] || titles.dashboard;
    const shiftText = ui.selectedShift === "morning" ? t("shiftMorning") : t("shiftAfternoon");
    $("pageSubtitle").textContent = `${formatReadableDate(ui.selectedDate, state.lang)} • ${shiftText} • ${state.profile.term || ""}`;
  }

  function updateShiftButtons() {
    const shiftText = ui.selectedShift === "morning"
      ? `${t("shiftMorning")} • ${state.profile.morningTime || "07:30 AM"}`
      : `${t("shiftAfternoon")} • ${state.profile.afternoonTime || "01:00 PM"}`;
    $("sideShiftText").textContent = shiftText;
    $("weeklyShiftTag").textContent = ui.selectedShift === "morning" ? t("shiftMorning") : t("shiftAfternoon");
    document.querySelectorAll(".seg-btn[data-shift]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.shift === ui.selectedShift);
    });
  }

  function switchView(view) {
    ui.view = view;
    document.querySelectorAll(".view-section").forEach(sec => {
      sec.classList.toggle("active", sec.id === `view-${view}`);
    });
    document.querySelectorAll(".nav-item[data-view], .mnav-btn[data-view]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.view === view);
    });
    closeDrawer();
    updatePageHeading();
    if (view === "export") {
      ui.exportDate = ui.selectedDate;
      ui.exportShift = ui.selectedShift;
      syncDateInputs();
      renderExportPreview();
    } else if (view === "attendance") {
      renderAttendanceView();
    } else if (view === "students") {
      renderStudentsView();
    } else if (view === "dashboard") {
      renderDashboard();
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function syncDateInputs() {
    $("dashDateInput").value = ui.selectedDate;
    $("attDateInput").value = ui.selectedDate;
    $("stuMonthInput").value = ui.selectedMonth;
    $("exportDateInput").value = ui.exportDate;
    $("exportMonthInput").value = ui.exportMonth;
    $("exportShiftSelect").value = ui.exportShift;
    updateExportMetaBar();
  }

  /* ---------- Search Filtering ---------- */
  function studentMatchesSearch(stu, q) {
    if (!q) return true;
    const low = q.toLowerCase();
    return (
      stu.name.toLowerCase().includes(low) ||
      String(stu.roll).includes(low) ||
      ("#" + String(stu.roll).padStart(2, "0")).includes(low) ||
      String(stu.phone || "").toLowerCase().includes(low)
    );
  }

  function statusLabel(status) {
    if (status === "present") return t("statusPresent");
    if (status === "absent") return t("statusAbsent");
    if (status === "permission") return t("statusPermission");
    if (status === "late") return t("statusLate");
    return status;
  }
  function genderLabel(gender) {
    return gender === "female" ? t("genderFemale") : t("genderMale");
  }
  function cycleStatus(current) {
    const order = ["present", "absent", "permission", "late"];
    return order[(order.indexOf(current) + 1) % order.length];
  }

  /* ---------- Render Dashboard ---------- */
  function renderDashboard() {
    const stats = computeDailyStats(ui.selectedDate, ui.selectedShift);
    $("kpiTotalValue").textContent = stats.total;
    $("kpiGenderBadge").textContent = `${t("boysShort")} ${stats.boys} • ${t("girlsShort")} ${stats.girls}`;
    $("kpiPresentValue").textContent = stats.attended;
    $("kpiLateBadge").textContent = `${t("lateShort")} ${stats.late}`;
    $("kpiAbsentValue").textContent = stats.notCame;
    $("kpiPermissionBadge").textContent = `${t("permShort")} ${stats.permission}`;
    $("kpiRatePercent").textContent = `${stats.rate}%`;
    $("kpiRateFraction").textContent = `${stats.attended} / ${stats.total}`;

    // Donut SVG stroke-dashoffset (r=40 -> circumference = 251.33)
    const circ = 2 * Math.PI * 40;
    const offset = circ * (1 - Math.max(0, Math.min(100, stats.rate)) / 100);
    $("kpiRateRing").style.strokeDasharray = circ.toFixed(2);
    $("kpiRateRing").style.strokeDashoffset = offset.toFixed(2);

    $("dashInlineStats").textContent =
      `• ${t("totalWord")} ${stats.total} • ${t("statusPresent")} ${stats.attended} • ${t("statusAbsent")} ${stats.notCame}`;

    // Filter rows
    const rows = state.students
      .slice()
      .sort((a, b) => a.roll - b.roll)
      .filter(s => studentMatchesSearch(s, ui.search))
      .filter(s => ui.dashGenderFilter === "all" || s.gender === ui.dashGenderFilter)
      .filter(s => {
        if (ui.dashStatusFilter === "all") return true;
        return getRecord(ui.selectedDate, ui.selectedShift, s.id).status === ui.dashStatusFilter;
      });

    const totalPages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
    if (ui.page > totalPages) ui.page = totalPages;
    const startIdx = ui.showAll ? 0 : (ui.page - 1) * PAGE_SIZE;
    const pageRows = ui.showAll ? rows : rows.slice(startIdx, startIdx + PAGE_SIZE);

    const tbody = $("dashTableBody");
    if (!pageRows.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-row">${escapeHtml(t("noStudentsFound"))}</td></tr>`;
    } else {
      tbody.innerHTML = pageRows.map(stu => {
        const rec = getRecord(ui.selectedDate, ui.selectedShift, stu.id);
        const rollStr = `#${String(stu.roll).padStart(2, "0")}`;
        const phoneHref = sanitizePhoneHref(stu.phone);
        const noteHtml = rec.note ? `<span class="stu-note-preview">📝 ${escapeHtml(rec.note)}</span>` : "";
        return `
          <tr data-stu-id="${escapeHtml(stu.id)}">
            <td data-label="${escapeHtml(t("colRoll"))}"><span class="roll-badge">${rollStr}</span></td>
            <td class="no-label" data-label="${escapeHtml(t("colStudent"))}">
              <div class="student-cell">
                <span class="stu-avatar ${stu.gender}">${escapeHtml(getInitials(stu.name))}</span>
                <div>
                  <div class="stu-name">${escapeHtml(stu.name)}</div>
                  ${noteHtml}
                </div>
              </div>
            </td>
            <td data-label="${escapeHtml(t("colGender"))}">
              <span class="gender-pill ${stu.gender}">${escapeHtml(genderLabel(stu.gender))}</span>
            </td>
            <td data-label="${escapeHtml(t("colCheckin"))}">
              <span class="checkin-text">${escapeHtml(rec.checkin || "--:--")}</span>
            </td>
            <td class="span-2" data-label="${escapeHtml(t("colStatus"))}">
              <button type="button" class="status-pill-btn st-${rec.status}" data-action="cycle-status" data-id="${escapeHtml(stu.id)}" title="Click to change status">
                <span class="status-dot"></span>
                ${escapeHtml(statusLabel(rec.status))}
              </button>
            </td>
            <td class="span-2" data-label="${escapeHtml(t("colPhone"))}">
              ${stu.phone
                ? `<a class="phone-link" href="tel:${escapeHtml(phoneHref)}">
                     <svg class="icon-xs" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6A19.79 19.79 0 0 1 2.12 4.18 2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92Z"></path></svg>
                     <span>${escapeHtml(stu.phone)}</span>
                   </a>`
                : `<span class="text-dim">—</span>`}
            </td>
            <td class="text-right no-label cell-actions" data-label="${escapeHtml(t("colActions"))}">
              <div class="actions-cell">
                <button type="button" class="row-icon-btn" data-action="edit-note" data-id="${escapeHtml(stu.id)}" title="${escapeHtml(t("colNote"))}">
                  <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                </button>
                <button type="button" class="row-icon-btn edit" data-action="edit-student" data-id="${escapeHtml(stu.id)}" title="Edit">
                  <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
                </button>
                <button type="button" class="row-icon-btn del" data-action="delete-student" data-id="${escapeHtml(stu.id)}" title="Delete">
                  <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"></path></svg>
                </button>
              </div>
            </td>
          </tr>
        `;
      }).join("");
    }

    renderPagination(rows.length, startIdx, pageRows.length, totalPages);
    renderWeeklyChart();
    updateExportMetaBar();
  }

  function renderPagination(total, startIdx, shown, totalPages) {
    const bar = $("dashPagination");
    if (!total) { bar.innerHTML = ""; return; }
    const from = startIdx + 1;
    const to = startIdx + shown;
    let btns = "";
    if (!ui.showAll && totalPages > 1) {
      btns += `<button type="button" class="pg-btn" data-pg="${ui.page - 1}" ${ui.page <= 1 ? "disabled" : ""}>${escapeHtml(t("prevPage"))}</button>`;
      for (let i = 1; i <= totalPages; i++) {
        btns += `<button type="button" class="pg-btn ${i === ui.page ? "active" : ""}" data-pg="${i}">${i}</button>`;
      }
      btns += `<button type="button" class="pg-btn" data-pg="${ui.page + 1}" ${ui.page >= totalPages ? "disabled" : ""}>${escapeHtml(t("nextPage"))}</button>`;
    }
    if (total > PAGE_SIZE) {
      btns += `<button type="button" class="pg-btn" data-action="toggle-show-all">${escapeHtml(ui.showAll ? t("showPaged") : t("showAll"))}</button>`;
    }
    bar.innerHTML = `
      <div>${escapeHtml(t("showingLabel"))} <strong>${from}–${to}</strong> ${escapeHtml(t("ofLabel"))} <strong>${total}</strong> ${escapeHtml(t("studentsUnit"))}</div>
      <div class="page-btns">${btns}</div>
    `;
  }

  function renderWeeklyChart() {
    const chart = $("weeklyChart");
    const total = state.students.length;
    const cols = [];
    for (let i = 6; i >= 0; i--) {
      const iso = shiftIsoDate(ui.selectedDate, -i);
      const dt = parseIsoDate(iso);
      const dayLbl = state.lang === "km" ? KM_DAYS_SHORT[dt.getDay()] : EN_DAYS_SHORT[dt.getDay()];
      const explicit = hasExplicitDay(iso, ui.selectedShift);
      let attended = 0;
      if (total > 0 && explicit) {
        attended = computeDailyStats(iso, ui.selectedShift).attended;
      } else if (total > 0 && iso === ui.selectedDate) {
        attended = computeDailyStats(iso, ui.selectedShift).attended;
      }
      const pct = total > 0 ? Math.round((attended / total) * 100) : 0;
      const isSel = iso === ui.selectedDate;
      cols.push(`
        <div class="wbar-col ${isSel ? "is-selected" : ""}" title="${escapeHtml(formatDMY(iso))}: ${attended}/${total} (${pct}%)">
          <div class="wbar-val">${explicit || isSel ? attended : "—"}</div>
          <div class="wbar-track">
            <div class="wbar-fill" style="height:${explicit || isSel ? Math.max(4, pct) : 4}%"></div>
          </div>
          <div class="wbar-day">${escapeHtml(dayLbl)} ${dt.getDate()}</div>
        </div>
      `);
    }
    chart.innerHTML = cols.join("");
  }

  /* ---------- Render Attendance (Roll Call) View ---------- */
  function renderAttendanceView() {
    const stats = computeDailyStats(ui.selectedDate, ui.selectedShift);
    $("attSummaryStrip").innerHTML = `
      <span class="kpi-pill pill-cyan">${escapeHtml(t("totalWord"))}: ${stats.total} (${escapeHtml(t("boysShort"))} ${stats.boys} • ${escapeHtml(t("girlsShort"))} ${stats.girls})</span>
      <span class="kpi-pill pill-emerald">${escapeHtml(t("statusPresent"))}: ${stats.present}</span>
      <span class="kpi-pill pill-cyan">${escapeHtml(t("statusLate"))}: ${stats.late}</span>
      <span class="kpi-pill pill-red">${escapeHtml(t("statusAbsent"))}: ${stats.absent}</span>
      <span class="kpi-pill" style="background:rgba(245,158,11,0.16);border:1px solid rgba(251,191,36,0.4);color:#fde68a;">${escapeHtml(t("statusPermission"))}: ${stats.permission}</span>
    `;

    const rows = state.students
      .slice()
      .sort((a, b) => a.roll - b.roll)
      .filter(s => studentMatchesSearch(s, ui.search));

    const tbody = $("attTableBody");
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-row">${escapeHtml(t("noStudentsFound"))}</td></tr>`;
      return;
    }

    tbody.innerHTML = rows.map(stu => {
      const rec = getRecord(ui.selectedDate, ui.selectedShift, stu.id);
      const rollStr = `#${String(stu.roll).padStart(2, "0")}`;
      return `
        <tr data-stu-id="${escapeHtml(stu.id)}">
          <td data-label="${escapeHtml(t("colRoll"))}"><span class="roll-badge">${rollStr}</span></td>
          <td class="no-label" data-label="${escapeHtml(t("colStudent"))}">
            <div class="student-cell">
              <span class="stu-avatar ${stu.gender}">${escapeHtml(getInitials(stu.name))}</span>
              <span class="stu-name">${escapeHtml(stu.name)}</span>
            </div>
          </td>
          <td data-label="${escapeHtml(t("colGender"))}">
            <span class="gender-pill ${stu.gender}">${escapeHtml(genderLabel(stu.gender))}</span>
          </td>
          <td class="span-2 no-label" data-label="${escapeHtml(t("colStatusSelect"))}">
            <div class="status-btn-group">
              ${["present", "absent", "permission", "late"].map(st => `
                <button type="button" class="st-choice-btn ${st} ${rec.status === st ? "active" : ""}" data-action="set-status" data-id="${escapeHtml(stu.id)}" data-status="${st}">
                  ${escapeHtml(statusLabel(st))}
                </button>
              `).join("")}
            </div>
          </td>
          <td data-label="${escapeHtml(t("colCheckin"))}">
            <input type="text" class="glass-input inline-input inline-time" data-action="inline-checkin" data-id="${escapeHtml(stu.id)}" value="${escapeHtml(rec.checkin || "--:--")}" placeholder="--:--" />
          </td>
          <td class="span-2" data-label="${escapeHtml(t("colNote"))}">
            <input type="text" class="glass-input inline-input" data-action="inline-note" data-id="${escapeHtml(stu.id)}" value="${escapeHtml(rec.note || "")}" placeholder="${escapeHtml(t("notePlaceholder"))}" />
          </td>
        </tr>
      `;
    }).join("");
  }

  /* ---------- Render Students List View ---------- */
  function renderStudentsView() {
    let rows = state.students
      .slice()
      .filter(s => studentMatchesSearch(s, ui.search))
      .filter(s => ui.stuGenderFilter === "all" || s.gender === ui.stuGenderFilter);

    const enriched = rows.map(s => ({
      stu: s,
      m: computeMonthlyStudentStats(s.id, ui.selectedMonth, ui.selectedShift)
    }));

    enriched.sort((a, b) => {
      if (ui.stuSort === "name") return a.stu.name.localeCompare(b.stu.name);
      if (ui.stuSort === "absent") return (b.m.a - a.m.a) || (a.stu.roll - b.stu.roll);
      if (ui.stuSort === "stars") return (b.stu.stars - a.stu.stars) || (a.stu.roll - b.stu.roll);
      return a.stu.roll - b.stu.roll;
    });

    const boys = state.students.filter(s => s.gender === "male").length;
    const girls = state.students.length - boys;
    $("studentCountBadge").textContent = `${state.students.length} • ${t("boysShort")} ${boys} • ${t("girlsShort")} ${girls}`;

    const tbody = $("stuTableBody");
    if (!enriched.length) {
      tbody.innerHTML = `<tr><td colspan="7" class="empty-row">${escapeHtml(t("noStudentsFound"))}</td></tr>`;
      return;
    }

    tbody.innerHTML = enriched.map(({ stu, m }) => {
      const rollStr = `#${String(stu.roll).padStart(2, "0")}`;
      const phoneHref = sanitizePhoneHref(stu.phone);
      const warn = m.a >= 3
        ? `<span class="warn-badge">⚠ ${escapeHtml(t("warnAbsent"))}</span>`
        : "";
      return `
        <tr>
          <td data-label="${escapeHtml(t("colRoll"))}"><span class="roll-badge">${rollStr}</span></td>
          <td class="no-label" data-label="${escapeHtml(t("colStudent"))}">
            <div class="student-cell">
              <span class="stu-avatar ${stu.gender}">${escapeHtml(getInitials(stu.name))}</span>
              <span class="stu-name">${escapeHtml(stu.name)}</span>
            </div>
          </td>
          <td data-label="${escapeHtml(t("colGender"))}">
            <span class="gender-pill ${stu.gender}">${escapeHtml(genderLabel(stu.gender))}</span>
          </td>
          <td class="span-2" data-label="${escapeHtml(t("colPhone"))}">
            ${stu.phone
              ? `<a class="phone-link" href="tel:${escapeHtml(phoneHref)}">${escapeHtml(stu.phone)}</a>`
              : `<span class="text-dim">—</span>`}
          </td>
          <td class="span-2" data-label="${escapeHtml(t("colMonthSummary"))}">
            <div class="month-mini-stats">
              <span class="mini-tag st-present">${escapeHtml(t("daysP"))}: ${m.p}</span>
              <span class="mini-tag st-absent">${escapeHtml(t("daysA"))}: ${m.a}</span>
              <span class="mini-tag st-permission">${escapeHtml(t("daysPm"))}: ${m.pm}</span>
              <span class="mini-tag st-late">${escapeHtml(t("daysL"))}: ${m.l}</span>
              ${warn}
            </div>
          </td>
          <td data-label="${escapeHtml(t("colStars"))}">
            <div class="stars-ctrl">
              <button type="button" class="star-btn" data-action="star-delta" data-id="${escapeHtml(stu.id)}" data-delta="-1" aria-label="Minus star">−</button>
              <span class="star-val">★ ${stu.stars || 0}</span>
              <button type="button" class="star-btn" data-action="star-delta" data-id="${escapeHtml(stu.id)}" data-delta="1" aria-label="Plus star">+</button>
            </div>
          </td>
          <td class="text-right no-label cell-actions" data-label="${escapeHtml(t("colActions"))}">
            <div class="actions-cell">
              <button type="button" class="row-icon-btn edit" data-action="edit-student" data-id="${escapeHtml(stu.id)}" title="Edit">
                <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"></path><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"></path></svg>
              </button>
              <button type="button" class="row-icon-btn del" data-action="delete-student" data-id="${escapeHtml(stu.id)}" title="Delete">
                <svg class="icon-sm" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
              </button>
            </div>
          </td>
        </tr>
      `;
    }).join("");
  }

  /* ---------- Export Builders (PDF, PNG, Word .doc, CSV, Print) ---------- */
  function getExportFilenameBase(type, dateIso, monthIso, shift) {
    const shiftTag = shift === "afternoon" ? "PM" : "AM";
    if (type === "monthly") {
      const [y, m] = monthIso.split("-");
      return `Grade2_Attendance_Month_${m}-${y}_${shiftTag}`;
    }
    return `Grade2_Attendance_${formatDMYDash(dateIso)}_${shiftTag}`;
  }

  function updateExportMetaBar() {
    const nowStamp = formatNowTimestamp(state.lang);
    const dashBase = getExportFilenameBase("daily", ui.selectedDate, ui.selectedMonth, ui.selectedShift);
    $("dropdownExportDate").textContent = `${t("exportDatePrefix")}: ${formatDMY(todayIso())}`;
    $("dropdownExportFilename").textContent = `${dashBase}.pdf / .png / .doc`;

    const expBase = getExportFilenameBase(ui.exportType, ui.exportDate, ui.exportMonth, ui.exportShift);
    $("exportMetaDateBadge").textContent = `${t("exportedOnLabel")}: ${nowStamp}`;
    $("exportMetaFilename").textContent = `${expBase}.*`;
  }

  function buildReportHTML(opts) {
    const { type, dateIso, monthIso, shift } = opts;
    const p = state.profile;
    const shiftText = shift === "morning" ? t("shiftMorning") : t("shiftAfternoon");
    const shiftTime = shift === "morning" ? (p.morningTime || "07:30 AM") : (p.afternoonTime || "01:00 PM");
    const exportedStamp = formatNowTimestamp(state.lang);
    const students = state.students.slice().sort((a, b) => a.roll - b.roll);
    const boys = students.filter(s => s.gender === "male").length;
    const girls = students.length - boys;
    const avatarHtml = p.avatar
      ? `<img class="rs-teacher-avatar" src="${p.avatar}" alt="Teacher" />`
      : "";

    if (type === "monthly") {
      let totP = 0, totA = 0, totPm = 0, totL = 0;
      const rowsHtml = students.map(s => {
        const m = computeMonthlyStudentStats(s.id, monthIso, shift);
        totP += m.p; totA += m.a; totPm += m.pm; totL += m.l;
        const denom = m.p + m.a + m.pm + m.l;
        const rate = denom > 0 ? Math.round(((m.p + m.l) / denom) * 100) + "%" : "—";
        return `
          <tr>
            <td>#${String(s.roll).padStart(2, "0")}</td>
            <td><strong>${escapeHtml(s.name)}</strong></td>
            <td><span class="rs-badge rs-b-${s.gender}">${escapeHtml(genderLabel(s.gender))}</span></td>
            <td>${escapeHtml(s.phone || "—")}</td>
            <td style="text-align:center;color:#047857;font-weight:700;">${m.p}</td>
            <td style="text-align:center;color:#0369a1;font-weight:700;">${m.l}</td>
            <td style="text-align:center;color:#b45309;font-weight:700;">${m.pm}</td>
            <td style="text-align:center;color:#b91c1c;font-weight:700;">${m.a}</td>
            <td style="text-align:center;font-weight:700;">${rate}</td>
          </tr>
        `;
      }).join("");
      const totDenom = totP + totA + totPm + totL;
      const totRate = totDenom > 0 ? Math.round(((totP + totL) / totDenom) * 1000) / 10 : 0;

      return `
        <div class="report-sheet">
          <div class="rs-header">
            <div>
              <div class="rs-school">${escapeHtml(p.schoolName || "")}</div>
              <div class="rs-title">${escapeHtml(t("reportMonthlyHeading"))}</div>
              <div class="rs-sub">${escapeHtml(p.classRoom || "")} • ${escapeHtml(p.term || "")} • ${escapeHtml(shiftText)} (${escapeHtml(shiftTime)})</div>
            </div>
            <div class="rs-meta-right">
              <div class="rs-teacher-box">${avatarHtml}<strong>${escapeHtml(p.teacherName || "")}</strong></div>
              <div><strong>${escapeHtml(t("reportMonthLabel"))}:</strong> ${escapeHtml(formatMonthLabel(monthIso, state.lang))}</div>
              <div><strong>${escapeHtml(t("exportedOnLabel"))}:</strong> ${escapeHtml(exportedStamp)}</div>
            </div>
          </div>
          <div class="rs-stats">
            <div class="rs-stat-box"><div class="rs-stat-label">${escapeHtml(t("kpiTotal"))}</div><div class="rs-stat-val">${students.length}</div><div style="font-size:10px;color:#475569;">${escapeHtml(t("boysShort"))} ${boys} • ${escapeHtml(t("girlsShort"))} ${girls}</div></div>
            <div class="rs-stat-box rs-p"><div class="rs-stat-label">${escapeHtml(t("daysP"))}</div><div class="rs-stat-val">${totP}</div></div>
            <div class="rs-stat-box rs-l"><div class="rs-stat-label">${escapeHtml(t("daysL"))}</div><div class="rs-stat-val">${totL}</div></div>
            <div class="rs-stat-box rs-pm"><div class="rs-stat-label">${escapeHtml(t("daysPm"))}</div><div class="rs-stat-val">${totPm}</div></div>
            <div class="rs-stat-box rs-a"><div class="rs-stat-label">${escapeHtml(t("daysA"))} / ${escapeHtml(t("rateCol"))}</div><div class="rs-stat-val">${totA} <span style="font-size:12px;">(${totRate}%)</span></div></div>
          </div>
          <table class="rs-table">
            <thead>
              <tr>
                <th style="width:62px;">${escapeHtml(t("colRoll"))}</th>
                <th>${escapeHtml(t("colStudent"))}</th>
                <th style="width:74px;">${escapeHtml(t("colGender"))}</th>
                <th style="width:120px;">${escapeHtml(t("colPhone"))}</th>
                <th style="text-align:center;width:68px;">${escapeHtml(t("daysP"))}</th>
                <th style="text-align:center;width:62px;">${escapeHtml(t("daysL"))}</th>
                <th style="text-align:center;width:72px;">${escapeHtml(t("daysPm"))}</th>
                <th style="text-align:center;width:72px;">${escapeHtml(t("unexcusedCol"))}</th>
                <th style="text-align:center;width:64px;">${escapeHtml(t("rateCol"))}</th>
              </tr>
            </thead>
            <tbody>${rowsHtml}</tbody>
          </table>
          <div class="rs-signatures">
            <div><div>${escapeHtml(t("sigPrincipal"))}</div><div class="rs-sig-line">______________________</div></div>
            <div><div>${escapeHtml(t("sigTeacher"))}</div><div class="rs-sig-line">${escapeHtml(p.teacherName || "")}</div></div>
          </div>
          <div class="rs-footer">
            <span>${escapeHtml(p.schoolName || "")} — ${escapeHtml(p.classRoom || "")}</span>
            <span>${escapeHtml(t("exportedOnLabel"))}: ${escapeHtml(exportedStamp)}</span>
          </div>
        </div>
      `;
    }

    // Daily report
    const stats = computeDailyStats(dateIso, shift);
    const rowsHtml = students.map(s => {
      const rec = getRecord(dateIso, shift, s.id);
      return `
        <tr>
          <td>#${String(s.roll).padStart(2, "0")}</td>
          <td><strong>${escapeHtml(s.name)}</strong></td>
          <td><span class="rs-badge rs-b-${s.gender}">${escapeHtml(genderLabel(s.gender))}</span></td>
          <td>${escapeHtml(rec.checkin || "--:--")}</td>
          <td><span class="rs-badge rs-b-${rec.status}">${escapeHtml(statusLabel(rec.status))}</span></td>
          <td>${escapeHtml(s.phone || "—")}</td>
          <td>${escapeHtml(rec.note || "")}</td>
        </tr>
      `;
    }).join("");

    return `
      <div class="report-sheet">
        <div class="rs-header">
          <div>
            <div class="rs-school">${escapeHtml(p.schoolName || "")}</div>
            <div class="rs-title">${escapeHtml(t("reportDailyHeading"))}</div>
            <div class="rs-sub">${escapeHtml(p.classRoom || "")} • ${escapeHtml(p.term || "")} • ${escapeHtml(shiftText)} (${escapeHtml(shiftTime)})</div>
          </div>
          <div class="rs-meta-right">
            <div class="rs-teacher-box">${avatarHtml}<strong>${escapeHtml(p.teacherName || "")}</strong></div>
            <div><strong>${escapeHtml(t("reportDateLabel"))}:</strong> ${escapeHtml(formatReadableDate(dateIso, state.lang))}</div>
            <div><strong>${escapeHtml(t("exportedOnLabel"))}:</strong> ${escapeHtml(exportedStamp)}</div>
          </div>
        </div>
        <div class="rs-stats">
          <div class="rs-stat-box"><div class="rs-stat-label">${escapeHtml(t("kpiTotal"))}</div><div class="rs-stat-val">${stats.total}</div><div style="font-size:10px;color:#475569;">${escapeHtml(t("boysShort"))} ${stats.boys} • ${escapeHtml(t("girlsShort"))} ${stats.girls}</div></div>
          <div class="rs-stat-box rs-p"><div class="rs-stat-label">${escapeHtml(t("statusPresent"))}</div><div class="rs-stat-val">${stats.present}</div></div>
          <div class="rs-stat-box rs-l"><div class="rs-stat-label">${escapeHtml(t("statusLate"))}</div><div class="rs-stat-val">${stats.late}</div></div>
          <div class="rs-stat-box rs-pm"><div class="rs-stat-label">${escapeHtml(t("statusPermission"))}</div><div class="rs-stat-val">${stats.permission}</div></div>
          <div class="rs-stat-box rs-a"><div class="rs-stat-label">${escapeHtml(t("statusAbsent"))} / ${escapeHtml(t("rateCol"))}</div><div class="rs-stat-val">${stats.absent} <span style="font-size:12px;">(${stats.rate}%)</span></div></div>
        </div>
        <table class="rs-table">
          <thead>
            <tr>
              <th style="width:60px;">${escapeHtml(t("colRoll"))}</th>
              <th>${escapeHtml(t("colStudent"))}</th>
              <th style="width:72px;">${escapeHtml(t("colGender"))}</th>
              <th style="width:82px;">${escapeHtml(t("colCheckin"))}</th>
              <th style="width:94px;">${escapeHtml(t("colStatus"))}</th>
              <th style="width:120px;">${escapeHtml(t("colPhone"))}</th>
              <th>${escapeHtml(t("colNote"))}</th>
            </tr>
          </thead>
          <tbody>${rowsHtml}</tbody>
        </table>
        <div class="rs-signatures">
          <div><div>${escapeHtml(t("sigPrincipal"))}</div><div class="rs-sig-line">______________________</div></div>
          <div><div>${escapeHtml(t("sigTeacher"))}</div><div class="rs-sig-line">${escapeHtml(p.teacherName || "")}</div></div>
        </div>
        <div class="rs-footer">
          <span>${escapeHtml(p.schoolName || "")} — ${escapeHtml(p.classRoom || "")}</span>
          <span>${escapeHtml(t("exportedOnLabel"))}: ${escapeHtml(exportedStamp)}</span>
        </div>
      </div>
    `;
  }

  function renderExportPreview() {
    $("exportDateGroup").classList.toggle("hidden", ui.exportType !== "daily");
    $("exportMonthGroup").classList.toggle("hidden", ui.exportType !== "monthly");
    document.querySelectorAll(".seg-btn[data-report-type]").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.reportType === ui.exportType);
    });
    updateExportMetaBar();
    $("exportPreviewContainer").innerHTML = buildReportHTML({
      type: ui.exportType,
      dateIso: ui.exportDate,
      monthIso: ui.exportMonth,
      shift: ui.exportShift
    });
  }

  function getActiveExportOpts(fromDropdown) {
    if (fromDropdown) {
      return {
        type: "daily",
        dateIso: ui.selectedDate,
        monthIso: ui.selectedMonth,
        shift: ui.selectedShift
      };
    }
    return {
      type: ui.exportType,
      dateIso: ui.exportDate,
      monthIso: ui.exportMonth,
      shift: ui.exportShift
    };
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 300);
  }

  async function runExport(format, fromDropdown = false) {
    closeExportDropdown();
    const opts = getActiveExportOpts(fromDropdown);
    const baseName = getExportFilenameBase(opts.type, opts.dateIso, opts.monthIso, opts.shift);

    if (format === "csv") {
      exportCSV(opts, baseName);
      return;
    }
    if (format === "doc") {
      exportWordDoc(opts, baseName);
      return;
    }
    if (format === "print") {
      $("reportRenderArea").innerHTML = buildReportHTML(opts);
      await waitFonts();
      window.print();
      return;
    }

    // PNG / PDF require html2canvas (and jsPDF for PDF)
    if (typeof window.html2canvas !== "function" || (format === "pdf" && !(window.jspdf && window.jspdf.jsPDF))) {
      toast(t("toastLibMissing"), true);
      return;
    }

    $("exportLoading").classList.remove("hidden");
    try {
      const mount = $("reportRenderArea");
      mount.innerHTML = buildReportHTML(opts);
      const sheet = mount.querySelector(".report-sheet");
      await waitFonts();

      const canvas = await window.html2canvas(sheet, {
        scale: 2,
        backgroundColor: "#ffffff",
        useCORS: true,
        logging: false
      });

      if (format === "png") {
        canvas.toBlob(blob => {
          if (blob) downloadBlob(blob, `${baseName}.png`);
          toast(t("toastExportSuccess"));
        }, "image/png");
      } else if (format === "pdf") {
        const { jsPDF } = window.jspdf;
        const pdf = new jsPDF({ orientation: "p", unit: "mm", format: "a4" });
        const pageW = pdf.internal.pageSize.getWidth();
        const pageH = pdf.internal.pageSize.getHeight();
        const margin = 8;
        const usableW = pageW - margin * 2;
        const usableH = pageH - margin * 2;

        // Slice cleanly across A4 pages if table is tall
        const pxPerMm = canvas.width / usableW;
        const pageSlicePx = Math.floor(usableH * pxPerMm);
        let yOffsetPx = 0;
        let pageIndex = 0;

        while (yOffsetPx < canvas.height) {
          const sliceH = Math.min(pageSlicePx, canvas.height - yOffsetPx);
          const sliceCanvas = document.createElement("canvas");
          sliceCanvas.width = canvas.width;
          sliceCanvas.height = sliceH;
          const ctx = sliceCanvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, sliceCanvas.width, sliceCanvas.height);
          ctx.drawImage(canvas, 0, yOffsetPx, canvas.width, sliceH, 0, 0, canvas.width, sliceH);

          const imgData = sliceCanvas.toDataURL("image/jpeg", 0.94);
          const drawH = sliceH / pxPerMm;
          if (pageIndex > 0) pdf.addPage();
          pdf.addImage(imgData, "JPEG", margin, margin, usableW, drawH);

          yOffsetPx += sliceH;
          pageIndex++;
        }
        pdf.save(`${baseName}.pdf`);
        toast(t("toastExportSuccess"));
      }
    } catch (err) {
      toast("Export error: " + (err && err.message ? err.message : "unknown"), true);
    } finally {
      $("exportLoading").classList.add("hidden");
    }
  }

  function waitFonts() {
    if (document.fonts && document.fonts.ready) {
      return document.fonts.ready.then(() => new Promise(r => setTimeout(r, 80)));
    }
    return new Promise(r => setTimeout(r, 120));
  }

  function exportWordDoc(opts, baseName) {
    const innerHtml = buildReportHTML(opts);
    const wordDoc = `
<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(baseName)}</title>
  <style>
    @page { size: A4; margin: 1.2cm; }
    body { font-family: "Kantumruy Pro", "Khmer OS Siemreap", "Segoe UI", Arial, sans-serif; color: #0f172a; font-size: 11pt; }
    .rs-header { border-bottom: 2px solid #0f766e; padding-bottom: 10px; margin-bottom: 14px; }
    .rs-school { font-size: 13pt; font-weight: bold; }
    .rs-title { font-size: 15pt; font-weight: bold; color: #0f766e; margin: 4px 0; }
    .rs-sub, .rs-meta-right { font-size: 10pt; color: #334155; }
    .rs-teacher-avatar { display: none; }
    .rs-stats { width: 100%; margin: 10px 0 14px; }
    .rs-stat-box { display: inline-block; border: 1px solid #cbd5e1; padding: 6px 12px; margin-right: 6px; margin-bottom: 6px; background: #f8fafc; }
    .rs-stat-label { font-size: 9pt; color: #475569; }
    .rs-stat-val { font-size: 13pt; font-weight: bold; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { background: #0f172a; color: #ffffff; border: 1px solid #0f172a; padding: 6px; text-align: left; font-size: 10pt; }
    td { border: 1px solid #94a3b8; padding: 6px; font-size: 10pt; }
    .rs-badge { font-weight: bold; }
    .rs-b-present { color: #065f46; }
    .rs-b-absent { color: #991b1b; }
    .rs-b-permission { color: #92400e; }
    .rs-b-late { color: #075985; }
    .rs-signatures { margin-top: 28px; width: 100%; }
    .rs-sig-line { margin-top: 38px; font-weight: bold; }
    .rs-footer { margin-top: 18px; border-top: 1px dashed #cbd5e1; padding-top: 6px; font-size: 9pt; color: #64748b; }
  </style>
</head>
<body>${innerHtml}</body>
</html>`;
    const blob = new Blob(["\uFEFF", wordDoc], { type: "application/msword;charset=utf-8" });
    downloadBlob(blob, `${baseName}.doc`);
    toast(t("toastExportSuccess"));
  }

  function exportCSV(opts, baseName) {
    const p = state.profile;
    const shiftText = opts.shift === "morning" ? t("shiftMorning") : t("shiftAfternoon");
    const students = state.students.slice().sort((a, b) => a.roll - b.roll);
    const lines = [];
    lines.push([csvSafeCell(p.schoolName), csvSafeCell(p.classRoom), csvSafeCell(shiftText)].join(","));
    lines.push([csvSafeCell(t("labelTeacherName")), csvSafeCell(p.teacherName)].join(","));
    lines.push([csvSafeCell(opts.type === "monthly" ? t("reportMonthLabel") : t("reportDateLabel")),
                csvSafeCell(opts.type === "monthly" ? opts.monthIso : formatDMY(opts.dateIso))].join(","));
    lines.push([csvSafeCell(t("exportedOnLabel")), csvSafeCell(formatNowTimestamp(state.lang))].join(","));
    lines.push("");

    if (opts.type === "monthly") {
      lines.push([t("colRoll"), t("colStudent"), t("colGender"), t("colPhone"), t("daysP"), t("daysL"), t("daysPm"), t("unexcusedCol"), t("rateCol")].map(csvSafeCell).join(","));
      students.forEach(s => {
        const m = computeMonthlyStudentStats(s.id, opts.monthIso, opts.shift);
        const denom = m.p + m.a + m.pm + m.l;
        const rate = denom > 0 ? Math.round(((m.p + m.l) / denom) * 100) + "%" : "-";
        lines.push([`#${String(s.roll).padStart(2, "0")}`, s.name, genderLabel(s.gender), s.phone || "", m.p, m.l, m.pm, m.a, rate].map(csvSafeCell).join(","));
      });
    } else {
      lines.push([t("colRoll"), t("colStudent"), t("colGender"), t("colCheckin"), t("colStatus"), t("colPhone"), t("colNote")].map(csvSafeCell).join(","));
      students.forEach(s => {
        const rec = getRecord(opts.dateIso, opts.shift, s.id);
        lines.push([`#${String(s.roll).padStart(2, "0")}`, s.name, genderLabel(s.gender), rec.checkin || "--:--", statusLabel(rec.status), s.phone || "", rec.note || ""].map(csvSafeCell).join(","));
      });
    }
    const blob = new Blob(["\uFEFF", lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    downloadBlob(blob, `${baseName}.csv`);
    toast(t("toastExportSuccess"));
  }

  function closeExportDropdown() {
    $("exportDropdownMenu").classList.add("hidden");
    $("exportDropdownWrap").classList.remove("open");
    $("exportDropdownBtn").setAttribute("aria-expanded", "false");
  }

  /* ---------- Student CRUD ---------- */
  function openAddStudentModal() {
    $("studentModalTitle").textContent = t("addStudentModalTitle");
    $("stuEditId").value = "";
    const maxRoll = state.students.reduce((m, s) => Math.max(m, s.roll), 0);
    $("stuRoll").value = maxRoll + 1;
    $("stuName").value = "";
    $("stuPhone").value = "";
    $("stuStars").value = "0";
    const maleRadio = document.querySelector('input[name="stuGender"][value="male"]');
    if (maleRadio) maleRadio.checked = true;
    openModal("studentModal");
    setTimeout(() => $("stuName").focus(), 60);
  }
  function openEditStudentModal(id) {
    const stu = state.students.find(s => s.id === id);
    if (!stu) return;
    $("studentModalTitle").textContent = t("editStudentModalTitle");
    $("stuEditId").value = stu.id;
    $("stuRoll").value = stu.roll;
    $("stuName").value = stu.name;
    $("stuPhone").value = stu.phone || "";
    $("stuStars").value = String(stu.stars || 0);
    const radio = document.querySelector(`input[name="stuGender"][value="${stu.gender}"]`);
    if (radio) radio.checked = true;
    openModal("studentModal");
  }
  function openNoteModal(id) {
    const stu = state.students.find(s => s.id === id);
    if (!stu) return;
    const rec = getRecord(ui.selectedDate, ui.selectedShift, stu.id);
    $("noteModalTitle").textContent = t("noteModalTitle");
    $("noteStudentId").value = stu.id;
    $("noteStudentMeta").textContent = `${stu.name} • ${formatDMY(ui.selectedDate)} • ${ui.selectedShift === "morning" ? t("shiftMorning") : t("shiftAfternoon")}`;
    $("noteStatusSelect").value = rec.status;
    $("noteCheckinInput").value = rec.checkin || "--:--";
    $("noteTextInput").value = rec.note || "";
    openModal("noteModal");
  }

  function renderAll() {
    updatePageHeading();
    updateProfileUI();
    updateShiftButtons();
    renderDashboard();
    if (ui.view === "attendance") renderAttendanceView();
    if (ui.view === "students") renderStudentsView();
    if (ui.view === "export") renderExportPreview();
  }

  /* ---------- Event Wiring ---------- */
  function bindEvents() {
    // Language buttons
    document.querySelectorAll(".lang-btn").forEach(btn => {
      btn.addEventListener("click", () => setLanguage(btn.dataset.lang));
    });

    // Lock screen
    $("toggleLockPwBtn").addEventListener("click", () => {
      const inp = $("lockPasswordInput");
      const show = inp.type === "password";
      inp.type = show ? "text" : "password";
      $("toggleLockPwBtn").querySelector(".eye-open").classList.toggle("hidden", show);
      $("toggleLockPwBtn").querySelector(".eye-closed").classList.toggle("hidden", !show);
    });
    $("lockForm").addEventListener("submit", e => {
      e.preventDefault();
      const val = $("lockPasswordInput").value;
      if (sha256Hex(val) === state.passwordHash) {
        unlockApp();
      } else {
        const err = $("lockError");
        err.textContent = t("lockWrongPw");
        err.classList.remove("hidden");
        const card = document.querySelector(".lock-card");
        card.classList.remove("shake");
        void card.offsetWidth;
        card.classList.add("shake");
        $("lockPasswordInput").select();
      }
    });

    $("lockBtn").addEventListener("click", lockApp);
    $("topLockBtn").addEventListener("click", lockApp);
    $("setLockNowBtn").addEventListener("click", lockApp);

    // Drawer & Nav
    $("menuBtn").addEventListener("click", openDrawer);
    $("closeSidebarBtn").addEventListener("click", closeDrawer);
    $("sidebarBackdrop").addEventListener("click", closeDrawer);

    document.querySelectorAll(".nav-item[data-view], .mnav-btn[data-view]").forEach(btn => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });

    // Shift switches
    $("sideShiftBadge").addEventListener("click", () => {
      ui.selectedShift = ui.selectedShift === "morning" ? "afternoon" : "morning";
      ui.exportShift = ui.selectedShift;
      renderAll();
    });
    document.querySelectorAll(".seg-btn[data-shift]").forEach(btn => {
      btn.addEventListener("click", () => {
        ui.selectedShift = btn.dataset.shift;
        ui.exportShift = ui.selectedShift;
        renderAll();
      });
    });

    // Add student buttons
    document.querySelectorAll('[data-action="add-student"]').forEach(btn => {
      btn.addEventListener("click", openAddStudentModal);
    });
    document.querySelectorAll('[data-action="edit-profile"]').forEach(btn => {
      btn.addEventListener("click", openProfileModal);
    });

    // Modal close buttons & backdrop click
    document.querySelectorAll("[data-close-modal]").forEach(btn => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    document.querySelectorAll(".modal-overlay").forEach(ov => {
      ov.addEventListener("click", e => {
        if (e.target === ov) closeModal(ov.id);
      });
    });
    $("confirmActionBtn").addEventListener("click", () => {
      closeModal("confirmModal");
      if (typeof confirmCallback === "function") {
        const cb = confirmCallback;
        confirmCallback = null;
        cb();
      }
    });

    // Synced search inputs
    const onSearch = val => {
      ui.search = val.trim();
      ui.page = 1;
      $("globalSearchInput").value = val;
      $("mobileSearchInput").value = val;
      if (ui.view === "dashboard") renderDashboard();
      else if (ui.view === "attendance") renderAttendanceView();
      else if (ui.view === "students") renderStudentsView();
    };
    $("globalSearchInput").addEventListener("input", e => onSearch(e.target.value));
    $("mobileSearchInput").addEventListener("input", e => onSearch(e.target.value));

    // Filters
    $("dashStatusFilter").addEventListener("change", e => { ui.dashStatusFilter = e.target.value; ui.page = 1; renderDashboard(); });
    $("dashGenderFilter").addEventListener("change", e => { ui.dashGenderFilter = e.target.value; ui.page = 1; renderDashboard(); });
    $("stuGenderFilter").addEventListener("change", e => { ui.stuGenderFilter = e.target.value; renderStudentsView(); });
    $("stuSortSelect").addEventListener("change", e => { ui.stuSort = e.target.value; renderStudentsView(); });
    $("stuMonthInput").addEventListener("change", e => { ui.selectedMonth = e.target.value || currentMonthIso(); renderStudentsView(); });

    // Date pickers
    const onDateChange = val => {
      ui.selectedDate = val || todayIso();
      ui.exportDate = ui.selectedDate;
      syncDateInputs();
      renderAll();
    };
    $("dashDateInput").addEventListener("change", e => onDateChange(e.target.value));
    $("attDateInput").addEventListener("change", e => onDateChange(e.target.value));
    $("attPrevDayBtn").addEventListener("click", () => onDateChange(shiftIsoDate(ui.selectedDate, -1)));
    $("attNextDayBtn").addEventListener("click", () => onDateChange(shiftIsoDate(ui.selectedDate, 1)));
    $("attTodayBtn").addEventListener("click", () => onDateChange(todayIso()));

    // Mark all present / Clear day
    const markAllPresent = () => {
      const timeNow = currentTimeFormatted();
      state.students.forEach(s => {
        setRecord(ui.selectedDate, ui.selectedShift, s.id, { status: "present", checkin: timeNow });
      });
      renderAll();
      toast(t("toastAllPresent"));
    };
    $("dashMarkAllBtn").addEventListener("click", markAllPresent);
    $("attMarkAllBtn").addEventListener("click", markAllPresent);
    $("attClearDayBtn").addEventListener("click", () => {
      showConfirm(t("confirmClearDayTitle"), t("confirmClearDayMsg"), () => {
        delete state.attendance[shiftKey(ui.selectedDate, ui.selectedShift)];
        saveState();
        renderAll();
        toast(t("toastDayCleared"));
      });
    });

    // Export dropdown
    $("exportDropdownBtn").addEventListener("click", e => {
      e.stopPropagation();
      updateExportMetaBar();
      const menu = $("exportDropdownMenu");
      const open = menu.classList.toggle("hidden") === false;
      $("exportDropdownWrap").classList.toggle("open", open);
      $("exportDropdownBtn").setAttribute("aria-expanded", String(open));
    });
    document.addEventListener("click", e => {
      if (!e.target.closest("#exportDropdownWrap")) closeExportDropdown();
    });
    document.querySelectorAll("#exportDropdownMenu .export-menu-item").forEach(btn => {
      btn.addEventListener("click", () => runExport(btn.dataset.export, true));
    });

    // Export view controls
    document.querySelectorAll(".seg-btn[data-report-type]").forEach(btn => {
      btn.addEventListener("click", () => { ui.exportType = btn.dataset.reportType; renderExportPreview(); });
    });
    $("exportDateInput").addEventListener("change", e => { ui.exportDate = e.target.value || todayIso(); renderExportPreview(); });
    $("exportMonthInput").addEventListener("change", e => { ui.exportMonth = e.target.value || currentMonthIso(); renderExportPreview(); });
    $("exportShiftSelect").addEventListener("change", e => { ui.exportShift = e.target.value; renderExportPreview(); });
    document.querySelectorAll("#view-export [data-export]").forEach(btn => {
      btn.addEventListener("click", () => runExport(btn.dataset.export, false));
    });

    // Delegated clicks inside main tables & pagination
    document.querySelector(".main-wrap").addEventListener("click", e => {
      const btn = e.target.closest("[data-action], [data-pg]");
      if (!btn) return;
      if (btn.hasAttribute("data-pg")) {
        ui.page = Number(btn.dataset.pg) || 1;
        renderDashboard();
        return;
      }
      const action = btn.dataset.action;
      const id = btn.dataset.id;

      if (action === "toggle-show-all") {
        ui.showAll = !ui.showAll;
        ui.page = 1;
        renderDashboard();
      } else if (action === "cycle-status" && id) {
        const rec = getRecord(ui.selectedDate, ui.selectedShift, id);
        const next = cycleStatus(rec.status);
        const checkin = (next === "present" || next === "late")
          ? (rec.checkin && rec.checkin !== "--:--" ? rec.checkin : currentTimeFormatted())
          : "--:--";
        setRecord(ui.selectedDate, ui.selectedShift, id, { status: next, checkin });
        renderDashboard();
      } else if (action === "set-status" && id) {
        const st = btn.dataset.status;
        const rec = getRecord(ui.selectedDate, ui.selectedShift, id);
        const checkin = (st === "present" || st === "late")
          ? (rec.checkin && rec.checkin !== "--:--" ? rec.checkin : currentTimeFormatted())
          : "--:--";
        setRecord(ui.selectedDate, ui.selectedShift, id, { status: st, checkin });
        renderAttendanceView();
      } else if (action === "edit-note" && id) {
        openNoteModal(id);
      } else if (action === "edit-student" && id) {
        openEditStudentModal(id);
      } else if (action === "delete-student" && id) {
        showConfirm(t("confirmDeleteTitle"), t("confirmDeleteMsg"), () => {
          state.students = state.students.filter(s => s.id !== id);
          Object.keys(state.attendance).forEach(k => { delete state.attendance[k][id]; });
          saveState();
          renderAll();
          toast(t("toastDeleted"));
        });
      } else if (action === "star-delta" && id) {
        const stu = state.students.find(s => s.id === id);
        if (!stu) return;
        const delta = Number(btn.dataset.delta) || 0;
        stu.stars = Math.max(0, (stu.stars || 0) + delta);
        saveState();
        renderStudentsView();
      }
    });

    // Inline inputs in Attendance View
    $("attTableBody").addEventListener("change", e => {
      const inp = e.target;
      const id = inp.dataset.id;
      if (!id) return;
      if (inp.dataset.action === "inline-checkin") {
        setRecord(ui.selectedDate, ui.selectedShift, id, { checkin: inp.value.trim() || "--:--" });
      } else if (inp.dataset.action === "inline-note") {
        setRecord(ui.selectedDate, ui.selectedShift, id, { note: inp.value.trim() });
      }
    });

    // Student Form Submit
    $("studentForm").addEventListener("submit", e => {
      e.preventDefault();
      const editId = $("stuEditId").value;
      const roll = parseInt($("stuRoll").value, 10);
      const name = $("stuName").value.trim();
      const gender = (document.querySelector('input[name="stuGender"]:checked') || {}).value || "male";
      const phone = $("stuPhone").value.trim();
      const stars = Math.max(0, parseInt($("stuStars").value, 10) || 0);
      if (!name || !roll) return;

      const dup = state.students.find(s => s.roll === roll && s.id !== editId);
      if (dup) {
        toast(t("toastRollExists"), true);
        return;
      }

      if (editId) {
        const stu = state.students.find(s => s.id === editId);
        if (stu) {
          stu.roll = roll; stu.name = name; stu.gender = gender; stu.phone = phone; stu.stars = stars;
          saveState();
          toast(t("toastUpdated"));
        }
      } else {
        const newStu = { id: genId(), roll, name, gender, phone, stars };
        state.students.push(newStu);
        setRecord(ui.selectedDate, ui.selectedShift, newStu.id, { status: "present", checkin: currentTimeFormatted(), note: "" });
        saveState();
        toast(t("toastAdded"));
      }
      closeModal("studentModal");
      renderAll();
    });

    // Note Form Submit
    $("noteForm").addEventListener("submit", e => {
      e.preventDefault();
      const id = $("noteStudentId").value;
      setRecord(ui.selectedDate, ui.selectedShift, id, {
        status: $("noteStatusSelect").value,
        checkin: $("noteCheckinInput").value.trim() || "--:--",
        note: $("noteTextInput").value.trim()
      });
      closeModal("noteModal");
      renderAll();
      toast(t("toastSaved"));
    });

    // Profile Modal Form & Settings Profile Form
    $("profileModalForm").addEventListener("submit", e => {
      e.preventDefault();
      state.profile.teacherName = $("modTeacherName").value.trim() || state.profile.teacherName;
      state.profile.teacherRole = $("modTeacherRole").value.trim();
      state.profile.schoolName = $("modSchoolName").value.trim();
      state.profile.classRoom = $("modClassRoom").value.trim();
      state.profile.term = $("modTerm").value.trim();
      saveState();
      closeModal("profileModal");
      renderAll();
      toast(t("toastProfileSaved"));
    });

    $("settingsProfileForm").addEventListener("submit", e => {
      e.preventDefault();
      state.profile.teacherName = $("setTeacherName").value.trim() || state.profile.teacherName;
      state.profile.teacherRole = $("setTeacherRole").value.trim();
      state.profile.schoolName = $("setSchoolName").value.trim();
      state.profile.classRoom = $("setClassRoom").value.trim();
      state.profile.term = $("setTerm").value.trim();
      state.profile.morningTime = $("setMorningLabel").value.trim() || "07:30 AM";
      state.profile.afternoonTime = $("setAfternoonLabel").value.trim() || "01:00 PM";
      saveState();
      renderAll();
      toast(t("toastProfileSaved"));
    });

    $("setAvatarInput").addEventListener("change", e => { handleAvatarUpload(e.target.files[0]); e.target.value = ""; });
    $("modAvatarInput").addEventListener("change", e => { handleAvatarUpload(e.target.files[0]); e.target.value = ""; });
    const removeAvatar = () => {
      state.profile.avatar = "";
      saveState();
      updateProfileUI();
      if (ui.view === "export") renderExportPreview();
      toast(t("toastAvatarRemoved"));
    };
    $("setRemoveAvatarBtn").addEventListener("click", removeAvatar);
    $("modRemoveAvatarBtn").addEventListener("click", removeAvatar);

    // Change Password
    $("changePasswordForm").addEventListener("submit", e => {
      e.preventDefault();
      const cur = $("pwCurrent").value;
      const nw = $("pwNew").value;
      const cf = $("pwConfirm").value;
      if (sha256Hex(cur) !== state.passwordHash) { toast(t("toastPwWrong"), true); return; }
      if (nw !== cf) { toast(t("toastPwMismatch"), true); return; }
      state.passwordHash = sha256Hex(nw);
      saveState();
      $("changePasswordForm").reset();
      toast(t("toastPwUpdated"));
    });

    // Backup & Restore JSON
    $("backupJsonBtn").addEventListener("click", () => {
      const payload = JSON.stringify(state, null, 2);
      const blob = new Blob([payload], { type: "application/json;charset=utf-8" });
      downloadBlob(blob, `Grade2_Backup_${formatDMYDash(todayIso())}.json`);
      toast(t("toastBackupDone"));
    });
    $("restoreJsonInput").addEventListener("change", e => {
      const file = e.target.files[0];
      e.target.value = "";
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        try {
          const parsed = JSON.parse(reader.result);
          if (!parsed || !Array.isArray(parsed.students) || !parsed.attendance) throw new Error("bad");
          state = {
            ...createDefaultState(),
            ...parsed,
            passwordHash: parsed.passwordHash || state.passwordHash
          };
          saveState();
          applyI18n();
          renderAll();
          toast(t("toastRestoreDone"));
        } catch {
          toast(t("toastRestoreFail"), true);
        }
      };
      reader.readAsText(file);
    });

    $("loadDemoBtn").addEventListener("click", () => {
      showConfirm(t("confirmLoadDemoTitle"), t("confirmLoadDemoMsg"), () => {
        const demoStudents = createDemoStudents();
        state.students = demoStudents;
        state.attendance = createDemoAttendance(demoStudents);
        saveState();
        ui.page = 1;
        renderAll();
        toast(t("toastDemoLoaded"));
      });
    });

    $("clearStudentsBtn").addEventListener("click", () => {
      showConfirm(t("confirmClearAllTitle"), t("confirmClearAllMsg"), () => {
        state.students = [];
        state.attendance = {};
        saveState();
        ui.page = 1;
        renderAll();
        toast(t("toastClearedAll"));
      });
    });

    // Close modals with ESC
    document.addEventListener("keydown", e => {
      if (e.key === "Escape") {
        closeExportDropdown();
        document.querySelectorAll(".modal-overlay:not(.hidden)").forEach(m => closeModal(m.id));
        closeDrawer();
      }
    });
  }

  /* ---------- Init ---------- */
  function init() {
    applyI18n();
    bindEvents();
    if (isUnlocked()) {
      unlockApp();
    } else {
      $("lockScreen").classList.remove("hidden");
      $("appShell").classList.add("hidden");
      setTimeout(() => $("lockPasswordInput").focus(), 120);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
